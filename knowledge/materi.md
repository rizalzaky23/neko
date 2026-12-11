# MATERI PROYEK (satu-satunya sumber jawaban Neko)

Dua sumber:
- [CANVA] Slide presentasi "Metode Survey dan Pengolahan Data" (17 halaman).
- [COLAB] Notebook Google Colab "riset_CBL baru 1" (regresi jalur, uji Sobel, SEM semopy, dan bootstrap untuk 3 hipotesis).
- [LAPORAN] PDF "Laporan Analisis SEM Riset CBL 3 Hipotesis" (6 halaman, disusun 11 Desember 2026 dari Colab dan spreadsheet datanya).

Catatan versi (WAJIB): notebook Colab sudah diperbarui menjadi 3 hipotesis dan ketiganya DITOLAK menurut bootstrap (lihat bagian [COLAB]). Bagian [CANVA] di bawah masih dari slide versi lama (H1-H7, beberapa "diterima"). Untuk pertanyaan tentang hipotesis, hasil uji hipotesis, atau kesimpulan penelitian, jawab memakai bagian [COLAB] dan [LAPORAN] terbaru. Bagian [CANVA] tetap dipakai untuk judul, anggota, latar belakang, profil responden, outer loading, dan keterbatasan. Materi TIDAK menulis alasan memilih bootstrap (misalnya "lebih robust" atau "lebih konservatif"); bila ditanya kenapa hasil ML/Sobel berbeda dengan bootstrap, sebutkan saja bahwa keputusan akhir mengikuti bootstrap sesuai notebook Colab, tanpa menambah alasan.

---

## [CANVA] Slide 1: Judul

- Mata kuliah: Metode Survey dan Pengolahan Data
- Dosen: Daniel Eliazar Latumaerissa
- Kelompok: MSPD Hebyat (di footer slide ditulis "Kelompok MSPD Hebyatt")
- Judul penelitian: "Pengaruh Kompetensi Digital dan Intensitas Penggunaan Media Sosial terhadap Keyakinan Keputusan Karier Mahasiswa Sistem Informasi UPN "Veteran" Yogyakarta Angkatan 2025 dengan Efikasi Diri sebagai Variabel Intervening"

## [CANVA] Slide 2: Anggota kelompok

Auriela Valentci, Failasufa Elsya, Ayu Andika, Sara Suci, Azriel Yalsha, Alaric Zhafran, Rizal Zaky.
(Slide tidak menyebut pembagian tugas per anggota.)

## [CANVA] Slide 3: Latar belakang

Media sosial menjadi bagian dari keseharian mahasiswa dan dipakai untuk membangun citra diri demi persiapan karier. Mahasiswa baru juga mulai menentukan arah kariernya. Kompetensi digital dan intensitas media sosial diduga memengaruhi keyakinan keputusan karier melalui efikasi diri, namun kajiannya belum ada pada mahasiswa SI.

## [CANVA] Slide 4 (hal. 3): Latar belakang & fokus penelitian

Penelitian ini menguji pengaruh kompetensi digital (X1) dan intensitas media sosial (X2) terhadap keyakinan keputusan karier (Y), baik secara langsung maupun melalui efikasi diri karier (M).

- Responden: Mahasiswa Sistem Informasi UPN "Veteran" Yogyakarta Angkatan 2025
- Model konseptual: X1 Kompetensi Digital, X2 Intensitas Media Sosial -> M Efikasi Diri Karier -> Y Keyakinan Keputusan Karier, plus jalur langsung X1 -> Y dan X2 -> Y.

## [CANVA] Slide 5 (hal. 4): Ringkasan hasil analisis SEM

- 99 = sampel valid (N). Dari 107 respons awal; 8 respons dikeluarkan setelah penyaringan varians butir.
- 0,716 = total efek X1 -> Y. Signifikan (p = 0,007; 95% CI [0,393; 0,963]).
- 0,262 = efek mediasi H6. Marginal pada alpha = 10% (p = 0,068; VAF = 36,6%).
- 58,7% = daya jelas model (R² Y). Model menjelaskan 58,7% variasi keyakinan keputusan karier.
- Kesimpulan slide: Kompetensi digital dan efikasi diri karier berperan penting; intensitas media sosial tidak berpengaruh signifikan.

## [CANVA] Slide 6 (hal. 5): Profil responden

