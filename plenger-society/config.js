// Konfigurasi Plenger Society
// Secara default aplikasi berjalan menggunakan LocalStorage (mode demo/offline).
// Untuk menghubungkan ke database cloud Supabase:
// 1. Buat proyek gratis di https://supabase.com
// 2. Jalankan SQL dari file supabase-schema.sql di SQL Editor Supabase
// 3. Isi SUPABASE_URL dan SUPABASE_ANON_KEY di bawah ini, lalu ubah USE_SUPABASE menjadi true.

window.PLENGER_CONFIG = {
  APP_NAME: "Plenger Society",
  USE_SUPABASE: false,
  SUPABASE_URL: "",      // Contoh: "https://xyzcompany.supabase.co"
  SUPABASE_ANON_KEY: ""  // Contoh: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
};
