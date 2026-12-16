(() => {
  'use strict';

  const root = document.documentElement;
  const SUPPORTED = ['pt-BR', 'en', 'es'];
  const TITLES = {
    'pt-BR': 'Arthur Deboni · Analista de Dados',
    en: 'Arthur Deboni · Data Analyst',
    es: 'Arthur Deboni · Analista de Datos',
  };

  /* ---------- Language ---------- */
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
  };

  function detectLang() {
    const saved = store.get('preferredLang');
    if (SUPPORTED.includes(saved)) return saved;
    const nav = (navigator.language || '').toLowerCase();
    if (nav.startsWith('es')) return 'es';
    if (nav.startsWith('en')) return 'en';
    return 'pt-BR';
  }

  function setLanguage(lang) {
    if (!SUPPORTED.includes(lang)) lang = 'pt-BR';
    root.setAttribute('lang', lang);
    document.title = TITLES[lang];
    document.querySelectorAll('.lang-switch button').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    });
    store.set('preferredLang', lang);
  }

  document.querySelectorAll('.lang-switch button').forEach((btn) => {
    btn.addEventListener('click', () => {
      setLanguage(btn.dataset.lang);
      paintTheme(root.getAttribute('data-theme')); // refresh the toggle's label
    });
  });
  setLanguage(detectLang());

  /* ---------- Theme (light / dark) ---------- */
  const themeBtn = document.getElementById('theme-btn');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const THEME_LABELS = {
    'pt-BR': { light: 'Ativar modo escuro', dark: 'Ativar modo claro' },
    en: { light: 'Switch to dark mode', dark: 'Switch to light mode' },
    es: { light: 'Activar modo oscuro', dark: 'Activar modo claro' },
  };

  function paintTheme(theme) {
    root.setAttribute('data-theme', theme);
    themeMeta?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
    const labels = THEME_LABELS[root.lang] || THEME_LABELS['pt-BR'];
    themeBtn?.setAttribute('aria-label', labels[theme]);
    themeBtn?.setAttribute('aria-pressed', String(theme === 'dark'));
  }

  function switchTheme(next) {
    store.set('theme', next);
    const instant = !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (instant) { paintTheme(next); return; }

    const r = themeBtn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => paintTheme(next));
    vt.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 550, easing: 'cubic-bezier(.22, 1, .36, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => {});
  }

  paintTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
  themeBtn?.addEventListener('click', () => {
    switchTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });
  // Keep following the system until the visitor makes a choice
  systemDark.addEventListener('change', (e) => {
    if (!store.get('theme')) paintTheme(e.matches ? 'dark' : 'light');
  });

  /* ---------- Header + mobile menu ---------- */
  const header = document.querySelector('.site-header');
  const nav = document.getElementById('nav');
  const menuBtn = document.getElementById('menu-btn');

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function toggleMenu(open) {
    const isOpen = open ?? !nav.classList.contains('is-open');
    nav.classList.toggle('is-open', isOpen);
    menuBtn.setAttribute('aria-expanded', String(isOpen));
  }
  menuBtn.addEventListener('click', () => toggleMenu());
  nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => toggleMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleMenu(false); });
  window.matchMedia('(min-width: 861px)').addEventListener('change', (e) => { if (e.matches) toggleMenu(false); });

  /* ---------- Current section in nav ---------- */
  const links = [...nav.querySelectorAll('a')];
  const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === `#${entry.target.id}`));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    [document.getElementById('inicio'), ...sections].forEach((s) => s && io.observe(s));
  }

  /* ---------- Project filters ---------- */
  const chips = [...document.querySelectorAll('.chip')];
  const projects = [...document.querySelectorAll('.project')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  chips.forEach((chip) => {
    const f = chip.dataset.filter;
    const count = f === 'all' ? projects.length : projects.filter((p) => p.dataset.tags.split(' ').includes(f)).length;
    chip.querySelector('em').textContent = count;
    chip.setAttribute('aria-pressed', String(chip.classList.contains('is-active')));
  });

  let filterTimer;
  function applyFilter(filter) {
    const match = (p) => filter === 'all' || p.dataset.tags.split(' ').includes(filter);
    clearTimeout(filterTimer);

    const show = () => {
      let n = 0;
      projects.forEach((p) => {
        p.classList.remove('is-leaving', 'is-entering');
        p.hidden = !match(p);
        if (!p.hidden && !reduceMotion.matches) {
          p.style.setProperty('--n', n++);
          void p.offsetWidth; // restart animation
          p.classList.add('is-entering');
        }
      });
    };

    if (reduceMotion.matches) { show(); return; }
    projects.forEach((p) => { if (!p.hidden) p.classList.add('is-leaving'); });
    filterTimer = setTimeout(show, 220);
  }

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      if (chip.classList.contains('is-active')) return;
      chips.forEach((c) => {
        const active = c === chip;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-pressed', String(active));
      });
      applyFilter(chip.dataset.filter);
    });
  });

  /* ---------- Copy e-mail ---------- */
  const copyBtn = document.getElementById('copy-email');
  if (copyBtn && navigator.clipboard) {
    let copyTimer;
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(copyBtn.dataset.email);
        copyBtn.classList.add('is-copied');
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => copyBtn.classList.remove('is-copied'), 2000);
      } catch { /* clipboard denied: the mailto link still works */ }
    });
  } else if (copyBtn) {
    copyBtn.hidden = true;
  }

  /* ---------- Footer year ---------- */
  document.getElementById('year').textContent = new Date().getFullYear();
})();
