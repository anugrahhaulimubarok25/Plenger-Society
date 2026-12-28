// Layer Data Plenger Society
// Mendukung LocalStorage (default) dan Supabase Cloud Database (opsional via config.js)

(function () {
  const STORAGE_KEY = "plenger_society_db_v1";
  const SESSION_KEY = "plenger_society_session_v1";

  const DEFAULT_DATA = {
    members: [
      {
        id: "m1",
        member_code: "PS-001",
        name: "Raka Pratama",
        email: "admin@plenger.org",
        password: "admin123",
        role: "Admin",
        division: "Pengurus Inti",
        phone: "0812-3456-7890",
        dues_status: "Lunas",
        status: "Aktif",
        joined_at: "2024-01-15"
      },
      {
        id: "m2",
        member_code: "PS-002",
        name: "Sinta Maharani",
        email: "bendahara@plenger.org",
        password: "kas123",
        role: "Bendahara",
        division: "Keuangan",
        phone: "0813-9876-5432",
        dues_status: "Lunas",
        status: "Aktif",
        joined_at: "2024-02-01"
      },
      {
        id: "m3",
        member_code: "PS-003",
        name: "Dimas Wijaya",
        email: "dimas@plenger.org",
        password: "anggota123",
        role: "Anggota",
        division: "Kreatif & Media",
        phone: "0856-1122-3344",
        dues_status: "Lunas",
        status: "Aktif",
        joined_at: "2024-03-10"
      },
      {
        id: "m4",
        member_code: "PS-004",
        name: "Nadia Putri",
        email: "nadia@plenger.org",
        password: "anggota123",
        role: "Anggota",
        division: "Humas & Sosial",
        phone: "0878-4455-6677",
        dues_status: "Belum Lunas",
        status: "Aktif",
        joined_at: "2024-05-20"
      }
    ],
    transactions: [
      {
        id: "t1",
        type: "Pemasukan",
        category: "Iuran Wajib",
        amount: 1500000,
        description: "Iuran kas bulanan anggota periode Desember",
        tx_date: "2026-12-05",
        recorded_by: "Sinta Maharani"
      },
      {
        id: "t2",
        type: "Pemasukan",
        category: "Donasi",
        amount: 750000,
        description: "Donasi acara bakti sosial akhir tahun",
        tx_date: "2026-12-10",
        recorded_by: "Sinta Maharani"
      },
      {
        id: "t3",
        type: "Pengeluaran",
        category: "Acara",
        amount: 620000,
        description: "Konsumsi & perlengkapan kopi darat Plenger Society",
        tx_date: "2026-12-15",
        recorded_by: "Sinta Maharani"
      },
      {
        id: "t4",
        type: "Pengeluaran",
        category: "Operasional",
        amount: 180000,
        description: "Cetak ID card anggota baru & alat tulis",
        tx_date: "2026-12-20",
        recorded_by: "Raka Pratama"
      }
    ],
    news: [
      {
        id: "n1",
        title: "Rapat Kerja & Kopdar Akhir Tahun Plenger Society 2026",
        category: "Pengumuman",
        content: "Halo seluruh anggota Plenger Society! Kami mengundang seluruh anggota aktif untuk hadir pada acara Rapat Kerja & Kopdar Akhir Tahun. Agenda meliputi evaluasi program kerja, laporan kas tahunan, serta pemilihan koordinator divisi baru. Harap konfirmasi kehadiran melalui menu Agenda Kegiatan.",
        author: "Raka Pratama",
        pinned: true,
        published_at: "2026-12-22"
      },
      {
        id: "n2",
        title: "Laporan Transparansi Kas Organisasi Bulan Desember",
        category: "Laporan",
        content: "Pengurus divisi keuangan telah merilis rekapitulasi pemasukan dan pengeluaran bulan Desember. Seluruh anggota dapat memantau mutasi kas secara real-time melalui menu Pencatat Keuangan. Terima kasih bagi anggota yang sudah tertib membayar iuran bulanan.",
        author: "Sinta Maharani",
        pinned: false,
        published_at: "2026-12-24"
      },
      {
        id: "n3",
        title: "Pembukaan Pendaftaran Anggota Baru Gelombang 1",
        category: "Kegiatan",
        content: "Plenger Society membuka kesempatan bagi teman-teman yang ingin bergabung di divisi Kreatif, Humas, maupun Sosial. Anggota yang sudah terdaftar dapat langsung membagikan link registrasi portal ini.",
        author: "Dimas Wijaya",
        pinned: false,
        published_at: "2026-12-26"
      }
    ],
    events: [
      {
        id: "e1",
        title: "Kopdar & Rapat Akhir Tahun",
        event_date: "2027-01-10",
        location: "Basecamp Plenger, Jakarta Selatan",
        description: "Pembahasan program kerja 2027 dan makan malam bersama seluruh anggota.",
        attendees: ["m1", "m2", "m3"]
      },
      {
        id: "e2",
        title: "Bakti Sosial Berbagi Sembako",
        event_date: "2027-01-24",
        location: "Panti Asuhan Harapan Bangsa",
        description: "Penyaluran donasi dan paket sembako hasil kas sosial Plenger Society.",
        attendees: ["m1", "m4"]
      }
    ]
  };

  function getSupabaseClient() {
    const cfg = window.PLENGER_CONFIG || {};
    if (cfg.USE_SUPABASE && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase) {
      return window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    }
    return null;
  }

  function loadLocal() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DATA));
      return structuredClone(DEFAULT_DATA);
    }
    try {
      return JSON.parse(raw);
    } catch {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DATA));
      return structuredClone(DEFAULT_DATA);
    }
  }

  function saveLocal(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function uid(prefix) {
    return prefix + "_" + Math.random().toString(36).slice(2, 9);
  }

  window.PlengerDB = {
    isCloud() {
      return !!getSupabaseClient();
    },

    getSession() {
      try {
        return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      } catch {
        return null;
      }
    },

    setSession(user) {
      if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      else localStorage.removeItem(SESSION_KEY);
    },

    async login(email, password) {
      const sb = getSupabaseClient();
      const cleanEmail = email.trim().toLowerCase();
      if (sb) {
        const { data, error } = await sb
          .from("members")
          .select("*")
          .eq("email", cleanEmail)
          .eq("password", password)
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error("Email atau password salah.");
        this.setSession(data);
        return data;
      }
      const db = loadLocal();
      const user = db.members.find(
        (m) => m.email.toLowerCase() === cleanEmail && m.password === password
      );
      if (!user) throw new Error("Email atau password salah.");
      this.setSession(user);
      return user;
    },

    async register({ name, email, password, division, phone }) {
      const sb = getSupabaseClient();
      const cleanEmail = email.trim().toLowerCase();
      const today = new Date().toISOString().slice(0, 10);

      if (sb) {
        const { count } = await sb.from("members").select("*", { count: "exact", head: true });
        const code = "PS-" + String((count || 0) + 1).padStart(3, "0");
        const { data, error } = await sb
          .from("members")
          .insert({
            member_code: code,
            name: name.trim(),
            email: cleanEmail,
            password,
            role: "Anggota",
            division: division || "Umum",
            phone: phone || "",
            dues_status: "Belum Lunas",
            status: "Aktif",
            joined_at: today
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        this.setSession(data);
        return data;
      }

      const db = loadLocal();
      if (db.members.some((m) => m.email.toLowerCase() === cleanEmail)) {
        throw new Error("Email sudah terdaftar.");
      }
      const code = "PS-" + String(db.members.length + 1).padStart(3, "0");
      const newMember = {
        id: uid("m"),
        member_code: code,
        name: name.trim(),
        email: cleanEmail,
        password,
        role: "Anggota",
        division: division || "Umum",
        phone: phone || "",
        dues_status: "Belum Lunas",
        status: "Aktif",
        joined_at: today
      };
      db.members.push(newMember);
      saveLocal(db);
      this.setSession(newMember);
      return newMember;
    },

    async getAll() {
      const sb = getSupabaseClient();
      if (sb) {
        const [m, t, n, e] = await Promise.all([
          sb.from("members").select("*").order("member_code", { ascending: true }),
          sb.from("transactions").select("*").order("tx_date", { ascending: false }),
          sb.from("news").select("*").order("pinned", { ascending: false }).order("published_at", { ascending: false }),
          sb.from("events").select("*").order("event_date", { ascending: true })
        ]);
        return {
          members: m.data || [],
          transactions: t.data || [],
          news: n.data || [],
          events: e.data || []
        };
      }
      return loadLocal();
    },

    async saveMember(member) {
      const sb = getSupabaseClient();
      if (sb) {
        if (member.id) {
          const { error } = await sb.from("members").update(member).eq("id", member.id);
          if (error) throw new Error(error.message);
        } else {
          const { count } = await sb.from("members").select("*", { count: "exact", head: true });
          member.member_code = "PS-" + String((count || 0) + 1).padStart(3, "0");
          const { error } = await sb.from("members").insert(member);
          if (error) throw new Error(error.message);
        }
        return;
      }
      const db = loadLocal();
      if (member.id) {
        const idx = db.members.findIndex((x) => x.id === member.id);
        if (idx >= 0) db.members[idx] = { ...db.members[idx], ...member };
      } else {
        member.id = uid("m");
        member.member_code = "PS-" + String(db.members.length + 1).padStart(3, "0");
        member.joined_at = member.joined_at || new Date().toISOString().slice(0, 10);
        db.members.push(member);
      }
      saveLocal(db);
    },

    async deleteMember(id) {
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("members").delete().eq("id", id);
        return;
      }
      const db = loadLocal();
      db.members = db.members.filter((m) => m.id !== id);
      saveLocal(db);
    },

    async addTransaction(tx) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("transactions").insert(tx);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.transactions.unshift({ id: uid("t"), ...tx });
      saveLocal(db);
    },

    async deleteTransaction(id) {
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("transactions").delete().eq("id", id);
        return;
      }
      const db = loadLocal();
      db.transactions = db.transactions.filter((t) => t.id !== id);
      saveLocal(db);
    },

    async addNews(article) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("news").insert(article);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.news.unshift({ id: uid("n"), ...article });
      saveLocal(db);
    },

    async deleteNews(id) {
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from("news").delete().eq("id", id);
        return;
      }
      const db = loadLocal();
      db.news = db.news.filter((n) => n.id !== id);
      saveLocal(db);
    },

    async addEvent(evt) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("events").insert(evt);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.events.push({ id: uid("e"), attendees: [], ...evt });
      saveLocal(db);
    },

    async toggleRsvp(eventId, userId) {
      const sb = getSupabaseClient();
      if (sb) {
        const { data } = await sb.from("events").select("attendees").eq("id", eventId).single();
        const list = data?.attendees || [];
        const next = list.includes(userId) ? list.filter((x) => x !== userId) : [...list, userId];
        await sb.from("events").update({ attendees: next }).eq("id", eventId);
        return;
      }
      const db = loadLocal();
      const evt = db.events.find((e) => e.id === eventId);
      if (!evt) return;
      evt.attendees = evt.attendees || [];
      if (evt.attendees.includes(userId)) {
        evt.attendees = evt.attendees.filter((x) => x !== userId);
      } else {
        evt.attendees.push(userId);
      }
      saveLocal(db);
    },

    resetDemo() {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(SESSION_KEY);
    }
  };
})();