- 99 responden valid (100% Angkatan 2025)
- 55 laki-laki (55,6%), 44 perempuan (44,4%)
- 107 responden awal disaring dengan varians 38 butir (> 0,30); 8 responden dikeluarkan.
- Grafik "Platform media sosial utama (n = 99)": kategori 1.0 = 48, 2.0 = 42, 3.0 = 7, 4.0 = 1, 5.0 = 1. Label kategori di grafik slide hanya angka. Nama platformnya ada di [LAPORAN]: TikTok 48 (48,5%), Instagram 42 (42,4%), YouTube 7 (7,1%), LinkedIn 1 (1,0%), X (Twitter) 1 (1,0%).

## [CANVA] Slide 7 (hal. 6): Statistik deskriptif variabel (skala 1-5)

| Variabel | Mean | SD | Peran |
|---|---|---|---|
| X1 Kompetensi Digital | 3,944 | 0,448 | Eksogen |
| X2 Intensitas Media Sosial | 3,258 | 0,692 | Eksogen |
| M Efikasi Diri Karier | 3,997 | 0,570 | Mediasi |
| Y Keyakinan Keputusan Karier | 3,734 | 0,591 | Dependen |

Efikasi diri karier dan kompetensi digital memiliki skor tertinggi; intensitas media sosial terendah.

## [CANVA] Slide 8 (hal. 7): Evaluasi model pengukuran (outer loading)

Grafik "Standardized loading (ML, n = 99)", 13 indikator. Batas valid >= 0,50.
- M dan Y: loading 0,65-0,88 (p < 0,001): validitas konvergen kuat.
- X1.4 dan X1.5: loading 0,373 dan 0,466, di bawah batas 0,50.
- Konstruk X2: Heywood case: X2.1 = 1,000; X2.2 = 0,368 (p = 0,463).

## [CANVA] Slide 9 (hal. 8): Uji multikolinearitas (VIF)

- Rentang VIF seluruh prediktor 1,283 - 2,753, jauh di bawah 5,0 (batas aman < 5,0).
- Kesimpulan: bebas multikolinearitas.

## [CANVA] Slide 10 (hal. 9): Diagram jalur model struktural

Koefisien terstandar, estimator ML, N = 99. Hijau = signifikan (p < 0,05), abu-abu putus-putus = tidak signifikan.
- H1 X1 -> M = 0,690 (signifikan)
- H2 X2 -> M = 0,105 (tidak signifikan)
- H3 M -> Y = 0,380 (signifikan)
- H4 X1 -> Y = 0,454 (signifikan pada uji struktural)
- H5 X2 -> Y = -0,026 (tidak signifikan)

## [CANVA] Slide 11 (hal. 10): Hasil uji hipotesis struktural

| Hipotesis | Jalur | beta ML | z (ML) | p (ML) | beta DWLS | p (DWLS) | Keputusan |
|---|---|---|---|---|---|---|---|
| H1 | Kompetensi Digital -> Efikasi Diri Karier (X1 -> M) | 0,690 | 3,867 | < 0,001 | 0,651 | < 0,001 | Diterima |
| H2 | Intensitas Media Sosial -> Efikasi Diri Karier (X2 -> M) | 0,105 | 0,593 | 0,553 | 0,172 | 0,149 | Ditolak |
| H3 | Efikasi Diri Karier -> Keyakinan Keputusan Karier (M -> Y) | 0,380 | 2,120 | 0,034 | 0,401 | 0,031 | Diterima |
| H4 | Kompetensi Digital -> Keyakinan Keputusan Karier (X1 -> Y) | 0,454 | 2,233 | 0,026 | 0,417 | 0,035 | Diterima |
| H5 | Intensitas Media Sosial -> Keyakinan Keputusan Karier (X2 -> Y) | -0,026 | -0,246 | 0,806 | 0,035 | 0,729 | Ditolak |

Estimator ML dan DWLS memberi keputusan yang sama untuk kelima jalur. Catatan: H4 signifikan pada uji struktural, tetapi tidak pada bootstrap.

## [CANVA] Slide 12 (hal. 11): Prosedur uji mediasi (bootstrap)

- Percentile bootstrap: 5.000 resample dengan seed = 42
- Konvergensi: 5.000 dari 5.000 resample konvergen
- Kriteria signifikan: signifikan pada alpha = 5% bila 95% CI tidak memuat angka nol
- Efek tidak langsung = a x b; total efek = a x b + c
- H6: a1 x b (X1 -> M -> Y); H7: a2 x b (X2 -> M -> Y)

## [CANVA] Slide 13 (hal. 12): Hasil bootstrapping efek mediasi, langsung, dan total

