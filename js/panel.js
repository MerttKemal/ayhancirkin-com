// Yönetim Paneli — Supabase Auth + get_stats RPC
(function () {
  const SUPABASE_URL = 'https://ddpylteggnbwwdqzouyq.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_70yPIxsF9jnAXLZl9D7AXA_sGVIcX-x';
  const DEFAULT_DOMAIN = 'ayhancirkin.com';
  const SESSION_KEY = 'ac_panel_session';

  const PAGE_LABELS = {
    '/': 'Ana Sayfa',
    '/istanbul-fizik-ozel-ders.html': 'İstanbul Özel Ders',
    '/tyt-ayt-fizik-ozel-ders.html': 'TYT–AYT Programı',
    '/online-fizik-ozel-ders.html': 'Online Özel Ders',
    '/notlar.html': 'Ders Notları',
    '/whatsapp.html': 'WhatsApp Çözüm',
    '/kitap.html': 'Kitabım (PDF)',
  };

  const PERIOD_LABELS = {
    1: 'Bugün',
    7: 'Son 7 gün',
    30: 'Son 30 gün',
    0: 'Tüm zamanlar',
  };

  const MONTHS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const NUM_FMT = new Intl.NumberFormat('tr-TR');

  // DOM
  const loginView = document.getElementById('login-view');
  const dashboardView = document.getElementById('dashboard-view');
  const loginForm = document.getElementById('login-form');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const togglePwBtn = document.getElementById('toggle-pw');
  const loginSubmit = document.getElementById('login-submit');
  const loginError = document.getElementById('login-error');
  const dashError = document.getElementById('dash-error');
  const dashContent = document.getElementById('dash-content');
  const dashMeta = document.getElementById('dash-meta');
  const refreshBtn = document.getElementById('refresh-btn');
  const logoutBtn = document.getElementById('logout-btn');
  const rangeTabs = Array.from(document.querySelectorAll('.range-tab'));

  let activeDays = 7;

  // Yardımcılar
  const fmt = (n) => NUM_FMT.format(Number(n) || 0);

  const istanbulDateKey = (date) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);

  const formatDayShort = (isoDate) => {
    const parts = String(isoDate).split('-');
    if (parts.length !== 3) return isoDate;
    const day = Number(parts[2]);
    const monthIdx = Number(parts[1]) - 1;
    return `${day} ${MONTHS_TR[monthIdx] || ''}`.trim();
  };

  const friendlyReferrer = (raw) => {
    const s = String(raw || '').trim();
    if (!s || s === 'Doğrudan') return 'Doğrudan';
    const low = s.toLowerCase();
    if (low === 'google.com' || low.startsWith('google.') || low.endsWith('.google.com')) return 'Google';
    if (low === 'instagram.com' || low.endsWith('.instagram.com')) return 'Instagram';
    if (low === 'facebook.com' || low.endsWith('.facebook.com') || low === 'fb.com') return 'Facebook';
    if (low === 'youtube.com' || low === 'youtu.be') return 'YouTube';
    if (low === 't.co' || low === 'x.com' || low === 'twitter.com') return 'X (Twitter)';
    if (low === 'bing.com' || low.endsWith('.bing.com')) return 'Bing';
    if (low.startsWith('yandex.')) return 'Yandex';
    if (low === 'whatsapp.com' || low === 'web.whatsapp.com') return 'WhatsApp';
    if (low === 'linkedin.com' || low === 'lnkd.in') return 'LinkedIn';
    return s;
  };

  // Oturum yönetimi
  const readSession = () => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.access_token ? parsed : null;
    } catch {
      return null;
    }
  };

  const saveSession = (data) => {
    const expiresAt =
      typeof data.expires_at === 'number'
        ? data.expires_at
        : Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600);
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: expiresAt,
      email: (data.user && data.user.email) || '',
    };
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // storage kapalıysa bellekte devam
    }
    return session;
  };

  const clearSession = () => {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // yoksay
    }
  };

  const refreshSession = async (session) => {
    if (!session || !session.refresh_token) return null;
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data && data.access_token ? saveSession(data) : null;
  };

  const getValidSession = async () => {
    const session = readSession();
    if (!session) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (session.expires_at && nowSec >= session.expires_at - 60) {
      const renewed = await refreshSession(session);
      if (!renewed) {
        clearSession();
        return null;
      }
      return renewed;
    }
    return session;
  };

  // Görünüm geçişi
  const showLogin = (msg) => {
    dashboardView.hidden = true;
    loginView.hidden = false;
    refreshBtn.hidden = true;
    logoutBtn.hidden = true;
    if (msg) {
      loginError.textContent = msg;
      loginError.hidden = false;
    } else {
      loginError.hidden = true;
    }
    usernameInput.focus();
  };

  const showDashboard = () => {
    loginView.hidden = true;
    dashboardView.hidden = false;
    refreshBtn.hidden = false;
    logoutBtn.hidden = false;
    loginError.hidden = true;
  };

  // İstatistik çekme
  const fetchStats = async (days) => {
    let session = await getValidSession();
    if (!session) {
      showLogin();
      return null;
    }

    const callRpc = (token) =>
      fetch(`${SUPABASE_URL}/rest/v1/rpc/get_stats`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ p_days: days }),
      });

    let res = await callRpc(session.access_token);
    if (res.status === 401 || res.status === 403) {
      session = await refreshSession(session);
      if (!session) {
        clearSession();
        showLogin('Oturum süreniz doldu, lütfen tekrar giriş yapın.');
        return null;
      }
      res = await callRpc(session.access_token);
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return res.json();
  };

  // Render yardımcıları (tüm metinler textContent ile güvenli işlenir)
  const renderBarList = (el, rows, totalForPct, emptyText) => {
    el.innerHTML = '';
    if (!rows.length) {
      const li = document.createElement('li');
      li.className = 'empty-state';
      li.textContent = emptyText;
      el.appendChild(li);
      return;
    }

    const max = Math.max(...rows.map((r) => r.count), 1);
    rows.forEach((row) => {
      const li = document.createElement('li');
      li.className = 'bar-item';

      const top = document.createElement('div');
      top.className = 'bar-item-top';

      const name = document.createElement('span');
      name.className = 'bar-item-name';
      name.textContent = row.label;
      name.title = row.label;

      const countWrap = document.createElement('span');
      countWrap.className = 'bar-item-count';
      countWrap.textContent = fmt(row.count);

      if (totalForPct > 0) {
        const pct = document.createElement('span');
        pct.className = 'bar-item-pct';
        pct.textContent = `%${Math.round((row.count / totalForPct) * 100)}`;
        countWrap.appendChild(pct);
      }

      top.append(name, countWrap);

      const track = document.createElement('div');
      track.className = 'bar-track';

      const fill = document.createElement('div');
      fill.className = `bar-fill${row.variant ? ` bar-fill-${row.variant}` : ''}`;
      fill.style.width = row.count > 0 ? `${Math.max((row.count / max) * 100, 3)}%` : '0%';

      track.appendChild(fill);
      li.append(top, track);
      el.appendChild(li);
    });
  };

  const buildDailySeries = (dailyRaw, days) => {
    const map = new Map();
    (dailyRaw || []).forEach((item) => {
      if (item && item.day) {
        map.set(String(item.day), {
          day: String(item.day),
          visitors: Number(item.visitors) || 0,
          pageviews: Number(item.pageviews) || 0,
        });
      }
    });

    if (days === 0) {
      return Array.from(map.values()).sort((a, b) => a.day.localeCompare(b.day));
    }

    const todayKey = istanbulDateKey(new Date());
    const anchor = new Date(`${todayKey}T12:00:00Z`);
    const result = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(anchor.getTime() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      result.push(map.get(key) || { day: key, visitors: 0, pageviews: 0 });
    }
    return result;
  };

  const renderChart = (dailyRaw, days) => {
    const container = document.getElementById('daily-chart');
    const peakEl = document.getElementById('chart-peak');
    container.innerHTML = '';

    const series = buildDailySeries(dailyRaw, days);
    const totalVisitors = series.reduce((acc, s) => acc + s.visitors, 0);

    if (!series.length || totalVisitors === 0) {
      peakEl.textContent = '';
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Bu aralıkta henüz ziyaret kaydı yok. Siteye giriş yapıldıkça grafik burada dolacak.';
      container.appendChild(empty);
      return;
    }

    const max = Math.max(...series.map((s) => s.visitors), 1);
    const peak = series.reduce((best, cur) => (cur.visitors > best.visitors ? cur : best), series[0]);
    peakEl.textContent = `En yoğun: ${formatDayShort(peak.day)} (${fmt(peak.visitors)} kişi)`;

    const dense = series.length > 10;
    const labelStep = series.length > 20 ? 5 : series.length > 10 ? 3 : 1;

    const barsEl = document.createElement('div');
    barsEl.className = `chart-bars${dense ? ' is-dense' : ''}`;

    const labelsEl = document.createElement('div');
    labelsEl.className = `chart-labels${dense ? ' is-dense' : ''}`;

    series.forEach((point, idx) => {
      const col = document.createElement('div');
      col.className = 'chart-col';
      col.tabIndex = 0;

      const labelText = formatDayShort(point.day);
      col.setAttribute('aria-label', `${labelText}: ${fmt(point.visitors)} ziyaretçi, ${fmt(point.pageviews)} görüntüleme`);

      const tip = document.createElement('div');
      tip.className = 'chart-tooltip';
      tip.textContent = `${labelText} · ${fmt(point.visitors)} kişi · ${fmt(point.pageviews)} görüntüleme`;

      const barWrap = document.createElement('div');
      barWrap.className = 'chart-bar-wrap';

      const bar = document.createElement('div');
      bar.className = `chart-bar${point.visitors === 0 ? ' is-zero' : ''}`;
      const heightPct = point.visitors > 0 ? Math.max((point.visitors / max) * 100, 6) : 2;
      bar.style.height = `${heightPct}%`;

      if (!dense && point.visitors > 0) {
        const val = document.createElement('span');
        val.className = 'chart-val';
        val.textContent = fmt(point.visitors);
        col.appendChild(val);
      }

      barWrap.appendChild(bar);
      col.append(tip, barWrap);
      barsEl.appendChild(col);

      const lbl = document.createElement('span');
      lbl.className = 'chart-label';
      const showLabel = !dense || idx === 0 || idx === series.length - 1 || idx % labelStep === 0;
      lbl.textContent = showLabel ? labelText : '';
      labelsEl.appendChild(lbl);
    });

    container.append(barsEl, labelsEl);
  };

  const renderDevices = (devicesObj) => {
    const box = document.getElementById('devices-box');
    box.innerHTML = '';

    const mobile = Number(devicesObj && devicesObj.mobile) || 0;
    const desktop = Number(devicesObj && devicesObj.desktop) || 0;
    const total = mobile + desktop;

    if (total === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Bu aralıkta henüz cihaz verisi yok.';
      box.appendChild(empty);
      return;
    }

    const mobilePct = Math.round((mobile / total) * 100);
    const desktopPct = 100 - mobilePct;

    const splitBar = document.createElement('div');
    splitBar.className = 'device-split-bar';
    splitBar.setAttribute('aria-hidden', 'true');

    if (mobile > 0) {
      const mSeg = document.createElement('div');
      mSeg.className = 'device-seg-mobile';
      mSeg.style.width = `${mobilePct}%`;
      splitBar.appendChild(mSeg);
    }
    if (desktop > 0) {
      const dSeg = document.createElement('div');
      dSeg.className = 'device-seg-desktop';
      dSeg.style.width = `${desktopPct}%`;
      splitBar.appendChild(dSeg);
    }

    const legend = document.createElement('div');
    legend.className = 'device-legend';

    const makeStat = (title, dotClass, pct, count) => {
      const card = document.createElement('div');
      card.className = 'device-stat';

      const head = document.createElement('div');
      head.className = 'device-stat-head';
      const dot = document.createElement('span');
      dot.className = `dot ${dotClass}`;
      head.append(dot, document.createTextNode(title));

      const val = document.createElement('strong');
      val.className = 'device-stat-val';
      val.textContent = `%${pct}`;

      const sub = document.createElement('span');
      sub.className = 'device-stat-count';
      sub.textContent = `${fmt(count)} ziyaretçi`;

      card.append(head, val, sub);
      return card;
    };

    legend.append(
      makeStat('Mobil', 'dot-mobile', mobilePct, mobile),
      makeStat('Masaüstü', 'dot-desktop', desktopPct, desktop)
    );

    box.append(splitBar, legend);
  };

  const renderStats = (data) => {
    const visitors = Number(data.visitors) || 0;
    const pageviews = Number(data.pageviews) || 0;
    const clicks = data.clicks || {};
    const callClicks = Number(clicks.call) || 0;
    const waClicks = Number(clicks.whatsapp) || 0;
    const pdfClicks = Number(clicks.pdf) || 0;
    const contactTotal = callClicks + waClicks;

    document.getElementById('kpi-visitors').textContent = fmt(visitors);
    document.getElementById('kpi-period-sub').textContent = PERIOD_LABELS[activeDays] || '';

    document.getElementById('kpi-pageviews').textContent = fmt(pageviews);
    const avg = visitors > 0 ? (pageviews / visitors).toFixed(1).replace('.', ',') : '0';
    document.getElementById('kpi-avg-sub').textContent = `Kişi başı ${avg} sayfa`;

    document.getElementById('kpi-contacts').textContent = fmt(contactTotal);
    document.getElementById('kpi-contacts-sub').textContent = `${fmt(waClicks)} WhatsApp · ${fmt(callClicks)} arama`;

    document.getElementById('kpi-pdf').textContent = fmt(pdfClicks);

    // Grafik
    renderChart(data.daily, activeDays);

    // Sayfalar
    const pagesMap = data.pages || {};
    const knownOrder = [
      '/',
      '/istanbul-fizik-ozel-ders.html',
      '/tyt-ayt-fizik-ozel-ders.html',
      '/online-fizik-ozel-ders.html',
      '/notlar.html',
      '/whatsapp.html',
      '/kitap.html',
    ];
    const extraPages = Object.keys(pagesMap).filter((k) => !knownOrder.includes(k));
    const pageRows = [...knownOrder, ...extraPages]
      .map((path) => ({
        label: PAGE_LABELS[path] || path,
        count: Number(pagesMap[path]) || 0,
      }))
      .sort((a, b) => b.count - a.count);

    document.getElementById('pages-total').textContent = `${fmt(pageviews)} toplam`;
    renderBarList(
      document.getElementById('pages-list'),
      pageRows,
      pageviews,
      'Henüz sayfa görüntüleme yok.'
    );

    // Tıklamalar
    const totalClicks = waClicks + callClicks + pdfClicks;
    document.getElementById('clicks-total').textContent = `${fmt(totalClicks)} toplam`;
    renderBarList(
      document.getElementById('clicks-list'),
      [
        { label: "WhatsApp'tan Yaz", count: waClicks, variant: 'wa' },
        { label: 'Telefonla Ara', count: callClicks },
        { label: 'Kitap PDF İndir', count: pdfClicks, variant: 'ink' },
      ],
      totalClicks,
      'Henüz tıklama kaydı yok.'
    );

    // Kaynaklar (aynı platformun farklı uzantılarını birleştir)
    const refTotals = new Map();
    (data.referrers || []).forEach((item) => {
      const label = friendlyReferrer(item.source);
      refTotals.set(label, (refTotals.get(label) || 0) + (Number(item.count) || 0));
    });
    const refRows = Array.from(refTotals.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
    const refSum = refRows.reduce((acc, r) => acc + r.count, 0);
    renderBarList(
      document.getElementById('referrers-list'),
      refRows,
      refSum,
      'Bu aralıkta henüz kaynak verisi yok.'
    );

    // Cihazlar
    renderDevices(data.devices);

    // Güncelleme zamanı
    const nowTime = new Intl.DateTimeFormat('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
    dashMeta.textContent = `${PERIOD_LABELS[activeDays]} · Son güncelleme ${nowTime}`;
  };

  const loadDashboard = async (days = activeDays) => {
    activeDays = days;
    dashError.hidden = true;
    dashContent.classList.add('is-loading');
    refreshBtn.classList.add('is-spinning');

    rangeTabs.forEach((tab) => {
      const isActive = Number(tab.dataset.days) === days;
      tab.classList.toggle('is-active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    });

    try {
      const data = await fetchStats(days);
      if (data) renderStats(data);
    } catch {
      dashError.textContent = 'Veriler alınırken bir hata oluştu. Lütfen yenileyip tekrar deneyin.';
      dashError.hidden = false;
    } finally {
      dashContent.classList.remove('is-loading');
      refreshBtn.classList.remove('is-spinning');
    }
  };

  // Olay dinleyicileri
  togglePwBtn.addEventListener('click', () => {
    const showing = passwordInput.type === 'text';
    passwordInput.type = showing ? 'password' : 'text';
    togglePwBtn.setAttribute('aria-pressed', String(!showing));
    togglePwBtn.setAttribute('aria-label', showing ? 'Şifreyi göster' : 'Şifreyi gizle');
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.hidden = true;

    const rawUser = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!rawUser || !password) {
      loginError.textContent = 'Lütfen kullanıcı adı ve şifre girin.';
      loginError.hidden = false;
      return;
    }

    const email = rawUser.includes('@') ? rawUser : `${rawUser}@${DEFAULT_DOMAIN}`;

    loginSubmit.disabled = true;
    loginSubmit.textContent = 'Giriş yapılıyor…';

    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.access_token) {
        loginError.textContent = 'Kullanıcı adı veya şifre hatalı.';
        loginError.hidden = false;
        passwordInput.focus();
        return;
      }

      saveSession(body);
      passwordInput.value = '';
      showDashboard();
      await loadDashboard(activeDays);
    } catch {
      loginError.textContent = 'Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.';
      loginError.hidden = false;
    } finally {
      loginSubmit.disabled = false;
      loginSubmit.textContent = 'Giriş Yap';
    }
  });

  rangeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const days = Number(tab.dataset.days);
      if (days !== activeDays) loadDashboard(days);
    });
  });

  refreshBtn.addEventListener('click', () => {
    loadDashboard(activeDays);
  });

  logoutBtn.addEventListener('click', async () => {
    const session = readSession();
    clearSession();
    if (session && session.access_token) {
      fetch(`${SUPABASE_URL}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${session.access_token}`,
        },
      }).catch(() => {});
    }
    showLogin();
  });

  // Başlangıç kontrolü
  (async () => {
    const session = await getValidSession();
    if (session) {
      showDashboard();
      await loadDashboard(activeDays);
    } else {
      showLogin();
    }
  })();
})();
