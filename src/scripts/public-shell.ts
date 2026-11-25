import { copyTextWithFallback } from '../lib/clipboard';
import { runArchiveSearch } from '../lib/pagefind-client';

const THEME_STORAGE_KEY = 'bandiera-theme';

function syncThemeToggleState(theme: string): void {
  const isNight = theme === 'night';
  document.querySelectorAll<HTMLButtonElement>('.js-theme-toggle').forEach((btn) => {
    btn.setAttribute('aria-pressed', isNight ? 'true' : 'false');
    const daySpan = btn.querySelector<HTMLElement>('.js-theme-label-day');
    const nightSpan = btn.querySelector<HTMLElement>('.js-theme-label-night');
    if (daySpan && nightSpan) {
      daySpan.style.textDecoration = isNight ? 'none' : 'underline';
      daySpan.style.textUnderlineOffset = '4px';
      nightSpan.style.textDecoration = isNight ? 'underline' : 'none';
      nightSpan.style.textUnderlineOffset = '4px';
    }
  });
}

function captureAnchorBeforeToggle(): { el: HTMLElement | null; offsetTop: number } {
  if (window.scrollY < 48) {
    return { el: null, offsetTop: 0 };
  }
  const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-anchor-section]'));
  for (const sec of sections) {
    const rect = sec.getBoundingClientRect();
    if (rect.bottom > 80 && getComputedStyle(sec).display !== 'none') {
      return { el: sec, offsetTop: rect.top };
    }
  }
  return { el: null, offsetTop: 0 };
}

function restoreAnchorAfterToggle(captured: { el: HTMLElement | null; offsetTop: number }): void {
  if (!captured.el) return;
  let target = captured.el;
  if (getComputedStyle(target).display === 'none') {
    const fallback = document.querySelector<HTMLElement>('[data-anchor-section="writing"]');
    if (fallback && getComputedStyle(fallback).display !== 'none') {
      target = fallback;
    } else {
      return;
    }
  }
  const newTop = target.getBoundingClientRect().top;
  const delta = newTop - captured.offsetTop;
  if (Math.abs(delta) > 2) {
    window.scrollBy({ top: delta, behavior: 'auto' });
  }
}

function initThemeControls(): void {
  const current = document.documentElement.dataset.theme || 'day';
  syncThemeToggleState(current);

  document.querySelectorAll<HTMLButtonElement>('.js-theme-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const prev = document.documentElement.dataset.theme === 'night' ? 'night' : 'day';
      const next = prev === 'night' ? 'day' : 'night';
      const anchor = captureAnchorBeforeToggle();
      document.documentElement.classList.add('is-theme-switching');
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // 存储不可用时仅在内存切换
      }
      syncThemeToggleState(next);
      requestAnimationFrame(() => {
        restoreAnchorAfterToggle(anchor);
        requestAnimationFrame(() => {
          document.documentElement.classList.remove('is-theme-switching');
        });
      });
    });
  });

  if (window.matchMedia) {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', (ev) => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(THEME_STORAGE_KEY);
      } catch {
        saved = null;
      }
      if (saved === 'day' || saved === 'night') return;
      const next = ev.matches ? 'night' : 'day';
      document.documentElement.dataset.theme = next;
      syncThemeToggleState(next);
    });
  }
}

function initHomeHeroHeaderObserver(): void {
  const hero = document.getElementById('hero');
  if (!hero || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      document.body.classList.toggle('is-home-hero-visible', entry.isIntersecting);
    },
    {
      rootMargin: '-72px 0px 0px 0px',
      threshold: 0.02,
    },
  );
  observer.observe(hero);
}

function initWritingDropdown(): void {
  const wrapper = document.querySelector<HTMLElement>('[data-writing-dropdown]');
  const trigger = wrapper?.querySelector<HTMLButtonElement>('.js-dropdown-trigger');
  const panel = document.getElementById('writing-mega-dropdown');
  if (!wrapper || !trigger || !panel) return;

  const setOpen = (open: boolean, returnFocus = false) => {
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.hidden = !open;
    if (!open && returnFocus) {
      trigger.focus();
    }
  };

  trigger.addEventListener('click', (ev) => {
    ev.stopPropagation();
    const open = trigger.getAttribute('aria-expanded') === 'true';
    setOpen(!open);
  });

  document.addEventListener('click', (ev) => {
    if (!panel.hidden && !wrapper.contains(ev.target as Node)) {
      setOpen(false);
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !panel.hidden) {
      setOpen(false, true);
    }
  });
}

function initMobileMenu(): void {
  const btn = document.getElementById('mobile-menu-toggle') as HTMLButtonElement | null;
  const drawer = document.getElementById('mobile-nav-drawer');
  if (!btn || !drawer) return;

  const setOpen = (open: boolean, returnFocus = false) => {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = open ? 'CLOSE' : 'MENU';
    drawer.hidden = !open;
    if (!open && returnFocus) {
      btn.focus();
    }
  };

  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') === 'true';
    setOpen(!open);
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !drawer.hidden) {
      setOpen(false, true);
    }
  });
}

