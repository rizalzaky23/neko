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
    sendJson(res, 200, { reply });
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
  if (req.url === "/api/health") return sendJson(res, 200, { ok: true, configured: Boolean(MODEL) });
  if (req.method === "GET" || req.method === "HEAD") return serveStatic(req, res);
  res.writeHead(405).end();
}).listen(PORT, () => {
  console.log(`Neko siap di http://localhost:${PORT}`);
  console.log(`Layanan jawaban: ${API_BASE} | model: ${MODEL || "(belum diisi)"}`);
});
