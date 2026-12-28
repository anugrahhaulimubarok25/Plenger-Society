# Plenger Society — Web APK Keanggotaan

Aplikasi web keanggotaan (PWA / Web APK) untuk **Plenger Society**.

## Fitur Utama
- **Sistem Login & Daftar Anggota**: Mendukung peran `Admin`, `Bendahara`, dan `Anggota`.
- **Beranda (Dashboard)**: Ringkasan jumlah anggota, saldo kas, pemasukan, pengeluaran, berita terbaru, dan agenda terdekat.
- **Info Anggota**: Direktori anggota, pencarian, filter status/iuran, serta tambah/edit/hapus anggota (khusus Admin).
- **Pencatat Keuangan**: Catat pemasukan & pengeluaran, rasio kas, filter transaksi, dan **Export CSV**.
- **Berita Organisasi**: Pengumuman, laporan, dan info kegiatan organisasi.
- **Agenda & Event**: Jadwal kegiatan dengan tombol konfirmasi hadir (RSVP).
- **Kartu Anggota Digital (E-Card)**: Kartu identitas resmi anggota + dukungan **Install Web APK** (PWA) dan Dark Mode.

## Akun Demo Bawaan
- **Admin**: `admin@plenger.org` / `admin123`
- **Bendahara**: `bendahara@plenger.org` / `kas123`
- **Anggota**: `dimas@plenger.org` / `anggota123`

## Cara Publikasi Gratis (Vercel / Netlify)
1. **Vercel (Rekomendasi)**:
   - Buat akun gratis di https://vercel.com.
   - Upload folder `plenger-society` ke GitHub (atau pakai Vercel CLI), lalu klik **Add New Project** -> pilih repo -> **Deploy** (tidak perlu build command karena ini static web app).
2. **Netlify Drop (Paling Cepat Tanpa GitHub)**:
   - Buka https://app.netlify.com/drop, lalu seret (drag & drop) folder `plenger-society` ke halaman tersebut. Langsung online dalam hitungan detik!
3. **Cloudflare Pages / GitHub Pages**:
   - Juga gratis dan cocok untuk aplikasi statis ini.

## Cara Menghubungkan ke Database Cloud (Supabase Gratis)
1. Daftar gratis di https://supabase.com dan buat proyek baru.
2. Buka menu **SQL Editor** di Supabase, salin isi file `supabase-schema.sql`, lalu klik **Run**.
3. Buka **Project Settings -> API** di Supabase, salin **Project URL** dan **anon public key**.
4. Buka `config.js`, isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY`, lalu ubah `USE_SUPABASE: true`.
5. Deploy ulang ke Vercel/Netlify.