function initSearchModal(): void {
  const modal = document.getElementById('search-modal');
  const input = document.getElementById('search-modal-input') as HTMLInputElement | null;
  const clearBtn = document.getElementById('search-modal-clear') as HTMLButtonElement | null;
  const closeBtn = document.getElementById('search-modal-close') as HTMLButtonElement | null;
  const statusEl = document.getElementById('search-modal-status');
  const resultsEl = document.getElementById('search-modal-results');
  if (!modal || !input || !clearBtn || !closeBtn || !statusEl || !resultsEl) return;

  let lastTrigger: HTMLElement | null = null;
  let timer: number | undefined;
  let searchSeq = 0;

  const getFocusable = (): HTMLElement[] =>
    Array.from(
      modal.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled])',
      ),
    );

  const openModal = (trigger?: HTMLElement | null) => {
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);
    modal.hidden = false;
    input.focus();
  };

  const closeModal = () => {
    modal.hidden = true;
    if (lastTrigger && typeof lastTrigger.focus === 'function') {
      lastTrigger.focus();
    }
    lastTrigger = null;
  };

  document.querySelectorAll<HTMLElement>('.js-open-search').forEach((el) => {
    el.addEventListener('click', (ev) => {
      ev.preventDefault();
      openModal(el);
    });
  });

  closeBtn.addEventListener('click', closeModal);

  modal.addEventListener('click', (ev) => {
    if (ev.target === modal) {
      closeModal();
    }
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    resultsEl.innerHTML = '';
    statusEl.textContent = '输入关键词开始检索公开内容。';
    input.focus();
  });

  document.addEventListener('keydown', (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      if (modal.hidden) {
        openModal(document.activeElement as HTMLElement | null);
      } else {
        closeModal();
      }
      return;
    }

    if (modal.hidden) return;

    if (ev.key === 'Escape') {
      ev.preventDefault();
      closeModal();
      return;
    }

    if (ev.key === 'Tab') {
      const items = getFocusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    }
  });

  input.addEventListener('input', () => {
    window.clearTimeout(timer);
    const query = input.value.trim();
    if (!query) {
      resultsEl.innerHTML = '';
      statusEl.textContent = '输入关键词开始检索公开内容。';
      return;
    }
    timer = window.setTimeout(async () => {
      const seq = ++searchSeq;
      statusEl.textContent = 'SEARCHING...';
      try {
        const items = await runArchiveSearch(query, 12);
        if (seq !== searchSeq) return;
        resultsEl.innerHTML = '';
        if (items.length === 0) {
          statusEl.textContent = 'NO RESULTS — 未找到匹配的公开文章或项目。';
          return;
        }
        statusEl.textContent = `找到 ${items.length} 条公开结果`;
        for (const item of items) {
          const li = document.createElement('li');
          li.className = 'py-3';
          const a = document.createElement('a');
          a.href = item.url;
          a.className = 'block no-underline text-[var(--text-primary)] hover:underline';
          const title = document.createElement('div');
          title.className = 'font-medium text-sm mb-1';
          title.textContent = item.title;
          const excerpt = document.createElement('div');
          excerpt.className = 'text-xs text-[var(--text-muted)] leading-relaxed';
          excerpt.innerHTML = item.excerptHtml;
          a.append(title, excerpt);
          li.appendChild(a);
          resultsEl.appendChild(li);
        }
      } catch {
        if (seq !== searchSeq) return;
        resultsEl.innerHTML = '';
        statusEl.textContent = '搜索索引尚未构建或暂不可用，请访问 /search 查看详情。';
      }
    }, 160);
  });
}

function initEmailCopyButtons(): void {
  document.querySelectorAll<HTMLButtonElement>('.js-copy-email').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.dataset.copyText || '';
      if (!text) return;
      const result = await copyTextWithFallback(text);
      const hint = btn.closest('div')?.parentElement?.querySelector<HTMLElement>('.js-copy-fallback-hint');
      if (result === 'copied') {
        btn.textContent = 'COPIED';
        if (hint) {
          hint.classList.add('hidden');
          hint.textContent = '';
        }
        window.setTimeout(() => {
          btn.textContent = 'COPY';
        }, 1800);
      } else {
        btn.textContent = 'COPY FAILED';
        if (hint) {
          hint.textContent = `剪贴板受限，请手动复制：${text}`;
          hint.classList.remove('hidden');
        }
      }
    });
  });
}

function initMagneticVisuals(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  document.querySelectorAll<HTMLElement>('[data-magnetic-zone]').forEach((zone) => {
    const inner = zone.querySelector<HTMLElement>('.magnetic-visual-inner');
    if (!inner) return;
    zone.addEventListener('mousemove', (ev) => {
      if (document.documentElement.dataset.theme !== 'night') {
        inner.style.transform = '';
        return;
      }
      const rect = zone.getBoundingClientRect();
      const dx = ((ev.clientX - rect.left) / rect.width - 0.5) * 6;
      const dy = ((ev.clientY - rect.top) / rect.height - 0.5) * 6;
      const cx = Math.max(-3, Math.min(3, dx));
      const cy = Math.max(-3, Math.min(3, dy));
      inner.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
    });
    zone.addEventListener('mouseleave', () => {
      inner.style.transform = '';
    });
  });
}

initThemeControls();
initHomeHeroHeaderObserver();
initWritingDropdown();
initMobileMenu();
initSearchModal();
initEmailCopyButtons();
initMagneticVisuals();
