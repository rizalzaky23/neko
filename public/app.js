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

/* Nada dari persona.md, dikalibrasi dari contoh suara di neko-suara (Ardi, pria).
   Semua nada memakai suara yang sama; yang berubah hanya tempo, jeda, dan keras-pelan.
   - rate: playbackRate audio neural untuk jawaban. 9router mengabaikan `speed`,
     jadi kecepatan per nada hanya terjadi di sini. Narasi presentasi memakai TEMPO.rate.
   - shift: geser nada ikut kecepatan. Dimatikan untuk semua nada, karena geseran
     nada mengubah karakter suara.
   - Malu di contoh sama tingginya dengan menjelaskan, hanya lebih pelan dan lebih banyak jeda.
   - gap: jeda antar kalimat; malu terputus-putus, bentak beruntun. */
const TONE_VOICE = {
  malu: { rate: 0.85, shift: false, volume: 0.8, gap: 650 },
  menjelaskan: { rate: 1, shift: false, volume: 1, gap: null },
  bentak: { rate: 1.3, shift: false, volume: 1, gap: 120 },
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

/* Suara Neko satu dan tetap: suara neural dari server. Suara browser hanya
   dipakai bila server memang tidak punya suara neural, dan kalau begitu
   dipakai untuk semua kalimat. Tidak pernah dicampur dalam satu sesi. */
let browserVoice = null;
let useBrowserVoice = false;
let voiceWarned = false;
localStorage.removeItem("nekoTtsVoice"); // pilihan suara lama (Ardi/Gadis) sudah tidak dipakai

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

async function checkVoice() {
  try {
    const data = await (await fetch("/api/health")).json();
    useBrowserVoice = data.ttsConfigured === false && canSpeak;
  } catch { /* server belum bisa dihubungi; tetap coba suara neural */ }
}

/* Mesin suara: membacakan kalimat satu per satu dengan jeda dari TEMPO.
   Kalau satu kalimat gagal dibuat, kalimat itu tampil sebagai teks saja,
   bukan dibacakan suara lain. */
let runId = 0; // naik setiap kali ucapan dihentikan atau diganti; ucapan lama lalu berhenti sendiri
let audioEl = null;
let audioUrl = "";
let finishCurrent = null;
let stopTimer = null;
const blobCache = new Map();

// Warna suara: EQ yang dihitung dari spektrum rata-rata semua rekaman di neko-suara
// dibanding 27 kalimat Ardi (selisih turun dari 4,4 dB ke 1,2 dB). Sama untuk semua
// nada, supaya suaranya tidak berubah; nada hanya membedakan tempo dan jeda.
const VOICE_EQ = { 125: -9, 250: 1.9, 500: 3.1, 1000: 2.8, 2000: 1.3, 4000: -2.4, 6300: -3.2 };
let eqCtx = null;
let eqInput = null;
// AudioContext baru boleh berjalan setelah ada klik, dan semua jalan menuju suara diawali klik.
function initEq() {
  if (eqCtx || !window.AudioContext) return;
  eqCtx = new AudioContext();
  let node = eqCtx.destination;
  for (const [hz, gain] of Object.entries(VOICE_EQ).reverse()) {
    const f = eqCtx.createBiquadFilter();
    f.type = "peaking";
    f.frequency.value = Number(hz);
    f.Q.value = 1;
    f.gain.value = gain;
    f.connect(node);
    node = f;
  }
  eqInput = node;
}
addEventListener("pointerdown", initEq, { once: true });
addEventListener("keydown", initEq, { once: true });

// Persiapan (slide berikutnya) paling banyak 3 permintaan sekaligus. Kalimat ucapan yang
// sedang berjalan (urgent) langsung dikirim; server yang mengurutkan dan mendahulukannya.
let ttsActive = 0;
const ttsQueue = [];
function limited(task, urgent) {
  return new Promise((resolve) => {
    const run = () => {
      ttsActive += 1;
      task().then(resolve, () => resolve(null)).finally(() => {
        ttsActive -= 1;
        ttsQueue.shift()?.();
      });
    };
    if (urgent || ttsActive < 3) run();
    else ttsQueue.push(run);
  });
}

// Dibatalkan saat ucapan dihentikan atau diganti, supaya sisa kalimat lama tidak
// mengantre di depan jawaban baru.
let speechAbort = new AbortController();

// Edge TTS menaruh diam yang panjangnya berbeda-beda di awal dan akhir tiap klip
// (sampai sekitar 1 detik setelah "!"). Bagian itu dilewati, supaya jeda antar
// kalimat hanya dari TEMPO dan iramanya rata.
const decoder = window.OfflineAudioContext ? new OfflineAudioContext(1, 1, 16000) : null;
async function speechBounds(blob) {
  if (!decoder) return null;
  try {
    const buf = await decoder.decodeAudioData(await blob.arrayBuffer());
    const data = buf.getChannelData(0);
    const step = Math.round(buf.sampleRate / 100); // potongan 10 ms
    const rms = [];
    for (let i = 0; i + step <= data.length; i += step) {
      let sum = 0;
      for (let j = i; j < i + step; j += 1) sum += data[j] * data[j];
      rms.push(Math.sqrt(sum / step));
    }
    const floor = Math.max(0.01, Math.max(...rms) * 0.06);
    const first = rms.findIndex((v) => v > floor);
    const last = rms.length - 1 - [...rms].reverse().findIndex((v) => v > floor);
    if (first < 0) return null;
    return { start: Math.max(0, first / 100 - 0.03), end: Math.min(buf.duration, last / 100 + 0.12) };
  } catch {
    return null;
  }
}

// Hasil: { blob, bounds, speedApplied, voice } atau null. speedApplied: server (Piper)
// sudah memakai kecepatan nada, jadi halaman tidak mempercepat lagi.
function ttsBlob(text, tone = "menjelaskan", urgent = false) {
  const key = `${tone}|${text}`;
  if (blobCache.get(key)?.signal?.aborted) blobCache.delete(key);
  if (!blobCache.has(key)) {
    const signal = urgent ? speechAbort.signal : undefined;
    const timeout = AbortSignal.timeout?.(45_000);
    const signals = [signal, timeout].filter(Boolean);
    const request = limited(
      () =>
        fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, tone, urgent }),
          signal: signals.length > 1 && AbortSignal.any ? AbortSignal.any(signals) : signals[0],
        }),
      urgent,
    )
      .then(async (res) => {
        if (!res?.ok) return null;
        const blob = await res.blob();
        if (!blob.size) return null;
        return {
          blob,
          bounds: await speechBounds(blob),
          speedApplied: res.headers.get("X-Neko-Speed-Applied") === "true",
          voice: res.headers.get("X-Neko-Voice"),
        };
      })
      .catch(() => null);
    request.then((audio) => {
      if (!audio && blobCache.get(key)?.request === request) blobCache.delete(key);
    });
    blobCache.set(key, { request, signal });
    if (blobCache.size > 150) blobCache.delete(blobCache.keys().next().value);
  }
  return blobCache.get(key).request;
}

