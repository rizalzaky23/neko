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

// Suara neural lewat 9router (/v1/audio/speech). Di 9router, `model` adalah ID suara.
const TTS_BASE = (process.env.NEKO_TTS_BASE || API_BASE).replace(/\/+$/, "");
const TTS_KEY = process.env.NEKO_TTS_KEY || API_KEY;
const TTS_MODEL = process.env.NEKO_TTS_MODEL || "edge-tts/id-ID-ArdiNeural";
const TTS_VOICE = process.env.NEKO_TTS_VOICE || "";
const TTS_SPEED = Number(process.env.NEKO_TTS_SPEED || 1);
const TTS_MAX_CHARS = 2000;
const TTS_CHUNK_CHARS = 180;
// Diuji 2026-12-10: 9router/Edge TTS mengabaikan `speed` (audio 0,85, 1,0, dan 1,35
// sama panjang). Selama false, halaman yang menerapkan kecepatan dan nada sendiri.
// Ubah lewat .env kalau penyedia TTS-nya berganti dan speed benar-benar dipakai.
const TTS_SPEED_WORKS = process.env.NEKO_TTS_SPEED_WORKS === "true";

/* Aturan nada dari persona.md. Kata-katanya dibuat model; nada di sini hanya
   menentukan cara jawaban itu dibacakan. */
const TONE_SPEEDS = { malu: 0.85, menjelaskan: 1.0, bentak: 1.35 };

// Piper (suara Bahasa Indonesia, jalan sendiri di container `piper`). Bila PIPER_URL diisi,
// semua suara lewat Piper dan Edge/9router tidak dipakai, supaya suaranya tidak berganti.
// Piper benar-benar menerapkan kecepatan nada (length_scale). noise_scale dan noise_w_scale
// sudah diuji per nada dan tidak mengubah naik-turun suara, jadi tidak dipakai.
const PIPER_URL = (process.env.PIPER_URL || "").replace(/\/+$/, "");
const BENTAK_MARKS = /\bwoi\b|apa-apaan|bukan materi|tanya yang nyambung|\bdiam!/;
const MALU_MARKS = /\bih\.\.\.|jadi malu|makasih yaa|jangan gitu dong|\bhehe\b/;
const THANKS_OR_PRAISE = /makasih|terima ?kasih|\b(hebat|lucu|keren|pintar|imut|mantap|bagus|jelas sekali|jelas banget)\b/;
const HAS_QUESTION = /\?|\b(apa|apakah|berapa|siapa|kenapa|mengapa|bagaimana|gimana|jelaskan|jelasin|terus|kalau|bikinin|buatkan|tolong|ceritakan)\b/;

// Haiku sering memilih MALU MANJA begitu melihat "makasih", walau ada pertanyaan
// di belakangnya. Server yang memutuskan apakah pesan hanya pujian, lalu memberi
// arahan nada untuk pesan terakhir; persona.md tetap yang mengatur isinya.
// Jawaban tampil di layar dan dibacakan, jadi aturan format persona dipastikan di sini:
// model kadang menulis label nada ("Nada: **MENJELASKAN**"), markdown, emoji, baris
// baru, atau membuka dengan "Sama-sama." padahal pengunjung tidak berterima kasih.
const TONE_LABEL = /^\s*[^.!?\n]{0,30}?\bnada\b[^\n.]{0,40}?\b(malu manja|malu|menjelaskan|bentak)\b[^\n]{0,60}?([.:)]+\s*|\n+)/i;

