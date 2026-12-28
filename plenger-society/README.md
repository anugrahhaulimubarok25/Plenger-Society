# Plenger Society — Web APK Keanggotaan & Mutabaah

Aplikasi web keanggotaan (PWA / Web APK) resmi untuk **25 anggota Plenger Society**.

## Fitur Utama
- **Login Khusus 25 Akun Resmi**: Pendaftaran umum & tombol login demo dihapus. Hanya email & password terdaftar yang dapat masuk (password awal semua anggota: `01022015`, bisa diganti sendiri di menu **Kartu & Akun**).
- **Info Anggota**: Direktori lengkap berisi **Nama**, **Gmail**, **Jabatan** (`Ketua Angkatan`, `Wakil Ketua Angkatan`, `Bendahara`, `Anggota`), dan **Akses Web** (`Admin`, `Bendahara`, `Anggota`).
- **Kas Plenger (Organisasi)**: **Hanya Bendahara** (`Muhammad Azkal Azkiya` & `Muhammad Ibnu Habibi`) yang dapat mencatat, mengedit, dan menghapus kas organisasi. Anggota lain & Admin hanya bisa melihat laporan dan Export CSV.
- **Keuangan Pribadi**: Catat pemasukan & pengeluaran pribadi (tambah, edit, hapus, filter, Export CSV). Data tersimpan **privat per akun masing-masing**.
- **Tadarus & Murojaah Al-Qur'an + Peringkat**:
  - Catat & kelola riwayat tadarus/murojaah pribadi (jumlah halaman, surat/juz, catatan privat).
  - **Peringkat Anggota** terbanyak (Semua Waktu / Bulan Ini / 7 Hari Terakhir; Gabungan / Tadarus / Murojaah) yang dapat dilihat oleh seluruh anggota.
- **Berita & Artikel Organisasi**: Format artikel editorial (artikel utama, ringkasan, estimasi waktu baca, gambar sampul opsional). Hak edit/tulis/hapus khusus **Admin**, **Ketua Angkatan**, **Wakil Ketua Angkatan**, dan **Randika Surya Wijaya (`Editor Berita`)**.
- **Notifikasi Masuk**: Lonceng notifikasi + badge jumlah belum dibaca + toast pop-up + opsi notifikasi perangkat apabila ada **berita** atau **agenda baru**.
- **Tema Sesuai Icon Aplikasi**: Obsidian Black, Crimson Red, Metallic Silver, & Warm Amber (dengan tombol toggle mode Terang).
- **Menu Download Web APK di Halaman Login**: Menonjol namun tetap menjaga fokus utama pada form login.
- **Agenda & Event (RSVP), Kartu Anggota Digital (E-Card), & Install Web APK**.

## Cara Update Database Supabase
1. Buka **SQL Editor** di dashboard Supabase.
2. Salin isi `supabase-schema.sql`, tempel, lalu klik **Run** → pilih **Run without RLS**.
3. Pastikan file `config.js` di GitHub **TIDAK tertimpa** (biarkan yang sudah berisi URL & key Supabase Anda!).

## File yang Di-upload ke GitHub (dalam folder `plenger-society/`)
- `index.html`
- `styles.css`
- `db.js`
- `app.js`
- `sw.js`
- `supabase-schema.sql`
- `README.md`

*(Jangan upload ulang `config.js` dari komputer agar kredensial Supabase di GitHub tidak hilang!)*
