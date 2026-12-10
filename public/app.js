const $ = (id) => document.getElementById(id);
const neko = $("neko");
const nekoText = $("nekoText");
const visitorText = $("visitorText");
const statusEl = $("status");
const talkBtn = $("talkBtn");
const askForm = $("askForm");
const askInput = $("askInput");
const sendBtn = askForm.querySelector(".send");
const chips = document.querySelectorAll(".chip");
const soundBtn = $("soundBtn");
const aboutBtn = $("aboutBtn");
const aboutDialog = $("aboutDialog");

const IDLE_STATUS = "Tekan tombol di bawah, lalu bicara.";
const history = [];
let state = "idle";
let soundOn = true;
let recognition = null;
let heard = "";

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const canSpeak = "speechSynthesis" in window;

function setStatus(text, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("is-error", isError);
}

function setState(next) {
  state = next;
  neko.classList.toggle("is-listening", next === "listening");
  neko.classList.toggle("is-thinking", next === "thinking");
  neko.classList.toggle("is-speaking", next === "speaking");
  talkBtn.classList.toggle("is-listening", next === "listening");

  const busy = next === "thinking";
  sendBtn.disabled = busy;
  askInput.disabled = busy;
  chips.forEach((c) => (c.disabled = busy));

  if (!Recognition) {
    talkBtn.disabled = next !== "speaking";
    talkBtn.textContent = next === "speaking" ? "Hentikan suara" : "Mikrofon tidak didukung";
    return;
  }
  talkBtn.disabled = busy;
  talkBtn.textContent = {
    idle: "Tekan untuk bicara",
    listening: "Selesai bicara",
    thinking: "Neko sedang berpikir",
    speaking: "Hentikan suara",
  }[next];
}

function showVisitor(text) {
  visitorText.textContent = text;
  visitorText.hidden = !text;
}

/* Suara — utama: neural TTS lewat server (/api/tts -> 9router).
   Kalau server belum diatur / gagal, jatuh kembali ke suara browser. */
let voice = null;
let audioEl = null;
let ttsVoice = localStorage.getItem("nekoTtsVoice") || "";
const voiceSelect = $("voiceSelect");

const RECOMMENDED_VOICES = [
  { id: "edge-tts/id-ID-ArdiNeural", label: "Ardi — pria, Indonesia" },
  { id: "edge-tts/id-ID-GadisNeural", label: "Gadis — wanita, Indonesia" },
  { id: "edge-tts/id-ID-AnjaniNeural", label: "Anjani — wanita, Indonesia" },
  { id: "edge-tts/id-ID-BudiNeural", label: "Budi — pria, Indonesia" },
];

function pickVoice() {
  const voices = speechSynthesis.getVoices();
  voice = voices.find((v) => v.lang === "id-ID" && /google/i.test(v.name))
    || voices.find((v) => v.lang === "id-ID")
    || voices.find((v) => v.lang.startsWith("id"))
    || null;
}
if (canSpeak) {
  pickVoice();
  speechSynthesis.addEventListener("voiceschanged", pickVoice);
}

async function loadVoices() {
  if (!voiceSelect) return;
  let list = RECOMMENDED_VOICES;
  try {
    const res = await fetch("/api/voices");
    const data = await res.json().catch(() => ({}));
    if (Array.isArray(data.voices) && data.voices.length) {
      list = data.voices
        .map((v) => ({ id: v.id || v.voice_id || v.name, label: v.label || v.name || v.id }))
        .filter((v) => v.id);
    }
  } catch { /* pakai daftar rekomendasi */ }
  voiceSelect.innerHTML = "";
  for (const v of list) {
    const opt = document.createElement("option");
    opt.value = v.id;
    opt.textContent = v.label;
    voiceSelect.appendChild(opt);
  }
  voiceSelect.value = ttsVoice || list[0]?.id || "";
  if (voiceSelect.value) ttsVoice = voiceSelect.value;
  voiceSelect.addEventListener("change", () => {
    ttsVoice = voiceSelect.value;
    localStorage.setItem("nekoTtsVoice", ttsVoice);
  });
}
loadVoices();

