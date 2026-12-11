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
| `PIPER_URL` | Alamat server suara Piper, misalnya `http://localhost:5001`. Kalau diisi, semua suara lewat Piper. Di Docker sudah diisi otomatis (`http://piper:5000`) |
| `NEKO_TTS_MODEL` | Suara Edge lewat 9router bila `PIPER_URL` kosong. Bawaan: `edge-tts/id-ID-ArdiNeural` |
| `NEKO_TTS_BASE`, `NEKO_TTS_KEY` | Opsional, bila TTS memakai alamat atau key yang berbeda dari jawaban |
| `NEKO_TTS_SPEED` | Kecepatan bicara, bawaan 1 |

### Suara

Neko bersuara lewat [Piper](https://github.com/OHF-Voice/piper1-gpl) dengan suara Bahasa Indonesia `id_ID-news_tts-medium` (suara wanita). Piper gratis, tanpa API key, jalan di CPU, dan satu kalimat selesai dalam sekitar 0,5 sampai 1 detik. Di server, Piper berjalan di container `piper` (`piper/Dockerfile`), dan modelnya diunduh saat image dibangun.

Menjalankan Piper di laptop, tanpa Docker (butuh Python 3.10 sampai 3.13):

```bash
python3.12 -m venv piper-venv
piper-venv/bin/pip install "piper-tts[http]==1.9.0"
mkdir -p piper-voices && cd piper-voices
curl -LO https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium/id_ID-news_tts-medium.onnx
curl -LO https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium/id_ID-news_tts-medium.onnx.json
cd .. && piper-venv/bin/python -m piper_tts.http_server -m piper-voices/id_ID-news_tts-medium.onnx --port 5001
```

Lalu isi `PIPER_URL=http://localhost:5001` di `.env` dan jalankan `npm start`. Port 5000 di Mac sering dipakai AirPlay, karena itu dipakai 5001. Untuk kembali ke Ardi (Edge lewat 9router), kosongkan atau hapus `PIPER_URL`.

Nada (konstanta `TONE_VOICE` di `public/app.js`, kecepatan Piper di `TONE_SPEEDS` di `server.js`):

| Nada | Kecepatan | Jeda antar kalimat | Keras |
|---|---|---|---|
| Malu manja | 0,85 | 650 ms | 80% |
| Menjelaskan | 1 | 450 ms (900 ms setelah tanya) | 100% |
| Bentak | 1,35 | 120 ms | 100% |

Piper yang memperlambat dan mempercepat suaranya (`length_scale`), jadi suaranya tetap wajar dan tinggi nadanya tidak bergeser. Setelan Piper lain (`noise_scale`, `noise_w_scale`) sudah dicoba per nada, dan hasilnya tidak mengubah naik-turun suara.

Supaya suaranya tidak tiba-tiba berubah:

- Kalau satu kalimat gagal dibuat, server mencoba sekali lagi, lalu halaman juga meminta ulang. Kalau masih gagal, kalimat itu tampil sebagai teks saja. Suara lain tidak pernah menyelip di tengah jawaban.
- Suara browser hanya dipakai bila server memang tidak punya suara, dan kalau begitu dipakai untuk semua kalimat.
- Diam di awal dan akhir tiap klip dipotong, jadi jeda antar kalimat selalu sama.
- Piper mengerjakan satu kalimat sekali jalan, karena di CPU server sintesis bersamaan saling memperlambat (diukur: satu per satu sekitar 2 detik, enam sekaligus 18 sampai 23 detik). Kalimat yang sedang ditunggu didahulukan dari persiapan slide berikutnya. Saat ucapan dihentikan atau diganti, misalnya karena pengunjung bertanya, sisa kalimat lama dibatalkan, jadi jawabannya tidak perlu mengantre.
- EQ `VOICE_EQ` di `public/app.js` hanya untuk Ardi: EQ itu mendekatkan warna suara Ardi ke contoh di `neko-suara`, dan tidak dipakai untuk Piper.

`.env` tidak ikut di-commit.

## Mode presentasi

Slide tampil di panggung dan Neko berdiri di depannya. Tekan **Mulai presentasi**, lalu Neko membawakan ke-17 slide satu per satu. Teks yang sedang diucapkan tampil di gelembung.

- Kalau pengunjung bertanya (lewat mikrofon, ketikan, atau contoh pertanyaan), presentasi berhenti. Neko menjawab dengan konteks slide yang sedang tampil, berkata "Baik, kita lanjutkan presentasinya.", lalu melanjutkan dari kalimat tempat ia terpotong. Kalau jawaban dihentikan atau gagal, presentasi lanjut sendiri setelah 15 detik.
- **Ulangi otomatis** (aktif sejak awal): setelah slide 17, presentasi kembali ke slide 1. Cocok untuk booth tanpa penjaga.
- **Layar penuh**: slide dan Neko saja, untuk proyektor atau TV.
- Panah kiri dan kanan di keyboard mengganti slide.

Tempo dan intonasi: 9router mengabaikan `speed`, `rate`, `pitch`, dan SSML untuk Edge TTS, jadi `NEKO_TTS_SPEED` tidak berpengaruh pada suara Edge. Sebagai gantinya, tempo diatur di halaman lewat konstanta `TEMPO` di awal `public/app.js`:

- Kecepatan putar 0,95. Sedikit lebih lambat dari bawaan, dan nadanya tidak berubah.
- Jeda napas 450 ms antar kalimat, dan 900 ms setelah pertanyaan retoris.
- Diam 800 ms setelah slide berganti, supaya penonton sempat melihat slidenya.
- Jeda 1,4 detik sebelum pindah slide.

Server mengubah angka dan simbol menjadi ucapan sebelum dikirim ke TTS. Contohnya, "0,690" dibaca "nol koma enam sembilan nol", "58,7%" dibaca "lima puluh delapan koma tujuh persen", "β" jadi "beta", "−0,026" jadi "minus...", dan "VIF" dieja per huruf. Teks di layar tidak berubah. Audio yang sudah pernah dibuat disimpan di memori server, jadi putaran kedua presentasi tidak meminta ulang ke 9router.

Naskah tiap slide ada di `public/slides/deck.json` (`file`, `title`, `narration`). Gambar slide (`slide-01.webp` sampai `slide-17.webp`) dirender dari PDF Canva. Kalau slide berubah, ekspor ulang gambarnya dan sesuaikan naskahnya.

## Deploy ke server

Neko berjalan di server sebagai container Docker `neko` di `/home/rizal/neko`, port 3010 (port 3000 sudah dipakai aplikasi lain), ditemani container `neko-piper` untuk suara. Container suara hanya bisa dihubungi Neko dan tidak dibuka ke luar. `.env` di server diisi manual dan tidak pernah ikut di-commit.

Setiap push ke `main` menjalankan `.github/workflows/deploy.yml`: GitHub Actions masuk lewat Cloudflare Tunnel (`ssh.rizalzaky.cloud`), menarik kode terbaru, menjalankan `docker compose up -d --build`, lalu mengecek `/api/health`. Bisa juga dijalankan manual dari tab Actions (Run workflow).

Secrets yang dibutuhkan di repo:

| Secret | Isi |
|---|---|
| `SSH_PRIVATE_KEY` | Kunci privat khusus deploy Neko (kunci publiknya ada di `~/.ssh/authorized_keys` server) |
| `SSH_KNOWN_HOSTS` | Host key server, supaya Actions menolak server palsu |
| `SSH_HOST` | `ssh.rizalzaky.cloud` |
| `SSH_USER` | `rizal` |

Deploy manual di server: `cd ~/neko && git pull && docker compose up -d --build`.

## Mengubah isi pengetahuan Neko

- `knowledge/persona.md`: karakter, nada bicara, dan aturan ketat Neko.
- `knowledge/materi.md`: seluruh isi slide Canva dan notebook Colab. Neko hanya menjawab dari file ini. Kalau slide berubah, perbarui file ini lalu restart server.
- `public/slides/deck.json`: naskah presentasi per slide.

## Struktur

```
server.js            server Node tanpa dependency: file statis, /api/chat ke 9router, /api/tts ke Piper (atau Edge lewat 9router)
piper/Dockerfile     container suara Piper (Bahasa Indonesia)
knowledge/           persona dan materi (system prompt)
public/index.html    halaman Neko
public/styles.css    gaya, token dari design.md
public/app.js        presentasi, mikrofon (SpeechRecognition), suara per kalimat, status
public/slides/       gambar slide dan naskah presentasi (deck.json)
design.md            arah visual, diukur dari gospeak.gg dan disesuaikan ke warna deck
```

## Kontrol di halaman

- **Mulai presentasi / Jeda / Lanjutkan presentasi**, panah sebelumnya dan berikutnya: kendali slide.
- **Tekan untuk bicara** (saat presentasi berjalan: **Tekan untuk bertanya**): mulai mendengar. Tekan **Selesai bicara** setelah bertanya.
- **Hentikan suara**: memotong Neko yang sedang menjawab.
- **Suara: aktif/mati**: mematikan suara, jawaban tetap tampil di gelembung.
- **Tentang**: sumber materi dan nama tim.

## Tim

Auriela Valentci, Failasufa Elsya, Ayu Andika, Sara Suci, Azriel Yalsha, Alaric Zhafran, Rizal Zaky.
Mata kuliah Metode Survey dan Pengolahan Data, dosen Daniel Eliazar Latumaerissa.
