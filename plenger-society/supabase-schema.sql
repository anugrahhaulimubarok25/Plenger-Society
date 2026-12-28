-- Skrip Update Database Plenger Society (25 Anggota Resmi + Keuangan Pribadi + Tadarus & Murojaah)
-- Jalankan di SQL Editor Supabase (klik "Run without RLS" jika muncul peringatan).

-- 1. Pastikan kolom jabatan tersedia di tabel members
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  member_code text unique not null,
  name text not null,
  email text unique not null,
  password text not null,
  role text not null default 'Anggota', -- Akses Web: 'Admin', 'Bendahara', 'Anggota'
  jabatan text not null default 'Anggota', -- 'Ketua Angkatan', 'Wakil Ketua Angkatan', 'Bendahara', 'Anggota'
  division text not null default 'Anggota',
  phone text default '',
  dues_status text not null default 'Lunas',
  status text not null default 'Aktif',
  joined_at date not null default current_date,
  created_at timestamptz default now()
);

alter table public.members
  add column if not exists jabatan text not null default 'Anggota';

-- 2. Tabel Kas Organisasi Plenger Society (Hanya Bendahara yang bisa edit/catat)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('Pemasukan', 'Pengeluaran')),
  category text not null,
  amount bigint not null check (amount > 0),
  description text not null,
  tx_date date not null default current_date,
  recorded_by text not null,
  created_at timestamptz default now()
);

-- 3. Tabel Berita Organisasi (mendukung format artikel: ringkasan & gambar sampul opsional)
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text default '',
  category text not null default 'Pengumuman',
  cover_url text default '',
  content text not null,
  author text not null,
  pinned boolean default false,
  published_at date not null default current_date,
  created_at timestamptz default now()
);

alter table public.news
  add column if not exists subtitle text default '',
  add column if not exists cover_url text default '';

-- 4. Tabel Agenda & Event
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null,
  location text not null,
  description text not null,
  attendees text[] default '{}',
  created_at timestamptz default now()
);

-- 5. Tabel BARU: Pencatat Keuangan Pribadi (per akun anggota)
create table if not exists public.personal_transactions (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  type text not null check (type in ('Pemasukan', 'Pengeluaran')),
  category text not null,
  amount bigint not null check (amount > 0),
  description text not null,
  tx_date date not null default current_date,
  created_at timestamptz default now()
);

create index if not exists idx_personal_tx_email on public.personal_transactions (user_email);

-- 6. Tabel BARU: Pencatat Tadarus & Murojaah Al-Qur'an (per akun + peringkat publik)
create table if not exists public.quran_logs (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  member_name text not null,
  log_type text not null check (log_type in ('Tadarus', 'Murojaah')),
  pages integer not null check (pages > 0),
  surah_juz text not null,
  notes text default '',
  log_date date not null default current_date,
  created_at timestamptz default now()
);

create index if not exists idx_quran_logs_email on public.quran_logs (user_email);
create index if not exists idx_quran_logs_date on public.quran_logs (log_date);

-- 7. Hapus akun demo lama agar HANYA 25 akun resmi yang bisa login
delete from public.members
where email in ('admin@plenger.org', 'bendahara@plenger.org', 'dimas@plenger.org', 'nadia@plenger.org');

-- 8. Masukkan 25 akun resmi Plenger Society
insert into public.members (member_code, name, email, password, role, jabatan, division, phone, dues_status, status, joined_at)
values
  ('PS-001', 'Abiyyu Afkham', 'abiyyuafkham25@tahfizhdulido.com', '01022015', 'Anggota', 'Wakil Ketua Angkatan', 'Wakil Ketua Angkatan', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-002', 'Ahmad Sayyid Tsaqif', 'ahmadsayyidtsaqif25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-003', 'Albar Rizki Subandi', 'albarrizkisubandi25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-004', 'Anugrah Hauli Mubarok', 'anugrahhaulimubarok25@tahfizhdulido.com', '01022015', 'Admin', 'Anggota', 'Admin Web', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-005', 'Arzaki Nawawi', 'arzakinawawi25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-006', 'Bardan Nuran Hairafasha', 'bardannuranhairafasha25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-007', 'Bayu Ihsan Kamil', 'bayuihsankamil25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-008', 'M. Dika Prasetya', 'mdikaprasetya25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-009', 'Mohammad Fawaz Farazdaq', 'mohammadfawazfarazdaq25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-010', 'Muhamad Haikal Assidiq', 'muhamadhaikalassidiq25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-011', 'Muhammad Alfawwaz Jalmani', 'muhammadalfawwazjalmani25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-012', 'Muhammad Ataya Fikri Natanegara', 'muhammadatayafikrinatanegara25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-013', 'Muhammad Azkal Azkiya', 'muhammadazkalazkiya25@tahfizhdulido.com', '01022015', 'Bendahara', 'Bendahara', 'Bendahara', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-014', 'Muhammad Azzam As-Syathibi', 'muhammadazzam@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-015', 'Muhammad Habibur Rahman', 'muhammadhabiburrahman25@tahfizhdulido.com', '01022015', 'Anggota', 'Ketua Angkatan', 'Ketua Angkatan', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-016', 'Muhammad Husein Abdul Qohhar', 'muhammadhuseinabdulqohhar25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-017', 'Muhammad Ibnu Habibi', 'muhammadibnuhabibi25@tahfizhdulido.com', '01022015', 'Bendahara', 'Bendahara', 'Bendahara', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-018', 'Muhammad Irgie Modano', 'muhammadirgiemodano25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-019', 'Muhammad Syahad', 'muhammadsyahad25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-020', 'Muhammad Wildan Al Arsyad', 'muhammadwildanalarsyad25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-021', 'Nazril Muhammad Ilham', 'nazrilmuhammadilham25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-022', 'Rafi Rayan Rusdi', 'rafirayanrusdi25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-023', 'Rahmat Maulana Husen', 'rahmatmaulanahusen25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-024', 'Rais Fardin Wahid Hasibuan', 'raisfardinwahidhasibuan25@tahfizhdulido.com', '01022015', 'Anggota', 'Anggota', 'Anggota', '', 'Lunas', 'Aktif', '2025-07-01'),
  ('PS-025', 'Randika Surya Wijaya', 'randikasuryawijaya25@tahfizhdulido.com', '01022015', 'Editor Berita', 'Anggota', 'Tim Redaksi', '', 'Lunas', 'Aktif', '2025-07-01')
on conflict (email) do update set
  member_code = excluded.member_code,
  name = excluded.name,
  jabatan = excluded.jabatan,
  division = excluded.division,
  role = excluded.role,
  password = excluded.password;

-- 9. Pastikan akses Data API aktif untuk seluruh tabel
grant select, insert, update, delete on
  public.members,
  public.transactions,
  public.news,
  public.events,
  public.personal_transactions,
  public.quran_logs
to anon, authenticated;
