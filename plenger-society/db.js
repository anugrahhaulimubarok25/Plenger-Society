// Layer Data Plenger Society
// Mendukung LocalStorage (mode offline/fallback) dan Supabase Cloud Database (via config.js)

(function () {
  const STORAGE_KEY = "plenger_society_db_v3";
  const SESSION_KEY = "plenger_society_session_v3";

  const OFFICIAL_MEMBERS = [
    ["PS-001", "Abiyyu Afkham", "abiyyuafkham25@tahfizhdulido.com", "01022015", "Anggota", "Wakil Ketua Angkatan"],
    ["PS-002", "Ahmad Sayyid Tsaqif", "ahmadsayyidtsaqif25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-003", "Albar Rizki Subandi", "albarrizkisubandi25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-004", "Anugrah Hauli Mubarok", "anugrahhaulimubarok25@tahfizhdulido.com", "01022015", "Admin", "Anggota"],
    ["PS-005", "Arzaki Nawawi", "arzakinawawi25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-006", "Bardan Nuran Hairafasha", "bardannuranhairafasha25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-007", "Bayu Ihsan Kamil", "bayuihsankamil25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-008", "M. Dika Prasetya", "mdikaprasetya25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-009", "Mohammad Fawaz Farazdaq", "mohammadfawazfarazdaq25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-010", "Muhamad Haikal Assidiq", "muhamadhaikalassidiq25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-011", "Muhammad Alfawwaz Jalmani", "muhammadalfawwazjalmani25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-012", "Muhammad Ataya Fikri Natanegara", "muhammadatayafikrinatanegara25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-013", "Muhammad Azkal Azkiya", "muhammadazkalazkiya25@tahfizhdulido.com", "01022015", "Bendahara", "Bendahara"],
    ["PS-014", "Muhammad Azzam As-Syathibi", "muhammadazzam@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-015", "Muhammad Habibur Rahman", "muhammadhabiburrahman25@tahfizhdulido.com", "01022015", "Anggota", "Ketua Angkatan"],
    ["PS-016", "Muhammad Husein Abdul Qohhar", "muhammadhuseinabdulqohhar25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-017", "Muhammad Ibnu Habibi", "muhammadibnuhabibi25@tahfizhdulido.com", "01022015", "Bendahara", "Bendahara"],
    ["PS-018", "Muhammad Irgie Modano", "muhammadirgiemodano25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-019", "Muhammad Syahad", "muhammadsyahad25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-020", "Muhammad Wildan Al Arsyad", "muhammadwildanalarsyad25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-021", "Nazril Muhammad Ilham", "nazrilmuhammadilham25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-022", "Rafi Rayan Rusdi", "rafirayanrusdi25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-023", "Rahmat Maulana Husen", "rahmatmaulanahusen25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-024", "Rais Fardin Wahid Hasibuan", "raisfardinwahidhasibuan25@tahfizhdulido.com", "01022015", "Anggota", "Anggota"],
    ["PS-025", "Randika Surya Wijaya", "randikasuryawijaya25@tahfizhdulido.com", "01022015", "Editor Berita", "Anggota"]
  ].map(([member_code, name, email, password, role, jabatan], i) => ({
    id: "m" + (i + 1),
    member_code,
    name,
    email,
    password,
    role,
    jabatan,
    division: role === "Admin" ? "Admin Web" : jabatan,
    phone: "",
    dues_status: "Lunas",
    status: "Aktif",
    joined_at: "2025-07-01"
  }));

  const DEFAULT_DATA = {
    members: OFFICIAL_MEMBERS,
    transactions: [],
    news: [
      {
        id: "n1",
        title: "Selamat Datang di Portal Resmi Plenger Society",
        category: "Pengumuman",
        content:
          "Portal ini hanya dapat diakses oleh 25 anggota resmi Plenger Society. Silakan gunakan fitur Keuangan Pribadi dan Pencatat Tadarus & Murojaah Al-Qur'an secara rutin. Jangan lupa ganti password bawaan Anda melalui menu Kartu Anggota / Akun.",
        author: "Anugrah Hauli Mubarok",
        pinned: true,
        published_at: "2026-12-28"
      }
    ],
    events: [],
    personal_transactions: [],
    quran_logs: []
  };

  let cachedClient = null;
  function getSupabaseClient() {
    const cfg = window.PLENGER_CONFIG || {};
    if (cfg.USE_SUPABASE && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase) {
      if (!cachedClient) {
        cachedClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      }
      return cachedClient;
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
      const parsed = JSON.parse(raw);
      return {
        members: parsed.members || structuredClone(OFFICIAL_MEMBERS),
        transactions: parsed.transactions || [],
        news: parsed.news || [],
        events: parsed.events || [],
        personal_transactions: parsed.personal_transactions || [],
        quran_logs: parsed.quran_logs || []
      };
    } catch {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DATA));
      return structuredClone(DEFAULT_DATA);
    }
  }

  function saveLocal(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function uid(prefix) {
    return prefix + "_" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  }

  function normEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function normalizeMember(m) {
    if (!m) return m;
    return {
      ...m,
      email: normEmail(m.email),
      jabatan: m.jabatan || m.division || "Anggota",
      role: m.role || "Anggota"
    };
  }

  window.PlengerDB = {
    isCloud() {
      return !!getSupabaseClient();
    },

    getSession() {
      try {
        const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
        return s ? normalizeMember(s) : null;
      } catch {
        return null;
      }
    },

    setSession(user) {
      if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(normalizeMember(user)));
      else localStorage.removeItem(SESSION_KEY);
    },

    async login(email, password) {
      const sb = getSupabaseClient();
      const cleanEmail = normEmail(email);
      if (sb) {
        const { data, error } = await sb
          .from("members")
          .select("*")
          .eq("email", cleanEmail)
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) throw new Error("Akun Gmail ini tidak terdaftar di Plenger Society.");
        if (data.password !== password) throw new Error("Password salah. Silakan cek kembali.");
        if (data.status === "Nonaktif") throw new Error("Akun Anda sedang dinonaktifkan oleh Admin.");
        const normalized = normalizeMember(data);
        this.setSession(normalized);
        return normalized;
      }
      const db = loadLocal();
      const user = db.members.find((m) => normEmail(m.email) === cleanEmail);
      if (!user) throw new Error("Akun Gmail ini tidak terdaftar di Plenger Society.");
      if (user.password !== password) throw new Error("Password salah. Silakan cek kembali.");
      if (user.status === "Nonaktif") throw new Error("Akun Anda sedang dinonaktifkan oleh Admin.");
      const normalized = normalizeMember(user);
      this.setSession(normalized);
      return normalized;
    },

    async updatePassword(userId, email, newPassword) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb
          .from("members")
          .update({ password: newPassword })
          .eq("id", userId);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      const idx = db.members.findIndex((m) => m.id === userId || normEmail(m.email) === normEmail(email));
      if (idx >= 0) {
        db.members[idx].password = newPassword;
        saveLocal(db);
      }
    },

    async getAll(currentUserEmail) {
      const cleanEmail = normEmail(currentUserEmail);
      const sb = getSupabaseClient();
      if (sb) {
        const [m, t, n, e, p, q] = await Promise.all([
          sb.from("members").select("*").order("member_code", { ascending: true }),
          sb.from("transactions").select("*").order("tx_date", { ascending: false }).order("created_at", { ascending: false }),
          sb.from("news").select("*").order("pinned", { ascending: false }).order("published_at", { ascending: false }),
          sb.from("events").select("*").order("event_date", { ascending: true }),
          cleanEmail
            ? sb.from("personal_transactions").select("*").eq("user_email", cleanEmail).order("tx_date", { ascending: false }).order("created_at", { ascending: false })
            : Promise.resolve({ data: [], error: null }),
          sb.from("quran_logs").select("*").order("log_date", { ascending: false }).order("created_at", { ascending: false })
        ]);
        if (m.error) throw new Error("Tabel members: " + m.error.message);
        if (t.error) throw new Error("Tabel transactions: " + t.error.message);
        if (p.error) console.warn("Tabel personal_transactions belum tersedia:", p.error.message);
        if (q.error) console.warn("Tabel quran_logs belum tersedia:", q.error.message);
        return {
          members: (m.data || []).map(normalizeMember),
          transactions: t.data || [],
          news: n.data || [],
          events: e.data || [],
          personal_transactions: p.data || [],
          quran_logs: q.data || [],
          missingNewTables: !!(p.error || q.error)
        };
      }
      const db = loadLocal();
      return {
        members: db.members.map(normalizeMember),
        transactions: db.transactions,
        news: db.news,
        events: db.events,
        personal_transactions: db.personal_transactions.filter((x) => normEmail(x.user_email) === cleanEmail),
        quran_logs: db.quran_logs,
        missingNewTables: false
      };
    },

    // Members (Admin only)
    async saveMember(member) {
      const sb = getSupabaseClient();
      const payload = {
        ...member,
        email: normEmail(member.email),
        jabatan: member.jabatan || member.division || "Anggota",
        division: member.division || member.jabatan || "Anggota"
      };
      if (sb) {
        if (payload.id) {
          const id = payload.id;
          const { error } = await sb.from("members").update(payload).eq("id", id);
          if (error) throw new Error(error.message);
        } else {
          const { count } = await sb.from("members").select("*", { count: "exact", head: true });
          payload.member_code = "PS-" + String((count || 0) + 1).padStart(3, "0");
          const { error } = await sb.from("members").insert(payload);
          if (error) throw new Error(error.message);
        }
        return;
      }
      const db = loadLocal();
      if (payload.id) {
        const idx = db.members.findIndex((x) => x.id === payload.id);
        if (idx >= 0) db.members[idx] = { ...db.members[idx], ...payload };
      } else {
        payload.id = uid("m");
        payload.member_code = "PS-" + String(db.members.length + 1).padStart(3, "0");
        payload.joined_at = payload.joined_at || new Date().toISOString().slice(0, 10);
        db.members.push(payload);
      }
      saveLocal(db);
    },

    async deleteMember(id) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("members").delete().eq("id", id);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.members = db.members.filter((m) => m.id !== id);
      saveLocal(db);
    },

    // Organization Finance (Bendahara ONLY)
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

    async updateTransaction(id, tx) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("transactions").update(tx).eq("id", id);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      const idx = db.transactions.findIndex((t) => t.id === id);
      if (idx >= 0) db.transactions[idx] = { ...db.transactions[idx], ...tx };
      saveLocal(db);
    },

    async deleteTransaction(id) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("transactions").delete().eq("id", id);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.transactions = db.transactions.filter((t) => t.id !== id);
      saveLocal(db);
    },

    // Personal Finance (private per user_email)
    async addPersonalTransaction(tx) {
      const payload = { ...tx, user_email: normEmail(tx.user_email) };
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("personal_transactions").insert(payload);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.personal_transactions.unshift({ id: uid("pt"), ...payload });
      saveLocal(db);
    },

    async updatePersonalTransaction(id, tx, ownerEmail) {
      const cleanEmail = normEmail(ownerEmail);
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb
          .from("personal_transactions")
          .update(tx)
          .eq("id", id)
          .eq("user_email", cleanEmail);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      const idx = db.personal_transactions.findIndex(
        (t) => t.id === id && normEmail(t.user_email) === cleanEmail
      );
      if (idx >= 0) db.personal_transactions[idx] = { ...db.personal_transactions[idx], ...tx };
      saveLocal(db);
    },

    async deletePersonalTransaction(id, ownerEmail) {
      const cleanEmail = normEmail(ownerEmail);
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb
          .from("personal_transactions")
          .delete()
          .eq("id", id)
          .eq("user_email", cleanEmail);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.personal_transactions = db.personal_transactions.filter(
        (t) => !(t.id === id && normEmail(t.user_email) === cleanEmail)
      );
      saveLocal(db);
    },

    // Tadarus & Murojaah (private edit/delete, public leaderboard totals)
    async addQuranLog(log) {
      const payload = { ...log, user_email: normEmail(log.user_email) };
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("quran_logs").insert(payload);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.quran_logs.unshift({ id: uid("q"), ...payload });
      saveLocal(db);
    },

    async updateQuranLog(id, log, ownerEmail) {
      const cleanEmail = normEmail(ownerEmail);
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb
          .from("quran_logs")
          .update(log)
          .eq("id", id)
          .eq("user_email", cleanEmail);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      const idx = db.quran_logs.findIndex(
        (x) => x.id === id && normEmail(x.user_email) === cleanEmail
      );
      if (idx >= 0) db.quran_logs[idx] = { ...db.quran_logs[idx], ...log };
      saveLocal(db);
    },

    async deleteQuranLog(id, ownerEmail) {
      const cleanEmail = normEmail(ownerEmail);
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb
          .from("quran_logs")
          .delete()
          .eq("id", id)
          .eq("user_email", cleanEmail);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.quran_logs = db.quran_logs.filter(
        (x) => !(x.id === id && normEmail(x.user_email) === cleanEmail)
      );
      saveLocal(db);
    },

    // News (Artikel)
    async addNews(article) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("news").insert(article);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.news.unshift({ id: uid("n"), created_at: new Date().toISOString(), ...article });
      saveLocal(db);
    },

    async updateNews(id, article) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("news").update(article).eq("id", id);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      const idx = db.news.findIndex((n) => n.id === id);
      if (idx >= 0) db.news[idx] = { ...db.news[idx], ...article };
      saveLocal(db);
    },

    async deleteNews(id) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("news").delete().eq("id", id);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.news = db.news.filter((n) => n.id !== id);
      saveLocal(db);
    },

    // Events
    async addEvent(evt) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("events").insert(evt);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.events.push({ id: uid("e"), attendees: [], created_at: new Date().toISOString(), ...evt });
      saveLocal(db);
    },

    async updateEvent(id, evt) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("events").update(evt).eq("id", id);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      const idx = db.events.findIndex((e) => e.id === id);
      if (idx >= 0) db.events[idx] = { ...db.events[idx], ...evt };
      saveLocal(db);
    },

    async deleteEvent(id) {
      const sb = getSupabaseClient();
      if (sb) {
        const { error } = await sb.from("events").delete().eq("id", id);
        if (error) throw new Error(error.message);
        return;
      }
      const db = loadLocal();
      db.events = db.events.filter((e) => e.id !== id);
      saveLocal(db);
    },

    async toggleRsvp(eventId, userId) {
      const sb = getSupabaseClient();
      if (sb) {
        const { data } = await sb.from("events").select("attendees").eq("id", eventId).single();
        const list = data?.attendees || [];
        const next = list.includes(userId) ? list.filter((x) => x !== userId) : [...list, userId];
        const { error } = await sb.from("events").update({ attendees: next }).eq("id", eventId);
        if (error) throw new Error(error.message);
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
