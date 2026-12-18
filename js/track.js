// Ziyaretçi ve tıklama sayacı (çerezsiz, IP tutmaz)
(function () {
  const SUPABASE_URL = 'https://ddpylteggnbwwdqzouyq.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_70yPIxsF9jnAXLZl9D7AXA_sGVIcX-x';

  // Botlar, yerel geliştirme ve panel sayfası sayılmaz
  const host = window.location.hostname;
  if (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.local') ||
    navigator.webdriver ||
    /bot|crawl|spider|slurp|mediapartners|headless|lighthouse/i.test(navigator.userAgent)
  ) {
    return;
  }

  const rawPath = window.location.pathname;
  if (/^\/login(?:\.html)?\/?$/i.test(rawPath)) return;

  // Eski URL yönlendirmesi tetiklenecekse ana sayfada çift kayıt atma
  if (window.location.search && /\/(?:index\.html)?$/i.test(rawPath)) {
    const sp = new URLSearchParams(window.location.search);
    for (const [k, v] of sp.entries()) {
      const lk = k.toLowerCase();
      if ((lk === 'pnum' && (v === '36' || v === '29')) || (lk === 'syf' && (v === '3' || v === '5'))) {
        return;
      }
    }
  }

  const normalizePage = (p) => {
    const clean = (p || '/').replace(/\/+$/, '') || '/';
    if (clean === '/' || clean.toLowerCase() === '/index.html') return '/';
    if (/^\/istanbul-fizik-ozel-ders(?:\.html)?$/i.test(clean)) return '/istanbul-fizik-ozel-ders.html';
    if (/^\/tyt-ayt-fizik-ozel-ders(?:\.html)?$/i.test(clean)) return '/tyt-ayt-fizik-ozel-ders.html';
    if (/^\/online-fizik-ozel-ders(?:\.html)?$/i.test(clean)) return '/online-fizik-ozel-ders.html';
    if (/^\/notlar(?:\.html)?$/i.test(clean)) return '/notlar.html';
    if (/^\/whatsapp(?:\.html)?$/i.test(clean)) return '/whatsapp.html';
    if (/^\/kitap(?:\.html)?$/i.test(clean)) return '/kitap.html';
    return clean.slice(0, 100);
  };

  const getVisitorId = () => {
    const key = 'ac_vid';
    try {
      let id = localStorage.getItem(key);
      if (id && id.length >= 8 && id.length <= 64) return id;
      id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(key, id);
      return id;
    } catch {
      return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    }
  };

  const getDevice = () => {
    const isMobile =
      (window.matchMedia && window.matchMedia('(max-width: 767px)').matches) ||
      /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    return isMobile ? 'mobile' : 'desktop';
  };

  const getReferrer = () => {
    const key = 'ac_ref';
    let ext = null;
    if (document.referrer) {
      try {
        const refHost = new URL(document.referrer).hostname.toLowerCase();
        const curHost = host.toLowerCase().replace(/^www\./, '');
        const cleanRef = refHost.replace(/^www\./, '');
        if (cleanRef && cleanRef !== curHost && cleanRef !== 'ayhancirkin.com') {
          ext = cleanRef.replace(/^(m|l|lm)\./, '').slice(0, 100);
        }
      } catch {
        // geçersiz referrer yoksay
      }
    }
    try {
      if (ext) {
        sessionStorage.setItem(key, ext);
        return ext;
      }
      return sessionStorage.getItem(key) || null;
    } catch {
      return ext;
    }
  };

  const page = normalizePage(rawPath);
  const visitorId = getVisitorId();
  const device = getDevice();
  const referrer = getReferrer();

  const send = (payload) => {
    try {
      fetch(`${SUPABASE_URL}/rest/v1/events`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // ağ hatası sessizce geçilir
    }
  };

  // Sayfa görüntüleme
  send({
    type: 'pageview',
    page,
    target: null,
    visitor_id: visitorId,
    device,
    referrer,
  });

  // Ara, WhatsApp ve PDF tıklamaları
  document.addEventListener('click', (e) => {
    const link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!link) return;
    const href = (link.getAttribute('href') || '').trim();
    if (!href) return;

    let target = null;
    if (/^tel:/i.test(href)) {
      target = 'call';
    } else if (/^https?:\/\/(?:wa\.me|api\.whatsapp\.com)\b/i.test(href)) {
      target = 'whatsapp';
    } else if (/\.pdf(?:[?#].*)?$/i.test(href)) {
      target = 'pdf';
    }

    if (target) {
      send({
        type: 'click',
        page,
        target,
        visitor_id: visitorId,
        device,
        referrer,
      });
    }
  });
})();