| Komponen efek | Estimasi | 95% CI | p | Kesimpulan |
|---|---|---|---|---|
| Total efek X1 (a1xb + c1) | 0,716 | [0,393; 0,963] | 0,007 | Signifikan |
| H6: mediasi X1 -> M -> Y (a1xb) | 0,262 | [-0,029; 0,887] | 0,068 | Marginal (alpha = 10%) |
| H4: efek langsung X1 -> Y (c1) | 0,454 | [-0,340; 0,906] | 0,158 | Tidak signifikan |
| H7: mediasi X2 -> M -> Y (a2xb) | 0,040 | [-0,063; 0,271] | 0,404 | Tidak signifikan |
| Total efek X2 (a2xb + c2) | 0,014 | [-0,259; 0,373] | 0,796 | Tidak signifikan |
| H5: efek langsung X2 -> Y (c2) | -0,026 | [-0,326; 0,323] | 0,938 | Tidak signifikan |

Percentile bootstrap, 5.000 resample, N = 99.

## [CANVA] Slide 14 (hal. 13): Temuan utama mediasi (H6 & H7)

Kompetensi Digital (X1):
- Total efek 0,716 signifikan (p = 0,007)
- Efek langsung c1 = 0,454, tidak signifikan (p = 0,158)
- H6 = 0,262; CI [-0,029; 0,887] tipis melewati nol (p = 0,068): marginal pada alpha = 10%, VAF = 36,6%
- Jalur a1 (p < 0,001) dan b (p = 0,034) signifikan

Intensitas Media Sosial (X2):
- H7 = 0,040 (p = 0,404): tidak signifikan
- Total efek 0,014 (p = 0,796): tidak signifikan
- Efek langsung c2 = -0,026 (p = 0,938): tidak signifikan
- H7 ditolak

Pengaruh kompetensi digital cenderung tersalur melalui efikasi diri karier; media sosial tidak.

## [CANVA] Slide 15 (hal. 14): Pembahasan & implikasi hasil

- Kompetensi digital menentukan: berpengaruh positif signifikan terhadap efikasi diri karier (beta 0,690) dan keyakinan keputusan karier.
- Efikasi diri sebagai jembatan: efikasi diri karier berpengaruh positif signifikan terhadap keyakinan keputusan karier (beta 0,380); mediasi X1 marginal.
- Intensitas bukan kunci: media sosial (90,9% TikTok & Instagram; LinkedIn 1,0%) tidak berpengaruh signifikan terhadap M maupun Y.
- Implikasi: kualitas kompetensi digital, bukan sekadar lamanya bermedia sosial, yang menopang kesiapan karier.

## [CANVA] Slide 16 (hal. 15): Keterbatasan & rekomendasi riset

Keterbatasan:
- Sampel valid hanya 99 dari 107 respons awal; SE bootstrap melebar
- X2 hanya dua indikator (X2.1, X2.2) dan mengalami Heywood case: loading 1,000 dan 0,368
- Indikator X1.4 (0,373) dan X1.5 (0,466) berloading < 0,50

Rekomendasi:
- Menambah ukuran sampel
- Mengembangkan indikator X2 menjadi 3-4 dimensi
- Meninjau ulang butir X1.4 dan X1.5

## [CANVA] Slide 17: Kesimpulan

1. Kompetensi digital berpengaruh positif signifikan terhadap efikasi diri karier dan keyakinan keputusan karier; efikasi diri karier juga berpengaruh positif signifikan terhadap keyakinan keputusan karier.
2. Intensitas media sosial tidak berpengaruh signifikan terhadap efikasi diri maupun keyakinan keputusan karier.
3. Mediasi kompetensi digital bersifat marginal (p = 0,068); mediasi intensitas media sosial tidak signifikan.

Terima kasih. Kelompok MSPD Hebyatt, Sistem Informasi UPN "Veteran" Yogyakarta.

## Tafsiran yang tertulis di slide (pakai ini, jangan menafsir sendiri)

- VAF 36,6% adalah proporsi mediasi H6 (X1 -> M -> Y) terhadap total efek X1. Slide menyimpulkan: pengaruh kompetensi digital CENDERUNG tersalur melalui efikasi diri karier; mediasinya marginal (p = 0,068, signifikan hanya pada alpha 10%).
- Efek langsung X1 -> Y (c1 = 0,454) signifikan di uji struktural (p = 0,026), tetapi TIDAK signifikan di bootstrap (p = 0,158). Yang signifikan di bootstrap adalah TOTAL efek X1 (0,716; p = 0,007).
- Media sosial: slide hanya menyatakan intensitas media sosial tidak berpengaruh signifikan, mencatat 90,9% responden memakai TikTok & Instagram dan LinkedIn 1,0%, dan menyimpulkan "kualitas kompetensi digital, bukan sekadar lamanya bermedia sosial, yang menopang kesiapan karier". Slide tidak menguji penyebab mengapa media sosial tidak berpengaruh. Keterbatasan yang tertulis: X2 hanya dua indikator dan mengalami Heywood case.

