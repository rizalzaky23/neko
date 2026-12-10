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
const voiceSelect = $("voiceSelect");
const stage = $("stage");
const slideImg = $("slideImg");
const slideCount = $("slideCount");
const deckBar = $("deckBar");
const prevBtn = $("prevBtn");
const nextBtn = $("nextBtn");
const playBtn = $("playBtn");
const loopBtn = $("loopBtn");
const fullBtn = $("fullBtn");

/* Tempo presentasi. 9router mengabaikan rate, pitch, dan SSML untuk Edge TTS,
   jadi tempo diatur di sini: kecepatan putar (nada tetap) dan jeda yang
   dibuat sendiri antar kalimat dan antar slide. */
const TEMPO = {
  rate: 0.95, // 1 = kecepatan asli Edge TTS; sedikit diperlambat agar terdengar tenang
  sentenceGap: 450, // jeda napas antar kalimat (ms)
  questionGap: 900, // jeda setelah pertanyaan retoris, memberi waktu pendengar berpikir
  slideLead: 800, // diam sejenak setelah slide berganti, agar penonton melihat slidenya dulu
  slideGap: 1400, // jeda di akhir slide sebelum pindah
  readMsPerWord: 380, // lama teks tampil per kata saat suara dimatikan
  autoResume: 15000, // presentasi lanjut sendiri bila tidak ada pertanyaan lagi
};

/* Nada dari persona.md, dikalikan dengan TEMPO.rate.
   rate: kecepatan; pitch: tinggi nada. Suara neural tidak punya pengatur nada,
   jadi untuk pitch selain 1 kecepatan putar dibiarkan ikut menggeser nada
   (bentak 1,3 = lebih cepat dan lebih tinggi, malu 0,85 = lebih pelan dan lebih rendah).
   gap: jeda antar kalimat; malu terputus-putus, bentak beruntun. */
const TONE_VOICE = {
  malu: { rate: 0.85, pitch: 0.9, gap: 750 },
  menjelaskan: { rate: 1, pitch: 1, gap: null },
  bentak: { rate: 1.3, pitch: 1.3, gap: 120 },
};

// Cadangan bila server tidak mengirim tone. Sama dengan detectTone di server.js.
function detectToneClient(question = "", reply = "") {
  const q = String(question).toLowerCase();
  const r = String(reply).toLowerCase();
  const bentak = /\bwoi\b|apa-apaan|bukan materi|tanya yang nyambung|\bdiam!/;
  const malu = /\bih\.\.\.|jadi malu|makasih yaa|jangan gitu dong|\bhehe\b/;
  const praise = /makasih|terima ?kasih|kamu (hebat|lucu|keren|pintar|imut)|penjelasan\w* (bagus|keren|jelas)/;
  if (bentak.test(r)) return "bentak";
  if (malu.test(r)) return "malu";
  if (!r && bentak.test(q)) return "bentak";
  if (!r && praise.test(q)) return "malu";
  return "menjelaskan";
}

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
    presenting: "Tekan untuk bertanya",
    listening: "Selesai bicara",
    thinking: "Neko sedang berpikir",
    speaking: "Hentikan suara",
  }[next];
}

function showVisitor(text) {
  visitorText.textContent = text;
  visitorText.hidden = !text;
}

function caption(text) {
  nekoText.classList.remove("is-thinking");
  nekoText.textContent = text;
}

/* Pilihan suara */
let browserVoice = null;
let ttsVoice = localStorage.getItem("nekoTtsVoice") || "";

// Dipakai kalau /api/voices tidak bisa dihubungi. Hanya dua suara id-ID
// Edge TTS yang tersedia di 9router saat diuji.
const RECOMMENDED_VOICES = [
  { id: "edge-tts/id-ID-ArdiNeural", label: "Ardi (pria)" },
  { id: "edge-tts/id-ID-GadisNeural", label: "Gadis (wanita)" },
];

function pickBrowserVoice() {
  const voices = speechSynthesis.getVoices();
  browserVoice = voices.find((v) => v.lang === "id-ID" && /google/i.test(v.name))
    || voices.find((v) => v.lang === "id-ID")
    || voices.find((v) => v.lang.startsWith("id"))
    || null;
}
if (canSpeak) {
  pickBrowserVoice();
  speechSynthesis.addEventListener("voiceschanged", pickBrowserVoice);
}