function releaseAudio() {
  clearTimeout(stopTimer);
  stopTimer = null;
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
  speechAbort.abort();
  speechAbort = new AbortController();
  const pending = finishCurrent;
  finishCurrent = null;
  releaseAudio();
  if (canSpeak) speechSynthesis.cancel();
  neko.classList.remove("is-speaking");
  pending?.(false);
}

function playBlob({ blob, bounds, speedApplied, voice }, tone, rate) {
  const tv = TONE_VOICE[tone] || TONE_VOICE.menjelaskan;
  return new Promise((resolve) => {
    finishCurrent = resolve;
    audioUrl = URL.createObjectURL(blob);
    audioEl = new Audio(audioUrl);
    audioEl.preservesPitch = !tv.shift;
    audioEl.playbackRate = rate ?? (speedApplied ? 1 : tv.rate); // di-set ulang tiap kalimat, sebelum play()
    audioEl.volume = tv.volume;
    // Hanya lewat EQ bila konteksnya berjalan; konteks yang tertahan membuat audio senyap.
    // VOICE_EQ dihitung khusus untuk Ardi, jadi tidak dipakai untuk suara Piper.
    if (voice === "edge" && eqCtx?.state === "running") eqCtx.createMediaElementSource(audioEl).connect(eqInput);
    audioEl.onended = () => resolve(true);
    audioEl.onerror = () => resolve(false);
    if (bounds) {
      audioEl.currentTime = bounds.start;
      // Berhenti tepat setelah suara terakhir, tanpa menunggu diam di ujung klip.
      audioEl.onplaying = () => {
        audioEl.onplaying = null;
        const left = (bounds.end - audioEl.currentTime) / audioEl.playbackRate;
        stopTimer = setTimeout(() => resolve(true), Math.max(0, left * 1000));
      };
    }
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
    u.pitch = tv.shift ? 1.1 : 1;
    u.volume = tv.volume;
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
async function say(lines, { onLine, lead = 0, readWhenMuted = false, tone = "menjelaskan", rate } = {}) {
  stopVoice();
  const id = runId;
  const neural = soundOn && !useBrowserVoice;
  if (neural) lines.forEach((line) => ttsBlob(line, tone, true)); // minta di depan agar tidak ada jeda menunggu
  if (lead && !(await wait(lead, id))) return false;

  for (let i = 0; i < lines.length; i += 1) {
    if (id !== runId) return false;
    const line = lines[i];
    onLine?.(i);
    if (soundOn) {
      let ok = false;
      if (neural) {
        // Permintaan yang gagal sudah dibuang dari cache, jadi panggilan kedua meminta ulang.
        let audio = await ttsBlob(line, tone, true);
        if (id !== runId) return false; // jangan minta ulang kalimat dari ucapan yang sudah diganti
        audio ||= await ttsBlob(line, tone, true);
        if (id !== runId) return false;
        neko.classList.add("is-speaking");
        ok = audio ? await playBlob(audio, tone, rate) : false;
        if (id !== runId) return false;
        releaseAudio();
        if (!ok && !voiceWarned) {
          voiceWarned = true;
          setStatus("Suara Neko sedang tersendat. Kalimat yang tidak terbaca tetap tampil di gelembung.", true);
        }
      } else {
        neko.classList.add("is-speaking");
        ok = await playBrowser(line, tone);
      }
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
// Nomor versi deploy dari alamat app.js, supaya gambar slide baru tidak tertahan cache.
const ASSET_QUERY = new URL(document.currentScript?.src || location.href).search;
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
  slideImg.src = `slides/${slide.file}${ASSET_QUERY}`;
  slideImg.alt = `Slide ${i + 1}: ${slide.title}`;
  slideCount.textContent = `Slide ${i + 1} / ${deck.slides.length}`;
  prevBtn.disabled = i === 0;
  nextBtn.disabled = i === deck.slides.length - 1;
  const next = deck.slides[i + 1];
  if (next) new Image().src = `slides/${next.file}${ASSET_QUERY}`;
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
    if (soundOn && !useBrowserVoice && upcoming) upcoming.narration.forEach((line) => ttsBlob(line));

    const from = deck.line;
    const done = await say(slide.narration.slice(from), {
      lead: from === 0 ? TEMPO.slideLead : 0,
      readWhenMuted: true,
      rate: TEMPO.rate,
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
  if (await say([transition], { readWhenMuted: true, rate: TEMPO.rate }) && deck.playing) runDeck();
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
checkVoice();
loadDeck();