function cleanReply(raw, question) {
  let r = String(raw)
    .replace(TONE_LABEL, "")
    .replace(/\*\*?|__|`|^#+\s*/gm, "")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!THANKS_OR_PRAISE.test(String(question).toLowerCase())) r = r.replace(/^sama-sama[,.!]?\s*/i, "");
  return r.charAt(0).toUpperCase() + r.slice(1);
}

function toneHint(question) {
  const q = String(question).toLowerCase();
  if (!THANKS_OR_PRAISE.test(q)) return "";
  if (!HAS_QUESTION.test(q)) {
    return "\n\nARAHAN NADA UNTUK PESAN TERAKHIR: pesan ini hanya terima kasih atau pujian. Pakai MALU MANJA, 2-3 kalimat, jangan menjelaskan materi.";
  }
  return "\n\nARAHAN NADA UNTUK PESAN TERAKHIR: pesan ini campuran pujian dan pertanyaan. Abaikan pujiannya dan JANGAN pakai MALU MANJA (tanpa \"ih\", \"hehe\", \"malu\"). Buka dengan \"Sama-sama.\" lalu jawab pertanyaannya dengan MENJELASKAN, atau BENTAK kalau pertanyaannya bukan tentang penelitian ini.";
}

// Jawaban Neko yang paling menentukan: pujian di pertanyaan bisa saja datang
// bersama pertanyaan materi ("makasih, terus apa itu VIF?"), dan jawabannya menjelaskan.
function detectTone(question = "", reply = "") {
  const q = String(question).toLowerCase();
  const r = String(reply).toLowerCase();
  if (BENTAK_MARKS.test(r)) return "bentak";
  if (MALU_MARKS.test(r)) return "malu";
  if (!r && BENTAK_MARKS.test(q)) return "bentak";
  if (!r && THANKS_OR_PRAISE.test(q)) return "malu";
  return "menjelaskan";
}

const SYSTEM_PROMPT = [
  readFileSync(join(ROOT, "knowledge/persona.md"), "utf8"),
  "=== MATERI PROYEK ===",
  readFileSync(join(ROOT, "knowledge/materi.md"), "utf8"),
].join("\n\n");

// Judul slide, supaya "slide ini" dalam pertanyaan pengunjung bisa dipahami.
const DECK = JSON.parse(readFileSync(join(ROOT, "public/slides/deck.json"), "utf8"));

function slideContext(n) {
  const slide = Number.isInteger(n) ? DECK[n - 1] : null;
  if (!slide) return "";
  return `\n\nKONTEKS SAAT INI: layar booth sedang menampilkan slide ${n} dari ${DECK.length}, berjudul "${slide.title}". Kalau pengunjung menyebut "slide ini", "ini", atau "yang di layar", maksudnya slide tersebut.`;
}

const MAX_TURNS = 8;
const MAX_CHARS = 1000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8",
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

/* Ubah teks tulisan menjadi teks ucapan, seperti presentator membacakan angka:
   "0,690" -> "0 koma 6 9 0" (nol koma enam sembilan nol), "58,7%" -> "58 koma 7 persen",
   "−0,026" -> "minus ...", "1,283 – 2,753" -> "... sampai ...", "X1.4" -> "X 1 titik 4",
   simbol statistik jadi kata, dan singkatan dieja per huruf. Teks di layar tidak berubah. */
const SPELLED = ["SEM", "UPN", "MSPD", "VIF", "DWLS", "ML", "SE", "CI", "VAF", "SI"];
const SYMBOLS = [
  [/R²/g, "R kuadrat"],
  [/β/g, " beta "],
  [/α/g, " alfa "],
  [/[→⇒]/g, " ke "],
  [/×/g, " kali "],
  [/≥/g, " lebih dari atau sama dengan "],
  [/≤/g, " kurang dari atau sama dengan "],
  [/</g, " kurang dari "],
  [/>/g, " lebih dari "],
  [/=/g, " sama dengan "],
];

function prepareSpeechText(text) {
  let t = text.replace(/[*_#`|~]/g, "");
  t = t.replace(/(\d)\s*[–-]\s*(?=\d)/g, "$1 sampai ");
  t = t.replace(/(^|[\s([;])[−–-](?=\d)/g, "$1minus ");
  for (const [pattern, word] of SYMBOLS) t = t.replace(pattern, word);
  t = t.replace(/(\d)\s*%/g, "$1 persen");
  t = t.replace(/\bX(\d)\.(\d)\b/g, "X $1 titik $2");
  t = t.replace(/\b([XHa])(\d)\b/g, "$1 $2");
  t = t.replace(/(\d+),(\d+)/g, (_, whole, frac) => `${whole} koma ${frac.split("").join(" ")}`);
  t = t.replace(new RegExp(`\\b(${SPELLED.join("|")})\\b`, "g"), (m) => m.split("").join(" "));
  t = t.replace(/\bColab\b/g, "Kolab");
  t = t.replace(/([,;:])(?=[^\s\d])/g, "$1 ");
  return t.replace(/\s+/g, " ").trim();
}

// Naskah presentasi diputar berulang di booth; audio yang sama tidak perlu diminta lagi.
const ttsCache = new Map();
const TTS_CACHE_MAX = 300;

function cacheAudio(key, audio) {
  ttsCache.set(key, audio);
  if (ttsCache.size > TTS_CACHE_MAX) ttsCache.delete(ttsCache.keys().next().value);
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
  // Neko punya satu suara tetap dari .env (paling dekat dengan contoh suara di
  // neko-suara: pria, nada dasar sekitar 110 Hz). Halaman tidak bisa menggantinya.
  const model = TTS_MODEL;
  const voice = TTS_VOICE;
  // Nada dari halaman; kalau tidak ada, ditebak dari teksnya. speed eksplisit menang.
  const toneIn = String(body?.tone || "").toLowerCase();
  const tone = TONE_SPEEDS[toneIn] ? toneIn : detectTone("", text);
  const asked = Number(body?.speed);
  const speed = Number.isFinite(asked) && asked >= 0.5 && asked <= 2 ? asked : TONE_SPEEDS[tone];

  try {
    const key = `${PIPER_URL ? "piper" : model}|${voice}|${tone}|${speed}|${text}`;
    let audio = ttsCache.get(key);
    if (!audio) {
      if (PIPER_URL) {
        let gone = false;
        res.on("close", () => { gone = true; });
        audio = await piperAudio(key, text, speed, body?.urgent === true, () => gone);
      } else {
        const parts = await Promise.all(chunkText(text, TTS_CHUNK_CHARS).map((chunk) => synthesize(chunk, model, voice, speed)));
        audio = Buffer.concat(parts);
      }
      cacheAudio(key, audio);
    }
    res.writeHead(200, {
      "Content-Type": PIPER_URL ? "audio/wav" : "audio/mpeg",
      "Content-Length": audio.length,
      "Cache-Control": "no-store",
      "X-Neko-Tone": tone,
      "X-Neko-Speed": String(speed),
      "X-Neko-Speed-Applied": String(Boolean(PIPER_URL) || TTS_SPEED_WORKS),
      "X-Neko-Voice": PIPER_URL ? "piper" : "edge",
    });
    res.end(audio);
  } catch (err) {
    if (res.destroyed) return;
    console.error("[neko] tts failed:", err.message);
    sendJson(res, 502, {
      error: PIPER_URL ? "Suara Piper tidak bisa dihubungi. Cek container piper." : "Layanan suara tidak bisa dihubungi. Cek 9router dan NEKO_TTS_MODEL.",
    });
  }
}

// Di CPU server, sintesis Piper yang berjalan bersamaan saling memperlambat (diukur: satu per satu
// sekitar 2 detik, enam sekaligus 18-23 detik dan bisa melewati batas waktu). Karena itu Piper
// mengerjakan satu kalimat sekali jalan. Kalimat yang sedang ditunggu (urgent) didahulukan dari
// persiapan slide berikutnya, dan permintaan yang sudah ditinggal halaman dilewati.
const piperQueue = [];
const piperJobs = new Map();
let piperBusy = false;

function enqueuePiper(job) {
  const at = job.urgent ? piperQueue.findIndex((j) => !j.urgent) : -1;
  if (at < 0) piperQueue.push(job);
  else piperQueue.splice(at, 0, job);
}

function piperAudio(key, text, speed, urgent, gone) {
  let job = piperJobs.get(key);
  if (job) {
    job.gone = () => false; // ada peminta lain yang masih menunggu
    if (urgent && !job.urgent && piperQueue.includes(job)) {
      piperQueue.splice(piperQueue.indexOf(job), 1);
      job.urgent = true;
      enqueuePiper(job);
    }
    return job.promise;
  }
  job = { urgent, gone };
  job.promise = new Promise((resolve, reject) => {
    job.run = () => withRetry(() => synthesizePiper(text, speed)).then(resolve, reject);
    job.cancel = () => reject(new Error("ditinggal halaman"));
  }).finally(() => piperJobs.delete(key));
  piperJobs.set(key, job);
  enqueuePiper(job);
  pumpPiper();
  return job.promise;
}

async function pumpPiper() {
  if (piperBusy) return;
  piperBusy = true;
  while (piperQueue.length) {
    const job = piperQueue.shift();
    if (job.gone()) job.cancel();
    else await job.run();
  }
  piperBusy = false;
}

async function synthesizePiper(text, speed) {
  const upstream = await fetch(`${PIPER_URL}/synthesize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, length_scale: 1 / speed }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!upstream.ok) throw new Error(`piper ${upstream.status}: ${(await upstream.text().catch(() => "")).slice(0, 120)}`);
  const audio = Buffer.from(await upstream.arrayBuffer());
  if (!audio.length) throw new Error("audio kosong");
  return audio;
}

// 9router menolak (502) input Edge TTS di atas sekitar 200 karakter, jadi teks
// dipecah per kalimat lalu MP3 tiap potongan disambung. Format MP3 Edge TTS
// sama untuk semua potongan, jadi hasil sambungan bisa diputar sebagai satu file.
function chunkText(text, max) {
  const pieces = [];
  for (const sentence of text.match(/[^.!?]+[.!?]*\s*/g) || [text]) {
    if (sentence.length <= max) {
      pieces.push(sentence);
      continue;
    }
    let current = "";
    for (const word of sentence.split(/(?<=[,;:]?\s)/)) {
      if (current && (current + word).length > max) {
        pieces.push(current);
        current = "";
      }
      current += word;
    }
    if (current) pieces.push(current);
  }

  const chunks = [];
  let current = "";
  for (const piece of pieces) {
    if (current && (current + piece).length > max) {
      chunks.push(current.trim());
      current = "";
    }
    current += piece;
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

// Layanan suara sesekali gagal untuk satu kalimat (9router: 502). Coba sekali lagi sebelum
// menyerah, karena kalimat yang gagal tidak boleh dibacakan dengan suara lain.
async function withRetry(task) {
  try {
    return await task();
  } catch (err) {
    if (err.name === "TimeoutError") throw err;
    await new Promise((r) => setTimeout(r, 400));
    return task();
  }
}

function synthesize(input, model, voice, speed = TTS_SPEED) {
  return withRetry(() => synthesizeOnce(input, model, voice, speed));
}

async function synthesizeOnce(input, model, voice, speed) {
  const upstream = await fetch(`${TTS_BASE}/audio/speech`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(TTS_KEY ? { Authorization: `Bearer ${TTS_KEY}` } : {}),
    },
    body: JSON.stringify({
      model,
      input,
      ...(voice ? { voice } : {}),
      response_format: "mp3",
      speed: Number.isFinite(speed) ? speed : 1, // diteruskan, walau 9router saat ini mengabaikannya
    }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => "");
    throw new Error(`upstream ${upstream.status} (${input.length} karakter): ${errText.slice(0, 120)}`);
  }
  const audio = Buffer.from(await upstream.arrayBuffer());
  if (!audio.length) throw new Error("audio kosong");
  return audio;
}

async function handleChat(req, res) {
  if (!MODEL) {
    return sendJson(res, 503, { error: "Server belum diatur: isi NEKO_MODEL di file .env." });
  }
  let messages;
  let context = "";
  try {
    const body = JSON.parse(await readBody(req));
    messages = cleanMessages(body.messages);
    context = slideContext(body.slide) + (messages ? toneHint(messages[messages.length - 1].content) : "");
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
        messages: [{ role: "system", content: SYSTEM_PROMPT + context }, ...messages],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    const text = await upstream.text();
    if (!upstream.ok) {
      console.error(`[neko] upstream ${upstream.status}: ${text.slice(0, 300)}`);
      return sendJson(res, 502, { error: "Neko tidak bisa menghubungi layanan jawabannya. Cek 9router." });
    }
    const question = messages[messages.length - 1].content;
    const reply = cleanReply(JSON.parse(text)?.choices?.[0]?.message?.content || "", question);
    if (!reply) return sendJson(res, 502, { error: "Jawaban kosong dari layanan. Coba tanya lagi." });
    sendJson(res, 200, { reply, tone: detectTone(question, reply) });
  } catch (err) {
    console.error("[neko] request failed:", err.message);
    const timeout = err.name === "TimeoutError";
    sendJson(res, 504, {
      error: timeout ? "Neko terlalu lama berpikir. Coba tanya lagi." : "9router tidak bisa dihubungi. Pastikan sudah berjalan.",
    });
  }
}

// Cloudflare menyimpan .js, .css, dan gambar sampai 4 jam, jadi setelah deploy pengunjung masih
// mendapat versi lama. Setiap deploy (restart) memberi nomor versi baru di alamat file itu:
// alamat bernomor boleh disimpan lama, file tanpa nomor selalu dicek ulang.
const ASSET_VERSION = Date.now().toString(36);

async function serveStatic(req, res) {
  let path;
  let versioned = false;
  try {
    const url = new URL(req.url, "http://x");
    path = decodeURIComponent(url.pathname);
    versioned = url.searchParams.has("v");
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
    let body = await readFile(file);
    if (file === join(PUBLIC_DIR, "index.html")) {
      body = body.toString().replace(/(href|src)="((?:app\.js|styles\.css|slides\/[^"]+\.webp))"/g, `$1="$2?v=${ASSET_VERSION}"`);
    }
    res.writeHead(200, {
      "Content-Type": MIME[extname(file)] || "application/octet-stream",
      "Cache-Control": versioned ? "public, max-age=31536000, immutable" : "no-cache",
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Tidak ditemukan");
  }
}

createServer((req, res) => {
  if (req.url === "/api/chat" && req.method === "POST") return handleChat(req, res);
  if (req.url === "/api/tts" && req.method === "POST") return handleTts(req, res);
  if (req.url === "/api/health") return sendJson(res, 200, { ok: true, configured: Boolean(MODEL), ttsConfigured: Boolean(TTS_MODEL) });
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res);
  res.writeHead(405).end();
}).listen(PORT, () => {
  console.log(`Neko siap di http://localhost:${PORT}`);
  console.log(`Layanan jawaban: ${API_BASE} | model: ${MODEL || "(belum diisi)"}`);
  console.log(PIPER_URL ? `Suara: Piper di ${PIPER_URL}` : `Suara neural: ${TTS_BASE} | model/suara: ${TTS_MODEL || "(belum diisi)"}`);
});
