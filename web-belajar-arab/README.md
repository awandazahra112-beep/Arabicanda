# Al-Arabiyyah Lil Hayah (العربية للحياة)
### Platform Web Pembelajaran Bahasa Arab Interaktif Kelas 11 MA/SMA (Maharah Qira'ah)

Aplikasi web modern berbasis **HTML5 murni, CSS3, JavaScript, dan Database SQLite** yang dirancang khusus untuk pembelajaran bahasa Arab kelas 11 dengan pendekatan edukatif interaktif, dilengkapi audio pelafalan harakat otomatis dan 10 latihan soal isian singkat per materi.

---

## 🌟 Pembaruan: HTML Penuh & Database SQLite

Sesuai permintaan:
1. **Database diganti ke SQLite (`database.sqlite`)**:
   - Tidak memerlukan instalasi atau konfigurasi server MySQL / phpMyAdmin.
   - Database SQLite mandiri, ringan, dan portabel dalam satu file `database.sqlite`.
   - Disertai skrip inisialisasi SQLite otomatis `init_sqlite.php` dan modul client-side engine `assets/js/db.js`.
2. **Berbasis HTML Murni (`.html`)**:
   - Seluruh halaman website telah diubah menjadi file **HTML**:
     - `index.html`: Dashboard Siswa (Indeks 5 Modul Pembelajaran, progres skor & status KKM).
     - `login.html`: Halaman Masuk (Role selector Siswa & Guru, tombol isi otomatis akun demo).
     - `register.html`: Pendaftaran Akun Siswa Baru.
     - `materi1.html`: Modul 1 (الصِّحَّةُ) - Audio kosakata & bacaan + 10 soal isian singkat interaktif.
     - `materi2.html`: Modul 2 (السَّفَرُ وَالسِّيَاحَةُ) - Audio kosakata & bacaan + 10 soal isian singkat interaktif.
     - `materi3.html`: Modul 3 (المَرَافِقُ العَامَّةُ) - Audio kosakata & bacaan + 10 soal isian singkat interaktif.
     - `profil.html`: Profil Siswa & Rekapitulasi Riwayat Nilai Latihan.
     - `admin.html`: Panel Guru / Administrator All-in-One (Dashboard, CRUD Materi, CRUD Soal, CRUD User, Rekapitulasi & Cetak PDF, Alat Kelola SQLite).

---

## 🚀 Cara Menjalankan Aplikasi

### Opsi 1: Langsung Buka di Browser (Paling Praktis Tanpa Server)
1. Buka folder proyek `web-belajar-arab`.
2. Klik dua kali (double-click) file **`index.html`** atau **`login.html`**.
3. Aplikasi akan langsung berjalan di peramban web (Google Chrome, Microsoft Edge, Firefox, dll.) dengan seluruh fitur audio, database SQLite lokal, dan evaluasi 10 latihan soal aktif!

### Opsi 2: Menggunakan Live Server (VS Code)
1. Buka folder `web-belajar-arab` di Visual Studio Code.
2. Klik kanan pada file `index.html` atau `login.html`.
3. Pilih **"Open with Live Server"**.

### Opsi 3: Menggunakan Web Server Lokal (Opsional)
Jika ingin menjalankan melalui local server:
```powershell
npx serve .
# atau
python -m http.server 8000
```
Lalu buka di browser: `http://localhost:8000/index.html` (atau `http://localhost:3000/`).

---

## 🔑 Akun Demo Siap Pakai

| Peran (Role) | Nama Lengkap (Login) | Kata Sandi | Keterangan |
| :--- | :--- | :--- | :--- |
| **Guru (Admin)** | `admin` | `admin123` | Akses penuh Panel Pengelola & CRUD |
| **Siswa (User)** | `Ahmad Fauzi` | `siswa123` | Kelas XI IPA 1 (Akun Siswa Demo) |
| **Siswa (User)** | `Fatimah Zahra` | `siswa123` | Kelas XI IPS 2 (Akun Siswa Demo) |

*(Di halaman `login.html` telah disediakan tombol klik cepat **👨‍🎓 Siswa: Ahmad Fauzi** dan **👨‍🏫 Guru: admin** untuk mengisi kredensial secara instan).*

---

## 📁 Struktur Berkas Proyek

```text
web-belajar-arab/
├── database.sqlite        # File Database SQLite fisik siap pakai
├── index.html             # Dashboard Siswa (Indeks 5 Tombol Materi)
├── login.html             # Halaman Masuk Siswa & Guru
├── register.html          # Halaman Pendaftaran Siswa Baru
├── materi1.html           # Modul Materi 1: Tema Ash-Shihhah + Audio + 10 Soal
├── materi2.html           # Modul Materi 2: Tema As-Safar was-Siyahah + 10 Soal
├── materi3.html           # Modul Materi 3: Tema Al-Marafiq al-'Ammah + 10 Soal
├── profil.html            # Profil Siswa & Riwayat Nilai Latihan
├── admin.html             # Panel Guru/Admin All-in-One (CRUD Materi, Soal, User, Cetak Nilai, SQLite Tool)
├── assets/
│   ├── css/
│   │   ├── style.css      # CSS utama & layout responsif
│   │   ├── materi.css     # CSS tipografi Arab & kartu audio
│   │   └── admin.css      # CSS panel guru & layout cetak PDF
│   └── js/
│       ├── db.js          # SQLite Engine & Data Store mandiri
│       ├── audio.js       # Engine Web Speech API untuk pelafalan Arab
│       ├── quiz.js        # Controller evaluasi kuis & modal skor
│       └── main.js        # Utilitas antarmuka
└── README.md              # Dokumentasi lengkap proyek
```

---

## 🎯 Fitur Pembelajaran Maharah Qira'ah

1. **Audio Pelafalan Harakat Otentik**: Tombol audio 🔊 pada setiap kartu kosakata baru dan pemutar audio teks bacaan Arab.
2. **10 Soal Latihan Isian Singkat per Materi**:
   - Evaluasi cerdas toleran terhadap ada/tidaknya harakat, teks Arab, maupun Latin.
   - Penilaian skor instan (skala 0 - 100) dengan KKM standar 75.
   - Pembahasan kunci jawaban interaktif langsung muncul di bawah masing-masing soal.
3. **Penyimpanan Nilai ke SQLite**:
   - Seluruh nilai tersimpan otomatis dan dapat dilihat rekapitulasinya di halaman profil siswa serta panel guru.
   - Guru dapat mengekspor rekapitulasi nilai ke PDF / cetak print secara rapi.
