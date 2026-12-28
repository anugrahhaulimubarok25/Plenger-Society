// Logika Utama Aplikasi Plenger Society
(function () {
  const state = {
    user: null,
    view: "dashboard",
    data: { members: [], transactions: [], news: [], events: [] },
    memberSearch: "",
    memberFilter: "Semua",
    txFilter: "Semua",
    txSearch: "",
    newsFilter: "Semua",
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

  function initials(name) {
    return String(name || "PS")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  }

  function canManageMembers() {
    return state.user?.role === "Admin";
  }

  function canManageFinance() {
    return state.user?.role === "Admin" || state.user?.role === "Bendahara";
  }

  function canManageNews() {
    return state.user?.role === "Admin" || state.user?.role === "Bendahara";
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

  // Theme
  function initTheme() {
    const saved = localStorage.getItem("plenger_theme");
    if (saved === "dark") document.body.classList.add("dark");
  }

  function toggleTheme() {
    document.body.classList.toggle("dark");
    localStorage.setItem(
      "plenger_theme",
      document.body.classList.contains("dark") ? "dark" : "light"
    );
  }

  $("#btn-theme").addEventListener("click", toggleTheme);
  $("#btn-theme-mobile").addEventListener("click", toggleTheme);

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

  $("#tab-login").addEventListener("click", () => {
    $("#tab-login").classList.add("active");
    $("#tab-register").classList.remove("active");
    $("#login-form").classList.remove("hidden");
    $("#register-form").classList.add("hidden");
    showAuthError("");
  });

  $("#tab-register").addEventListener("click", () => {
    $("#tab-register").classList.add("active");
    $("#tab-login").classList.remove("active");
    $("#register-form").classList.remove("hidden");
    $("#login-form").classList.add("hidden");
    showAuthError("");
  });

  $$(".demo-pill").forEach((btn) => {
    btn.addEventListener("click", async () => {
      $("#login-email").value = btn.dataset.email;
      $("#login-password").value = btn.dataset.pass;
      await handleLogin(btn.dataset.email, btn.dataset.pass);
    });
  });

  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await handleLogin($("#login-email").value, $("#login-password").value);
  });

  $("#register-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    showAuthError("");
    try {
      const user = await PlengerDB.register({
        name: $("#reg-name").value,
        email: $("#reg-email").value,
        phone: $("#reg-phone").value,
        division: $("#reg-division").value,
        password: $("#reg-password").value
      });
      state.user = user;
      await enterApp();
    } catch (err) {
      showAuthError(err.message);
    }
  });

  async function handleLogin(email, password) {
    showAuthError("");
    try {
      const user = await PlengerDB.login(email, password);
      state.user = user;
      await enterApp();
    } catch (err) {
      showAuthError(err.message);
    }
  }

  function logout() {
    PlengerDB.setSession(null);
    state.user = null;
    $("#app-shell").classList.add("hidden");
    $("#auth-screen").classList.remove("hidden");
  }

  $("#btn-logout").addEventListener("click", logout);
  $("#btn-logout-mobile").addEventListener("click", logout);

  // Navigation
  function setView(view) {
    state.view = view;
    $$(".nav-item, .mobile-nav-btn").forEach((el) => {
      el.classList.toggle("active", el.dataset.view === view);
    });
    const titles = {
      dashboard: ["Beranda", "Ringkasan aktivitas & kas Plenger Society"],
      members: ["Info Anggota", "Direktori lengkap anggota organisasi"],
      finance: ["Pencatat Keuangan", "Transparansi pemasukan & pengeluaran kas"],
      news: ["Berita Organisasi", "Pengumuman, laporan, dan info terbaru"],
      events: ["Agenda & Event", "Jadwal kegiatan dan konfirmasi kehadiran"],
      ecard: ["Kartu Anggota Digital", "Identitas resmi anggota Plenger Society"]
    };
    const [t, sub] = titles[view] || ["Plenger Society", ""];
    $("#page-title").textContent = t;
    $("#page-subtitle").textContent = sub;
    renderCurrentView();
  }

  $$(".nav-item, .mobile-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
  });

  async function refreshData() {
    state.data = await PlengerDB.getAll();
    // Sync current user info if updated
    if (state.user) {
      const fresh = state.data.members.find((m) => m.id === state.user.id || m.email === state.user.email);
      if (fresh) {
        state.user = fresh;
        PlengerDB.setSession(fresh);
      }
    }
  }

  async function enterApp() {
    $("#auth-screen").classList.add("hidden");
    $("#app-shell").classList.remove("hidden");
    $("#db-mode-badge").textContent = PlengerDB.isCloud() ? "Cloud: Supabase" : "Mode Lokal (Demo)";
    await refreshData();
    $("#sidebar-avatar").textContent = initials(state.user.name);
    $("#sidebar-name").textContent = state.user.name;
    $("#sidebar-role").textContent = `${state.user.role} • ${state.user.member_code}`;
    setView("dashboard");
  }

  // Finance summary helper
  function calcFinance() {
    let income = 0;
    let expense = 0;
    for (const t of state.data.transactions) {
      if (t.type === "Pemasukan") income += Number(t.amount || 0);
      else expense += Number(t.amount || 0);
    }
    return { income, expense, balance: income - expense };
  }

  // RENDER VIEWS
  function renderCurrentView() {
    const container = $("#main-content");
    if (state.view === "dashboard") renderDashboard(container);
    else if (state.view === "members") renderMembers(container);
    else if (state.view === "finance") renderFinance(container);
    else if (state.view === "news") renderNews(container);
    else if (state.view === "events") renderEvents(container);
    else if (state.view === "ecard") renderECard(container);
  }

  function renderDashboard(el) {
    const { income, expense, balance } = calcFinance();
    const activeMembers = state.data.members.filter((m) => m.status === "Aktif").length;
    const paidMembers = state.data.members.filter((m) => m.dues_status === "Lunas").length;
    const latestNews = state.data.news.slice(0, 3);
    const nextEvents = state.data.events.slice(0, 2);

    el.innerHTML = `
      <div class="stats-grid">
        <div class="card stat-card">
          <span class="stat-label">Total Anggota</span>
          <span class="stat-value">${state.data.members.length}</span>
          <span class="stat-sub">${activeMembers} aktif • ${paidMembers} iuran lunas</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">Saldo Kas Organisasi</span>
          <span class="stat-value" style="color:var(--primary)">${formatRp(balance)}</span>
          <span class="stat-sub">Total kas bersih saat ini</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">Total Pemasukan</span>
          <span class="stat-value amount-in">${formatRp(income)}</span>
          <span class="stat-sub">Iuran &amp; donasi masuk</span>
        </div>
        <div class="card stat-card">
          <span class="stat-label">Total Pengeluaran</span>
          <span class="stat-value amount-out">${formatRp(expense)}</span>
          <span class="stat-sub">Operasional &amp; acara</span>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="section-header">
            <h3>Berita Terbaru</h3>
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
            `).join("") : "<p style='color:var(--text-muted)'>Belum ada berita.</p>"}
          </div>
        </div>

        <div class="card">
          <div class="section-header">
            <h3>Agenda Terdekat</h3>
            <button class="btn btn-secondary btn-sm" id="dash-go-events">Buka Agenda</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:12px;">
            ${nextEvents.length ? nextEvents.map((ev) => `
              <div style="padding:12px; background:var(--surface-2); border-radius:10px; border:1px solid var(--border);">
                <strong>${esc(ev.title)}</strong>
                <div style="font-size:0.82rem; color:var(--text-muted); margin-top:4px;">
                  📅 ${esc(ev.event_date)} • 📍 ${esc(ev.location)}
                </div>
                <div style="font-size:0.8rem; margin-top:6px;">
                  👥 ${(ev.attendees || []).length} anggota akan hadir
                </div>
              </div>
            `).join("") : "<p style='color:var(--text-muted)'>Belum ada agenda.</p>"}
          </div>
        </div>
      </div>
    `;

    $("#dash-go-news")?.addEventListener("click", () => setView("news"));
    $("#dash-go-events")?.addEventListener("click", () => setView("events"));
  }

  // MEMBERS VIEW
  function renderMembers(el) {
    const q = state.memberSearch.toLowerCase();
    const filtered = state.data.members.filter((m) => {
      const matchText =
        m.name.toLowerCase().includes(q) ||
        m.member_code.toLowerCase().includes(q) ||
        m.division.toLowerCase().includes(q);
      const matchFilter =
        state.memberFilter === "Semua" ||
        m.dues_status === state.memberFilter ||
        m.status === state.memberFilter;
      return matchText && matchFilter;
    });

    el.innerHTML = `
      <div class="section-header">
        <div>
          <h3>Daftar Anggota (${filtered.length})</h3>
        </div>
        ${canManageMembers() ? `<button id="btn-add-member" class="btn btn-primary btn-sm">+ Tambah Anggota</button>` : ""}
      </div>

      <div class="toolbar">
        <input id="member-search" class="form-control" type="search" placeholder="Cari nama, ID (PS-001), atau divisi..." value="${esc(state.memberSearch)}" />
        <select id="member-filter" class="form-control" style="max-width:200px;">
          <option value="Semua" ${state.memberFilter === "Semua" ? "selected" : ""}>Semua Status</option>
          <option value="Lunas" ${state.memberFilter === "Lunas" ? "selected" : ""}>Iuran Lunas</option>
          <option value="Belum Lunas" ${state.memberFilter === "Belum Lunas" ? "selected" : ""}>Belum Lunas</option>
          <option value="Aktif" ${state.memberFilter === "Aktif" ? "selected" : ""}>Status Aktif</option>
        </select>
      </div>

      <div class="member-grid">
        ${filtered.map((m) => `
          <div class="card member-card">
            <div class="member-top">
              <div class="avatar">${esc(initials(m.name))}</div>
              <div>
                <strong style="display:block;">${esc(m.name)}</strong>
                <small style="color:var(--text-muted);">${esc(m.member_code)} • ${esc(m.role)}</small>
              </div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <span class="badge ${m.status === "Aktif" ? "badge-success" : "badge-danger"}">${esc(m.status)}</span>
              <span class="badge ${m.dues_status === "Lunas" ? "badge-info" : "badge-warning"}">Iuran: ${esc(m.dues_status)}</span>
            </div>
            <div class="member-meta">
              <span>🏢 Divisi: ${esc(m.division)}</span>
              <span>📱 WA: ${esc(m.phone || "-")}</span>
              <span>🗓️ Gabung: ${esc(m.joined_at)}</span>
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
        if (confirm("Hapus anggota ini?")) {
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
      isEdit ? "Edit Data Anggota" : "Tambah Anggota Baru",
      `
      <form id="member-form">
        <div class="form-group">
          <label>Nama Lengkap</label>
          <input id="mf-name" class="form-control" required value="${esc(member?.name || "")}" />
        </div>
        <div class="form-group">
          <label>Email</label>
          <input id="mf-email" type="email" class="form-control" required value="${esc(member?.email || "")}" />
        </div>
        ${!isEdit ? `
        <div class="form-group">
          <label>Password Awal</label>
          <input id="mf-pass" type="text" class="form-control" required value="anggota123" />
        </div>` : ""}
        <div class="form-group">
          <label>Jabatan / Role</label>
          <select id="mf-role" class="form-control">
            <option value="Anggota" ${member?.role === "Anggota" ? "selected" : ""}>Anggota</option>
            <option value="Bendahara" ${member?.role === "Bendahara" ? "selected" : ""}>Bendahara</option>
            <option value="Admin" ${member?.role === "Admin" ? "selected" : ""}>Admin</option>
          </select>
        </div>
        <div class="form-group">
          <label>Divisi</label>
          <input id="mf-div" class="form-control" required value="${esc(member?.division || "Umum")}" />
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
            <label>Status Keanggotaan</label>
            <select id="mf-status" class="form-control">
              <option value="Aktif" ${member?.status === "Aktif" ? "selected" : ""}>Aktif</option>
              <option value="Nonaktif" ${member?.status === "Nonaktif" ? "selected" : ""}>Nonaktif</option>
            </select>
          </div>
        </div>
        <button class="btn btn-primary btn-block" type="submit">Simpan Anggota</button>
      </form>
      `
    );

    $("#member-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        ...(member || {}),
        name: $("#mf-name").value.trim(),
        email: $("#mf-email").value.trim().toLowerCase(),
        role: $("#mf-role").value,
        division: $("#mf-div").value.trim(),
        phone: $("#mf-phone").value.trim(),
        dues_status: $("#mf-dues").value,
        status: $("#mf-status").value
      };
      if (!isEdit) payload.password = $("#mf-pass").value;
      await PlengerDB.saveMember(payload);
      closeModal();
      await refreshData();
      renderCurrentView();
    });
  }

  // FINANCE VIEW
  function renderFinance(el) {
    const { income, expense, balance } = calcFinance();
    const ratio = income + expense > 0 ? Math.round((income / (income + expense)) * 100) : 50;

    const q = state.txSearch.toLowerCase();
    const filtered = state.data.transactions.filter((t) => {
      const matchType = state.txFilter === "Semua" || t.type === state.txFilter;
      const matchText =
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return matchType && matchText;
    });

    el.innerHTML = `
      <div class="stats-grid">
        <div class="card stat-card">
          <span class="stat-label">Saldo Kas</span>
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
        <h3>Riwayat Transaksi (${filtered.length})</h3>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button id="btn-export-csv" class="btn btn-secondary btn-sm">📥 Export CSV</button>
          ${canManageFinance() ? `<button id="btn-add-tx" class="btn btn-primary btn-sm">+ Catat Transaksi</button>` : ""}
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
              ${canManageFinance() ? "<th>Aksi</th>" : ""}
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
                ${canManageFinance() ? `
                  <td>
                    <button class="btn btn-danger btn-sm btn-del-tx" data-id="${esc(t.id)}">Hapus</button>
                  </td>
                ` : ""}
              </tr>
            `).join("") : `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:24px;">Belum ada data transaksi.</td></tr>`}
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
    $("#btn-add-tx")?.addEventListener("click", openTxModal);
    $("#btn-export-csv").addEventListener("click", exportTransactionsCSV);
    $$(".btn-del-tx").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (confirm("Hapus catatan transaksi ini?")) {
          await PlengerDB.deleteTransaction(btn.dataset.id);
          await refreshData();
          renderFinance(el);
        }
      });
    });
  }

  function openTxModal() {
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      "Catat Transaksi Keuangan",
      `
      <form id="tx-form">
        <div class="form-group">
          <label>Jenis Transaksi</label>
          <select id="tf-type" class="form-control">
            <option value="Pemasukan">Pemasukan</option>
            <option value="Pengeluaran">Pengeluaran</option>
          </select>
        </div>
        <div class="form-group">
          <label>Kategori</label>
          <select id="tf-cat" class="form-control">
            <option value="Iuran Wajib">Iuran Wajib</option>
            <option value="Donasi">Donasi</option>
            <option value="Acara">Acara / Kegiatan</option>
            <option value="Operasional">Operasional</option>
            <option value="Lainnya">Lainnya</option>
          </select>
        </div>
        <div class="form-group">
          <label>Nominal (Rp)</label>
          <input id="tf-amount" type="number" min="100" class="form-control" placeholder="50000" required />
        </div>
        <div class="form-group">
          <label>Tanggal</label>
          <input id="tf-date" type="date" class="form-control" value="${today}" required />
        </div>
        <div class="form-group">
          <label>Keterangan</label>
          <textarea id="tf-desc" class="form-control" rows="3" placeholder="Contoh: Iuran bulanan anggota..." required></textarea>
        </div>
        <button class="btn btn-primary btn-block" type="submit">Simpan Transaksi</button>
      </form>
      `
    );

    $("#tx-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      await PlengerDB.addTransaction({
        type: $("#tf-type").value,
        category: $("#tf-cat").value,
        amount: Number($("#tf-amount").value),
        tx_date: $("#tf-date").value,
        description: $("#tf-desc").value.trim(),
        recorded_by: state.user.name
      });
      closeModal();
      await refreshData();
      renderCurrentView();
    });
  }

  function exportTransactionsCSV() {
    const rows = [["Tanggal", "Jenis", "Kategori", "Nominal", "Keterangan", "Dicatat Oleh"]];
    for (const t of state.data.transactions) {
      rows.push([
        t.tx_date,
        t.type,
        t.category,
        t.amount,
        `"${String(t.description).replace(/"/g, '""')}"`,
        `"${String(t.recorded_by).replace(/"/g, '""')}"`
      ]);
    }
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "laporan-keuangan-plenger-society.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  // NEWS VIEW
  function renderNews(el) {
    const filtered = state.data.news.filter(
      (n) => state.newsFilter === "Semua" || n.category === state.newsFilter
    );

    el.innerHTML = `
      <div class="section-header">
        <h3>Berita &amp; Pengumuman (${filtered.length})</h3>
        ${canManageNews() ? `<button id="btn-add-news" class="btn btn-primary btn-sm">+ Tulis Berita</button>` : ""}
      </div>

      <div class="toolbar">
        <select id="news-filter" class="form-control" style="max-width:220px;">
          <option value="Semua" ${state.newsFilter === "Semua" ? "selected" : ""}>Semua Kategori</option>
          <option value="Pengumuman" ${state.newsFilter === "Pengumuman" ? "selected" : ""}>Pengumuman</option>
          <option value="Kegiatan" ${state.newsFilter === "Kegiatan" ? "selected" : ""}>Kegiatan</option>
          <option value="Laporan" ${state.newsFilter === "Laporan" ? "selected" : ""}>Laporan</option>
        </select>
      </div>

      <div class="news-grid">
        ${filtered.map((n) => `
          <article class="card news-card">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="badge badge-info">${esc(n.category)}</span>
              <small style="color:var(--text-muted)">${n.pinned ? "📌 Disematkan • " : ""}${esc(n.published_at)}</small>
            </div>
            <h3>${esc(n.title)}</h3>
            <p class="news-excerpt">${esc(n.content)}</p>
            <div style="margin-top:auto; display:flex; justify-content:space-between; align-items:center; padding-top:10px; border-top:1px solid var(--border);">
              <small style="color:var(--text-muted);">Oleh ${esc(n.author)}</small>
              <div style="display:flex; gap:6px;">
                <button class="btn btn-secondary btn-sm btn-read-news" data-id="${esc(n.id)}">Baca</button>
                ${canManageNews() ? `<button class="btn btn-danger btn-sm btn-del-news" data-id="${esc(n.id)}">Hapus</button>` : ""}
              </div>
            </div>
          </article>
        `).join("")}
      </div>
    `;

    $("#news-filter").addEventListener("change", (e) => {
      state.newsFilter = e.target.value;
      renderNews(el);
    });
    $("#btn-add-news")?.addEventListener("click", openNewsModal);
    $$(".btn-read-news").forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = state.data.news.find((x) => x.id === btn.dataset.id);
        if (!n) return;
        openModal(
          n.title,
          `
          <div style="margin-bottom:12px; display:flex; gap:8px; align-items:center;">
            <span class="badge badge-info">${esc(n.category)}</span>
            <small style="color:var(--text-muted)">${esc(n.published_at)} • Oleh ${esc(n.author)}</small>
          </div>
          <p style="white-space:pre-line; line-height:1.7;">${esc(n.content)}</p>
          `
        );
      });
    });
    $$(".btn-del-news").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (confirm("Hapus berita ini?")) {
          await PlengerDB.deleteNews(btn.dataset.id);
          await refreshData();
          renderNews(el);
        }
      });
    });
  }

  function openNewsModal() {
    openModal(
      "Publikasikan Berita Organisasi",
      `
      <form id="news-form">
        <div class="form-group">
          <label>Judul Berita</label>
          <input id="nf-title" class="form-control" required placeholder="Contoh: Jadwal Kopdar Bulanan" />
        </div>
        <div class="form-group">
          <label>Kategori</label>
          <select id="nf-cat" class="form-control">
            <option value="Pengumuman">Pengumuman</option>
            <option value="Kegiatan">Kegiatan</option>
            <option value="Laporan">Laporan</option>
          </select>
        </div>
        <div class="form-group">
          <label>Isi Berita</label>
          <textarea id="nf-content" class="form-control" rows="5" required placeholder="Tulis informasi lengkap untuk anggota..."></textarea>
        </div>
        <button class="btn btn-primary btn-block" type="submit">Terbitkan Berita</button>
      </form>
      `
    );

    $("#news-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      await PlengerDB.addNews({
        title: $("#nf-title").value.trim(),
        category: $("#nf-cat").value,
        content: $("#nf-content").value.trim(),
        author: state.user.name,
        pinned: false,
        published_at: new Date().toISOString().slice(0, 10)
      });
      closeModal();
      await refreshData();
      renderCurrentView();
    });
  }

  // EVENTS VIEW
  function renderEvents(el) {
    el.innerHTML = `
      <div class="section-header">
        <h3>Agenda &amp; Kegiatan (${state.data.events.length})</h3>
        ${canManageNews() ? `<button id="btn-add-event" class="btn btn-primary btn-sm">+ Buat Agenda</button>` : ""}
      </div>

      <div class="grid-2">
        ${state.data.events.map((ev) => {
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
              <button class="btn ${joined ? "btn-secondary" : "btn-primary"} btn-sm btn-rsvp" data-id="${esc(ev.id)}" style="margin-top:auto;">
                ${joined ? "✅ Terdaftar Hadir (Batalkan)" : "🙋 Konfirmasi Hadir"}
              </button>
            </div>
          `;
        }).join("")}
      </div>
    `;

    $("#btn-add-event")?.addEventListener("click", openEventModal);
    $$(".btn-rsvp").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await PlengerDB.toggleRsvp(btn.dataset.id, state.user.id);
        await refreshData();
        renderEvents(el);
      });
    });
  }

  function openEventModal() {
    openModal(
      "Buat Agenda Baru",
      `
      <form id="event-form">
        <div class="form-group">
          <label>Nama Kegiatan</label>
          <input id="ef-title" class="form-control" required />
        </div>
        <div class="form-group">
          <label>Tanggal</label>
          <input id="ef-date" type="date" class="form-control" required />
        </div>
        <div class="form-group">
          <label>Lokasi</label>
          <input id="ef-loc" class="form-control" required placeholder="Contoh: Basecamp Plenger" />
        </div>
        <div class="form-group">
          <label>Deskripsi</label>
          <textarea id="ef-desc" class="form-control" rows="3" required></textarea>
        </div>
        <button class="btn btn-primary btn-block" type="submit">Simpan Agenda</button>
      </form>
      `
    );

    $("#event-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      await PlengerDB.addEvent({
        title: $("#ef-title").value.trim(),
        event_date: $("#ef-date").value,
        location: $("#ef-loc").value.trim(),
        description: $("#ef-desc").value.trim()
      });
      closeModal();
      await refreshData();
      renderCurrentView();
    });
  }

  // DIGITAL E-CARD VIEW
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
            <h2 style="font-size:1.4rem; margin-bottom:4px;">${esc(u.name)}</h2>
            <div style="font-size:0.88rem; opacity:0.9;">${esc(u.role)} — Divisi ${esc(u.division)}</div>
            <div class="ecard-footer">
              <span>Bergabung: ${esc(u.joined_at)}</span>
              <span>Iuran: ${esc(u.dues_status)}</span>
            </div>
          </div>
        </div>

        <div class="card">
          <h3>Status Koneksi Database</h3>
          <p style="font-size:0.9rem; color:var(--text-muted); margin:8px 0 14px;">
            Saat ini aplikasi berjalan dalam mode:
            <strong>${PlengerDB.isCloud() ? "Cloud Database (Supabase)" : "LocalStorage (Offline / Demo)"}</strong>.
          </p>
          <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:14px;">
            Untuk menghubungkan ke database cloud agar data tersinkronisasi antar perangkat, buka file <code>config.js</code> dan isi kredensial Supabase Anda.
          </p>
          <button id="btn-reset-demo" class="btn btn-secondary btn-sm" type="button">🔄 Reset Data Demo Lokal</button>
        </div>
      </div>
    `;

    $("#btn-reset-demo").addEventListener("click", () => {
      if (confirm("Reset data demo lokal ke awal? Anda akan keluar dari sesi saat ini.")) {
        PlengerDB.resetDemo();
        location.reload();
      }
    });
  }

  // PWA Service Worker & Install Prompt
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    $("#btn-install-pwa").classList.remove("hidden");
  });

  $("#btn-install-pwa").addEventListener("click", async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    $("#btn-install-pwa").classList.add("hidden");
  });

  // Boot
  initTheme();
  const existingSession = PlengerDB.getSession();
  if (existingSession) {
    state.user = existingSession;
    enterApp();
  }
})();
