import { copyTextWithFallback } from '../lib/clipboard';
import { runArchiveSearch } from '../lib/pagefind-client';

const THEME_STORAGE_KEY = 'bandiera-theme';
const GRAIN_MASK_URL = '/assets/engravings/grain-texture.png';

type ThemeMode = 'day' | 'night';

interface ViewTransitionHandle {
  finished: Promise<void>;
  ready: Promise<void>;
  updateCallbackDone: Promise<void>;
  skipTransition(): void;
}

type StartViewTransitionFn = (
  callbackOrOptions:
    | (() => void | Promise<void>)
    | { update: () => void | Promise<void>; types?: string[] },
) => ViewTransitionHandle;

interface CapturedAnchor {
  id: string;
  el: HTMLElement | null;
  offsetTop: number;
  focalFraction: number;
}

const PAIRED_ANCHOR: Record<string, string> = {
  interlude: 'night-folio',
  'night-folio': 'interlude',
};

const grainPreloadImg = new Image();
grainPreloadImg.decoding = 'async';
grainPreloadImg.src = GRAIN_MASK_URL;

function getNavHeight(): number {
  const header = document.querySelector<HTMLElement>('.site-header');
  return header ? header.getBoundingClientRect().height : 72;
}

function syncThemeToggleState(theme: ThemeMode): void {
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

function persistTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // 存储不可用时仅在内存切换
  }
}

function syncHomeHeroVisibleImmediate(): void {
  const hero = document.getElementById('hero');
  if (!hero) return;
  const navHeight = getNavHeight();
  const rect = hero.getBoundingClientRect();
  const visibleHeight = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, navHeight);
  const threshold = Math.max(2, rect.height * 0.02);
  document.body.classList.toggle('is-home-hero-visible', visibleHeight > threshold);
}

function captureAnchorBeforeToggle(): CapturedAnchor | null {
  if (window.scrollY < 48) {
    return null;
  }
  const navHeight = getNavHeight();
  const vh = window.innerHeight;
  const focalY = navHeight + Math.min(180, (vh - navHeight) * 0.28);
  let best: { el: HTMLElement; id: string; overlap: number; rect: DOMRect } | null = null;

  for (const sec of document.querySelectorAll<HTMLElement>('[data-anchor-section]')) {
    if (getComputedStyle(sec).display === 'none') continue;
    const rect = sec.getBoundingClientRect();
    const overlap = Math.min(rect.bottom, vh) - Math.max(rect.top, navHeight);
    if (overlap > 0 && (!best || overlap > best.overlap)) {
      best = {
        el: sec,
        id: sec.dataset.anchorSection || '',
        overlap,
        rect,
      };
    }
  }

  if (!best) return null;
  const fraction =
    best.rect.height > 0 ? Math.max(0, Math.min(1, (focalY - best.rect.top) / best.rect.height)) : 0;
  return {
    id: best.id,
    el: best.el,
    offsetTop: best.rect.top,
    focalFraction: fraction,
  };
}

function restoreAnchorAfterToggle(captured: CapturedAnchor | null): void {
  if (!captured || !captured.el) return;
  let target = captured.el;
  if (getComputedStyle(target).display === 'none') {
    const pairedName = PAIRED_ANCHOR[captured.id];
    const paired = pairedName
      ? document.querySelector<HTMLElement>(`[data-anchor-section="${pairedName}"]`)
      : null;
    if (paired && getComputedStyle(paired).display !== 'none') {
      target = paired;
    } else {
      const fallback = document.querySelector<HTMLElement>('[data-anchor-section="writing"]');
      if (fallback && getComputedStyle(fallback).display !== 'none') {
        target = fallback;
      } else {
        return;
      }
    }
  }

  const navHeight = getNavHeight();
  const newRect = target.getBoundingClientRect();
  let delta: number;
  if (captured.offsetTop >= -48 || target === captured.el) {
    delta = newRect.top - captured.offsetTop;
  } else {
    const focalY = navHeight + Math.min(180, (window.innerHeight - navHeight) * 0.28);
    const minTop = navHeight - newRect.height + Math.min(200, window.innerHeight - navHeight);
    const maxTop = navHeight;
    const desiredTop = Math.max(
      minTop,
      Math.min(maxTop, focalY - captured.focalFraction * newRect.height),
    );
    delta = newRect.top - desiredTop;
  }

  if (Math.abs(delta) > 1) {
    window.scrollBy({ top: delta, behavior: 'instant' as ScrollBehavior });
  }
}