async function loadVoices() {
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

/* Mesin suara: membacakan kalimat satu per satu dengan jeda dari TEMPO.
   Suara neural dari /api/tts; kalau gagal, kalimat itu dibacakan suara browser. */
let runId = 0; // naik setiap kali ucapan dihentikan atau diganti; ucapan lama lalu berhenti sendiri
let audioEl = null;
let audioUrl = "";
let finishCurrent = null;
const blobCache = new Map();

// Hasil: { blob, speedApplied } atau null. speedApplied true berarti server TTS
// sudah memakai kecepatan nada, jadi halaman tidak boleh mempercepat lagi.
function ttsBlob(text, tone = "menjelaskan") {
  const key = `${ttsVoice}|${tone}|${text}`;
  if (!blobCache.has(key)) {
    const request = fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, model: ttsVoice || undefined, tone }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob.size) return null;
        return { blob, speedApplied: res.headers.get("X-Neko-Speed-Applied") === "true" };
      })
      .catch(() => null);
    request.then((audio) => {
      if (!audio) blobCache.delete(key);
    });
    blobCache.set(key, request);
    if (blobCache.size > 150) blobCache.delete(blobCache.keys().next().value);
  }
  return blobCache.get(key);
}

function releaseAudio() {
  if (audioEl) {
    // Lepas handler dulu: mengosongkan src memicu "error".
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

function stopVoice() {
  runId += 1;
  const pending = finishCurrent;
  finishCurrent = null;
  releaseAudio();
  if (canSpeak) speechSynthesis.cancel();
  neko.classList.remove("is-speaking");
  pending?.(false);
}

function playBlob({ blob, speedApplied }, tone) {
  const tv = TONE_VOICE[tone] || TONE_VOICE.menjelaskan;
  return new Promise((resolve) => {
    finishCurrent = resolve;
    audioUrl = URL.createObjectURL(blob);
    audioEl = new Audio(audioUrl);
    audioEl.preservesPitch = tv.pitch === 1;
    audioEl.playbackRate = TEMPO.rate * (speedApplied ? 1 : tv.rate);
    audioEl.onended = () => resolve(true);
    audioEl.onerror = () => resolve(false);
    audioEl.play().catch(() => resolve(false));
  });
}

function playBrowser(text, tone) {
  const tv = TONE_VOICE[tone] || TONE_VOICE.menjelaskan;
  return new Promise((resolve) => {
    if (!canSpeak) return resolve(false);
    finishCurrent = resolve;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "id-ID";
    if (browserVoice) u.voice = browserVoice;
    u.rate = TEMPO.rate * tv.rate;
    u.pitch = tv.pitch;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    speechSynthesis.speak(u);
  });
}

function wait(ms, id) {
  return new Promise((resolve) => setTimeout(() => resolve(id === runId), ms));
}

function readingTime(text) {
  return Math.max(1500, text.split(/\s+/).length * TEMPO.readMsPerWord);
}

function gapAfter(line, tone) {
  const toneGap = TONE_VOICE[tone]?.gap;
  if (toneGap != null) return toneGap;
  return line.trim().endsWith("?") ? TEMPO.questionGap : TEMPO.sentenceGap;
}

function sentencesOf(text) {
  // Potong hanya di tanda baca yang diikuti spasi, supaya "5.000" atau "0,716" tidak terbelah.
  return text.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).filter(Boolean);
}

// Hasil: true bila selesai, false bila dihentikan atau diganti ucapan lain.
async function say(lines, { onLine, lead = 0, readWhenMuted = false, tone = "menjelaskan" } = {}) {
  stopVoice();
  const id = runId;
  if (soundOn) lines.forEach((line) => ttsBlob(line, tone)); // minta semua kalimat sekaligus agar tidak ada jeda menunggu
  if (lead && !(await wait(lead, id))) return false;

  for (let i = 0; i < lines.length; i += 1) {
    if (id !== runId) return false;
    const line = lines[i];
    onLine?.(i);
    if (soundOn) {
      const audio = await ttsBlob(line, tone);
      if (id !== runId) return false;
      neko.classList.add("is-speaking");
      let ok = audio ? await playBlob(audio, tone) : false;
      if (id !== runId) return false;
      releaseAudio();
      if (!ok) ok = await playBrowser(line, tone);
      if (id !== runId) return false;
      finishCurrent = null;
      neko.classList.remove("is-speaking");
      if (!ok && !(await wait(readingTime(line), id))) return false;
    } else if (readWhenMuted && !(await wait(readingTime(line), id))) {
      return false;
    }
    if (i < lines.length - 1 && !(await wait(gapAfter(line, tone), id))) return false;
  }
  return id === runId;
}

/* Presentasi */
const deck = { slides: [], index: 0, line: 0, playing: false, loop: true, finished: false, resumeAfterAnswer: false };
let autoResumeTimer = null;

async function loadDeck() {
  try {
    const res = await fetch("slides/deck.json");
    if (!res.ok) throw new Error();
    deck.slides = await res.json();
    showSlide(0);
  } catch {
    deckBar.hidden = true;
    setStatus("Slide presentasi tidak bisa dimuat. Tanya-jawab tetap bisa dipakai.", true);
  }
}

function showSlide(i) {
  deck.index = i;
  const slide = deck.slides[i];
  slideImg.src = `slides/${slide.file}`;
  slideImg.alt = `Slide ${i + 1}: ${slide.title}`;
  slideCount.textContent = `Slide ${i + 1} / ${deck.slides.length}`;
  prevBtn.disabled = i === 0;
  nextBtn.disabled = i === deck.slides.length - 1;
  const next = deck.slides[i + 1];
  if (next) new Image().src = `slides/${next.file}`;
  updateDeckUi();
}

function updateDeckUi() {
  const fresh = deck.finished || (deck.index === 0 && deck.line === 0);
  playBtn.textContent = deck.playing ? "Jeda" : fresh ? "Mulai presentasi" : "Lanjutkan presentasi";
  playBtn.classList.toggle("is-playing", deck.playing);
}

function clearAutoResume() {
  clearTimeout(autoResumeTimer);
  autoResumeTimer = null;
}

async function runDeck() {
  if (!deck.slides.length) return;
  clearAutoResume();
  if (deck.finished) {
    deck.finished = false;
    deck.index = 0;
    deck.line = 0;
  }
  deck.playing = true;
  deck.resumeAfterAnswer = false;
  setState("presenting");
  showVisitor("");

  while (deck.playing) {
    const slide = deck.slides[deck.index];
    showSlide(deck.index);
    setStatus(`Neko mempresentasikan slide ${deck.index + 1}. Tekan tombol untuk bertanya.`);
    const upcoming = deck.slides[deck.index + 1];
    if (soundOn && upcoming) upcoming.narration.forEach((line) => ttsBlob(line));

    const from = deck.line;
    const done = await say(slide.narration.slice(from), {
      lead: from === 0 ? TEMPO.slideLead : 0,
      readWhenMuted: true,
      onLine: (i) => {
        deck.line = from + i;
        caption(slide.narration[from + i]);
      },
    });
    if (!done || !deck.playing) return;
    if (!(await wait(TEMPO.slideGap, runId)) || !deck.playing) return;

    deck.line = 0;
    if (deck.index < deck.slides.length - 1) {
      deck.index += 1;
    } else if (deck.loop) {
      deck.index = 0;
    } else {
      deck.playing = false;
      deck.finished = true;
      updateDeckUi();
      setState("idle");
      setStatus("Presentasi selesai. Silakan bertanya, atau tekan Mulai presentasi untuk mengulang.");
      return;
    }
  }
}

function pauseDeck() {
  deck.playing = false;
  stopVoice();
  updateDeckUi();
  if (state === "presenting") {
    setState("idle");
    setStatus(`Presentasi dijeda di slide ${deck.index + 1}.`);
  }
}

function goToSlide(i) {
  if (!deck.slides.length || i < 0 || i >= deck.slides.length) return;
  clearAutoResume();
  const wasPlaying = deck.playing;
  if (state === "speaking" || wasPlaying) stopVoice();
  if (state === "speaking") setState("idle");
  deck.finished = false;
  deck.line = 0;
  showSlide(i);
  if (wasPlaying) {
    runDeck();
  } else {
    caption(deck.slides[i].narration[0]);
  }
}

// Pengunjung memotong untuk bertanya: presentasi berhenti dan lanjut setelah dijawab.
function pauseForQuestion() {
  clearAutoResume();
  if (deck.playing) {
    deck.resumeAfterAnswer = true;
    deck.playing = false;
    updateDeckUi();
  }
  stopVoice();
}

async function resumeDeck() {
  clearAutoResume();
  deck.resumeAfterAnswer = false;
  deck.playing = true;
  setState("presenting");
  updateDeckUi();
  showVisitor("");
  const transition = "Baik, kita lanjutkan presentasinya.";
  caption(transition);
  setStatus(`Kembali ke slide ${deck.index + 1}.`);
  if (await say([transition], { readWhenMuted: true }) && deck.playing) runDeck();
}

// Kembali diam. Bila presentasi terpotong pertanyaan, ia lanjut sendiri setelah beberapa detik.
function settleIdle(message, isError = false) {
  setState("idle");
  if (deck.resumeAfterAnswer) {
    const seconds = Math.round(TEMPO.autoResume / 1000);
    setStatus(`${message} Presentasi lanjut dalam ${seconds} detik.`, isError);
    clearAutoResume();
    autoResumeTimer = setTimeout(() => {
      if (state === "idle" && deck.resumeAfterAnswer) resumeDeck();
    }, TEMPO.autoResume);
  } else {
    setStatus(message, isError);
  }
}

/* Tanya-jawab */
async function speakAnswer(text, tone) {
  setState("speaking");
  setStatus("Neko sedang menjawab. Tekan tombol untuk menghentikan suara.");
  const done = await say(sentencesOf(text), { readWhenMuted: deck.resumeAfterAnswer, tone });
  if (!done) return;
  if (deck.resumeAfterAnswer) {
    resumeDeck();
  } else {
    setState("idle");
    setStatus(IDLE_STATUS);
  }
}

function stopSpeaking() {
  stopVoice();
  settleIdle(IDLE_STATUS);
}

async function ask(question) {
  const q = question.trim();
  if (!q || state === "thinking") return;
  pauseForQuestion();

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
      body: JSON.stringify({ messages: history.slice(-8), slide: deck.slides.length ? deck.index + 1 : undefined }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.reply) throw new Error(data.error || "Neko tidak bisa menjawab sekarang.");

    history.push({ role: "assistant", content: data.reply });
    caption(data.reply);
    const tone = TONE_VOICE[data.tone] ? data.tone : detectToneClient(q, data.reply);
    speakAnswer(data.reply, tone);
  } catch (err) {
    history.pop();
    caption("Maaf, saya belum bisa menjawab. Coba tanya sekali lagi ya.");
    const offline = err instanceof TypeError;
    settleIdle(`Gagal: ${offline ? "server Neko tidak bisa dihubungi." : err.message}`, true);
  }
}

