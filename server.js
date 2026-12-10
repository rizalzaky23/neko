import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { readFileSync, existsSync } from "node:fs";
import { extname, join, normalize, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(ROOT, "public");

loadDotEnv(join(ROOT, ".env"));

const PORT = Number(process.env.PORT || 3000);
const API_BASE = (process.env.NEKO_API_BASE || "http://localhost:20128/v1").replace(/\/+$/, "");
const API_KEY = process.env.NEKO_API_KEY || "";
const MODEL = process.env.NEKO_MODEL || "";

// --- Neural TTS (via 9router, OpenAI-compatible /v1/audio/speech) ---
// 9router treats the `model` field as a voice ID, e.g.
//   edge-tts/id-ID-ArdiNeural   (pria, Bahasa Indonesia, gratis via Edge TTS)
//   edge-tts/id-ID-GadisNeural  (wanita, Bahasa Indonesia, gratis via Edge TTS)
//   openai/tts-1                (model OpenAI, butuh `voice` terpisah)
//   el/<voice_id>               (ElevenLabs, butuh akun ElevenLabs di 9router)
// Cek suara yang tersedia di 9router kamu: GET {NEKO_API_BASE}/v1/audio/voices
// atau GET {NEKO_API_BASE}/v1/models/tts
const TTS_BASE = (process.env.NEKO_TTS_BASE || API_BASE).replace(/\/+$/, "");
const TTS_KEY = process.env.NEKO_TTS_KEY || API_KEY;
const TTS_MODEL = process.env.NEKO_TTS_MODEL || "edge-tts/id-ID-ArdiNeural";
const TTS_VOICE = process.env.NEKO_TTS_VOICE || "";
const TTS_SPEED = Number(process.env.NEKO_TTS_SPEED || 1);
const TTS_MAX_CHARS = 2000;

// --- Nada per emosi (patch nada v4, dari riset potongan film) ---
// MALU MANJA: pelan, ragu, manja. MENJELASKAN: tengah, tenang, jelas.
// BENTAK: paling tinggi, cepat, kalimat pendek dan tajam.
// Ini yang membuat VN contoh terdengar beda per nada, padahal suaranya
// sama-sama satu suara Ardi. persona.md hanya mengubah kata-kata;
// kecepatan di sini yang mengubah cara suara itu dibacakan.
// Catatan jujur: `speed` di API /v1/audio/speech hanya didukung sebagian
// model; 9router/Edge TTS bisa mengabaikannya. Kalau itu terjadi, nada
// tetap terbaca dari kata-kata dan tanda baca di teks (persona.md),
// bukan dari kecepatan audio.
const TONE_SPEEDS = { malu: 0.85, menjelaskan: 1.0, bentak: 1.35 };

function detectTone(question = "", reply = "") {
  const q = String(question || "").toLowerCase();
  const r = String(reply || "").toLowerCase();
  const text = `${q} ${r}`;
  // Bentak dulu: paling kuat, jangan sampai ketukar dengan menjelaskan.
  if (/woi|diam!|apa-apaan|bukan materi|tanya yang nyambung|jangan ngaco|bukan materi saya/.test(text)) {
    return "bentak";
  }
  // Malu manja: pengunjung bilang makasih / memuji, atau jawaban Neko
  // sudah berisi kata-kata malu.
  if (/makasih|terima kasih|terimakasih|hebat|bagus banget|keren|kamu lucu|penjelasan.*bagus|ih\.\.\.|makasih yaa|jadi malu|jangan gitu dong/.test(text)) {
    return "malu";
  }
  return "menjelaskan";
}

const SYSTEM_PROMPT = [
  readFileSync(join(ROOT, "knowledge/persona.md"), "utf8"),
  "=== MATERI PROYEK ===",
  readFileSync(join(ROOT, "knowledge/materi.md"), "utf8"),
].join("\n\n");

const MAX_TURNS = 8;
const MAX_CHARS = 1000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function loadDotEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readBody(req, limit = 64 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error("body too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function cleanMessages(raw) {
  if (!Array.isArray(raw)) return null;
  const msgs = raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .filter((m) => m.content)
    .slice(-MAX_TURNS);
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return null;
  return msgs;
}

/* Intonasi: rapikan teks sebelum dikirim ke TTS.
   - Angka desimal "0,690" dibiarkan, karena Edge/Google TTS id-ID sudah
     membacanya dengan benar; jangan ubah koma menjadi titik.
   - Singkatan umum diucapkan per huruf, bukan sebagai kata.
   - Tambah jeda setelah koma/titik dua yang hilang, dan potong kalimat
     yang terlalu panjang supaya nadanya tidak terburu-buru. */
function prepareSpeechText(text) {
  return text
    .replace(/[*_#`>|~]/g, "")
    .replace(/\bSEM\b/g, "S E M")
    .replace(/\bUPN\b/g, "U P N")
    .replace(/\bMSPD\b/g, "M S P D")
    .replace(/\bColab\b/g, "Kolab")
    .replace(/([,;:])(?=\S)/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

async function handleTts(req, res) {
  if (!TTS_MODEL) {
    return sendJson(res, 503, { error: "Suara neural belum diatur: isi NEKO_TTS_MODEL di file .env." });
  }
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    return sendJson(res, 400, { error: "Permintaan suara tidak terbaca." });
  }
  const text = prepareSpeechText(String(body?.text || ""));
  if (!text) return sendJson(res, 400, { error: "Tidak ada teks untuk dibacakan." });
  if (text.length > TTS_MAX_CHARS) {
    return sendJson(res, 400, { error: "Teks terlalu panjang untuk satu kali bacaan." });
  }
  // Suara bisa dipilih dari halaman (dropdown), kalau tidak ada pakai .env.
  const model = String(body?.model || TTS_MODEL).trim();
  const voice = String(body?.voice || TTS_VOICE).trim();
  // Nada: pakai tone yang dikirim frontend, kalau tidak ada deteksi dari teks.
  // Kalau body.speed dikirim eksplisit, itu yang menang.
  const toneIn = String(body?.tone || "").toLowerCase();
  const tone = TONE_SPEEDS[toneIn] ? toneIn : detectTone("", text);
  const speed = Number.isFinite(Number(body?.speed)) && Number(body?.speed) > 0
    ? Number(body?.speed)
    : (TONE_SPEEDS[tone] ?? TTS_SPEED);

  try {
    const upstream = await fetch(`${TTS_BASE}/audio/speech`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(TTS_KEY ? { Authorization: `Bearer ${TTS_KEY}` } : {}),
      },
      body: JSON.stringify({
        model,
        input: text,
        ...(voice ? { voice } : {}),
        response_format: "mp3",
        // `speed` hanya didukung sebagian model; 9router mengabaikannya
        // kalau model yang dipakai tidak mendukungnya.
        speed,
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => "");
      console.error(`[neko] tts ${upstream.status}: ${errText.slice(0, 300)}`);
      return sendJson(res, 502, { error: "Layanan suara tidak bisa dihubungi. Cek 9router dan NEKO_TTS_MODEL." });
    }
    const audio = Buffer.from(await upstream.arrayBuffer());
    if (!audio.length) return sendJson(res, 502, { error: "Layanan suara mengembalikan audio kosong." });
    res.writeHead(200, {
      "Content-Type": "audio/mpeg",
      "Content-Length": audio.length,
      "Cache-Control": "no-store",
      "X-Neko-Tone": tone,
    });
    res.end(audio);
  } catch (err) {
    console.error("[neko] tts failed:", err.message);
    sendJson(res, 504, { error: "Layanan suara tidak bisa dihubungi. Pastikan 9router sudah berjalan." });
  }
}

async function handleVoices(_req, res) {
  // Teruskan daftar suara dari 9router supaya halaman bisa menampilkannya.
  // Kalau 9router tidak menyediakan daftar, frontend memakai daftar
  // rekomendasi bawaan di public/app.js.
  try {
    const upstream = await fetch(`${TTS_BASE}/audio/voices`, {
      headers: TTS_KEY ? { Authorization: `Bearer ${TTS_KEY}` } : {},
      signal: AbortSignal.timeout(15_000),
    });
    if (!upstream.ok) return sendJson(res, 200, { voices: [] });
    const data = await upstream.json().catch(() => ({}));
    const voices = Array.isArray(data.voices) ? data.voices : Array.isArray(data.data) ? data.data : [];
    sendJson(res, 200, { voices });
  } catch {
    sendJson(res, 200, { voices: [] });
  }
}

async function handleChat(req, res) {
  if (!MODEL) {
    return sendJson(res, 503, { error: "Server belum diatur: isi NEKO_MODEL di file .env." });
  }
  let messages;
  try {
    messages = cleanMessages(JSON.parse(await readBody(req)).messages);
  } catch {
    messages = null;
  }
  if (!messages) return sendJson(res, 400, { error: "Pertanyaan tidak terbaca. Coba ulangi." });

  try {
    const upstream = await fetch(`${API_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.3,
        max_tokens: 300,
        stream: false,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    const text = await upstream.text();
    if (!upstream.ok) {
      console.error(`[neko] upstream ${upstream.status}: ${text.slice(0, 300)}`);
      return sendJson(res, 502, { error: "Neko tidak bisa menghubungi layanan jawabannya. Cek 9router." });
    }
    const reply = JSON.parse(text)?.choices?.[0]?.message?.content?.replace(/\s*[—–]\s*/g, ", ").trim();
    if (!reply) return sendJson(res, 502, { error: "Jawaban kosong dari layanan. Coba tanya lagi." });
    const lastUser = messages[messages.length - 1]?.content || "";
    const tone = detectTone(lastUser, reply);
    sendJson(res, 200, { reply, tone });
  } catch (err) {
    console.error("[neko] request failed:", err.message);
    const timeout = err.name === "TimeoutError";
    sendJson(res, 504, {
      error: timeout ? "Neko terlalu lama berpikir. Coba tanya lagi." : "9router tidak bisa dihubungi. Pastikan sudah berjalan.",
    });
  }
}

async function serveStatic(req, res) {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (path.endsWith("/")) path += "index.html";
  const file = normalize(join(PUBLIC_DIR, path));
  if (!file.startsWith(PUBLIC_DIR + sep)) {
    res.writeHead(403).end();
    return;
  }
  try {
    if (!(await stat(file)).isFile()) throw new Error();
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Tidak ditemukan");
  }
}

createServer((req, res) => {
  if (req.url === "/api/chat" && req.method === "POST") return handleChat(req, res);
  if (req.url === "/api/tts" && req.method === "POST") return handleTts(req, res);
  if (req.url === "/api/voices" && req.method === "GET") return handleVoices(req, res);
  if (req.url === "/api/health") return sendJson(res, 200, { ok: true, configured: Boolean(MODEL), ttsConfigured: Boolean(TTS_MODEL) });
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res);
  res.writeHead(405).end();
}).listen(PORT, () => {
  console.log(`Neko siap di http://localhost:${PORT}`);
  console.log(`Layanan jawaban: ${API_BASE} | model: ${MODEL || "(belum diisi)"}`);
  console.log(`Suara neural: ${TTS_BASE} | model/suara: ${TTS_MODEL || "(belum diisi)"}`);
});