---

## [COLAB] Notebook "riset_CBL baru 1" (versi terbaru, 3 hipotesis): alur kode

1. Instal dan impor: `semopy` (SEM), `pandas`, `numpy`, `matplotlib`, `statsmodels` (regresi OLS, VIF, uji asumsi), `scipy` (uji Shapiro-Wilk, uji Sobel).
2. Data dibaca dari Google Sheets lewat URL ekspor CSV. Data awal 107 baris x 17 kolom (ID, Angkatan, Jenis Kelamin, Platform, X1.1-X1.5, X2.1-X2.2, M1-M3, Y1-Y3). Tidak ada data kosong.
3. Dua sheet: Data_Dimensi (skor dimensi untuk SEM) dan Data_Butir (38 butir asli kuesioner).
4. Penyaringan responden "ngasal": varians 38 butir per responden (seperti `=VAR(H2:AS2)` di spreadsheet). Varians <= 0,30 dibuang: 8 responden dibuang, tersisa 99 responden valid.
5. Skor variabel = rata-rata butir (skala 1-5):
   - X1 Kompetensi Digital: KD1-KD14 tanpa KD5 dan KD12 (12 butir)
   - X2 Intensitas Media Sosial: IMS1-IMS7 (7 butir)
   - M Efikasi Diri: ED1-ED3 dan ED5-ED9, tanpa ED4 (8 butir)
   - Y Keyakinan Keputusan Karier: KKK1-KKK9 (9 butir)
   - JK (jenis kelamin) dipakai sebagai variabel kontrol di regresi: laki-laki = 0, perempuan = 1.
