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
| `NEKO_TTS_MODEL` | Suara Neko, satu untuk semua. Bawaan: `edge-tts/id-ID-ArdiNeural` |
| `NEKO_TTS_BASE`, `NEKO_TTS_KEY` | Opsional, bila TTS memakai alamat atau key yang berbeda dari jawaban |
| `NEKO_TTS_SPEED` | Kecepatan bicara, bawaan 1 |

### Suara

Neko membacakan jawaban dengan suara neural dari 9router (`/audio/speech`). Suaranya satu dan tetap, yaitu `edge-tts/id-ID-ArdiNeural`, dan tidak ada pilihan suara di halaman. Dari suara yang tersedia di 9router, Ardi paling dekat dengan contoh suara Neko di folder `neko-suara`: suara pria dengan nada dasar sekitar 110 Hz.

Supaya suaranya tidak tiba-tiba berubah:

- Kalau 9router gagal membuat satu kalimat, server mencoba sekali lagi, lalu halaman juga meminta ulang. Kalau masih gagal, kalimat itu tampil sebagai teks saja. Suara browser tidak pernah menyelip di tengah jawaban.
- Suara browser hanya dipakai bila server memang tidak punya suara neural, dan kalau begitu dipakai untuk semua kalimat.
- Diam di awal dan akhir tiap klip Edge TTS dipotong, jadi jeda antar kalimat selalu sama.

Nada dibuat dari suara yang sama, mengikuti contoh di `neko-suara` (konstanta `TONE_VOICE` di `public/app.js`):

| Nada | Kecepatan | Tinggi nada | Jeda antar kalimat | Keras |
|---|---|---|---|---|
| Malu manja | 0,9 | sama | 650 ms | 80% |
| Menjelaskan | 1 | sama | 450 ms (900 ms setelah tanya) | 100% |
| Bentak | 1,1 | sama | 120 ms | 100% |

Tinggi nada tidak digeser di nada mana pun, karena geseran nada mengubah karakter suara. Warna suara Ardi didekatkan ke contoh suara lewat EQ (`VOICE_EQ` di `public/app.js`), dihitung dari spektrum rata-rata semua rekaman di `neko-suara` dibanding 27 kalimat Ardi: bas 125 Hz dikurangi 9 dB, nada tengah 250 Hz sampai 2 kHz dinaikkan 1 sampai 3 dB, dan nada tinggi 4 sampai 6 kHz dikurangi 2 sampai 3 dB. EQ yang sama dipakai untuk semua nada.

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

Neko berjalan di server sebagai container Docker `neko` di `/home/rizal/neko`, port 3010 (port 3000 sudah dipakai aplikasi lain). `.env` di server diisi manual dan tidak pernah ikut di-commit.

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
server.js            server Node tanpa dependency: file statis, /api/chat dan /api/tts ke 9router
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