function warmFolioPlatesObserver(): void {
  if (!('IntersectionObserver' in window)) return;
  const targets = document.querySelectorAll<HTMLElement>(
    '#writing, #interlude, #night-folio, #contact',
  );
  if (targets.length === 0) return;

  const warm = () => {
    document
      .querySelectorAll<HTMLImageElement>(
        '#interlude img[loading="lazy"], #night-folio img[loading="lazy"]',
      )
      .forEach((img) => {
        img.loading = 'eager';
        img.decoding = 'sync';
      });
  };

  const obs = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        warm();
        obs.disconnect();
      }
    },
    { rootMargin: '600px 0px' },
  );
  targets.forEach((el) => obs.observe(el));
}

function isImageReady(img: HTMLImageElement | null): boolean {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

function isNearViewportOrActive(el: HTMLElement | null, pairedId?: string): boolean {
  if (el && getComputedStyle(el).display !== 'none') {
    const rect = el.getBoundingClientRect();
    return rect.bottom >= -400 && rect.top <= window.innerHeight + 400;
  }
  if (pairedId) {
    const paired = document.querySelector<HTMLElement>(`[data-anchor-section="${pairedId}"]`);
    if (paired && getComputedStyle(paired).display !== 'none') {
      const rect = paired.getBoundingClientRect();
      return rect.bottom >= -500 && rect.top <= window.innerHeight + 500;
    }
  }
  return false;
}

function supportsMaskTransition(): boolean {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return false;
  return (
    CSS.supports('mask-image', 'linear-gradient(#000, #000)') ||
    CSS.supports('-webkit-mask-image', 'linear-gradient(#000, #000)')
  );
}

function isResourcesReadyForTransition(nextTheme: ThemeMode, requireGrain: boolean): boolean {
  if (document.readyState !== 'complete') return false;
  if (document.fonts && document.fonts.status === 'loading') return false;
  if (requireGrain && !(grainPreloadImg.complete && grainPreloadImg.naturalWidth > 0)) {
    return false;
  }

  const heroEl = document.getElementById('hero');
  if (isNearViewportOrActive(heroEl)) {
    const heroImg = document.querySelector<HTMLImageElement>(
      `#hero .art-${nextTheme}-only img`,
    );
    if (!isImageReady(heroImg)) return false;
  }

  const targetFolioSelector = nextTheme === 'night' ? '#night-folio' : '#interlude';
  const pairedSourceId = nextTheme === 'night' ? 'interlude' : 'night-folio';
  const targetFolioEl = document.querySelector<HTMLElement>(targetFolioSelector);
  if (isNearViewportOrActive(targetFolioEl, pairedSourceId)) {
    const folioImg = targetFolioEl?.querySelector<HTMLImageElement>('img') ?? null;
    if (!isImageReady(folioImg)) return false;
  }

  for (const img of document.querySelectorAll<HTMLImageElement>('main img')) {
    if (img.loading === 'lazy') continue;
    const sec = img.closest<HTMLElement>('section, article, figure');
    if (sec && getComputedStyle(sec).display === 'none') continue;
    const rect = img.getBoundingClientRect();
    if (rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight) {
      if (!isImageReady(img)) return false;
    }
  }

  return true;
}

function monitorGrainFrameBudget(
  transition: ViewTransitionHandle,
  isCurrent: () => boolean,
  onSevereJank: () => void,
): void {
  if (typeof performance === 'undefined') return;
  let rafId = 0;
  let last = 0;
  let frameCount = 0;
  let severeSlowFrames = 0;
  let maxGap = 0;
  let running = false;

  const tick = (now: number) => {
    if (!running || !isCurrent()) return;
    if (last > 0) {
      const dt = now - last;
      frameCount++;
      if (dt > maxGap) maxGap = dt;
      if (dt > 55) severeSlowFrames++;
    }
    last = now;
    rafId = requestAnimationFrame(tick);
  };

  transition.ready
    .then(() => {
      if (!isCurrent()) return;
      running = true;
      rafId = requestAnimationFrame(tick);
    })
    .catch(() => {});

  transition.finished.finally(() => {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    if (frameCount > 0 && (severeSlowFrames >= 4 || (frameCount <= 6 && maxGap > 90))) {
      onSevereJank();
    }
  });
}

function initThemeControls(): void {
  let intendedTheme: ThemeMode = document.documentElement.dataset.theme === 'night' ? 'night' : 'day';
  let activeTransition: ViewTransitionHandle | null = null;
  let transitionSeq = 0;
  let noGrainMode = false;

  const supportsViewTransition =
    typeof (document as Document & { startViewTransition?: StartViewTransitionFn })
      .startViewTransition === 'function';
  const supportsViewTransitionTypes =
    typeof window !== 'undefined' &&
    'ViewTransition' in window &&
    'types' in ((window as unknown as { ViewTransition?: { prototype: object } }).ViewTransition?.prototype ?? {});
  const supportsCompositeGrain =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('mask-composite', 'intersect');

  syncThemeToggleState(intendedTheme);
  warmFolioPlatesObserver();

  const applyThemeDom = (targetTheme: ThemeMode, anchor: CapturedAnchor | null) => {
    document.documentElement.dataset.theme = targetTheme;
    syncThemeToggleState(targetTheme);
    restoreAnchorAfterToggle(anchor);
    syncHomeHeroVisibleImmediate();
  };

  const applyInstantTheme = (targetTheme: ThemeMode, seq: number) => {
    const anchor = captureAnchorBeforeToggle();
    document.documentElement.classList.add('is-theme-switching');
    delete document.documentElement.dataset.vtDir;
    applyThemeDom(targetTheme, anchor);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (seq === transitionSeq) {
          document.documentElement.classList.remove('is-theme-switching');
        }
      });
    });
  };

  document.querySelectorAll<HTMLButtonElement>('.js-theme-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next: ThemeMode = intendedTheme === 'night' ? 'day' : 'night';
      intendedTheme = next;
      persistTheme(next);
      syncThemeToggleState(next);

      if (activeTransition) {
        try {
          activeTransition.skipTransition();
        } catch {
          // ignore
        }
        activeTransition = null;
      }

      const mySeq = ++transitionSeq;
      const currentDomTheme: ThemeMode =
        document.documentElement.dataset.theme === 'night' ? 'night' : 'day';
      if (currentDomTheme === next) {
        delete document.documentElement.dataset.vtDir;
        document.documentElement.classList.remove('is-theme-switching');
        return;
      }

      const reducedMotion = Boolean(
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      );
      const useGrain = supportsCompositeGrain && !noGrainMode;

      if (
        reducedMotion ||
        !supportsViewTransition ||
        !supportsMaskTransition() ||
        !isResourcesReadyForTransition(next, useGrain)
      ) {
        applyInstantTheme(next, mySeq);
        return;
      }

      const anchor = captureAnchorBeforeToggle();
      const startVT = (document as Document & { startViewTransition: StartViewTransitionFn })
        .startViewTransition.bind(document);

      document.documentElement.classList.add('is-theme-switching');
      document.documentElement.classList.toggle('vt-no-grain', noGrainMode);
      const dirType = next === 'night' ? 'theme-to-night' : 'theme-to-day';
      if (!supportsViewTransitionTypes) {
        document.documentElement.dataset.vtDir = next === 'night' ? 'to-night' : 'to-day';
      } else {
        delete document.documentElement.dataset.vtDir;
      }

      const updateDom = () => {
        if (mySeq !== transitionSeq) {
          document.documentElement.dataset.theme = intendedTheme;
          syncThemeToggleState(intendedTheme);
          return;
        }
        applyThemeDom(next, anchor);
      };

      let vt: ViewTransitionHandle;
      try {
        vt = supportsViewTransitionTypes
          ? startVT({ update: updateDom, types: [dirType] })
          : startVT(updateDom);
      } catch {
        applyInstantTheme(next, mySeq);
        return;
      }

      activeTransition = vt;
      if (useGrain) {
        monitorGrainFrameBudget(
          vt,
          () => mySeq === transitionSeq && activeTransition === vt,
          () => {
            noGrainMode = true;
            document.documentElement.classList.add('vt-no-grain');
          },
        );
      }

      vt.finished.finally(() => {
        if (mySeq !== transitionSeq) return;
        activeTransition = null;
        delete document.documentElement.dataset.vtDir;
        document.documentElement.classList.remove('is-theme-switching');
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
      const next: ThemeMode = ev.matches ? 'night' : 'day';
      if (activeTransition) {
        try {
          activeTransition.skipTransition();
        } catch {
          // ignore
        }
        activeTransition = null;
      }
      intendedTheme = next;
      const mySeq = ++transitionSeq;
      applyInstantTheme(next, mySeq);
    });
  }

  window.addEventListener('storage', (ev) => {
    if (ev.key !== THEME_STORAGE_KEY) return;
    if (ev.newValue !== 'day' && ev.newValue !== 'night') return;
    const next: ThemeMode = ev.newValue;
    if (next === intendedTheme) return;
    if (activeTransition) {
      try {
        activeTransition.skipTransition();
      } catch {
        // ignore
      }
      activeTransition = null;
    }
    intendedTheme = next;
    const mySeq = ++transitionSeq;
    applyInstantTheme(next, mySeq);
  });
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