function toSpeech(text) {
  return text.replace(/[*_#`>|~]/g, "").replace(/\s+/g, " ").trim();
}

// Nada per emosi (patch nada v4): sama seperti di server.js.
// Malu: pelan + pitch agak rendah. Menjelaskan: normal.
// Bentak: cepat + pitch lebih tinggi.
// Untuk suara neural, speed dikirim ke /api/tts; untuk fallback browser,
// rate/pitch di bawah yang dipakai.
const TONE_VOICE = {
  malu: { rate: 0.85, pitch: 0.9 },
  menjelaskan: { rate: 1, pitch: 1 },
  bentak: { rate: 1.3, pitch: 1.3 },
};

function detectToneClient(question = "", reply = "") {
  const text = `${question} ${reply}`.toLowerCase();
  if (/woi|diam!|apa-apaan|bukan materi|tanya yang nyambung|jangan ngaco/.test(text)) return "bentak";
  if (/makasih|terima kasih|terimakasih|hebat|bagus banget|keren|kamu lucu|ih\.\.\.|makasih yaa|jadi malu|jangan gitu dong/.test(text)) return "malu";
  return "menjelaskan";
}

function stopAudio() {
  if (audioEl) {
    audioEl.pause();
    audioEl.src = "";
    audioEl = null;
  }
}

// Fallback: suara browser, dibacakan kalimat demi kalimat (bukan sekaligus),
// supaya ada jeda dan Chrome tidak memotong ucapan panjang.
function speakBrowser(text, tone = "menjelaskan") {
  if (!canSpeak) {
    setState("idle");
    setStatus(IDLE_STATUS);
    return;
  }
  const parts = toSpeech(text).match(/[^.!?]+[.!?]*/g) || [text];
  setState("speaking");
  setStatus("Neko sedang menjawab. Tekan tombol untuk menghentikan suara.");
  let i = 0;
  const next = () => {
    if (state !== "speaking" || i >= parts.length) {
      if (state === "speaking") {
        setState("idle");
        setStatus(IDLE_STATUS);
      }
      return;
    }
    const u = new SpeechSynthesisUtterance(parts[i].trim());
    i += 1;
    u.lang = "id-ID";
    if (voice) u.voice = voice;
    const tv = TONE_VOICE[tone] || TONE_VOICE.menjelaskan;
    u.rate = tv.rate;
    u.pitch = tv.pitch;
    u.onend = () => setTimeout(next, 180); // jeda antar kalimat
    u.onerror = (e) => {
      if (e.error === "interrupted" || e.error === "canceled") return;
      setState("idle");
      setStatus("Suara tidak bisa diputar, tapi jawabannya ada di gelembung.", true);
    };
    speechSynthesis.speak(u);
  };
  next();
}

async function speak(text, tone = "menjelaskan") {
  if (!soundOn) {
    setState("idle");
    setStatus(IDLE_STATUS);
    return;
  }
  const clean = toSpeech(text);
  if (!clean) {
    setState("idle");
    setStatus(IDLE_STATUS);
    return;
  }
  // Coba suara neural dulu, dengan nada yang terdeteksi server.
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: clean, model: ttsVoice || undefined, tone }),
    });
    if (!res.ok) throw new Error("tts unavailable");
    const blob = await res.blob();
    if (!blob.size) throw new Error("tts empty");
    stopAudio();
    if (canSpeak) speechSynthesis.cancel();
    audioEl = new Audio(URL.createObjectURL(blob));
    setState("speaking");
    setStatus("Neko sedang menjawab. Tekan tombol untuk menghentikan suara.");
    audioEl.onended = () => {
      if (state === "speaking") {
        setState("idle");
        setStatus(IDLE_STATUS);
      }
    };
    audioEl.onerror = () => speakBrowser(text, tone);
    await audioEl.play();
    return;
  } catch {
    // Jatuh ke suara browser — jangan diam.
  }
  speakBrowser(text, tone);
}

function stopSpeaking() {
  stopAudio();
  if (canSpeak) speechSynthesis.cancel();
  setState("idle");
  setStatus(IDLE_STATUS);
}

