// Tema, mobil menü, yıl ve lightbox
(function () {
  const root = document.documentElement;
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

  // Mobil menü
  const menuBtn = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('nav-mobile');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', () => {
      const open = mobileNav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    mobileNav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        mobileNav.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Otomatik telif yılı
  document.querySelectorAll('[data-year]').forEach((el) => {
    el.textContent = new Date().getFullYear();
  });

  // Lightbox (<dialog>) — sadece galeri olan sayfalarda çalışır
  const dialog = document.getElementById('lightbox');
  if (dialog) {
    const img = dialog.querySelector('img');
    const title = dialog.querySelector('[data-lb-title]');
    document.querySelectorAll('[data-lightbox]').forEach((btn) => {
      btn.addEventListener('click', () => {
        img.src = btn.dataset.lightbox;
        img.alt = btn.dataset.alt || '';
        title.textContent = btn.dataset.alt || '';
        dialog.showModal();
      });
    });
    dialog.querySelector('[data-lb-close]')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }
})();
