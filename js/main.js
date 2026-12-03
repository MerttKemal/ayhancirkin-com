// Eski URL yönlendirmeleri, tema, kaydırılan başlık, mobil çekmece, scroll-reveal, yıl ve lightbox
(function () {
  // Eski sorgu parametreli URL yönlendirmeleri (.htaccess karşılığı)
  if (window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const lower = new Map();
    for (const [k, v] of params.entries()) {
      lower.set(k.toLowerCase(), v);
    }
    const pnum = lower.get('pnum');
    const syf = lower.get('syf');
    const isHome = /\/(?:index\.html)?$/i.test(window.location.pathname);

    if (isHome && pnum === '36') {
      window.location.replace('notlar.html');
      return;
    }
    if (isHome && pnum === '29') {
      window.location.replace('whatsapp.html');
      return;
    }
    if (isHome && (syf === '3' || syf === '5')) {
      window.location.replace('kitap.html');
      return;
    }
    if (lower.has('syfnmb') || lower.has('syf') || lower.has('pnum')) {
      for (const key of Array.from(params.keys())) {
        const lk = key.toLowerCase();
        if (lk === 'syfnmb' || lk === 'syf' || lk === 'pnum') {
          params.delete(key);
        }
      }
      const cleanQuery = params.toString();
      const cleanUrl = window.location.pathname + (cleanQuery ? `?${cleanQuery}` : '') + window.location.hash;
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', cleanUrl);
      }
    }
  }

  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Tema
  const saved = localStorage.getItem('theme');
  const preferred = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const applyTheme = (t) => {
    root.setAttribute('data-theme', t);
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      const next = t === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç';
      btn.setAttribute('aria-label', next);
      btn.setAttribute('title', next);
      btn.setAttribute('aria-pressed', String(t === 'dark'));
    }
  };
  applyTheme(saved || preferred);

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    applyTheme(next);
  });

  // Navbar kaydırma durumu
  const header = document.querySelector('.site-header');
  if (header) {
    let scrolled = false;
    const syncHeader = () => {
      const next = window.scrollY > 8;
      if (next !== scrolled) {
        scrolled = next;
        header.classList.toggle('is-scrolled', scrolled);
      }
    };
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
  }

  // Mobil menü çekmecesi + arka plan kaydırma kilidi
  const menuBtn = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('nav-mobile');
  if (menuBtn && mobileNav) {
    let backdrop = document.querySelector('.nav-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'nav-backdrop';
      backdrop.setAttribute('aria-hidden', 'true');
      mobileNav.parentNode.insertBefore(backdrop, mobileNav);
    }

    const setMenu = (open, returnFocus = false) => {
      mobileNav.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
      document.body.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
      if (!open && returnFocus) menuBtn.focus();
    };

    menuBtn.addEventListener('click', () => {
      setMenu(!mobileNav.classList.contains('open'));
    });

    backdrop.addEventListener('click', () => setMenu(false));

    mobileNav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => setMenu(false));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileNav.classList.contains('open')) {
        setMenu(false, true);
      }
    });

    const desktopMq = window.matchMedia('(min-width: 1060px)');
    const onDesktopChange = (e) => {
      if (e.matches && mobileNav.classList.contains('open')) setMenu(false);
    };
    if (desktopMq.addEventListener) {
      desktopMq.addEventListener('change', onDesktopChange);
    }
  }

  // Tek seferlik Scroll-Reveal (IntersectionObserver)
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (revealEls.length && !reducedMotion && 'IntersectionObserver' in window) {
    document.querySelectorAll('[data-reveal-group]').forEach((group) => {
      const items = group.querySelectorAll('[data-reveal]');
      items.forEach((el, idx) => {
        if (!el.style.getPropertyValue('--reveal-delay')) {
          el.style.setProperty('--reveal-delay', `${Math.min(idx * 55, 220)}ms`);
        }
      });
    });

    root.classList.add('has-reveal');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  // Otomatik telif yılı
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  // Lightbox (<dialog>) — galeri ve WhatsApp çözüm sayfalarında çalışır
  const dialog = document.getElementById('lightbox');
  if (dialog) {
    const img = dialog.querySelector('img');
    const title = dialog.querySelector('[data-lb-title]');
    let lastTrigger = null;

    document.querySelectorAll('[data-lightbox]').forEach((btn) => {
      btn.addEventListener('click', () => {
        lastTrigger = btn;
        img.src = btn.dataset.lightbox;
        img.alt = btn.dataset.alt || '';
        if (title) title.textContent = btn.dataset.alt || '';
        dialog.showModal();
      });
    });

    dialog.querySelector('[data-lb-close]')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    });
  }
})();
