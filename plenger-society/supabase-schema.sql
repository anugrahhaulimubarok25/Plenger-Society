-- Jalankan skrip ini di SQL Editor pada proyek Supabase Anda (https://supabase.com)
-- untuk membuat tabel Plenger Society secara otomatis.

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  member_code text unique not null,
  name text not null,
  email text unique not null,
  password text not null,
  role text not null default 'Anggota', -- 'Admin', 'Bendahara', 'Anggota'
  division text not null default 'Umum',
  phone text default '',
  dues_status text not null default 'Lunas', -- 'Lunas', 'Belum Lunas'
  status text not null default 'Aktif', -- 'Aktif', 'Nonaktif'
  joined_at date not null default current_date,
  created_at timestamptz default now()
);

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

create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Pengumuman',
  content text not null,
  author text not null,
  pinned boolean default false,
  published_at date not null default current_date,
  created_at timestamptz default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null,
  location text not null,
  description text not null,
  attendees text[] default '{}',
  created_at timestamptz default now()
);

-- Contoh data awal (opsional)
insert into public.members (member_code, name, email, password, role, division, phone, dues_status, joined_at)
values
  ('PS-001', 'Raka Pratama', 'admin@plenger.org', 'admin123', 'Admin', 'Pengurus Inti', '0812-3456-7890', 'Lunas', '2024-01-15'),
  ('PS-002', 'Sinta Maharani', 'bendahara@plenger.org', 'kas123', 'Bendahara', 'Keuangan', '0813-9876-5432', 'Lunas', '2024-02-01'),
  ('PS-003', 'Dimas Wijaya', 'dimas@plenger.org', 'anggota123', 'Anggota', 'Kreatif & Media', '0856-1122-3344', 'Lunas', '2024-03-10')
on conflict (email) do nothing;

-- Catatan Keamanan:
-- Untuk produksi, disarankan mengaktifkan Row Level Security (RLS)
-- atau menggunakan Supabase Auth untuk manajemen password yang lebih aman.