6. Uji reliabilitas (Cronbach's alpha), uji validitas butir (korelasi butir dengan total butir lain, r tabel 0,198 untuk n = 99), regresi analisis jalur (OLS), uji asumsi, dan uji Sobel.
7. Model SEM semopy: X1 =~ X1.1 + X1.2 + X1.3 + X1.4 + X1.5; X2 =~ X2.1 + X2.2; Y =~ Y1 + Y2 + Y3; M =~ M1 + M2 + M3. Jalur: M ~ X1 (a1), M ~ X2 (a2), Y ~ M (b), Y ~ X1 (c1), Y ~ X2 (c2). Diagram disimpan sebagai `model_skripsi.png`.
8. Uji hipotesis akhir: percentile bootstrap 5.000 resample, seed 42, dari koefisien terstandar. Hipotesis diterima bila 95% CI tidak memuat nol dan estimasinya positif.

## [COLAB] Tiga hipotesis (bunyi di notebook)

- H1: Kompetensi digital berpengaruh positif dan signifikan terhadap keyakinan keputusan karier melalui efikasi diri pada mahasiswa Sistem Informasi UPN "Veteran" Yogyakarta angkatan 2025.
- H2: Intensitas penggunaan media sosial berpengaruh positif dan signifikan terhadap keyakinan keputusan karier melalui efikasi diri pada mahasiswa Sistem Informasi UPN "Veteran" Yogyakarta angkatan 2025.
- H3: Efikasi diri berpengaruh positif dan signifikan terhadap keyakinan keputusan karier mahasiswa Sistem Informasi UPN "Veteran" Yogyakarta angkatan 2025.

## [COLAB] Output penting

Statistik deskriptif (99 responden, skala 1-5): X1 mean 3,86 (SD 0,49); X2 mean 3,16 (SD 0,69); M mean 3,95 (SD 0,58); Y mean 3,73 (SD 0,59).

Cronbach's alpha (semua di atas 0,70, reliabel): X1 0,744; X2 0,728; M 0,842; Y 0,808.

Validitas butir: semua butir valid kecuali KD5 (r 0,129) dan KD12 (r 0,123), yang karena itu dikeluarkan dari skor X1. Butir lain r 0,237 sampai 0,648.

Regresi analisis jalur (OLS, dengan kontrol JK):
- Persamaan 1, M = f(X1, X2, JK): R² 0,303. X1 0,679 (p < 0,001), X2 0,117 (p 0,109), JK 0,099 (p 0,325).
- Persamaan 2, Y = f(X1, X2, M, JK): R² 0,376. X1 0,370 (p 0,005), X2 0,019 (p 0,788), M 0,417 (p < 0,001), JK -0,157 (p 0,108).

Uji asumsi: normalitas Shapiro-Wilk p 0,061 (persamaan M) dan 0,107 (persamaan Y), normal. Breusch-Pagan p 0,222 (M, aman) dan 0,013 (Y, ada indikasi heteroskedastisitas). VIF 1,00-1,43, bebas multikolinearitas.

Uji Sobel dari regresi: H1 efek 0,283 (z 3,442, p 0,0006); H2 efek 0,049 (z 1,511, p 0,131); H3 koefisien 0,417 (p 0,0001).

SEM (estimasi tak terstandar semopy): M~X1 0,806 (p 0,0001); M~X2 0,049 (p 0,553); Y~M 0,498 (p 0,034); Y~X1 0,694 (p 0,026); Y~X2 -0,016 (p 0,806). Sobel dari SEM: H1 efek 0,401 (p 0,063); H2 0,025 (p 0,568); H3 0,498 (p 0,034).
Kecocokan model SEM: chi² 95,90 (df 59, p 0,0017), CFI 0,895, TLI 0,861, GFI 0,776, AGFI 0,704, RMSEA 0,080.

Koefisien jalur terstandar (data asli): a1 X1 -> M 0,690; a2 X2 -> M 0,105; b M -> Y 0,380.

HASIL UJI HIPOTESIS BOOTSTRAP (keputusan akhir di notebook), 5.000 dari 5.000 resample berhasil:
| Hipotesis | Estimasi | 95% CI | Keputusan |
|---|---|---|---|
| H1: X1 -> M -> Y (a1 x b) | 0,262 | [-0,029; 0,887] | Tidak signifikan, ditolak |
| H2: X2 -> M -> Y (a2 x b) | 0,040 | [-0,063; 0,271] | Tidak signifikan, ditolak |
| H3: M -> Y (b) | 0,380 | [-0,027; 1,074] | Tidak signifikan, ditolak |

Ketiga CI memuat angka nol, jadi ketiga hipotesis ditolak.

## Tafsiran yang tertulis di notebook (pakai ini, jangan menafsir sendiri)

- Keputusan hipotesis mengikuti bootstrap: H1, H2, dan H3 semuanya ditolak karena 95% CI memuat nol.
- Regresi OLS dan uji Sobel memberi hasil berbeda untuk H1 dan H3 (keduanya signifikan di sana). Bila ditanya, sebutkan bahwa notebook memakai bootstrap sebagai keputusan akhir, dan regresi/Sobel adalah analisis pendukung.
- Hipotesis ditolak berarti pengaruhnya belum terbukti signifikan pada sampel 99 responden ini, bukan terbukti tidak ada.
- Notebook memunculkan peringatan teknis semopy saat bootstrap ("divide by zero", "Fisher Information Matrix is not PD"); proses tetap selesai.

---

## [LAPORAN] Laporan Analisis SEM Riset CBL, 3 hipotesis

Sumber laporan: Google Colab "riset_CBL baru 1" dan spreadsheet Data_Per_Dimensi_Kelompok_Hebat. Uji hipotesis: bootstrap 5.000 resample.

Ringkasan: sampel valid 99 (dari 107; 8 dikeluarkan karena var_butir <= 0,30, jawabannya seragam: R010, R012, R017, R022, R026, R034, R045, R096). H1 mediasi X1 = 0,262 ditolak; H2 mediasi X2 = 0,040 ditolak; H3 M -> Y = 0,380 ditolak.

1. Profil & deskriptif: seluruh responden angkatan 2025; laki-laki 55 (55,6%), perempuan 44 (44,4%). Platform utama: TikTok 48 (48,5%), Instagram 42 (42,4%), YouTube 7 (7,1%), LinkedIn 1 (1,0%), X (Twitter) 1 (1,0%); 90,9% TikTok atau Instagram.

| Kode | Variabel | Jumlah butir | Mean | SD | Peran |
|---|---|---|---|---|---|
| X1 | Kompetensi digital | 12 | 3,864 | 0,493 | Independen |
| X2 | Intensitas media sosial | 7 | 3,159 | 0,690 | Independen |
| M | Efikasi diri karier | 8 | 3,953 | 0,582 | Mediasi |
| Y | Keyakinan keputusan karier | 9 | 3,734 | 0,591 | Dependen |

X1 memakai 12 butir karena KD5 dan KD12 dikeluarkan.

2. Reliabilitas & validitas: alpha X1 0,744 (14 butir) dan 0,756 setelah KD5 dan KD12 dibuang (12 butir); X2 0,728; M 0,842; Y 0,808. Butir tidak valid hanya KD5 (0,129) dan KD12 (0,123), di bawah r tabel 0,198. Setelah keduanya dibuang, semua butir X1 valid (r 0,246 sampai 0,565).
Uji asumsi regresi (14 butir / 12 butir): normalitas Shapiro-Wilk persamaan M 0,061 / 0,027, persamaan Y 0,107 / 0,152 (kriteria p > 0,05). Breusch-Pagan M 0,222 / 0,190, Y 0,013 / 0,008 (kriteria p > 0,05; persamaan Y tidak memenuhi). VIF variabel 1,00-1,43 (aman, < 10).

3. Model pengukuran: loading M dan Y 0,65-0,88 (valid). X1.4 0,373 dan X1.5 0,466 di bawah 0,50. X2 Heywood case (X2.1 = 1,000; X2.2 = 0,368, p = 0,463). VIF indikator 1,283-2,753. AVE: X1 0,31; X2 0,57; M 0,60; Y 0,47 (batas 0,50).

4. Koefisien jalur terstandar (ML; DWLS dihitung ulang dari data, tidak ada di Colab):
| Jalur | beta ML | p ML | beta DWLS | p DWLS | Uji ML |
|---|---|---|---|---|---|
| a1 X1 -> M | 0,690 | < 0,001 | 0,651 | < 0,001 | Signifikan |
| a2 X2 -> M | 0,105 | 0,553 | 0,172 | 0,149 | Tidak signifikan |
| b M -> Y | 0,380 | 0,034 | 0,401 | 0,031 | Signifikan |
| c1 X1 -> Y | 0,454 | 0,026 | 0,417 | 0,035 | Signifikan |
| c2 X2 -> Y | -0,026 | 0,806 | 0,035 | 0,728 | Tidak signifikan |

5. Uji hipotesis bootstrap (percentile, 5.000 resample, seed 42, semua berhasil; diterima bila 95% CI tidak memuat nol dan estimasi positif):
- H1 kompetensi digital -> keyakinan keputusan karier melalui efikasi diri: 0,262, CI [-0,029; 0,887], ditolak.
- H2 intensitas media sosial -> keyakinan keputusan karier melalui efikasi diri: 0,040, CI [-0,063; 0,271], ditolak.
- H3 efikasi diri -> keyakinan keputusan karier: 0,380, CI [-0,027; 1,074], ditolak.
Temuan: jalur M -> Y signifikan pada uji ML (p = 0,034) tetapi tidak pada bootstrap; keputusan H3 mengikuti bootstrap, sesuai Colab.
Keterbatasan: X2 hanya 2 indikator dan mengalami Heywood case, jadi pengukurannya lemah. Hipotesis ditolak berarti pengaruhnya belum terbukti pada sampel ini, bukan terbukti tidak ada. Riset lanjutan perlu sampel lebih banyak dan X2 dengan 3-4 indikator.
Pembanding regresi OLS dan uji Sobel (efek, p): H1 0,283 (< 0,001) di Colab 14 butir, 0,249 (< 0,001) dihitung ulang 12 butir; H2 0,049 (0,131) dan 0,050 (0,119); H3 0,417 (< 0,001) dan 0,413 (< 0,001). Bootstrap SEM: ketiganya ditolak.

6. Catatan laporan: OLS dan Sobel menyatakan H1 dan H3 signifikan, bootstrap SEM tidak; laporan mengikuti bootstrap. Laporan dan Colab tidak menulis alasan statistik memilih bootstrap; jangan mengarang alasannya. Cukup katakan keputusan akhir mengikuti bootstrap, sesuai notebook Colab. Solusi ML kemungkinan optimum lokal: ada solusi dengan chi² lebih kecil (93,02 vs 95,90, df 59) dengan a1 0,647, a2 0,164, b 0,355.
Asal angka: deskriptif, alpha, korelasi butir, OLS, Sobel, uji asumsi dari Colab; koefisien SEM, diagram jalur, dan CI dari Colab; profil responden, VIF indikator, DWLS, dan angka 12 butir dihitung ulang dari spreadsheet (tidak ada di Colab).

