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

/* Suara: utama suara neural lewat server (/api/tts ke 9router).
   Kalau server belum diatur atau gagal, jatuh kembali ke suara browser. */
let voice = null;
let audioEl = null;
let audioUrl = "";
// Naik setiap kali ucapan dimulai atau dihentikan; ucapan lama yang
// datang terlambat diabaikan supaya dua suara tidak tumpang tindih.
let speechId = 0;
let ttsVoice = localStorage.getItem("nekoTtsVoice") || "";
const voiceSelect = $("voiceSelect");

// Dipakai kalau /api/voices tidak bisa dihubungi. Hanya dua suara id-ID
// Edge TTS yang tersedia di 9router saat diuji.
const RECOMMENDED_VOICES = [
  { id: "edge-tts/id-ID-ArdiNeural", label: "Ardi (pria)" },
  { id: "edge-tts/id-ID-GadisNeural", label: "Gadis (wanita)" },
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
      list = data.voices.filter((v) => v && v.id).map((v) => ({ id: v.id, label: v.label || v.id }));
    }
    if (!ttsVoice && data.default) ttsVoice = data.default;
  } catch { /* pakai daftar rekomendasi */ }
  voiceSelect.innerHTML = "";
  for (const v of list) {
    const opt = document.createElement("option");
    opt.value = v.id;
    opt.textContent = v.label;
    voiceSelect.appendChild(opt);
  }
  // Pilihan lama di localStorage bisa sudah tidak ada di daftar.
  voiceSelect.value = list.some((v) => v.id === ttsVoice) ? ttsVoice : list[0]?.id || "";
  ttsVoice = voiceSelect.value;
  voiceSelect.addEventListener("change", () => {
    ttsVoice = voiceSelect.value;
    localStorage.setItem("nekoTtsVoice", ttsVoice);
  });
}
loadVoices();

function toSpeech(text) {
  return text.replace(/[*_#`>|~]/g, "").replace(/\s+/g, " ").trim();
}

function stopAudio() {
  if (audioEl) {
    // Lepas handler dulu: mengosongkan src memicu "error", dan tanpa ini
    // tombol Hentikan suara malah memulai suara browser.
    audioEl.onended = null;
    audioEl.onerror = null;
    audioEl.pause();
    audioEl.removeAttribute("src");
    audioEl = null;
  }
  if (audioUrl) {
    URL.revokeObjectURL(audioUrl);
    audioUrl = "";
  }
}

function stopAllSpeech() {
  speechId += 1;
  stopAudio();
  if (canSpeak) speechSynthesis.cancel();
}

function finishSpeaking(id) {
  if (id !== speechId || state !== "speaking") return;
  stopAudio();
  setState("idle");
  setStatus(IDLE_STATUS);
}

// Fallback: suara browser, dibacakan kalimat demi kalimat (bukan sekaligus),
// supaya ada jeda dan Chrome tidak memotong ucapan panjang.
function speakBrowser(text, id) {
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
    if (id !== speechId) return;
    if (i >= parts.length) return finishSpeaking(id);
    const u = new SpeechSynthesisUtterance(parts[i].trim());
    i += 1;
    u.lang = "id-ID";
    if (voice) u.voice = voice;
    u.rate = 1;
    u.pitch = 1;
    u.onend = () => setTimeout(next, 180); // jeda antar kalimat
    u.onerror = (e) => {
      if (id !== speechId || e.error === "interrupted" || e.error === "canceled") return;
      setState("idle");
      setStatus("Suara tidak bisa diputar, tapi jawabannya ada di gelembung.", true);
    };
    speechSynthesis.speak(u);
  };
  next();
}

async function speak(text) {
  stopAllSpeech();
  const id = speechId;
  const clean = toSpeech(text);
  if (!soundOn || !clean) {
    setState("idle");
    setStatus(IDLE_STATUS);
    return;
  }
  setStatus("Neko bersiap menjawab dengan suara.");
  try {
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: clean, model: ttsVoice || undefined }),
    });
    if (!res.ok) throw new Error("tts unavailable");
    const blob = await res.blob();
    if (!blob.size) throw new Error("tts empty");
    if (id !== speechId) return;
    audioUrl = URL.createObjectURL(blob);
    audioEl = new Audio(audioUrl);
    audioEl.onended = () => finishSpeaking(id);
    audioEl.onerror = () => {
      if (id !== speechId) return;
      stopAudio();
      speakBrowser(text, id);
    };
    setState("speaking");
    setStatus("Neko sedang menjawab. Tekan tombol untuk menghentikan suara.");
    await audioEl.play();
    return;
  } catch {
    if (id !== speechId) return;
    stopAudio();
  }
  speakBrowser(text, id);
}

function stopSpeaking() {
  stopAllSpeech();
  setState("idle");
  setStatus(IDLE_STATUS);
}

/* Tanya ke server */
async function ask(question) {
  const q = question.trim();
  if (!q || state === "thinking") return;
  stopAllSpeech();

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
    speak(data.reply);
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
  stopAllSpeech();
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