/* Mikrofon */
function startListening() {
  pauseForQuestion();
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
    if (heard.trim()) {
      setState("idle");
      ask(heard);
    } else if (statusEl.classList.contains("is-error")) {
      settleIdle(statusEl.textContent, true);
    } else {
      settleIdle("Saya belum menangkap suaranya. Coba lagi lebih dekat ke mikrofon.", true);
    }
  };

  setState("listening");
  setStatus("Saya mendengarkan. Silakan bicara, lalu tekan Selesai bicara.");
  showVisitor("");
  try {
    recognition.start();
  } catch {
    settleIdle("Mikrofon belum siap. Coba tekan lagi.", true);
  }
}

/* Kontrol */
talkBtn.addEventListener("click", () => {
  if (state === "listening") {
    recognition?.stop();
  } else if (state === "speaking") {
    stopSpeaking();
  } else if ((state === "idle" || state === "presenting") && Recognition) {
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

playBtn.addEventListener("click", () => {
  if (deck.playing) {
    pauseDeck();
    return;
  }
  if (state === "listening") recognition?.abort();
  if (state === "thinking") return;
  stopVoice();
  runDeck();
});

prevBtn.addEventListener("click", () => goToSlide(deck.index - 1));
nextBtn.addEventListener("click", () => goToSlide(deck.index + 1));

loopBtn.addEventListener("click", () => {
  deck.loop = !deck.loop;
  loopBtn.setAttribute("aria-pressed", String(deck.loop));
});

if (stage.requestFullscreen) {
  fullBtn.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else stage.requestFullscreen().catch(() => setStatus("Layar penuh tidak diizinkan browser ini.", true));
  });
  document.addEventListener("fullscreenchange", () => {
    fullBtn.textContent = document.fullscreenElement ? "Keluar layar penuh" : "Layar penuh";
  });
} else {
  fullBtn.hidden = true;
}

document.addEventListener("keydown", (e) => {
  if (aboutDialog.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest("input, textarea, select")) return;
  if (e.key === "ArrowRight") goToSlide(deck.index + 1);
  if (e.key === "ArrowLeft") goToSlide(deck.index - 1);
});

soundBtn.addEventListener("click", () => {
  soundOn = !soundOn;
  soundBtn.setAttribute("aria-pressed", String(soundOn));
  soundBtn.textContent = soundOn ? "Suara: aktif" : "Suara: mati";
  if (state === "speaking" && !soundOn) stopSpeaking();
  else if (deck.playing) runDeck(); // lanjut dari kalimat yang sama dengan mode suara baru
});

aboutBtn.addEventListener("click", () => aboutDialog.showModal());
aboutDialog.addEventListener("click", (e) => {
  if (e.target === aboutDialog) aboutDialog.close();
});
aboutDialog.addEventListener("close", () => aboutBtn.focus());

if (!canSpeak) soundBtn.hidden = true;

setState("idle");
if (!Recognition) {
  setStatus("Browser ini belum mendukung mikrofon. Ketik pertanyaan di bawah, atau buka di Chrome.");
}
loadVoices();
loadDeck();
