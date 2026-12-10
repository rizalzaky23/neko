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

/* Suara */
let voice = null;
function pickVoice() {
  const voices = speechSynthesis.getVoices();
  voice = voices.find((v) => v.lang === "id-ID") || voices.find((v) => v.lang.startsWith("id")) || null;
}
if (canSpeak) {
  pickVoice();
  speechSynthesis.addEventListener("voiceschanged", pickVoice);
}

function toSpeech(text) {
  return text.replace(/[*_#`>|~]/g, "").replace(/\s+/g, " ").trim();
}

function speak(text) {
  if (!soundOn || !canSpeak) {
    setState("idle");
    setStatus(IDLE_STATUS);
    return;
  }
  speechSynthesis.cancel();
  // Chrome memotong ucapan panjang, jadi dibacakan per kalimat.
  const parts = toSpeech(text).match(/[^.!?]+[.!?]*/g) || [text];
  setState("speaking");
  setStatus("Neko sedang menjawab. Tekan tombol untuk menghentikan suara.");
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part.trim());
    u.lang = "id-ID";
    if (voice) u.voice = voice;
    u.rate = 0.95;
    u.pitch = 0.95;
    if (i === parts.length - 1) {
      u.onend = () => {
        if (state === "speaking") {
          setState("idle");
          setStatus(IDLE_STATUS);
        }
      };
    }
    u.onerror = (e) => {
      if (e.error === "interrupted" || e.error === "canceled") return;
      setState("idle");
      setStatus("Suara tidak bisa diputar, tapi jawabannya ada di gelembung.", true);
    };
    speechSynthesis.speak(u);
  });
}

function stopSpeaking() {
  if (canSpeak) speechSynthesis.cancel();
  setState("idle");
  setStatus(IDLE_STATUS);
}

/* Tanya ke server */
async function ask(question) {
  const q = question.trim();
  if (!q || state === "thinking") return;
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
