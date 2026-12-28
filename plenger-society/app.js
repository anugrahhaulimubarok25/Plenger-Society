// Logika Utama Aplikasi Plenger Society
(function () {
  const state = {
    user: null,
    view: "dashboard",
    data: {
      members: [],
      transactions: [],
      news: [],
      events: [],
      personal_transactions: [],
      quran_logs: [],
      missingNewTables: false
    },
    memberSearch: "",
    memberFilter: "Semua",
    txFilter: "Semua",
    txSearch: "",
    ptxFilter: "Semua",
    ptxSearch: "",
    quranTab: "log", // "log" | "rank"
    quranTypeFilter: "Semua",
    rankPeriod: "all", // "all" | "month" | "week"
    rankType: "all", // "all" | "Tadarus" | "Murojaah"
    newsFilter: "Semua",
    activeArticleId: null,
    historyStack: [],
    deferredInstallPrompt: null
  };

  // Helpers
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatRp(num) {
    return "Rp " + Number(num || 0).toLocaleString("id-ID");
  }

  function formatJuz(pages) {
    const juz = Number(pages || 0) / 20;
    return juz.toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " juz";
  }

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function initials(name) {
    return String(name || "PS")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  }

  function normEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  // Strict Role Helpers
  function isAdmin() {
    return state.user?.role === "Admin";
  }

  function canManageMembers() {
    return isAdmin();
  }

  // HANYA Bendahara yang boleh mencatat / mengedit / menghapus Kas Plenger!
  function canManageFinance() {
    return state.user?.jabatan === "Bendahara" || state.user?.role === "Bendahara";
  }

  // Berita Organisasi: Admin, Ketua Angkatan, Wakil Ketua Angkatan, dan Randika Surya Wijaya (Editor Berita)
  function canManageNews() {
    if (!state.user) return false;
    return (
      state.user.role === "Admin" ||
      state.user.role === "Editor Berita" ||
      state.user.jabatan === "Ketua Angkatan" ||
      state.user.jabatan === "Wakil Ketua Angkatan" ||
      normEmail(state.user.email) === "randikasuryawijaya25@tahfizhdulido.com"
    );
  }

  function canManageEvents() {
    if (!state.user) return false;
    return (
      state.user.role === "Admin" ||
      state.user.role === "Bendahara" ||
      state.user.role === "Editor Berita" ||
      state.user.jabatan === "Ketua Angkatan" ||
      state.user.jabatan === "Wakil Ketua Angkatan" ||
      state.user.jabatan === "Bendahara" ||
      normEmail(state.user.email) === "randikasuryawijaya25@tahfizhdulido.com"
    );
  }

  function estimateReadTime(text) {
    const words = String(text || "").trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 180)) + " menit baca";
  }

  function isSafeUrl(url) {
    const s = String(url || "").trim();
    return (
      s.startsWith("https://") ||
      s.startsWith("http://") ||
      /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s)
    );
  }

  // Helper: baca & kompres gambar sampul artikel (maks 3 MB)
  function processCoverImage(file) {
    const MAX_BYTES = 3 * 1024 * 1024;
    if (!file.type || !file.type.startsWith("image/")) {
      return Promise.reject(new Error("File harus berupa gambar (JPG, PNG, WebP, atau GIF)."));
    }
    if (file.size > MAX_BYTES) {
      return Promise.reject(new Error("Ukuran gambar melebihi batas maksimal 3 MB."));
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
      reader.onload = () => {
        const dataUrl = String(reader.result || "");
        // Jangan kompres GIF animasi
        if (file.type === "image/gif") {
          resolve(dataUrl);
          return;
        }
        const img = new Image();
        img.onerror = () => resolve(dataUrl);
        img.onload = () => {
          const maxW = 1280;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  // Notification helpers (berita & agenda baru)
  let notifTimer = null;
  let lastNotifiedIds = new Set();

  function seenKey() {
    return "plenger_seen_notifs_" + normEmail(state.user?.email || "guest");
  }

  function dismissedKey() {
    return "plenger_dismissed_notifs_" + normEmail(state.user?.email || "guest");
  }

  function getIdSet(key) {
    try {
      return new Set(JSON.parse(localStorage.getItem(key) || "[]"));
    } catch {
      return new Set();
    }
  }

  function saveIdSet(key, set) {
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  }

  function getSeenIds() {
    return getIdSet(seenKey());
  }

  function saveSeenIds(set) {
    saveIdSet(seenKey(), set);
  }

  function getDismissedIds() {
    return getIdSet(dismissedKey());
  }

  function saveDismissedIds(set) {
    saveIdSet(dismissedKey(), set);
  }

  function buildNotifications() {
    const dismissed = getDismissedIds();
    const items = [];
    for (const n of state.data.news || []) {
      const key = "news:" + n.id;
      if (dismissed.has(key)) continue;
      items.push({
        key,
        type: "news",
        id: n.id,
        title: n.title,
        meta: `📰 Berita • ${n.published_at || ""}`,
        date: n.published_at || "",
        created: n.created_at || n.published_at || ""
      });
    }
    for (const ev of state.data.events || []) {
      const key = "event:" + ev.id;
      if (dismissed.has(key)) continue;
      items.push({
        key,
        type: "event",
        id: ev.id,
        title: ev.title,
        meta: `📅 Agenda • ${ev.event_date || ""}`,
        date: ev.event_date || "",
        created: ev.created_at || ev.event_date || ""
      });
    }
    items.sort((a, b) => String(b.created).localeCompare(String(a.created)));
    return items;
  }

  function showToast(text, onOpen, onDismiss) {
    const container = $("#toast-container");
    if (!container) return;
    const t = document.createElement("div");
    t.className = "toast";

    const body = document.createElement("div");
    body.className = "toast-body";
    body.textContent = text;
    body.addEventListener("click", () => {
      t.remove();
      if (onOpen) onOpen();
    });

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast-close";
    closeBtn.setAttribute("aria-label", "Tutup notifikasi");
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      t.remove();
      if (onDismiss) onDismiss();
    });

    t.appendChild(body);
    t.appendChild(closeBtn);
    container.appendChild(t);
    setTimeout(() => t.remove(), 8000);
  }

  function dismissNotification(key) {
    const dismissed = getDismissedIds();
    dismissed.add(key);
    saveDismissedIds(dismissed);
    const seen = getSeenIds();
    seen.add(key);
    saveSeenIds(seen);
    updateNotifications(false);
  }

  async function sendOsNotification(title, body, targetView = "dashboard") {
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    const options = {
      body,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      vibrate: [150, 80, 150],
      tag: "plenger-" + targetView + "-" + Date.now(),
      renotify: true,
      data: { view: targetView, url: "./index.html" }
    };
    // Wajib lewat Service Worker agar popup notifikasi asli bekerja di Android Chrome / Web APK!
    if ("serviceWorker" in navigator) {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (reg && reg.showNotification) {
          await reg.showNotification(title, options);
          return true;
        }
      } catch {}
    }
    try {
      new Notification(title, options);
      return true;
    } catch {
      return false;
    }
  }

  function updateNotifications(showAlerts = false) {
    const badge = $("#notif-badge");
    const listEl = $("#notif-list");
    if (!badge || !listEl || !state.user) return;

    const all = buildNotifications();
    const seen = getSeenIds();
    const unread = all.filter((x) => !seen.has(x.key));

    if (unread.length > 0) {
      badge.textContent = unread.length > 99 ? "99+" : String(unread.length);
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }

    if (showAlerts && unread.length > 0) {
      const fresh = unread.filter((x) => !lastNotifiedIds.has(x.key));
      fresh.slice(0, 2).forEach((item) => {
        const label = item.type === "news" ? "Berita Baru" : "Agenda Baru";
        showToast(
          `🔔 ${label}: ${item.title}`,
          () => openNotificationItem(item),
          () => dismissNotification(item.key)
        );
        sendOsNotification(
          `Plenger Society — ${label}`,
          item.title,
          item.type === "news" ? "news" : "events"
        );
      });
      fresh.forEach((x) => lastNotifiedIds.add(x.key));
    }

    if (!all.length) {
      listEl.innerHTML = `<div style="padding:18px; text-align:center; color:var(--text-muted); font-size:0.86rem;">Tidak ada notifikasi.</div>`;
      return;
    }

    listEl.innerHTML = all.slice(0, 20).map((item) => {
      const isUnread = !seen.has(item.key);
      return `
        <div class="notif-row ${isUnread ? "unread" : ""}">
          <button type="button" class="notif-item" data-nkey="${esc(item.key)}">
            <span class="notif-dot" style="opacity:${isUnread ? 1 : 0};"></span>
            <div style="min-width:0;">
              <strong style="display:block; font-size:0.86rem; line-height:1.3;">${esc(item.title)}</strong>
              <small style="color:var(--text-muted); font-size:0.76rem;">${esc(item.meta)}</small>
            </div>
          </button>
          <button type="button" class="notif-dismiss-btn" data-dismiss="${esc(item.key)}" title="Hapus notifikasi">✕</button>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll(".notif-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = all.find((x) => x.key === btn.dataset.nkey);
        if (item) openNotificationItem(item);
      });
    });

    listEl.querySelectorAll(".notif-dismiss-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        dismissNotification(btn.dataset.dismiss);
      });
    });

    const osBtn = $("#btn-enable-os-notif");
    if (osBtn) {
      if (!("Notification" in window)) {
        osBtn.textContent = "Notif tidak didukung";
        osBtn.disabled = true;
      } else if (Notification.permission === "granted") {
        osBtn.textContent = "✅ Notif Aktif";
        osBtn.disabled = true;
      } else if (Notification.permission === "denied") {
        osBtn.textContent = "Notif Diblokir";
        osBtn.disabled = true;
      } else {
        osBtn.textContent = "🔔 Aktifkan Notif";
        osBtn.disabled = false;
      }
    }
  }

  function openNotificationItem(item) {
    const seen = getSeenIds();
    seen.add(item.key);
    saveSeenIds(seen);
    $("#notif-panel")?.classList.add("hidden");
    updateNotifications(false);
    if (item.type === "news") {
      setView("news");
      const n = state.data.news.find((x) => String(x.id) === String(item.id));
      if (n) openNewsReader(n);
    } else {
      setView("events");
    }
  }

  async function broadcastPushNotification(title, message) {
    try {
      await fetch("./api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          message,
          url: location.origin
        })
      });
    } catch {
      // Abaikan jika offline atau env Vercel belum diisi
    }
  }

  function startNotifPolling() {
    if (notifTimer) clearInterval(notifTimer);
    notifTimer = setInterval(async () => {
      if (!state.user) return;
      try {
        await refreshData();
        updateNotifications(true);
      } catch {}
    }, 60000);
  }

  function myQuranLogs() {
    const me = normEmail(state.user?.email);
    return (state.data.quran_logs || []).filter((q) => normEmail(q.user_email) === me);
  }

  // Modal helpers
  function openModal(title, htmlContent) {
    $("#modal-title").textContent = title;
    $("#modal-body").innerHTML = htmlContent;
    $("#modal-backdrop").classList.remove("hidden");
  }

  function closeModal() {
    $("#modal-backdrop").classList.add("hidden");
    $("#modal-body").innerHTML = "";
  }

  $("#modal-close").addEventListener("click", closeModal);
  $("#modal-backdrop").addEventListener("click", (e) => {
    if (e.target === $("#modal-backdrop")) closeModal();
  });

  // Theme (Default: Obsidian Crimson matching app icon)
  function updateThemeButton() {
    const isLight = document.body.classList.contains("light");
    const btn = $("#btn-theme");
    if (btn) btn.textContent = isLight ? "🌙 Gelap" : "☀️ Terang";
  }

  function initTheme() {
    const saved = localStorage.getItem("plenger_theme_v2");
    if (saved === "light") document.body.classList.add("light");
    updateThemeButton();
  }

  function toggleTheme() {
    document.body.classList.toggle("light");
    localStorage.setItem(
      "plenger_theme_v2",
      document.body.classList.contains("light") ? "light" : "dark"
    );
    updateThemeButton();
  }

  $("#btn-theme").addEventListener("click", toggleTheme);
  $("#btn-theme-mobile").addEventListener("click", toggleTheme);

  // Notification Bell Events
  $("#btn-notif").addEventListener("click", (e) => {
    e.stopPropagation();
    $("#notif-panel").classList.toggle("hidden");
  });

  document.addEventListener("click", (e) => {
    const panel = $("#notif-panel");
    const btn = $("#btn-notif");
    if (panel && !panel.classList.contains("hidden") && !panel.contains(e.target) && !btn.contains(e.target)) {
      panel.classList.add("hidden");
    }
  });

  $("#btn-notif-read-all").addEventListener("click", () => {
    const seen = getSeenIds();
    for (const item of buildNotifications()) seen.add(item.key);
    saveSeenIds(seen);
    updateNotifications(false);
  });

  async function requestPushPermission() {
    let granted = false;
    if (window.OneSignalDeferred && window.ONESIGNAL_APP_ID) {
      try {
        await new Promise((resolve) => {
          window.OneSignalDeferred.push(async (OneSignal) => {
            try {
              await OneSignal.Notifications.requestPermission();
              if (state.user?.email && OneSignal.login) {
                await OneSignal.login(normEmail(state.user.email));
              }
            } catch {}
            resolve();
          });
          setTimeout(resolve, 4000);
        });
      } catch {}
    }
    if ("Notification" in window) {
      if (Notification.permission === "default") {
        try {
          await Notification.requestPermission();
        } catch {}
      }
      granted = Notification.permission === "granted";
    }
    return granted;
  }

  $("#btn-enable-os-notif").addEventListener("click", async () => {
    await requestPushPermission();
    updateNotifications(false);
  });

  $("#btn-test-notif")?.addEventListener("click", async () => {
    if ("Notification" in window && Notification.permission === "default") {
      await requestPushPermission();
      updateNotifications(false);
    }
    const ok = await sendOsNotification(
      "Plenger Society — Tes Notifikasi",
      "Popup notifikasi di perangkat Anda sudah aktif dan berfungsi!",
      "dashboard"
    );
    showToast(
      ok
        ? "🔔 Popup notifikasi tes dikirim ke perangkat Anda!"
        : "🔔 Izin notifikasi belum aktif — izinkan di pengaturan browser HP Anda.",
      () => $("#notif-panel")?.classList.add("hidden")
    );
  });

  // Auth UI
  function showAuthError(msg) {
    const box = $("#auth-error");
    if (!msg) {
      box.classList.add("hidden");
      box.textContent = "";
    } else {
      box.textContent = msg;
      box.classList.remove("hidden");
    }
  }

  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#btn-login-submit");
    btn.disabled = true;
    btn.textContent = "Memeriksa akun...";
    showAuthError("");
    try {
      const user = await PlengerDB.login($("#login-email").value, $("#login-password").value);
      state.user = user;
      await enterApp();
    } catch (err) {
      showAuthError(err.message || "Gagal masuk. Cek koneksi internet Anda.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Masuk ke Portal";
    }
  });

  function logout() {
    if (notifTimer) clearInterval(notifTimer);
    lastNotifiedIds = new Set();
    PlengerDB.setSession(null);
    state.user = null;
    $("#login-password").value = "";
    $("#notif-panel")?.classList.add("hidden");
    $("#app-shell").classList.add("hidden");
    $("#auth-screen").classList.remove("hidden");
  }

  $("#btn-logout").addEventListener("click", logout);
  $("#btn-logout-mobile").addEventListener("click", logout);

  // Navigation
  function formatIndoDate(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr + "T00:00:00");
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  function articleReactionKey(kind) {
    return `plenger_article_${kind}_` + normEmail(state.user?.email || "guest");
  }

  function updateBackButton() {
    const btn = $("#btn-back-global");
    if (!btn) return;
    const show = state.view !== "dashboard" || !!state.activeArticleId;
    btn.classList.toggle("hidden", !show);
  }

  function goBack() {
    if (state.activeArticleId) {
      state.activeArticleId = null;
      $("#page-title").textContent = "Berita Organisasi";
      $("#page-subtitle").textContent = "Pengumuman, laporan, dan info terbaru";
      updateBackButton();
      renderNews($("#main-content"));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const prev = state.historyStack.pop();
    setView(prev || "dashboard", { fromBack: true });
  }

  $("#btn-back-global")?.addEventListener("click", goBack);

  window.addEventListener("popstate", () => {
    if (!state.user) return;
    if (state.activeArticleId || state.view !== "dashboard") {
      goBack();
    }
  });

  function setView(view, opts = {}) {
    const prevView = state.view;
    if (!opts.fromBack && prevView && prevView !== view) {
      if (state.historyStack[state.historyStack.length - 1] !== prevView) {
        state.historyStack.push(prevView);
        if (state.historyStack.length > 20) state.historyStack.shift();
      }
      try {
        window.history.pushState({ view }, "");
      } catch {}
    }
    state.view = view;
    state.activeArticleId = null;
    if (view === "dashboard" && opts.fromBack) {
      state.historyStack = [];
    }
    $$(".nav-item, .mobile-nav-btn").forEach((el) => {
      el.classList.toggle("active", el.dataset.view === view);
    });
    const titles = {
      dashboard: ["Beranda", "Ringkasan aktivitas, kas, dan mutabaah Plenger Society"],
      members: ["Info Anggota", "Direktori resmi 25 anggota Plenger Society"],
      finance: ["Kas Plenger", canManageFinance() ? "Akses Bendahara: Kelola kas organisasi" : "Mode lihat laporan kas organisasi"],
      "personal-finance": ["Keuangan Pribadi", "Catatan pemasukan & pengeluaran khusus akun Anda"],
      quran: ["Tadarus & Murojaah", "Catatan bacaan pribadi & peringkat seluruh anggota"],
      news: ["Berita Organisasi", "Pengumuman, laporan, dan info terbaru"],
      events: ["Agenda & Event", "Jadwal kegiatan dan konfirmasi kehadiran"],
      ecard: ["Kartu & Akun", "Kartu anggota digital dan keamanan akun Anda"]
    };
    const [t, sub] = titles[view] || ["Plenger Society", ""];
    $("#page-title").textContent = t;
    $("#page-subtitle").textContent = sub;
    updateBackButton();
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  $$(".nav-item, .mobile-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  async function refreshData() {
    state.data = await PlengerDB.getAll(state.user?.email);
    if (state.user) {
      const fresh = state.data.members.find(
        (m) => m.id === state.user.id || normEmail(m.email) === normEmail(state.user.email)
      );
      if (fresh) {
        state.user = fresh;
        PlengerDB.setSession(fresh);
      }
    }
  }

  function updateSidebarUser() {
    $("#sidebar-avatar").textContent = initials(state.user.name);
    $("#sidebar-name").textContent = state.user.name;
    const roleTag =
      state.user.role === "Admin"
        ? " • Admin Web"
        : state.user.role === "Editor Berita"
        ? " • Editor Berita"
        : "";
    $("#sidebar-role").textContent = `${state.user.jabatan}${roleTag}`;
  }

  function maybePromptNotificationPermission() {
    if (!state.user || !("Notification" in window)) return;
    if (Notification.permission !== "default") return;
    const flagKey = "plenger_notif_prompted_" + normEmail(state.user.email);
    if (localStorage.getItem(flagKey)) return;

    openModal(
      "🔔 Aktifkan Notifikasi Plenger Society?",
      `
      <div style="display:flex; flex-direction:column; gap:14px;">
        <p style="font-size:0.94rem; line-height:1.6;">
          Dapatkan kabar langsung apabila ada <strong>berita organisasi</strong> dan <strong>agenda baru</strong> dari Plenger Society.
        </p>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button id="btn-notif-allow" type="button" class="btn btn-primary" style="flex:1;">🔔 Izinkan Notifikasi</button>
          <button id="btn-notif-later" type="button" class="btn btn-secondary" style="flex:1;">Nanti Saja</button>
        </div>
      </div>
      `
    );

    $("#btn-notif-allow")?.addEventListener("click", async () => {
      localStorage.setItem(flagKey, "1");
      closeModal();
      await requestPushPermission();
      updateNotifications(false);
    });

    $("#btn-notif-later")?.addEventListener("click", () => {
      localStorage.setItem(flagKey, "1");
      closeModal();
    });
  }

  async function enterApp() {
    $("#auth-screen").classList.add("hidden");
    $("#app-shell").classList.remove("hidden");
    $("#db-mode-badge").textContent = PlengerDB.isCloud() ? "Cloud: Supabase" : "Mode Lokal";
    try {
      await refreshData();
    } catch (err) {
      alert("Gagal memuat data: " + err.message);
    }
    updateSidebarUser();
    if (window.OneSignalDeferred && state.user?.email) {
      window.OneSignalDeferred.push(async (OneSignal) => {
        try {
          if (OneSignal.login) await OneSignal.login(normEmail(state.user.email));
        } catch {}
      });
    }
    updateNotifications(true);
    startNotifPolling();
    setView("dashboard");
    setTimeout(maybePromptNotificationPermission, 400);
  }

  // Finance summary helper
  function sumTx(list) {
    let income = 0;
    let expense = 0;
    for (const t of list || []) {
      if (t.type === "Pemasukan") income += Number(t.amount || 0);
      else expense += Number(t.amount || 0);
    }
    return { income, expense, balance: income - expense };
  }

  // Quran Leaderboard calculation
  function computeLeaderboard(period = "all", type = "all") {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 6 * 86400000).toISOString().slice(0, 10);
    const monthPrefix = now.toISOString().slice(0, 7);

    const map = new Map();
    for (const m of state.data.members) {
      const email = normEmail(m.email);
      map.set(email, {
        email,
        name: m.name,
        jabatan: m.jabatan || "Anggota",
        tadarus: 0,
        murojaah: 0,
        total: 0,
        score: 0
      });
    }

    for (const q of state.data.quran_logs || []) {
      const d = String(q.log_date || "");
      if (period === "month" && !d.startsWith(monthPrefix)) continue;
      if (period === "week" && d < weekAgo) continue;

      const email = normEmail(q.user_email);
      if (!map.has(email)) {
        map.set(email, {
          email,
          name: q.member_name || email,
          jabatan: "Anggota",
          tadarus: 0,
          murojaah: 0,
          total: 0,
          score: 0
        });
      }
      const entry = map.get(email);
      const pages = Number(q.pages || 0);
      if (q.log_type === "Tadarus") entry.tadarus += pages;
      else entry.murojaah += pages;
      entry.total = entry.tadarus + entry.murojaah;
    }

    const list = Array.from(map.values()).map((x) => ({
      ...x,
      score: type === "Tadarus" ? x.tadarus : type === "Murojaah" ? x.murojaah : x.total
    }));

    list.sort((a, b) => b.score - a.score || b.total - a.total || a.name.localeCompare(b.name));
    return list;
  }

  function rankMedal(idx, score) {
    if (score <= 0) return String(idx + 1);
    if (idx === 0) return "🥇";
    if (idx === 1) return "🥈";
    if (idx === 2) return "🥉";
    return String(idx + 1);
  }

  function missingTablesBanner() {
    if (!state.data.missingNewTables) return "";
    return `
      <div class="alert-warning">
        ⚠️ Tabel <strong>personal_transactions</strong> / <strong>quran_logs</strong> belum dibuat di Supabase.
        Silakan jalankan file <code>supabase-schema.sql</code> terbaru di <strong>SQL Editor Supabase</strong> agar data tersimpan ke cloud.
      </div>
    `;
  }

  // RENDER VIEWS
  function renderCurrentView() {
    const container = $("#main-content");
    if (state.view === "dashboard") renderDashboard(container);
    else if (state.view === "members") renderMembers(container);
    else if (state.view === "finance") renderFinance(container);
    else if (state.view === "personal-finance") renderPersonalFinance(container);
    else if (state.view === "quran") renderQuran(container);
    else if (state.view === "news") renderNews(container);
    else if (state.view === "events") renderEvents(container);
    else if (state.view === "ecard") renderECard(container);
  }

  function renderDashboard(el) {
    const kas = sumTx(state.data.transactions);
    const pribadi = sumTx(state.data.personal_transactions);
    const myLogs = myQuranLogs();
    const myTadarus = myLogs.filter((x) => x.log_type === "Tadarus").reduce((s, x) => s + Number(x.pages || 0), 0);
    const myMurojaah = myLogs.filter((x) => x.log_type === "Murojaah").reduce((s, x) => s + Number(x.pages || 0), 0);
    const top3 = computeLeaderboard("all", "all").slice(0, 3);
    const latestNews = state.data.news.slice(0, 3);
    const nextEvents = state.data.events.slice(0, 3);

    el.innerHTML = `
      ${missingTablesBanner()}

      <!-- 1. Menu Cepat (Paling Atas: Keuangan Pribadi, Al-Qur'an, Berita) -->
      <div class="quick-menu-grid">
        <button type="button" class="quick-menu-btn" id="dash-open-personal">
          <span class="quick-menu-icon">💼</span>
          <span>Keuangan Pribadi</span>
        </button>
        <button type="button" class="quick-menu-btn" id="dash-open-quran">
          <span class="quick-menu-icon">📖</span>
          <span>Al-Qur'an</span>
        </button>
        <button type="button" class="quick-menu-btn" id="dash-open-news">
          <span class="quick-menu-icon">📰</span>
          <span>Berita</span>
        </button>
      </div>

      <!-- 2. Top Peringkat Tadarus & Murojaah -->
      <div class="card" style="margin-bottom:16px;">
        <div class="section-header">
          <h3>🏆 Top 3 Tadarus &amp; Murojaah</h3>
          <button class="btn btn-secondary btn-sm" id="dash-go-rank">Lihat Semua</button>
        </div>
        <div class="rank-list">
          ${top3.map((r, i) => `
            <div class="rank-item ${r.email === normEmail(state.user.email) ? "me" : ""}">
              <div class="rank-pos">${rankMedal(i, r.score)}</div>
              <div class="rank-main">
                <strong>${esc(r.name)}</strong>
                <small>${r.tadarus} tadarus • ${r.murojaah} murojaah</small>
              </div>
              <div class="rank-score">
                <strong>${r.score} hal</strong>
                <small>${formatJuz(r.score)}</small>
              </div>
            </div>
          `).join("")}
        </div>
      </div>

      <!-- 2. Agenda & Berita Terbaru -->
      <div class="grid-2" style="margin-bottom:16px;">
        <div class="card">
          <div class="section-header">
            <h3>📅 Agenda Terdekat</h3>
            <button class="btn btn-secondary btn-sm" id="dash-go-events">Lihat Semua</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${nextEvents.length ? nextEvents.map((ev) => `
              <div style="padding:12px; background:var(--surface-2); border-radius:10px; border:1px solid var(--border);">
                <strong style="display:block;">${esc(ev.title)}</strong>
                <small style="color:var(--text-muted); display:block; margin-top:4px;">
                  📅 ${esc(ev.event_date)} • 📍 ${esc(ev.location)}
                </small>
              </div>
            `).join("") : "<p style='color:var(--text-muted); font-size:0.9rem;'>Belum ada agenda terjadwal.</p>"}
          </div>
        </div>

        <div class="card">
          <div class="section-header">
            <h3>📰 Berita Terbaru</h3>
            <button class="btn btn-secondary btn-sm" id="dash-go-news">Lihat Semua</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${latestNews.length ? latestNews.map((n) => `
              <div style="padding-bottom:10px; border-bottom:1px solid var(--border);">
                <div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:4px;">
                  <span class="badge badge-info">${esc(n.category)}</span>
                  <small style="color:var(--text-muted)">${esc(n.published_at)}</small>
                </div>
                <strong style="display:block; font-size:0.95rem;">${esc(n.title)}</strong>
              </div>
            `).join("") : "<p style='color:var(--text-muted); font-size:0.9rem;'>Belum ada berita organisasi.</p>"}
          </div>
        </div>
      </div>

      <!-- 3. Saldo Kas Plenger & Saldo Pribadi (Kiri & Kanan) -->
      <div class="pair-grid">
        <div class="card stat-card" style="cursor:pointer;" id="dash-card-kas">
          <span class="stat-label">Saldo Kas Plenger</span>
          <span class="stat-value" style="color:var(--success)">${formatRp(kas.balance)}</span>
          <span class="stat-sub">${state.data.members.length} anggota</span>
        </div>
        <div class="card stat-card" style="cursor:pointer;" id="dash-card-pribadi">
          <span class="stat-label">Saldo Pribadi</span>
          <span class="stat-value">${formatRp(pribadi.balance)}</span>
          <span class="stat-sub">Privat akun Anda</span>
        </div>
      </div>

      <!-- 4. Tadarus & Murojaah Saya (Kiri & Kanan) -->
      <div class="pair-grid">
        <div class="card stat-card" style="cursor:pointer;" id="dash-card-tadarus">
          <span class="stat-label">📖 Tadarus Saya</span>
          <span class="stat-value" style="color:var(--primary-text)">${myTadarus} hal</span>
          <span class="stat-sub">≈ ${formatJuz(myTadarus)}</span>
        </div>
        <div class="card stat-card" style="cursor:pointer;" id="dash-card-murojaah">
          <span class="stat-label">🔁 Murojaah Saya</span>
          <span class="stat-value" style="color:var(--accent)">${myMurojaah} hal</span>
          <span class="stat-sub">≈ ${formatJuz(myMurojaah)}</span>
        </div>
      </div>
    `;

    $("#dash-go-rank")?.addEventListener("click", () => {
      state.quranTab = "rank";
      setView("quran");
    });
    $("#dash-go-events")?.addEventListener("click", () => setView("events"));
    $("#dash-go-news")?.addEventListener("click", () => setView("news"));
    $("#dash-open-personal")?.addEventListener("click", () => setView("personal-finance"));
    $("#dash-open-quran")?.addEventListener("click", () => {
      state.quranTab = "log";
      setView("quran");
    });
    $("#dash-open-news")?.addEventListener("click", () => setView("news"));
    $("#dash-card-kas")?.addEventListener("click", () => setView("finance"));
    $("#dash-card-pribadi")?.addEventListener("click", () => setView("personal-finance"));
    $("#dash-card-tadarus")?.addEventListener("click", () => {
      state.quranTab = "log";
      state.quranTypeFilter = "Tadarus";
      setView("quran");
    });
    $("#dash-card-murojaah")?.addEventListener("click", () => {
      state.quranTab = "log";
      state.quranTypeFilter = "Murojaah";
      setView("quran");
    });
  }

  // MEMBERS VIEW
  function renderMembers(el) {
    const q = state.memberSearch.toLowerCase();
    const filtered = state.data.members.filter((m) => {
      const matchText =
        m.name.toLowerCase().includes(q) ||
        m.member_code.toLowerCase().includes(q) ||
        m.jabatan.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q);
      const matchFilter =
        state.memberFilter === "Semua" ||
        m.jabatan === state.memberFilter ||
        m.role === state.memberFilter ||
        m.dues_status === state.memberFilter;
      return matchText && matchFilter;
    });

    el.innerHTML = `
      <div class="section-header">
        <div>
          <h3>Daftar Anggota Resmi (${filtered.length})</h3>
        </div>
        ${canManageMembers() ? `<button id="btn-add-member" class="btn btn-primary btn-sm">+ Tambah Anggota</button>` : ""}
      </div>

      <div class="toolbar">
        <input id="member-search" class="form-control" type="search" placeholder="Cari nama, ID, gmail, atau jabatan..." value="${esc(state.memberSearch)}" />
        <select id="member-filter" class="form-control" style="max-width:220px;">
          <option value="Semua" ${state.memberFilter === "Semua" ? "selected" : ""}>Semua</option>
          <option value="Ketua Angkatan" ${state.memberFilter === "Ketua Angkatan" ? "selected" : ""}>Ketua Angkatan</option>
          <option value="Wakil Ketua Angkatan" ${state.memberFilter === "Wakil Ketua Angkatan" ? "selected" : ""}>Wakil Ketua Angkatan</option>
          <option value="Bendahara" ${state.memberFilter === "Bendahara" ? "selected" : ""}>Bendahara</option>
          <option value="Editor Berita" ${state.memberFilter === "Editor Berita" ? "selected" : ""}>Editor Berita</option>
          <option value="Admin" ${state.memberFilter === "Admin" ? "selected" : ""}>Akses Admin Web</option>
          <option value="Lunas" ${state.memberFilter === "Lunas" ? "selected" : ""}>Iuran Lunas</option>
          <option value="Belum Lunas" ${state.memberFilter === "Belum Lunas" ? "selected" : ""}>Belum Lunas</option>
        </select>
      </div>

      <div class="member-grid">
        ${filtered.map((m) => `
          <div class="card member-card">
            <div class="member-top">
              <div class="avatar">${esc(initials(m.name))}</div>
              <div style="min-width:0;">
                <strong style="display:block; word-break:break-word;">${esc(m.name)}</strong>
                <small style="color:var(--text-muted);">${esc(m.member_code)} • ${esc(m.jabatan)}</small>
              </div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <span class="badge ${m.role === "Admin" ? "badge-danger" : m.role === "Bendahara" || m.role === "Editor Berita" ? "badge-warning" : "badge-success"}">
                Akses: ${esc(m.role)}
              </span>
              <span class="badge ${m.dues_status === "Lunas" ? "badge-info" : "badge-warning"}">
                Iuran: ${esc(m.dues_status)}
              </span>
            </div>
            <div class="member-meta">
              <span style="word-break:break-all;">📧 ${esc(m.email)}</span>
              <span>📱 WA: ${esc(m.phone || "-")}</span>
            </div>
            ${canManageMembers() ? `
              <div class="member-actions">
                <button class="btn btn-secondary btn-sm btn-edit-member" data-id="${esc(m.id)}" style="flex:1;">Edit</button>
                ${m.id !== state.user.id ? `<button class="btn btn-danger btn-sm btn-del-member" data-id="${esc(m.id)}">Hapus</button>` : ""}
              </div>
            ` : ""}
          </div>
        `).join("")}
      </div>
    `;

    $("#member-search").addEventListener("input", (e) => {
      state.memberSearch = e.target.value;
      renderMembers(el);
    });
    $("#member-filter").addEventListener("change", (e) => {
      state.memberFilter = e.target.value;
      renderMembers(el);
    });
    $("#btn-add-member")?.addEventListener("click", () => openMemberModal());
    $$(".btn-edit-member").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = state.data.members.find((x) => x.id === btn.dataset.id);
        if (m) openMemberModal(m);
      });
    });
    $$(".btn-del-member").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (confirm("Hapus akun anggota ini? Mereka tidak akan bisa login lagi.")) {
          await PlengerDB.deleteMember(btn.dataset.id);
          await refreshData();
          renderMembers(el);
        }
      });
    });
  }

  function openMemberModal(member = null) {
    const isEdit = !!member;
    openModal(
      isEdit ? "Edit Data Anggota" : "Tambah Anggota Resmi",
      `
      <form id="member-form">
        <div class="form-group">
          <label>Nama Lengkap</label>
          <input id="mf-name" class="form-control" required value="${esc(member?.name || "")}" />
        </div>
        <div class="form-group">
          <label>Gmail</label>
          <input id="mf-email" type="email" class="form-control" required value="${esc(member?.email || "")}" />
        </div>
        <div class="form-group">
          <label>Password ${isEdit ? "(biarkan jika tidak ingin diubah)" : ""}</label>
          <input id="mf-pass" type="text" class="form-control" ${isEdit ? "" : "required"} value="${isEdit ? "" : "01022015"}" placeholder="${isEdit ? "Kosongkan jika tetap sama" : ""}" />
        </div>
        <div class="grid-2" style="gap:10px;">
          <div class="form-group">
            <label>Jabatan Organisasi</label>
            <select id="mf-jabatan" class="form-control">
              <option value="Anggota" ${(member?.jabatan || "Anggota") === "Anggota" ? "selected" : ""}>Anggota</option>
              <option value="Bendahara" ${member?.jabatan === "Bendahara" ? "selected" : ""}>Bendahara</option>
              <option value="Wakil Ketua Angkatan" ${member?.jabatan === "Wakil Ketua Angkatan" ? "selected" : ""}>Wakil Ketua Angkatan</option>
              <option value="Ketua Angkatan" ${member?.jabatan === "Ketua Angkatan" ? "selected" : ""}>Ketua Angkatan</option>
            </select>
          </div>
          <div class="form-group">
            <label>Akses Web</label>
            <select id="mf-role" class="form-control">
              <option value="Anggota" ${(member?.role || "Anggota") === "Anggota" ? "selected" : ""}>Anggota</option>
              <option value="Editor Berita" ${member?.role === "Editor Berita" ? "selected" : ""}>Editor Berita</option>
              <option value="Bendahara" ${member?.role === "Bendahara" ? "selected" : ""}>Bendahara</option>
              <option value="Admin" ${member?.role === "Admin" ? "selected" : ""}>Admin</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>No. WhatsApp</label>
          <input id="mf-phone" class="form-control" value="${esc(member?.phone || "")}" />
        </div>
        <div class="grid-2" style="gap:10px;">
          <div class="form-group">
            <label>Status Iuran</label>
            <select id="mf-dues" class="form-control">
              <option value="Lunas" ${member?.dues_status === "Lunas" ? "selected" : ""}>Lunas</option>
              <option value="Belum Lunas" ${member?.dues_status === "Belum Lunas" ? "selected" : ""}>Belum Lunas</option>
            </select>
          </div>
          <div class="form-group">
            <label>Status Akun</label>
            <select id="mf-status" class="form-control">
              <option value="Aktif" ${(member?.status || "Aktif") === "Aktif" ? "selected" : ""}>Aktif</option>
              <option value="Nonaktif" ${member?.status === "Nonaktif" ? "selected" : ""}>Nonaktif</option>
            </select>
          </div>
        </div>
        <button class="btn btn-primary btn-block" type="submit">Simpan Data</button>
      </form>
      `
    );

    $("#member-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const jabatan = $("#mf-jabatan").value;
      const role = $("#mf-role").value;
      const payload = {
        ...(member || {}),
        name: $("#mf-name").value.trim(),
        email: normEmail($("#mf-email").value),
        jabatan,
        role,
        division: role === "Admin" ? "Admin Web" : role === "Editor Berita" ? "Tim Redaksi" : jabatan,
        phone: $("#mf-phone").value.trim(),
        dues_status: $("#mf-dues").value,
        status: $("#mf-status").value
      };
      const newPass = $("#mf-pass").value;
      if (newPass) payload.password = newPass;
      try {
        await PlengerDB.saveMember(payload);
        closeModal();
        await refreshData();
        updateSidebarUser();
        renderCurrentView();
      } catch (err) {
        alert("Gagal menyimpan anggota: " + err.message);
      }
    });
  }

  // ORGANIZATION FINANCE VIEW (Hanya Bendahara yang bisa edit/catat/hapus)
  function renderFinance(el) {
    const { income, expense, balance } = sumTx(state.data.transactions);
    const ratio = income + expense > 0 ? Math.round((income / (income + expense)) * 100) : 50;
    const isTreasurer = canManageFinance();

    const q = state.txSearch.toLowerCase();
    const filtered = state.data.transactions.filter((t) => {
      const matchType = state.txFilter === "Semua" || t.type === state.txFilter;
      const matchText =
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return matchType && matchText;
    });

    el.innerHTML = `
      ${!isTreasurer ? `
        <div class="info-banner">
          👁️ <strong>Mode Lihat Laporan:</strong> Hanya <strong>Bendahara</strong> (Muhammad Azkal Azkiya &amp; Muhammad Ibnu Habibi) yang dapat mencatat, mengedit, atau menghapus kas Plenger.
        </div>
      ` : ""}

      <div class="stats-grid">
        <div class="card stat-card">
          <span class="stat-label">Saldo Kas Plenger</span>
          <span class="stat-value" style="color:var(--primary)">${formatRp(balance)}</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">Total Pemasukan</span>
          <span class="stat-value amount-in">${formatRp(income)}</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">Total Pengeluaran</span>
          <span class="stat-value amount-out">${formatRp(expense)}</span>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <div style="display:flex; justify-content:space-between; font-size:0.85rem; font-weight:600;">
          <span>Rasio Pemasukan (${ratio}%)</span>
          <span>Pengeluaran (${100 - ratio}%)</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${ratio}%"></div>
        </div>
      </div>

      <div class="section-header">
        <h3>Riwayat Kas Plenger (${filtered.length})</h3>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button id="btn-export-csv" class="btn btn-secondary btn-sm">📥 Export CSV</button>
          ${isTreasurer ? `<button id="btn-add-tx" class="btn btn-primary btn-sm">+ Catat Kas</button>` : ""}
        </div>
      </div>

      <div class="toolbar">
        <input id="tx-search" class="form-control" type="search" placeholder="Cari keterangan atau kategori..." value="${esc(state.txSearch)}" />
        <select id="tx-filter" class="form-control" style="max-width:190px;">
          <option value="Semua" ${state.txFilter === "Semua" ? "selected" : ""}>Semua Transaksi</option>
          <option value="Pemasukan" ${state.txFilter === "Pemasukan" ? "selected" : ""}>Pemasukan</option>
          <option value="Pengeluaran" ${state.txFilter === "Pengeluaran" ? "selected" : ""}>Pengeluaran</option>
        </select>
      </div>

      <div class="card table-wrap" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Kategori</th>
              <th>Keterangan</th>
              <th>Nominal</th>
              <th>Dicatat Oleh</th>
              ${isTreasurer ? "<th>Aksi</th>" : ""}
            </tr>
          </thead>
          <tbody>
            ${filtered.length ? filtered.map((t) => `
              <tr>
                <td>${esc(t.tx_date)}</td>
                <td><span class="badge ${t.type === "Pemasukan" ? "badge-success" : "badge-danger"}">${esc(t.category)}</span></td>
                <td>${esc(t.description)}</td>
                <td class="${t.type === "Pemasukan" ? "amount-in" : "amount-out"}">
                  ${t.type === "Pemasukan" ? "+" : "-"}${formatRp(t.amount)}
                </td>
                <td>${esc(t.recorded_by)}</td>
                ${isTreasurer ? `
                  <td style="white-space:nowrap;">
                    <button class="btn btn-secondary btn-sm btn-edit-tx" data-id="${esc(t.id)}">Edit</button>
                    <button class="btn btn-danger btn-sm btn-del-tx" data-id="${esc(t.id)}">Hapus</button>
                  </td>
                ` : ""}
              </tr>
            `).join("") : `<tr><td colspan="${isTreasurer ? 6 : 5}" style="text-align:center; color:var(--text-muted); padding:24px;">Belum ada data kas organisasi.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;

    $("#tx-search").addEventListener("input", (e) => {
      state.txSearch = e.target.value;
      renderFinance(el);
    });
    $("#tx-filter").addEventListener("change", (e) => {
      state.txFilter = e.target.value;
      renderFinance(el);
    });
    $("#btn-add-tx")?.addEventListener("click", () => openTxModal());
    $("#btn-export-csv").addEventListener("click", () =>
      exportCsv(state.data.transactions, "laporan-kas-plenger-society.csv", true)
    );
    $$(".btn-edit-tx").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tx = state.data.transactions.find((x) => x.id === btn.dataset.id);
        if (tx) openTxModal(tx);
      });
    });
    $$(".btn-del-tx").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!canManageFinance()) return;
        if (confirm("Hapus catatan kas ini?")) {
          await PlengerDB.deleteTransaction(btn.dataset.id);
          await refreshData();
          renderFinance(el);
        }
      });
    });
  }

  function openTxModal(tx = null) {
    if (!canManageFinance()) return;
    const isEdit = !!tx;
    openModal(
      isEdit ? "Edit Transaksi Kas Plenger" : "Catat Transaksi Kas Plenger",
      `
      <form id="tx-form">
        <div class="form-group">
          <label>Jenis Transaksi</label>
          <select id="tf-type" class="form-control">
            <option value="Pemasukan" ${tx?.type === "Pemasukan" ? "selected" : ""}>Pemasukan</option>
            <option value="Pengeluaran" ${tx?.type === "Pengeluaran" ? "selected" : ""}>Pengeluaran</option>
          </select>
        </div>
        <div class="form-group">
          <label>Kategori</label>
          <select id="tf-cat" class="form-control">
            ${["Iuran Wajib", "Donasi", "Acara", "Operasional", "Lainnya"]
              .map((c) => `<option value="${c}" ${tx?.category === c ? "selected" : ""}>${c}</option>`)
              .join("")}
          </select>
        </div>
        <div class="form-group">
          <label>Nominal (Rp)</label>
          <input id="tf-amount" type="number" min="100" class="form-control" value="${esc(tx?.amount || "")}" placeholder="50000" required />
        </div>
        <div class="form-group">
          <label>Tanggal</label>
          <input id="tf-date" type="date" class="form-control" value="${esc(tx?.tx_date || todayStr())}" required />
        </div>
        <div class="form-group">
          <label>Keterangan</label>
          <textarea id="tf-desc" class="form-control" rows="3" placeholder="Contoh: Iuran bulanan anggota..." required>${esc(tx?.description || "")}</textarea>
        </div>
        <button class="btn btn-primary btn-block" type="submit">${isEdit ? "Simpan Perubahan" : "Simpan Transaksi"}</button>
      </form>
      `
    );

    $("#tx-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        type: $("#tf-type").value,
        category: $("#tf-cat").value,
        amount: Number($("#tf-amount").value),
        tx_date: $("#tf-date").value,
        description: $("#tf-desc").value.trim(),
        recorded_by: state.user.name
      };
      try {
        if (isEdit) await PlengerDB.updateTransaction(tx.id, payload);
        else await PlengerDB.addTransaction(payload);
        closeModal();
        await refreshData();
        renderCurrentView();
      } catch (err) {
        alert("Gagal menyimpan transaksi: " + err.message);
      }
    });
  }

  // PERSONAL FINANCE VIEW (Privat per akun masing-masing)
  function renderPersonalFinance(el) {
    const list = state.data.personal_transactions || [];
    const { income, expense, balance } = sumTx(list);
    const ratio = income + expense > 0 ? Math.round((income / (income + expense)) * 100) : 50;

    const q = state.ptxSearch.toLowerCase();
    const filtered = list.filter((t) => {
      const matchType = state.ptxFilter === "Semua" || t.type === state.ptxFilter;
      const matchText =
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return matchType && matchText;
    });

    el.innerHTML = `
      ${missingTablesBanner()}
      <div class="info-banner">
        🔒 <strong>Privat untuk ${esc(state.user.name)}:</strong> Semua catatan keuangan pribadi ini hanya tersimpan dan terlihat di akun Anda sendiri.
      </div>

      <div class="stats-grid">
        <div class="card stat-card">
          <span class="stat-label">Saldo Pribadi</span>
          <span class="stat-value" style="color:var(--primary)">${formatRp(balance)}</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">Total Pemasukan</span>
          <span class="stat-value amount-in">${formatRp(income)}</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">Total Pengeluaran</span>
          <span class="stat-value amount-out">${formatRp(expense)}</span>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <div style="display:flex; justify-content:space-between; font-size:0.85rem; font-weight:600;">
          <span>Pemasukan (${ratio}%)</span>
          <span>Pengeluaran (${100 - ratio}%)</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${ratio}%"></div>
        </div>
      </div>

      <div class="section-header">
        <h3>Catatan Keuangan Saya (${filtered.length})</h3>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button id="btn-export-pcsv" class="btn btn-secondary btn-sm">📥 Export CSV</button>
          <button id="btn-add-ptx" class="btn btn-primary btn-sm">+ Catat Keuangan</button>
        </div>
      </div>

      <div class="toolbar">
        <input id="ptx-search" class="form-control" type="search" placeholder="Cari keterangan atau kategori..." value="${esc(state.ptxSearch)}" />
        <select id="ptx-filter" class="form-control" style="max-width:190px;">
          <option value="Semua" ${state.ptxFilter === "Semua" ? "selected" : ""}>Semua</option>
          <option value="Pemasukan" ${state.ptxFilter === "Pemasukan" ? "selected" : ""}>Pemasukan</option>
          <option value="Pengeluaran" ${state.ptxFilter === "Pengeluaran" ? "selected" : ""}>Pengeluaran</option>
        </select>
      </div>

      <div class="card table-wrap" style="padding:0;">
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Kategori</th>
              <th>Keterangan</th>
              <th>Nominal</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length ? filtered.map((t) => `
              <tr>
                <td>${esc(t.tx_date)}</td>
                <td><span class="badge ${t.type === "Pemasukan" ? "badge-success" : "badge-danger"}">${esc(t.category)}</span></td>
                <td>${esc(t.description)}</td>
                <td class="${t.type === "Pemasukan" ? "amount-in" : "amount-out"}">
                  ${t.type === "Pemasukan" ? "+" : "-"}${formatRp(t.amount)}
                </td>
                <td style="white-space:nowrap;">
                  <button class="btn btn-secondary btn-sm btn-edit-ptx" data-id="${esc(t.id)}">Edit</button>
                  <button class="btn btn-danger btn-sm btn-del-ptx" data-id="${esc(t.id)}">Hapus</button>
                </td>
              </tr>
            `).join("") : `<tr><td colspan="5" style="text-align:center; color:var(--text-muted); padding:24px;">Belum ada catatan keuangan pribadi. Klik <strong>+ Catat Keuangan</strong> untuk mulai!</td></tr>`}
          </tbody>
        </table>
      </div>
    `;

    $("#ptx-search").addEventListener("input", (e) => {
      state.ptxSearch = e.target.value;
      renderPersonalFinance(el);
    });
    $("#ptx-filter").addEventListener("change", (e) => {
      state.ptxFilter = e.target.value;
      renderPersonalFinance(el);
    });
    $("#btn-add-ptx").addEventListener("click", () => openPersonalTxModal());
    $("#btn-export-pcsv").addEventListener("click", () =>
      exportCsv(list, "keuangan-pribadi-" + state.user.member_code + ".csv", false)
    );
    $$(".btn-edit-ptx").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tx = list.find((x) => x.id === btn.dataset.id);
        if (tx) openPersonalTxModal(tx);
      });
    });
    $$(".btn-del-ptx").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (confirm("Hapus catatan keuangan pribadi ini?")) {
          await PlengerDB.deletePersonalTransaction(btn.dataset.id, state.user.email);
          await refreshData();
          renderPersonalFinance(el);
        }
      });
    });
  }

  function openPersonalTxModal(tx = null) {
    const isEdit = !!tx;
    const cats = [
      "Uang Saku",
      "Hadiah / Beasiswa",
      "Usaha / Jualan",
      "Makan & Minum",
      "Transport",
      "Belanja",
      "Sedekah / Infak",
      "Tabungan",
      "Lainnya"
    ];
    openModal(
      isEdit ? "Edit Keuangan Pribadi" : "Catat Keuangan Pribadi",
      `
      <form id="ptx-form">
        <div class="form-group">
          <label>Jenis Transaksi</label>
          <select id="ptf-type" class="form-control">
            <option value="Pemasukan" ${tx?.type === "Pemasukan" ? "selected" : ""}>Pemasukan</option>
            <option value="Pengeluaran" ${tx?.type === "Pengeluaran" ? "selected" : ""}>Pengeluaran</option>
          </select>
        </div>
        <div class="form-group">
          <label>Kategori</label>
          <select id="ptf-cat" class="form-control">
            ${cats.map((c) => `<option value="${c}" ${tx?.category === c ? "selected" : ""}>${c}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label>Nominal (Rp)</label>
          <input id="ptf-amount" type="number" min="100" class="form-control" value="${esc(tx?.amount || "")}" placeholder="20000" required />
        </div>
        <div class="form-group">
          <label>Tanggal</label>
          <input id="ptf-date" type="date" class="form-control" value="${esc(tx?.tx_date || todayStr())}" required />
        </div>
        <div class="form-group">
          <label>Keterangan</label>
          <textarea id="ptf-desc" class="form-control" rows="3" placeholder="Contoh: Jajan siang / uang saku mingguan..." required>${esc(tx?.description || "")}</textarea>
        </div>
        <button class="btn btn-primary btn-block" type="submit">${isEdit ? "Simpan Perubahan" : "Simpan Catatan"}</button>
      </form>
      `
    );

    $("#ptx-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        user_email: state.user.email,
        type: $("#ptf-type").value,
        category: $("#ptf-cat").value,
        amount: Number($("#ptf-amount").value),
        tx_date: $("#ptf-date").value,
        description: $("#ptf-desc").value.trim()
      };
      try {
        if (isEdit) await PlengerDB.updatePersonalTransaction(tx.id, payload, state.user.email);
        else await PlengerDB.addPersonalTransaction(payload);
        closeModal();
        await refreshData();
        renderCurrentView();
      } catch (err) {
        alert("Gagal menyimpan catatan: " + err.message);
      }
    });
  }

  function exportCsv(list, filename, includeRecordedBy) {
    const header = ["Tanggal", "Jenis", "Kategori", "Nominal", "Keterangan"];
    if (includeRecordedBy) header.push("Dicatat Oleh");
    const rows = [header];
    for (const t of list) {
      const r = [
        t.tx_date,
        t.type,
        t.category,
        t.amount,
        `"${String(t.description).replace(/"/g, '""')}"`
      ];
      if (includeRecordedBy) r.push(`"${String(t.recorded_by || "").replace(/"/g, '""')}"`);
      rows.push(r);
    }
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // TADARUS & MUROJAAH + LEADERBOARD VIEW
  function renderQuran(el) {
    const myLogs = myQuranLogs();
    const myTadarus = myLogs.filter((x) => x.log_type === "Tadarus").reduce((s, x) => s + Number(x.pages || 0), 0);
    const myMurojaah = myLogs.filter((x) => x.log_type === "Murojaah").reduce((s, x) => s + Number(x.pages || 0), 0);
    const myTotal = myTadarus + myMurojaah;

    const filteredLogs = myLogs.filter(
      (x) => state.quranTypeFilter === "Semua" || x.log_type === state.quranTypeFilter
    );

    const ranking = computeLeaderboard(state.rankPeriod, state.rankType);

    el.innerHTML = `
      ${missingTablesBanner()}
      <div class="sub-tabs">
        <button class="sub-tab ${state.quranTab === "log" ? "active" : ""}" data-qtab="log">📖 Catat &amp; Riwayat Saya</button>
        <button class="sub-tab ${state.quranTab === "rank" ? "active" : ""}" data-qtab="rank">🏆 Peringkat Anggota</button>
      </div>

      ${state.quranTab === "log" ? `
        <div class="stats-grid">
          <div class="card stat-card">
            <span class="stat-label">Total Tadarus Saya</span>
            <span class="stat-value" style="color:var(--primary)">${myTadarus} hal</span>
            <span class="stat-sub">≈ ${formatJuz(myTadarus)}</span>
          </div>
          <div class="card stat-card">
            <span class="stat-label">Total Murojaah Saya</span>
            <span class="stat-value" style="color:var(--accent)">${myMurojaah} hal</span>
            <span class="stat-sub">≈ ${formatJuz(myMurojaah)}</span>
          </div>
          <div class="card stat-card">
            <span class="stat-label">Total Keseluruhan</span>
            <span class="stat-value">${myTotal} hal</span>
            <span class="stat-sub">≈ ${formatJuz(myTotal)} (1 juz = 20 hal)</span>
          </div>
        </div>

        <div class="info-banner">
          🔒 Riwayat detail &amp; catatan tadarus/murojaah tersimpan khusus di akun <strong>${esc(state.user.name)}</strong>. Yang tampil ke semua anggota hanya <strong>total halaman di Peringkat</strong>.
        </div>

        <div class="section-header">
          <h3>Riwayat Saya (${filteredLogs.length})</h3>
          <button id="btn-add-quran" class="btn btn-primary btn-sm">+ Catat Tadarus / Murojaah</button>
        </div>

        <div class="toolbar">
          <select id="quran-type-filter" class="form-control" style="max-width:220px;">
            <option value="Semua" ${state.quranTypeFilter === "Semua" ? "selected" : ""}>Semua Jenis</option>
            <option value="Tadarus" ${state.quranTypeFilter === "Tadarus" ? "selected" : ""}>Tadarus</option>
            <option value="Murojaah" ${state.quranTypeFilter === "Murojaah" ? "selected" : ""}>Murojaah</option>
          </select>
        </div>

        <div class="card table-wrap" style="padding:0;">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Jenis</th>
                <th>Surat / Juz</th>
                <th>Halaman</th>
                <th>Catatan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${filteredLogs.length ? filteredLogs.map((q) => `
                <tr>
                  <td>${esc(q.log_date)}</td>
                  <td><span class="badge ${q.log_type === "Tadarus" ? "badge-success" : "badge-info"}">${esc(q.log_type)}</span></td>
                  <td><strong>${esc(q.surah_juz)}</strong></td>
                  <td>${Number(q.pages)} hal <small style="color:var(--text-muted)">(${formatJuz(q.pages)})</small></td>
                  <td>${esc(q.notes || "-")}</td>
                  <td style="white-space:nowrap;">
                    <button class="btn btn-secondary btn-sm btn-edit-quran" data-id="${esc(q.id)}">Edit</button>
                    <button class="btn btn-danger btn-sm btn-del-quran" data-id="${esc(q.id)}">Hapus</button>
                  </td>
                </tr>
              `).join("") : `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:24px;">Belum ada catatan tadarus atau murojaah. Yuk mulai hari ini!</td></tr>`}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="info-banner">
          🏆 <strong>Peringkat Terbuka:</strong> Daftar peringkat tadarus &amp; murojaah terbanyak ini dapat dilihat oleh seluruh anggota Plenger Society untuk saling memotivasi dalam kebaikan!
        </div>

        <div class="toolbar">
          <select id="rank-period" class="form-control" style="max-width:200px;">
            <option value="all" ${state.rankPeriod === "all" ? "selected" : ""}>Semua Waktu</option>
            <option value="month" ${state.rankPeriod === "month" ? "selected" : ""}>Bulan Ini</option>
            <option value="week" ${state.rankPeriod === "week" ? "selected" : ""}>7 Hari Terakhir</option>
          </select>
          <select id="rank-type" class="form-control" style="max-width:220px;">
            <option value="all" ${state.rankType === "all" ? "selected" : ""}>Gabungan (Tadarus + Murojaah)</option>
            <option value="Tadarus" ${state.rankType === "Tadarus" ? "selected" : ""}>Khusus Tadarus</option>
            <option value="Murojaah" ${state.rankType === "Murojaah" ? "selected" : ""}>Khusus Murojaah</option>
          </select>
        </div>

        <div class="rank-list">
          ${ranking.map((r, i) => `
            <div class="rank-item ${r.email === normEmail(state.user.email) ? "me" : ""}">
              <div class="rank-pos">${rankMedal(i, r.score)}</div>
              <div class="rank-main">
                <strong>${esc(r.name)} ${r.email === normEmail(state.user.email) ? '<span class="badge badge-success">Anda</span>' : ""}</strong>
                <small>${esc(r.jabatan)} • ${r.tadarus} hal tadarus • ${r.murojaah} hal murojaah</small>
              </div>
              <div class="rank-score">
                <strong>${r.score} hal</strong>
                <small>${formatJuz(r.score)}</small>
              </div>
            </div>
          `).join("")}
        </div>
      `}
    `;

    $$("[data-qtab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.quranTab = btn.dataset.qtab;
        renderQuran(el);
      });
    });
    $("#quran-type-filter")?.addEventListener("change", (e) => {
      state.quranTypeFilter = e.target.value;
      renderQuran(el);
    });
    $("#rank-period")?.addEventListener("change", (e) => {
      state.rankPeriod = e.target.value;
      renderQuran(el);
    });
    $("#rank-type")?.addEventListener("change", (e) => {
      state.rankType = e.target.value;
      renderQuran(el);
    });
    $("#btn-add-quran")?.addEventListener("click", () => openQuranModal());
    $$(".btn-edit-quran").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = myLogs.find((x) => x.id === btn.dataset.id);
        if (item) openQuranModal(item);
      });
    });
    $$(".btn-del-quran").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (confirm("Hapus catatan tadarus/murojaah ini?")) {
          await PlengerDB.deleteQuranLog(btn.dataset.id, state.user.email);
          await refreshData();
          renderQuran(el);
        }
      });
    });
  }

  function openQuranModal(item = null) {
    const isEdit = !!item;
    openModal(
      isEdit ? "Edit Catatan Tadarus / Murojaah" : "Catat Tadarus / Murojaah",
      `
      <form id="quran-form">
        <div class="form-group">
          <label>Jenis Bacaan</label>
          <select id="qf-type" class="form-control">
            <option value="Tadarus" ${item?.log_type === "Tadarus" ? "selected" : ""}>Tadarus (Tilawah)</option>
            <option value="Murojaah" ${item?.log_type === "Murojaah" ? "selected" : ""}>Murojaah (Mengulang Hafalan)</option>
          </select>
        </div>
        <div class="form-group">
          <label>Surat / Juz</label>
          <input id="qf-surah" class="form-control" value="${esc(item?.surah_juz || "")}" placeholder="Contoh: Juz 30 atau Al-Kahfi 1-110" required />
        </div>
        <div class="grid-2" style="gap:10px;">
          <div class="form-group">
            <label>Jumlah Halaman</label>
            <input id="qf-pages" type="number" min="1" class="form-control" value="${esc(item?.pages || "")}" placeholder="Contoh: 10 (½ juz)" required />
          </div>
          <div class="form-group">
            <label>Tanggal</label>
            <input id="qf-date" type="date" class="form-control" value="${esc(item?.log_date || todayStr())}" required />
          </div>
        </div>
        <div class="form-group">
          <label>Catatan (Opsional, privat)</label>
          <textarea id="qf-notes" class="form-control" rows="2" placeholder="Contoh: Ba'da subuh, lancar">${esc(item?.notes || "")}</textarea>
        </div>
        <button class="btn btn-primary btn-block" type="submit">${isEdit ? "Simpan Perubahan" : "Simpan Catatan"}</button>
      </form>
      `
    );

    $("#quran-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        user_email: state.user.email,
        member_name: state.user.name,
        log_type: $("#qf-type").value,
        surah_juz: $("#qf-surah").value.trim(),
        pages: Number($("#qf-pages").value),
        log_date: $("#qf-date").value,
        notes: $("#qf-notes").value.trim()
      };
      try {
        if (isEdit) await PlengerDB.updateQuranLog(item.id, payload, state.user.email);
        else await PlengerDB.addQuranLog(payload);
        closeModal();
        await refreshData();
        renderCurrentView();
      } catch (err) {
        alert("Gagal menyimpan catatan: " + err.message);
      }
    });
  }

  // NEWS VIEW (Format Berita Artikel + Mode Baca Full Page seperti browser)
  function renderNews(el) {
    if (state.activeArticleId) {
      const found = state.data.news.find((x) => String(x.id) === String(state.activeArticleId));
      if (found) {
        renderFullArticle(el, found);
        return;
      }
      state.activeArticleId = null;
    }

    const filtered = state.data.news.filter(
      (n) => state.newsFilter === "Semua" || n.category === state.newsFilter
    );
    const isEditor = canManageNews();
    const hero = filtered[0] || null;
    const rest = filtered.slice(1);

    el.innerHTML = `
      <div class="section-header">
        <div>
          <h3>Berita &amp; Artikel Organisasi (${filtered.length})</h3>
          <small style="color:var(--text-muted);">
            Tim Redaksi: Admin, Ketua Angkatan, Wakil Ketua Angkatan, &amp; Randika Surya Wijaya
          </small>
        </div>
        ${isEditor ? `<button id="btn-add-news" class="btn btn-primary btn-sm">+ Tulis Artikel</button>` : ""}
      </div>

      <div class="toolbar">
        <select id="news-filter" class="form-control" style="max-width:240px;">
          <option value="Semua" ${state.newsFilter === "Semua" ? "selected" : ""}>Semua Kategori</option>
          <option value="Pengumuman" ${state.newsFilter === "Pengumuman" ? "selected" : ""}>Pengumuman</option>
          <option value="Kegiatan" ${state.newsFilter === "Kegiatan" ? "selected" : ""}>Kegiatan</option>
          <option value="Laporan" ${state.newsFilter === "Laporan" ? "selected" : ""}>Laporan</option>
          <option value="Artikel" ${state.newsFilter === "Artikel" ? "selected" : ""}>Artikel</option>
        </select>
      </div>

      ${!filtered.length ? `<div class="card"><p style="color:var(--text-muted); text-align:center;">Belum ada berita atau artikel di kategori ini.</p></div>` : ""}

      ${hero ? `
        <article class="card article-hero">
          <div class="article-hero-cover">
            ${isSafeUrl(hero.cover_url)
              ? `<img src="${esc(hero.cover_url)}" alt="${esc(hero.title)}" />`
              : `<img src="./icon-512.png" alt="Plenger Society" style="opacity:0.9;" />`}
          </div>
          <div class="article-hero-body">
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <span class="badge badge-danger">${hero.pinned ? "📌 Disematkan" : "🔥 Berita Utama"}</span>
              <span class="badge badge-info">${esc(hero.category)}</span>
              <small style="color:var(--text-muted);">${estimateReadTime(hero.content)}</small>
            </div>
            <h2>${esc(hero.title)}</h2>
            <p class="article-subtitle">${esc(hero.subtitle || hero.content)}</p>
            <small style="color:var(--text-muted);">Oleh <strong>${esc(hero.author)}</strong> • ${esc(hero.published_at)}</small>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:6px;">
              <button class="btn btn-primary btn-sm btn-read-news" data-id="${esc(hero.id)}">Baca Artikel</button>
              ${isEditor ? `
                <button class="btn btn-secondary btn-sm btn-edit-news" data-id="${esc(hero.id)}">Edit</button>
                <button class="btn btn-danger btn-sm btn-del-news" data-id="${esc(hero.id)}">Hapus</button>
              ` : ""}
            </div>
          </div>
        </article>
      ` : ""}

      ${rest.length ? `
        <div class="article-grid">
          ${rest.map((n) => `
            <article class="card article-card">
              <div class="article-thumb">
                ${isSafeUrl(n.cover_url)
                  ? `<img src="${esc(n.cover_url)}" alt="${esc(n.title)}" />`
                  : `<span>📰</span>`}
              </div>
              <div class="article-card-body">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                  <span class="badge badge-info">${esc(n.category)}</span>
                  <small style="color:var(--text-muted)">${n.pinned ? "📌 " : ""}${esc(n.published_at)}</small>
                </div>
                <h3>${esc(n.title)}</h3>
                <p class="article-subtitle">${esc(n.subtitle || n.content)}</p>
                <div style="margin-top:auto; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding-top:10px; border-top:1px solid var(--border);">
                  <small style="color:var(--text-muted);">${esc(n.author)} • ${estimateReadTime(n.content)}</small>
                  <div style="display:flex; gap:6px;">
                    <button class="btn btn-secondary btn-sm btn-read-news" data-id="${esc(n.id)}">Baca</button>
                    ${isEditor ? `
                      <button class="btn btn-secondary btn-sm btn-edit-news" data-id="${esc(n.id)}">Edit</button>
                      <button class="btn btn-danger btn-sm btn-del-news" data-id="${esc(n.id)}">Hapus</button>
                    ` : ""}
                  </div>
                </div>
              </div>
            </article>
          `).join("")}
        </div>
      ` : ""}
    `;

    $("#news-filter").addEventListener("change", (e) => {
      state.newsFilter = e.target.value;
      renderNews(el);
    });
    $("#btn-add-news")?.addEventListener("click", () => openNewsModal());
    $$(".btn-read-news").forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = state.data.news.find((x) => String(x.id) === String(btn.dataset.id));
        if (n) openNewsReader(n);
      });
    });
    $$(".btn-edit-news").forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = state.data.news.find((x) => String(x.id) === String(btn.dataset.id));
        if (n) openNewsModal(n);
      });
    });
    $$(".btn-del-news").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!canManageNews()) return;
        if (confirm("Hapus artikel berita ini?")) {
          await PlengerDB.deleteNews(btn.dataset.id);
          await refreshData();
          updateNotifications(false);
          renderNews(el);
        }
      });
    });
  }

  function openNewsReader(n) {
    state.view = "news";
    state.activeArticleId = n.id;
    try {
      window.history.pushState({ view: "news", article: n.id }, "");
    } catch {}
    $$(".nav-item, .mobile-nav-btn").forEach((el) => {
      el.classList.toggle("active", el.dataset.view === "news");
    });
    $("#page-title").textContent = "Plenger News";
    $("#page-subtitle").textContent = n.category || "Artikel Organisasi";
    updateBackButton();
    renderFullArticle($("#main-content"), n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderFullArticle(el, n) {
    const isEditor = canManageNews();
    const likedSet = getIdSet(articleReactionKey("likes"));
    const savedSet = getIdSet(articleReactionKey("saves"));
    const idKey = String(n.id);
    const isLiked = likedSet.has(idKey);
    const isSaved = savedSet.has(idKey);

    const paragraphs = String(n.content || "")
      .split(/\n{2,}/)
      .map((p) => `<p>${esc(p)}</p>`)
      .join("");

    const coverSrc = isSafeUrl(n.cover_url) ? n.cover_url : "./icon-512.png";

    el.innerHTML = `
      <article class="news-full-page">
        <div class="news-full-top">
          <button id="btn-back-news" type="button" class="btn btn-secondary btn-sm">← Kembali ke Berita</button>
          ${isEditor ? `
            <div style="display:flex; gap:8px;">
              <button id="btn-reader-edit" type="button" class="btn btn-secondary btn-sm">Edit Artikel</button>
              <button id="btn-reader-del" type="button" class="btn btn-danger btn-sm">Hapus</button>
            </div>
          ` : ""}
        </div>

        <nav class="news-breadcrumb">
          <strong>Plenger News</strong> &rsaquo; ${esc(n.category)}
        </nav>

        <h1 class="news-headline">${esc(n.title)}</h1>

        <div class="news-byline">
          ${esc(n.author)} - <span class="brand-tag">Plenger News</span>
        </div>
        <div class="news-dateline">
          ${esc(formatIndoDate(n.published_at))} • ${estimateReadTime(n.content)}
        </div>

        <div class="news-action-bar">
          <button id="btn-article-like" type="button" class="news-action-btn ${isLiked ? "active" : ""}">
            ${isLiked ? "👍 Disukai" : "👍 Suka"}
          </button>
          <button id="btn-article-share" type="button" class="news-action-btn">
            ↗️ Bagikan
          </button>
          <button id="btn-article-save" type="button" class="news-action-btn ${isSaved ? "active" : ""}">
            ${isSaved ? "🔖 Tersimpan" : "🔖 Simpan"}
          </button>
        </div>

        <figure class="news-full-figure">
          <img class="news-full-cover" src="${esc(coverSrc)}" alt="${esc(n.title)}" />
          ${n.subtitle ? `<figcaption class="news-full-caption">${esc(n.subtitle)}</figcaption>` : ""}
        </figure>

        <div class="news-full-body">
          ${paragraphs || `<p>${esc(n.content)}</p>`}
        </div>
      </article>
    `;

    $("#btn-back-news")?.addEventListener("click", () => {
      state.activeArticleId = null;
      $("#page-title").textContent = "Berita Organisasi";
      $("#page-subtitle").textContent = "Pengumuman, laporan, dan info terbaru";
      renderNews(el);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    $("#btn-reader-edit")?.addEventListener("click", () => openNewsModal(n));
    $("#btn-reader-del")?.addEventListener("click", async () => {
      if (!canManageNews()) return;
      if (confirm("Hapus artikel berita ini?")) {
        await PlengerDB.deleteNews(n.id);
        state.activeArticleId = null;
        await refreshData();
        updateNotifications(false);
        renderNews(el);
      }
    });

    $("#btn-article-like")?.addEventListener("click", () => {
      const s = getIdSet(articleReactionKey("likes"));
      if (s.has(idKey)) s.delete(idKey);
      else s.add(idKey);
      saveIdSet(articleReactionKey("likes"), s);
      renderFullArticle(el, n);
    });

    $("#btn-article-save")?.addEventListener("click", () => {
      const s = getIdSet(articleReactionKey("saves"));
      if (s.has(idKey)) s.delete(idKey);
      else s.add(idKey);
      saveIdSet(articleReactionKey("saves"), s);
      renderFullArticle(el, n);
    });

    $("#btn-article-share")?.addEventListener("click", async () => {
      const shareText = `${n.title}\n\nBaca selengkapnya di Plenger Society:\n${location.origin}`;
      if (navigator.share) {
        try {
          await navigator.share({ title: n.title, text: n.subtitle || n.title, url: location.origin });
          return;
        } catch {}
      }
      try {
        await navigator.clipboard.writeText(shareText);
        showToast("📋 Tautan berita disalin ke clipboard!");
      } catch {
        alert(shareText);
      }
    });
  }

  function openNewsModal(article = null) {
    if (!canManageNews()) return;
    const isEdit = !!article;
    let currentCoverData = isSafeUrl(article?.cover_url) ? article.cover_url : "";

    openModal(
      isEdit ? "Edit Artikel Berita" : "Tulis Artikel Berita Baru",
      `
      <form id="news-form">
        <div class="form-group">
          <label>Judul Artikel</label>
          <input id="nf-title" class="form-control" required value="${esc(article?.title || "")}" placeholder="Contoh: Laporan Kegiatan Kopdar Plenger Society" />
        </div>
        <div class="form-group">
          <label>Subjudul / Ringkasan Singkat (Opsional)</label>
          <input id="nf-subtitle" class="form-control" value="${esc(article?.subtitle || "")}" placeholder="1 kalimat ringkasan artikel..." />
        </div>
        <div class="form-group">
          <label>Kategori</label>
          <select id="nf-cat" class="form-control">
            ${["Pengumuman", "Kegiatan", "Laporan", "Artikel"]
              .map((c) => `<option value="${c}" ${article?.category === c ? "selected" : ""}>${c}</option>`)
              .join("")}
          </select>
        </div>
        <div class="form-group">
          <label>Upload Gambar Sampul (Opsional, maks. 3 MB)</label>
          <div class="cover-upload-box">
            <input id="nf-cover-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="form-control" />
            <small id="nf-cover-info" style="color:var(--text-muted);">Format JPG, PNG, WebP, atau GIF. Maksimal 3 MB.</small>
            <img id="nf-cover-preview" class="cover-preview ${currentCoverData ? "" : "hidden"}" src="${esc(currentCoverData)}" alt="Preview Sampul" />
            <button id="nf-cover-remove" type="button" class="btn btn-danger btn-sm ${currentCoverData ? "" : "hidden"}">🗑️ Hapus Gambar Sampul</button>
          </div>
        </div>
        <div class="form-group">
          <label>Isi Artikel</label>
          <textarea id="nf-content" class="form-control" rows="7" required placeholder="Tulis berita lengkap. Pisahkan antar paragraf dengan tombol Enter 2x...">${esc(article?.content || "")}</textarea>
        </div>
        <label style="display:flex; align-items:center; gap:8px; font-size:0.88rem; margin-bottom:14px; cursor:pointer;">
          <input id="nf-pinned" type="checkbox" ${article?.pinned ? "checked" : ""} />
          Sematkan artikel di posisi teratas
        </label>
        <button id="nf-submit-btn" class="btn btn-primary btn-block" type="submit">${isEdit ? "Simpan Perubahan" : "Terbitkan Artikel"}</button>
      </form>
      `
    );

    const fileInput = $("#nf-cover-file");
    const infoEl = $("#nf-cover-info");
    const previewEl = $("#nf-cover-preview");
    const removeBtn = $("#nf-cover-remove");

    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      infoEl.style.color = "var(--text-muted)";
      infoEl.textContent = "Memproses gambar...";
      try {
        currentCoverData = await processCoverImage(file);
        previewEl.src = currentCoverData;
        previewEl.classList.remove("hidden");
        removeBtn.classList.remove("hidden");
        const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
        infoEl.style.color = "var(--success)";
        infoEl.textContent = `✅ Gambar siap diupload (${sizeMb} MB).`;
      } catch (err) {
        fileInput.value = "";
        infoEl.style.color = "var(--primary-text)";
        infoEl.textContent = "⚠️ " + err.message;
      }
    });

    removeBtn.addEventListener("click", () => {
      currentCoverData = "";
      fileInput.value = "";
      previewEl.src = "";
      previewEl.classList.add("hidden");
      removeBtn.classList.add("hidden");
      infoEl.style.color = "var(--text-muted)";
      infoEl.textContent = "Gambar sampul dihapus.";
    });

    $("#news-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = $("#nf-submit-btn");
      submitBtn.disabled = true;
      submitBtn.textContent = "Menyimpan...";
      const payload = {
        title: $("#nf-title").value.trim(),
        subtitle: $("#nf-subtitle").value.trim(),
        category: $("#nf-cat").value,
        cover_url: currentCoverData,
        content: $("#nf-content").value.trim(),
        pinned: $("#nf-pinned").checked,
        author: article?.author || state.user.name,
        published_at: article?.published_at || todayStr()
      };
      try {
        if (isEdit) {
          await PlengerDB.updateNews(article.id, payload);
        } else {
          await PlengerDB.addNews(payload);
          broadcastPushNotification("Berita Baru — Plenger Society", payload.title);
        }
        closeModal();
        await refreshData();
        updateNotifications(false);
        renderCurrentView();
      } catch (err) {
        alert("Gagal menyimpan artikel: " + err.message);
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? "Simpan Perubahan" : "Terbitkan Artikel";
      }
    });
  }

  // EVENTS VIEW (Admin, Ketua, Wakil Ketua, Bendahara, & Randika Surya Wijaya dapat mengelola)
  function renderEvents(el) {
    const canEditEvt = canManageEvents();
    el.innerHTML = `
      <div class="section-header">
        <div>
          <h3>Agenda &amp; Kegiatan (${state.data.events.length})</h3>
          <small style="color:var(--text-muted);">
            Pengelola: Admin, Ketua, Wakil Ketua, Bendahara, &amp; Randika Surya Wijaya
          </small>
        </div>
        ${canEditEvt ? `<button id="btn-add-event" class="btn btn-primary btn-sm">+ Buat Agenda</button>` : ""}
      </div>

      <div class="grid-2">
        ${state.data.events.length ? state.data.events.map((ev) => {
          const joined = (ev.attendees || []).includes(state.user.id);
          return `
            <div class="card" style="display:flex; flex-direction:column; gap:10px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="badge badge-info">📅 ${esc(ev.event_date)}</span>
                <small style="color:var(--text-muted)">👥 ${(ev.attendees || []).length} hadir</small>
              </div>
              <h3>${esc(ev.title)}</h3>
              <p style="font-size:0.88rem; color:var(--text-muted);">📍 ${esc(ev.location)}</p>
              <p style="font-size:0.9rem;">${esc(ev.description)}</p>
              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:auto;">
                <button class="btn ${joined ? "btn-secondary" : "btn-primary"} btn-sm btn-rsvp" data-id="${esc(ev.id)}" style="flex:1;">
                  ${joined ? "✅ Terdaftar Hadir (Batalkan)" : "🙋 Konfirmasi Hadir"}
                </button>
                ${canEditEvt ? `
                  <button class="btn btn-secondary btn-sm btn-edit-event" data-id="${esc(ev.id)}">Edit</button>
                  <button class="btn btn-danger btn-sm btn-del-event" data-id="${esc(ev.id)}">Hapus</button>
                ` : ""}
              </div>
            </div>
          `;
        }).join("") : `<p style="color:var(--text-muted);">Belum ada agenda terjadwal.</p>`}
      </div>
    `;

    $("#btn-add-event")?.addEventListener("click", () => openEventModal());
    $$(".btn-rsvp").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await PlengerDB.toggleRsvp(btn.dataset.id, state.user.id);
        await refreshData();
        renderEvents(el);
      });
    });
    $$(".btn-edit-event").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ev = state.data.events.find((x) => String(x.id) === String(btn.dataset.id));
        if (ev) openEventModal(ev);
      });
    });
    $$(".btn-del-event").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!canManageEvents()) return;
        if (confirm("Hapus agenda ini?")) {
          await PlengerDB.deleteEvent(btn.dataset.id);
          await refreshData();
          updateNotifications(false);
          renderEvents(el);
        }
      });
    });
  }

  function openEventModal(evt = null) {
    if (!canManageEvents()) return;
    const isEdit = !!evt;
    openModal(
      isEdit ? "Edit Agenda & Event" : "Buat Agenda Baru",
      `
      <form id="event-form">
        <div class="form-group">
          <label>Nama Kegiatan</label>
          <input id="ef-title" class="form-control" required value="${esc(evt?.title || "")}" />
        </div>
        <div class="form-group">
          <label>Tanggal</label>
          <input id="ef-date" type="date" class="form-control" required value="${esc(evt?.event_date || todayStr())}" />
        </div>
        <div class="form-group">
          <label>Lokasi</label>
          <input id="ef-loc" class="form-control" required value="${esc(evt?.location || "")}" placeholder="Contoh: Basecamp Plenger" />
        </div>
        <div class="form-group">
          <label>Deskripsi</label>
          <textarea id="ef-desc" class="form-control" rows="3" required>${esc(evt?.description || "")}</textarea>
        </div>
        <button class="btn btn-primary btn-block" type="submit">${isEdit ? "Simpan Perubahan" : "Simpan Agenda"}</button>
      </form>
      `
    );

    $("#event-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        title: $("#ef-title").value.trim(),
        event_date: $("#ef-date").value,
        location: $("#ef-loc").value.trim(),
        description: $("#ef-desc").value.trim()
      };
      try {
        if (isEdit) {
          await PlengerDB.updateEvent(evt.id, payload);
        } else {
          await PlengerDB.addEvent(payload);
          broadcastPushNotification(
            "Agenda Baru — Plenger Society",
            `${payload.title} (${payload.event_date})`
          );
        }
        closeModal();
        await refreshData();
        updateNotifications(false);
        renderCurrentView();
      } catch (err) {
        alert("Gagal menyimpan agenda: " + err.message);
      }
    });
  }

  // DIGITAL E-CARD & ACCOUNT VIEW
  function renderECard(el) {
    const u = state.user;
    el.innerHTML = `
      <div class="grid-2">
        <div>
          <div class="ecard">
            <div class="ecard-header">
              <div>
                <strong style="font-size:1.1rem;">PLENGER SOCIETY</strong>
                <div style="font-size:0.75rem; opacity:0.8;">OFFICIAL MEMBER CARD</div>
              </div>
              <span class="badge" style="background:rgba(255,255,255,0.2); color:#fff;">${esc(u.status)}</span>
            </div>
            <div class="ecard-id">${esc(u.member_code)} • 2026</div>
            <h2 style="font-size:1.35rem; margin-bottom:4px;">${esc(u.name)}</h2>
            <div style="font-size:0.88rem; opacity:0.9;">${esc(u.jabatan)} • Akses Web: ${esc(u.role)}</div>
            <div style="font-size:0.78rem; opacity:0.82; margin-top:4px; word-break:break-all;">${esc(u.email)}</div>
            <div class="ecard-footer">
              <span>Bergabung: ${esc(u.joined_at)}</span>
              <span>Iuran: ${esc(u.dues_status)}</span>
            </div>
          </div>
        </div>

        <div class="card">
          <h3>Ganti Password Akun</h3>
          <p style="font-size:0.84rem; color:var(--text-muted); margin:6px 0 14px;">
            Disarankan mengganti password bawaan agar akun keuangan pribadi &amp; tadarus Anda tetap aman.
          </p>
          <div id="pwd-feedback" class="hidden"></div>
          <form id="change-pwd-form">
            <div class="form-group">
              <label>Password Baru</label>
              <input id="cp-new" type="password" class="form-control" minlength="4" placeholder="Minimal 4 karakter" required />
            </div>
            <div class="form-group">
              <label>Ulangi Password Baru</label>
              <input id="cp-confirm" type="password" class="form-control" minlength="4" placeholder="Ulangi password baru" required />
            </div>
            <button class="btn btn-primary btn-block" type="submit">Simpan Password Baru</button>
          </form>

          <hr style="border:none; border-top:1px solid var(--border); margin:18px 0;" />
          <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:10px;">
            Mode Database: <strong>${PlengerDB.isCloud() ? "Cloud Database (Supabase)" : "LocalStorage (Offline)"}</strong>
          </p>
          ${!PlengerDB.isCloud() ? `<button id="btn-reset-demo" class="btn btn-secondary btn-sm" type="button">🔄 Reset Data Lokal</button>` : ""}
        </div>
      </div>
    `;

    $("#change-pwd-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const p1 = $("#cp-new").value;
      const p2 = $("#cp-confirm").value;
      const fb = $("#pwd-feedback");
      if (p1 !== p2) {
        fb.className = "alert-error";
        fb.textContent = "Konfirmasi password tidak cocok.";
        return;
      }
      try {
        await PlengerDB.updatePassword(u.id, u.email, p1);
        u.password = p1;
        PlengerDB.setSession(u);
        fb.className = "alert-success";
        fb.textContent = "Password berhasil diperbarui!";
        $("#cp-new").value = "";
        $("#cp-confirm").value = "";
      } catch (err) {
        fb.className = "alert-error";
        fb.textContent = "Gagal mengganti password: " + err.message;
      }
    });

    $("#btn-reset-demo")?.addEventListener("click", () => {
      if (confirm("Reset data lokal ke awal?")) {
        PlengerDB.resetDemo();
        location.reload();
      }
    });
  }

  // PWA Service Worker & Install Prompt
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      // OneSignalSDKWorker.js otomatis meng-import sw.js sehingga offline cache & push tidak bentrok
      navigator.serviceWorker.register("./OneSignalSDKWorker.js").catch(() => {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
      });
    });
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data && event.data.type === "OPEN_NOTIF" && state.user) {
        setView(event.data.targetView || "dashboard");
      }
    });
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    $("#btn-install-pwa").classList.remove("hidden");
  });

  async function triggerInstallPwa() {
    const cfg = window.PLENGER_CONFIG || {};
    const desktopUrl = isSafeUrl(cfg.DESKTOP_DOWNLOAD_URL) ? cfg.DESKTOP_DOWNLOAD_URL : "";
    const apkUrl = isSafeUrl(cfg.ANDROID_APK_URL) ? cfg.ANDROID_APK_URL : "";

    openModal(
      "📲 Download Aplikasi Plenger Society",
      `
      <div style="display:flex; flex-direction:column; gap:14px; font-size:0.9rem;">
        ${(desktopUrl || apkUrl) ? `
          <div style="padding:14px; background:var(--primary-soft); border-radius:12px; border:1px solid rgba(220,38,38,0.35); display:flex; flex-direction:column; gap:8px;">
            <strong>⬇️ Installer Resmi Tersedia</strong>
            ${desktopUrl ? `<a class="btn btn-primary btn-block" href="${esc(desktopUrl)}" target="_blank" rel="noopener">💻 Download Installer Windows (.msix / .exe)</a>` : ""}
            ${apkUrl ? `<a class="btn btn-secondary btn-block" href="${esc(apkUrl)}" target="_blank" rel="noopener">🤖 Download Android APK (.apk)</a>` : ""}
          </div>
        ` : ""}

        <div style="padding:12px; background:var(--surface-2); border-radius:12px; border:1px solid var(--border);">
          <strong style="display:block; margin-bottom:6px;">💻 Aplikasi Desktop Windows (Installer Asli)</strong>
          <p style="color:var(--text-muted); line-height:1.6; margin-bottom:8px;">
            Supaya menjadi <strong>aplikasi Windows betulan</strong> (file installer <code>.msix</code> / <code>.exe</code> yang masuk ke <em>Installed Apps</em> &amp; Start Menu, bukan sekadar jendela browser):
          </p>
          <ol style="padding-left:18px; color:var(--text-muted); line-height:1.7;">
            <li>Admin cukup buka <strong>pwabuilder.com</strong>, lalu tempel URL Vercel web ini.</li>
            <li>Pilih <strong>Package for stores → Windows</strong> untuk mengunduh file installer asli (bisa juga pilih <strong>Android APK</strong>).</li>
            <li>Upload file installer ke GitHub Releases / Google Drive, lalu pasang link-nya di <code>DESKTOP_DOWNLOAD_URL</code> pada <code>config.js</code> agar tombol download langsung muncul di atas!</li>
          </ol>
        </div>

        <div style="padding:12px; background:var(--surface-2); border-radius:12px; border:1px solid var(--border);">
          <strong style="display:block; margin-bottom:6px;">⚡ Pasang Cepat Sekarang (PWA)</strong>
          ${state.deferredInstallPrompt
            ? `<button id="btn-modal-pwa-install" type="button" class="btn btn-primary btn-block" style="margin-bottom:8px;">📲 Install Sekarang</button>`
            : `<p style="color:var(--text-muted); line-height:1.6;">Di <strong>Android Chrome</strong>: tekan <strong>⋮ → Install app</strong>. Di <strong>iPhone Safari</strong>: tekan <strong>Share → Add to Home Screen</strong>. Di <strong>PC Chrome/Edge</strong>: klik ikon <strong>Install</strong> di kanan atas address bar.</p>`}
        </div>
      </div>
      `
    );

    $("#btn-modal-pwa-install")?.addEventListener("click", async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      $("#btn-install-pwa")?.classList.add("hidden");
      closeModal();
    });
  }

  $("#btn-install-pwa").addEventListener("click", triggerInstallPwa);
  $("#btn-auth-download")?.addEventListener("click", triggerInstallPwa);

  // Boot
  initTheme();
  const existingSession = PlengerDB.getSession();
  if (existingSession) {
    state.user = existingSession;
    enterApp();
  }
})();
