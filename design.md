# design.md: Neko, presentator expo

Arah visual untuk halaman Neko. Struktur dan bahasa komponen diukur dari https://gospeak.gg (capture 2026-12-10, viewport 1520x848, data mentah di `.antislop-pixel/`). Palet diganti ke warna deck presentasi kelompok supaya Neko terasa satu keluarga dengan slide yang dilihat pengunjung di booth.

Dial: ENERGY 2 / RHYTHM 1 / MOTION 2

- ENERGY 2: maskot dan headline tebal menyapa, tapi layar tetap tenang sesuai karakter Neko yang kalem.
- RHYTHM 1: satu layar percakapan, bukan landing page. Seragam memang disengaja.
- MOTION 2: gerak hanya untuk status bicara (mulut Neko, telinga saat mendengar). Tidak ada animasi dekoratif.

## 1. Diukur dari gospeak.gg

| Token | Nilai terukur | Dipakai di Neko |
|---|---|---|
| Font display | `Days One` 400, 36px, line-height 1.04, letter-spacing -0.9px | headline + wordmark |
| Font UI | `Nunito Sans` 600-900 | semua teks lain |
| Teks gelembung | 20px / 600 / line-height 29px / -0.2px | jawaban Neko |
| Tombol utama | 15px / 900 / letter-spacing 1.2px, uppercase, radius 999px, `box-shadow: 0 4px 0 0 <warna gelap>` | tombol bicara |
| Gelembung bicara | radius `20px 20px 20px 6px`, fill `#f3f1ed`, shadow `0 10px 24px -18px rgba(26,26,24,.35)` | gelembung Neko |
| Ink | `#1a1a18` | teks utama |
| Ink lembut | `#4a4740`, `#7c776d` | teks sekunder (lihat catatan kontras) |
| Kolom konten | ~550px, terpusat | max-width 560px |
| Gap | 4 / 8 / 10 / 18px | skala spasi |
| Tombol sekunder | pill, fill tint terang, teks warna aksen | tombol ketik / tentang |

## 2. Palet Neko

| Peran | Hex | Alasan |
|---|---|---|
| Core: navy | `#0D3B6B` | warna utama deck MSPD Hebyatt (judul slide, tabel, kotak X1/Y) |
| Core: navy gelap | `#082847` | bayangan datar tombol, sama polanya dengan `0 4px 0` gospeak |
| Surface | `#FFFFFF` / `#FAF8F4` | latar halaman |
| Gelembung | `#F3F1ED` | diukur dari gospeak |
| Ink | `#1A1A18` | diukur dari gospeak |
| Ink sekunder | `#5C584F` | `#7c776d` gospeak hanya 4.2:1 di putih (gagal AA), digelapkan jadi 7.09:1 |
| Aksen: dasi | `#F3B105` | token `--sun` gospeak, dipakai HANYA untuk dasi Neko dan status "sedang mendengar" |

Kontras (dicek dengan `contrast-check.py`): putih di navy 11.32:1, ink di gelembung 15.45:1, ink sekunder di putih 7.09:1, ink di kuning 9.21:1, navy di `#FAF8F4` 10.67:1. Semua lolos AA.

## 3. Komposisi

Satu kolom, urutan atas ke bawah:

1. Header: wordmark "Neko" (teks Days One, bukan logo) + tombol "Tentang" (dialog berisi sumber materi dan tim).
2. Gelembung pertanyaan pengunjung (rata kanan, kecil) lalu gelembung jawaban Neko (sudut kiri bawah lancip menunjuk ke Neko).
3. Neko: kucing berdasi SVG. Dasi kuning = identity motif.
4. Headline 2 baris: baris 1 ink, baris 2 navy (pola dua warna dari headline gospeak).
5. Tombol bicara besar, full width kolom.
6. Form ketik sebagai cadangan (booth bising, browser tanpa speech recognition).
7. Contoh pertanyaan dari materi.

## 4. Status

idle, mendengarkan, berpikir, berbicara, error. Setiap status punya teks, tidak hanya warna.

## 5. Tema

Hanya terang. Alasan: kiosk expo di ruangan terang, dan deck presentasi berlatar putih. Tidak ada toggle.