/* Tanya ke server */
async function ask(question) {
  const q = question.trim();
  if (!q || state === "thinking") return;
  stopAudio();
  if (canSpeak) speechSynthesis.cancel();

  showVisitor(q);
  history.push({ role: "user", content: q });
  setState("thinking");
  setStatus("Sebentar, Neko sedang mengecek materinya.");
  nekoText.classList.add("is-thinking");
  nekoText.textContent = "Hmm, sebentar ya...";

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-8) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.reply) throw new Error(data.error || "Neko tidak bisa menjawab sekarang.");

    history.push({ role: "assistant", content: data.reply });
    nekoText.classList.remove("is-thinking");
    nekoText.textContent = data.reply;
    const tone = data.tone || detectToneClient(q, data.reply);
    speak(data.reply, tone);
  } catch (err) {
    history.pop();
    nekoText.classList.remove("is-thinking");
    nekoText.textContent = "Maaf, saya belum bisa menjawab. Coba tanya sekali lagi ya.";
    setState("idle");
    const offline = err instanceof TypeError;
    setStatus(`Gagal: ${offline ? "server Neko tidak bisa dihubungi." : err.message}`, true);
  }
}

/* Mikrofon */
function startListening() {
  stopAudio();
  if (canSpeak) speechSynthesis.cancel();
  heard = "";
  recognition = new Recognition();
  recognition.lang = "id-ID";
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (e) => {
    heard = Array.from(e.results).map((r) => r[0].transcript).join(" ");
    showVisitor(heard);
  };
  recognition.onerror = (e) => {
    const messages = {
      "not-allowed": "Izin mikrofon ditolak. Izinkan mikrofon di browser, atau ketik pertanyaan.",
      "service-not-allowed": "Izin mikrofon ditolak. Izinkan mikrofon di browser, atau ketik pertanyaan.",
      "audio-capture": "Mikrofon tidak ditemukan. Cek kabel atau ketik pertanyaan.",
      network: "Pengenal suara butuh internet. Cek koneksi, atau ketik pertanyaan.",
    };
    if (e.error === "no-speech" || e.error === "aborted") return;
    heard = "";
    setStatus(messages[e.error] || "Mikrofon bermasalah. Coba lagi atau ketik pertanyaan.", true);
  };
  recognition.onend = () => {
    recognition = null;
    if (state !== "listening") return;
    setState("idle");
    if (heard.trim()) {
      ask(heard);
    } else if (!statusEl.classList.contains("is-error")) {
      setStatus("Saya belum menangkap suaranya. Coba lagi lebih dekat ke mikrofon.", true);
    }
  };

  setState("listening");
  setStatus("Saya mendengarkan. Silakan bicara, lalu tekan Selesai bicara.");
  showVisitor("");
  try {
    recognition.start();
  } catch {
    setState("idle");
    setStatus("Mikrofon belum siap. Coba tekan lagi.", true);
  }
}

talkBtn.addEventListener("click", () => {
  if (state === "listening") {
    recognition?.stop();
  } else if (state === "speaking") {
    stopSpeaking();
  } else if (state === "idle" && Recognition) {
    startListening();
  }
});

askForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = askInput.value;
  if (!q.trim()) {
    setStatus("Tulis pertanyaannya dulu, ya.", true);
    askInput.focus();
    return;
  }
  askInput.value = "";
  ask(q);
});

chips.forEach((chip) => chip.addEventListener("click", () => ask(chip.textContent)));

soundBtn.addEventListener("click", () => {
  soundOn = !soundOn;
  soundBtn.setAttribute("aria-pressed", String(soundOn));
  soundBtn.textContent = soundOn ? "Suara: aktif" : "Suara: mati";
  if (!soundOn && state === "speaking") stopSpeaking();
});

aboutBtn.addEventListener("click", () => aboutDialog.showModal());
aboutDialog.addEventListener("click", (e) => {
  if (e.target === aboutDialog) aboutDialog.close();
});
aboutDialog.addEventListener("close", () => aboutBtn.focus());

if (!canSpeak) {
  soundBtn.hidden = true;
}

setState("idle");
if (!Recognition) {
  setStatus("Browser ini belum mendukung mikrofon. Ketik pertanyaan di bawah, atau buka di Chrome.");
}
