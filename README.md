# Neko

Kucing berdasi yang menjadi presentator booth Kelompok MSPD Hebyatt (Sistem Informasi UPN "Veteran" Yogyakarta). Pengunjung bertanya lewat suara atau ketikan, dan Neko menjawab dengan suara. Jawabannya hanya diambil dari slide presentasi dan notebook Colab riset kami: "Pengaruh Kompetensi Digital dan Intensitas Penggunaan Media Sosial terhadap Keyakinan Keputusan Karier, dengan Efikasi Diri sebagai Variabel Intervening".

## Menjalankan

Butuh Node.js 18 atau lebih baru. Tidak ada dependency yang perlu diinstal.

```bash
cp .env.example .env   # lalu isi NEKO_API_BASE, NEKO_API_KEY, NEKO_MODEL
npm start
```

Buka http://localhost:3000 di **Chrome atau Edge**. Mikrofon memakai Web Speech API, yang hanya tersedia di kedua browser itu dan butuh internet. Di browser lain, pengunjung tetap bisa mengetik pertanyaan.

Untuk dipakai dari perangkat lain (misalnya tablet di booth), mikrofon hanya diizinkan lewat `https://` atau `localhost`.

## Konfigurasi (`.env`)

| Variabel | Isi |
|---|---|
| `NEKO_API_BASE` | Alamat 9router (format OpenAI-compatible), misalnya `https://9router.example.com/v1` |
| `NEKO_API_KEY` | API key 9router |
| `NEKO_MODEL` | Model di 9router. Sudah diuji: `kr/claude-haiku-4.5` (jawaban 1-4 detik) |
| `PORT` | Port server, bawaan 3000 |
| `NEKO_TTS_MODEL` | Suara neural bawaan. Bawaan: `edge-tts/id-ID-ArdiNeural` |
| `NEKO_TTS_VOICES` | Pilihan di dropdown "Suara Neko", format `id\|label,id\|label`. Halaman hanya boleh memakai suara di daftar ini |
| `NEKO_TTS_BASE`, `NEKO_TTS_KEY` | Opsional, bila TTS memakai alamat atau key yang berbeda dari jawaban |
| `NEKO_TTS_SPEED` | Kecepatan bicara, bawaan 1 |

### Suara

Neko membacakan jawaban dengan suara neural dari 9router (`/audio/speech`). Di 9router saat diuji, suara Bahasa Indonesia yang tersedia adalah `edge-tts/id-ID-ArdiNeural` (pria) dan `edge-tts/id-ID-GadisNeural` (wanita), masing-masing 3-4 detik per jawaban. Kalau suara neural gagal, Neko otomatis memakai suara bawaan browser. Pilihan suara di halaman disimpan di browser itu.

`.env` tidak ikut di-commit.

## Mengubah isi pengetahuan Neko

- `knowledge/persona.md`: karakter, nada bicara, dan aturan ketat Neko.
- `knowledge/materi.md`: seluruh isi slide Canva dan notebook Colab. Neko hanya menjawab dari file ini. Kalau slide berubah, perbarui file ini lalu restart server.

## Struktur

```
server.js            server Node tanpa dependency: file statis + /api/chat ke 9router
knowledge/           persona dan materi (system prompt)
public/index.html    halaman Neko
public/styles.css    gaya, token dari design.md
public/app.js        mikrofon (SpeechRecognition), suara (speechSynthesis), status
design.md            arah visual, diukur dari gospeak.gg dan disesuaikan ke warna deck
```

## Kontrol di halaman

- **Tekan untuk bicara**: mulai mendengar. Tekan **Selesai bicara** setelah bertanya.
- **Hentikan suara**: memotong Neko yang sedang menjawab.
- **Suara: aktif/mati**: mematikan suara, jawaban tetap tampil di gelembung.
- **Tentang**: sumber materi dan nama tim.

## Tim

Auriela Valentci, Failasufa Elsya, Ayu Andika, Sara Suci, Azriel Yalsha, Alaric Zhafran, Rizal Zaky.
Mata kuliah Metode Survey dan Pengolahan Data, dosen Daniel Eliazar Latumaerissa.
