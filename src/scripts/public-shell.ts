import { copyTextWithFallback } from "../lib/clipboard";
import { runArchiveSearch } from "../lib/pagefind-client";

const THEME_STORAGE_KEY = "bandiera-theme";
const GRAIN_MASK_URL = "/assets/engravings/grain-texture.png";

type ThemeMode = "day" | "night";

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
  interlude: "night-folio",
  "night-folio": "interlude",
};

const decodedSrcMap = new WeakMap<HTMLImageElement, string>();
const decodingSrcMap = new WeakMap<HTMLImageElement, string>();

function getEffectiveImageSrc(img: HTMLImageElement): string {
  return img.currentSrc || img.getAttribute("src") || img.src || "";
}

function trackImageDecode(img: HTMLImageElement | null): void {
  if (!img) return;
  const src = getEffectiveImageSrc(img);
  if (!src) return;

  if (decodedSrcMap.get(img) === src && img.complete && img.naturalWidth > 0) {
    return;
  }

  const startDecode = () => {
    const activeSrc = getEffectiveImageSrc(img);
    if (!activeSrc || !img.complete || img.naturalWidth === 0) return;
    if (
      decodedSrcMap.get(img) === activeSrc ||
      decodingSrcMap.get(img) === activeSrc
    )
      return;

    decodingSrcMap.set(img, activeSrc);
    if (typeof img.decode !== "function") {
      decodingSrcMap.delete(img);
      decodedSrcMap.set(img, activeSrc);
      return;
    }

    img
      .decode()
      .then(() => {
        if (decodingSrcMap.get(img) === activeSrc) {
          decodingSrcMap.delete(img);
        }
        if (
          getEffectiveImageSrc(img) === activeSrc &&
          img.complete &&
          img.naturalWidth > 0
        ) {
          decodedSrcMap.set(img, activeSrc);
        }
      })
      .catch(() => {
        if (decodingSrcMap.get(img) === activeSrc) {
          decodingSrcMap.delete(img);
        }
      });
  };

  if (img.complete) {
    if (img.naturalWidth > 0) {
      startDecode();
    }
    return;
  }

  if (decodingSrcMap.get(img) === `pending:${src}`) return;
  decodingSrcMap.set(img, `pending:${src}`);
  img.addEventListener(
    "load",
    () => {
      if (decodingSrcMap.get(img) === `pending:${src}`) {
        decodingSrcMap.delete(img);
      }
      startDecode();
    },
    { once: true },
  );
  img.addEventListener(
    "error",
    () => {
      if (decodingSrcMap.get(img) === `pending:${src}`) {
        decodingSrcMap.delete(img);
      }
    },
    { once: true },
  );
}

function isImageDecodedReady(img: HTMLImageElement | null): boolean {
  if (!img || !img.complete || img.naturalWidth <= 0) return false;
  const activeSrc = getEffectiveImageSrc(img);
  if (!activeSrc) return false;
  if (decodedSrcMap.get(img) === activeSrc) return true;
  trackImageDecode(img);
  return false;
}

const grainPreloadImg = new Image();
grainPreloadImg.decoding = "async";
grainPreloadImg.src = GRAIN_MASK_URL;
trackImageDecode(grainPreloadImg);

function getNavHeight(): number {
  const header = document.querySelector<HTMLElement>(".site-header");
  return header ? header.getBoundingClientRect().height : 72;
}

function syncThemeToggleState(theme: ThemeMode): void {
  const isNight = theme === "night";
  document
    .querySelectorAll<HTMLButtonElement>(".js-theme-toggle")
    .forEach((btn) => {
      btn.setAttribute("aria-pressed", isNight ? "true" : "false");
      const daySpan = btn.querySelector<HTMLElement>(".js-theme-label-day");
      const nightSpan = btn.querySelector<HTMLElement>(".js-theme-label-night");
      if (daySpan && nightSpan) {
        daySpan.style.textDecoration = isNight ? "none" : "underline";
        daySpan.style.textUnderlineOffset = "4px";
        nightSpan.style.textDecoration = isNight ? "underline" : "none";
        nightSpan.style.textUnderlineOffset = "4px";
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

function isHomeHeroHeaderActive(hero: HTMLElement): boolean {
  const navHeight = getNavHeight();
  const rect = hero.getBoundingClientRect();
  if (rect.height <= 0) return false;
  const visibleHeight = Math.max(
    0,
    Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, navHeight),
  );
  return visibleHeight / rect.height >= 0.02;
}

function syncHomeHeroVisibleImmediate(): void {
  const hero = document.getElementById("hero");
  if (!hero) return;
  document.body.classList.toggle(
    "is-home-hero-visible",
    isHomeHeroHeaderActive(hero),
  );
}

function captureAnchorBeforeToggle(): CapturedAnchor | null {
  if (window.scrollY < 48) {
    return null;
  }
  const navHeight = getNavHeight();
  const vh = window.innerHeight;
  const focalY = navHeight + Math.min(180, (vh - navHeight) * 0.28);
  let best: {
    el: HTMLElement;
    id: string;
    overlap: number;
    rect: DOMRect;
  } | null = null;

  for (const sec of document.querySelectorAll<HTMLElement>(
    "[data-anchor-section]",
  )) {
    if (getComputedStyle(sec).display === "none") continue;
    const rect = sec.getBoundingClientRect();
    const overlap = Math.min(rect.bottom, vh) - Math.max(rect.top, navHeight);
    if (overlap > 0 && (!best || overlap > best.overlap)) {
      best = {
        el: sec,
        id: sec.dataset.anchorSection || "",
        overlap,
        rect,
      };
    }
  }

  if (!best) return null;
  const fraction =
    best.rect.height > 0
      ? Math.max(0, Math.min(1, (focalY - best.rect.top) / best.rect.height))
      : 0;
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
  if (getComputedStyle(target).display === "none") {
    const pairedName = PAIRED_ANCHOR[captured.id];
    const paired = pairedName
      ? document.querySelector<HTMLElement>(
          `[data-anchor-section="${pairedName}"]`,
        )
      : null;
    if (paired && getComputedStyle(paired).display !== "none") {
      target = paired;
    } else {
      const fallback = document.querySelector<HTMLElement>(
        '[data-anchor-section="writing"]',
      );
      if (fallback && getComputedStyle(fallback).display !== "none") {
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
    const focalY =
      navHeight + Math.min(180, (window.innerHeight - navHeight) * 0.28);
    const minTop =
      navHeight -
      newRect.height +
      Math.min(200, window.innerHeight - navHeight);
    const maxTop = navHeight;
    const desiredTop = Math.max(
      minTop,
      Math.min(maxTop, focalY - captured.focalFraction * newRect.height),
    );
    delta = newRect.top - desiredTop;
  }

  if (Math.abs(delta) > 1) {
    window.scrollBy({ top: delta, behavior: "instant" as ScrollBehavior });
  }
}

function initCriticalImageDecodeTracking(): void {
  document.querySelectorAll<HTMLImageElement>("#hero img").forEach((img) => {
    trackImageDecode(img);
  });

  const mainImgs = Array.from(
    document.querySelectorAll<HTMLImageElement>("main img"),
  );
  for (const img of mainImgs) {
    const rect = img.getBoundingClientRect();
    if (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom >= -200 &&
      rect.top <= window.innerHeight + 200
    ) {
      trackImageDecode(img);
    }
  }

  if ("IntersectionObserver" in window && mainImgs.length > 0) {
    const imgObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const img = entry.target as HTMLImageElement;
            trackImageDecode(img);
            if (isImageDecodedReady(img)) {
              imgObserver.unobserve(img);
            }
          }
        }
      },
      { rootMargin: "400px 0px" },
    );
    for (const img of mainImgs) {
      imgObserver.observe(img);
    }
  }

  window.addEventListener(
    "resize",
    () => {
      document
        .querySelectorAll<HTMLImageElement>("#hero img, main img")
        .forEach((img) => {
          const rect = img.getBoundingClientRect();
          if (
            rect.width > 0 &&
            rect.height > 0 &&
            rect.bottom >= -200 &&
            rect.top <= window.innerHeight + 200
          ) {
            trackImageDecode(img);
          }
        });
    },
    { passive: true },
  );

  if (!("IntersectionObserver" in window)) return;
  const folioZones = document.querySelectorAll<HTMLElement>(
    "#writing, #interlude, #night-folio, #contact",
  );
  if (folioZones.length === 0) return;

  const warmFolio = () => {
    document
      .querySelectorAll<HTMLImageElement>("#interlude img, #night-folio img")
      .forEach((img) => {
        if (img.loading === "lazy") {
          img.loading = "eager";
        }
        img.decoding = "sync";
        trackImageDecode(img);
      });
  };

  const folioObs = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        warmFolio();
        folioObs.disconnect();
      }
    },
    { rootMargin: "600px 0px" },
  );
  folioZones.forEach((el) => folioObs.observe(el));
}

function isNearViewportOrActive(
  el: HTMLElement | null,
  pairedId?: string,
): boolean {
  if (el && getComputedStyle(el).display !== "none") {
    const rect = el.getBoundingClientRect();
    return rect.bottom >= -400 && rect.top <= window.innerHeight + 400;
  }
  if (pairedId) {
    const paired = document.querySelector<HTMLElement>(
      `[data-anchor-section="${pairedId}"]`,
    );
    if (paired && getComputedStyle(paired).display !== "none") {
      const rect = paired.getBoundingClientRect();
      return rect.bottom >= -500 && rect.top <= window.innerHeight + 500;
    }
  }
  return false;
}

function supportsMaskTransition(): boolean {
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function")
    return false;
  return (
    CSS.supports("mask-image", "linear-gradient(#000, #000)") ||
    CSS.supports("-webkit-mask-image", "linear-gradient(#000, #000)")
  );
}

function isResourcesReadyForTransition(
  currentTheme: ThemeMode,
  nextTheme: ThemeMode,
  requireGrain: boolean,
): boolean {
  if (document.readyState !== "complete") return false;
  if (document.fonts && document.fonts.status === "loading") return false;
  if (requireGrain && !isImageDecodedReady(grainPreloadImg)) {
    return false;
  }

  const heroEl = document.getElementById("hero");
  if (isNearViewportOrActive(heroEl)) {
    const currentHeroImg = document.querySelector<HTMLImageElement>(
      `#hero .art-${currentTheme}-only img`,
    );
    const nextHeroImg = document.querySelector<HTMLImageElement>(
      `#hero .art-${nextTheme}-only img`,
    );
    if (
      !isImageDecodedReady(currentHeroImg) ||
      !isImageDecodedReady(nextHeroImg)
    )
      return false;
  }

  const targetFolioSelector =
    nextTheme === "night" ? "#night-folio" : "#interlude";
  const pairedSourceId = nextTheme === "night" ? "interlude" : "night-folio";
  const targetFolioEl =
    document.querySelector<HTMLElement>(targetFolioSelector);
  if (isNearViewportOrActive(targetFolioEl, pairedSourceId)) {
    const folioImg =
      targetFolioEl?.querySelector<HTMLImageElement>("img") ?? null;
    if (!isImageDecodedReady(folioImg)) return false;
  }

  // 检查当前可见视口内所有图片（含懒加载卡片封面与插图）是否已解码就绪，点击后不额外阻塞等待
  const vh = window.innerHeight;
  for (const img of document.querySelectorAll<HTMLImageElement>("main img")) {
    const rect = img.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < vh) {
      if (!isImageDecodedReady(img)) return false;
    }
  }

  return true;
}

interface GrainBudgetController {
  markAborted: () => void;
  evaluateIfValid: () => boolean;
  stop: () => void;
}

function createGrainFrameBudgetController(
  transition: ViewTransitionHandle,
  isCurrent: () => boolean,
): GrainBudgetController {
  let rafId = 0;
  let last = 0;
  let frameCount = 0;
  let severeSlowFrames = 0;
  let maxGap = 0;
  let running = false;
  let aborted = false;
  let backgrounded = document.hidden;

  const onVisibility = () => {
    if (document.hidden) backgrounded = true;
  };
  document.addEventListener("visibilitychange", onVisibility, {
    passive: true,
  });

  const stop = () => {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    document.removeEventListener("visibilitychange", onVisibility);
  };

  const tick = (now: number) => {
    if (!running || aborted || !isCurrent()) {
      stop();
      return;
    }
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
      if (aborted || !isCurrent()) {
        stop();
        return;
      }
      running = true;
      rafId = requestAnimationFrame(tick);
    })
    .catch(() => {
      aborted = true;
      stop();
    });

  return {
    markAborted: () => {
      aborted = true;
      stop();
    },
    evaluateIfValid: () => {
      stop();
      if (aborted || backgrounded || !isCurrent()) return false;
      return (
        frameCount > 0 &&
        (severeSlowFrames >= 4 || (frameCount <= 6 && maxGap > 90))
      );
    },
    stop,
  };
}

function initThemeControls(): void {
  let intendedTheme: ThemeMode =
    document.documentElement.dataset.theme === "night" ? "night" : "day";
  let activeTransition: ViewTransitionHandle | null = null;
  let activeAbortTransition: (() => void) | null = null;
  let transitionSeq = 0;
  let noGrainMode = false;

  const supportsViewTransition =
    typeof (
      document as Document & { startViewTransition?: StartViewTransitionFn }
    ).startViewTransition === "function";
  const supportsViewTransitionTypes =
    typeof window !== "undefined" &&
    "ViewTransition" in window &&
    "types" in
      ((window as unknown as { ViewTransition?: { prototype: object } })
        .ViewTransition?.prototype ?? {});
  const supportsCompositeGrain =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("mask-composite", "intersect");

  syncThemeToggleState(intendedTheme);
  initCriticalImageDecodeTracking();

  const abortInFlightTransition = () => {
    if (activeAbortTransition) {
      activeAbortTransition();
      activeAbortTransition = null;
    }
    if (activeTransition) {
      const prev = activeTransition;
      activeTransition = null;
      try {
        prev.skipTransition();
      } catch {
        // 忽略已销毁或中断的转场异常
      }
    }
  };

  const commitThemeState = (
    targetTheme: ThemeMode,
    anchor: CapturedAnchor | null,
    seq: number,
  ): boolean => {
    if (seq !== transitionSeq) return false;
    document.documentElement.dataset.theme = targetTheme;
    persistTheme(targetTheme);
    syncThemeToggleState(targetTheme);
    restoreAnchorAfterToggle(anchor);
    syncHomeHeroVisibleImmediate();
    return true;
  };

  const applyInstantTheme = (targetTheme: ThemeMode, seq: number) => {
    if (seq !== transitionSeq) return;
    const anchor = captureAnchorBeforeToggle();
    document.documentElement.classList.add("is-theme-switching");
    delete document.documentElement.dataset.vtDir;
    commitThemeState(targetTheme, anchor, seq);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (seq === transitionSeq) {
          document.documentElement.classList.remove("is-theme-switching");
        }
      });
    });
  };

  document
    .querySelectorAll<HTMLButtonElement>(".js-theme-toggle")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const next: ThemeMode = intendedTheme === "night" ? "day" : "night";
        intendedTheme = next;

        abortInFlightTransition();
        const mySeq = ++transitionSeq;

        const currentDomTheme: ThemeMode =
          document.documentElement.dataset.theme === "night" ? "night" : "day";
        if (currentDomTheme === next) {
          commitThemeState(next, null, mySeq);
          delete document.documentElement.dataset.vtDir;
          document.documentElement.classList.remove("is-theme-switching");
          return;
        }

        const reducedMotion = Boolean(
          window.matchMedia &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        );
        const useGrain = supportsCompositeGrain && !noGrainMode;

        if (
          reducedMotion ||
          !supportsViewTransition ||
          !supportsMaskTransition() ||
          !isResourcesReadyForTransition(currentDomTheme, next, useGrain)
        ) {
          applyInstantTheme(next, mySeq);
          return;
        }

        const anchor = captureAnchorBeforeToggle();
        const startVT = (
          document as Document & { startViewTransition: StartViewTransitionFn }
        ).startViewTransition.bind(document);

        // 仅在开启新转场前快照当前性能降级偏好，绝不在进行中转场内中途改写
        document.documentElement.classList.add("is-theme-switching");
        document.documentElement.classList.toggle("vt-no-grain", noGrainMode);
        const dirType = next === "night" ? "theme-to-night" : "theme-to-day";
        if (!supportsViewTransitionTypes) {
          document.documentElement.dataset.vtDir =
            next === "night" ? "to-night" : "to-day";
        } else {
          delete document.documentElement.dataset.vtDir;
        }

        let committedByThisVt = false;
        const updateDom = () => {
          if (mySeq !== transitionSeq) return;
          committedByThisVt = commitThemeState(next, anchor, mySeq);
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
        const budget = useGrain
          ? createGrainFrameBudgetController(
              vt,
              () => mySeq === transitionSeq && activeTransition === vt,
            )
          : null;

        let settled = false;
        activeAbortTransition = () => {
          budget?.markAborted();
        };

        const finalizeTransition = (completedCleanly: boolean) => {
          if (settled) return;
          settled = true;

          if (
            completedCleanly &&
            mySeq === transitionSeq &&
            budget?.evaluateIfValid()
          ) {
            // 仅记录供下次转场使用的降级标志，不改变任何活跃转场 DOM 类名
            noGrainMode = true;
          } else {
            budget?.stop();
          }

          if (mySeq !== transitionSeq) return;
          if (
            !committedByThisVt &&
            document.documentElement.dataset.theme !== next
          ) {
            commitThemeState(next, anchor, mySeq);
          }
          if (activeTransition === vt) {
            activeTransition = null;
            activeAbortTransition = null;
          }
          delete document.documentElement.dataset.vtDir;
          document.documentElement.classList.remove("is-theme-switching");
        };

        vt.updateCallbackDone.catch(() => {
          if (mySeq !== transitionSeq) return;
          if (
            !committedByThisVt &&
            document.documentElement.dataset.theme !== next
          ) {
            commitThemeState(next, anchor, mySeq);
            committedByThisVt = true;
          }
        });

        if (!budget) {
          vt.ready.catch(() => {});
        }

        vt.finished.then(
          () => finalizeTransition(true),
          () => finalizeTransition(false),
        );
      });
    });

  if (window.matchMedia) {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", (ev) => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(THEME_STORAGE_KEY);
      } catch {
        saved = null;
      }
      if (saved === "day" || saved === "night") return;
      const next: ThemeMode = ev.matches ? "night" : "day";
      abortInFlightTransition();
      intendedTheme = next;
      const mySeq = ++transitionSeq;
      const anchor = captureAnchorBeforeToggle();
      document.documentElement.classList.add("is-theme-switching");
      delete document.documentElement.dataset.vtDir;
      document.documentElement.dataset.theme = next;
      syncThemeToggleState(next);
      restoreAnchorAfterToggle(anchor);
      syncHomeHeroVisibleImmediate();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (mySeq === transitionSeq) {
            document.documentElement.classList.remove("is-theme-switching");
          }
        });
      });
    });
  }

  window.addEventListener("storage", (ev) => {
    if (ev.key !== THEME_STORAGE_KEY) return;
    if (ev.newValue !== "day" && ev.newValue !== "night") return;
    const next: ThemeMode = ev.newValue;
    if (next === intendedTheme) return;
    abortInFlightTransition();
    intendedTheme = next;
    const mySeq = ++transitionSeq;
    applyInstantTheme(next, mySeq);
  });
}

function initHomeHeroHeaderObserver(): void {
  const hero = document.getElementById("hero");
  if (!hero) return;

  syncHomeHeroVisibleImmediate();
  if (!("IntersectionObserver" in window)) return;

  let observer: IntersectionObserver | null = null;
  let observedNavMargin = -1;

  const rebuildObserver = () => {
    const marginPx = Math.round(getNavHeight());
    if (observer && observedNavMargin === marginPx) return;
    observer?.disconnect();
    observedNavMargin = marginPx;
    observer = new IntersectionObserver(
      () => {
        if (document.documentElement.classList.contains("is-theme-switching"))
          return;
        document.body.classList.toggle(
          "is-home-hero-visible",
          isHomeHeroHeaderActive(hero),
        );
      },
      {
        rootMargin: `-${marginPx}px 0px 0px 0px`,
        threshold: [0, 0.02, 0.04],
      },
    );
    observer.observe(hero);
  };

  rebuildObserver();
  window.addEventListener(
    "resize",
    () => {
      rebuildObserver();
      syncHomeHeroVisibleImmediate();
    },
    { passive: true },
  );
}

function initWritingDropdown(): void {
  const wrapper = document.querySelector<HTMLElement>(
    "[data-writing-dropdown]",
  );
  const trigger = wrapper?.querySelector<HTMLButtonElement>(
    ".js-dropdown-trigger",
  );
  const panel = document.getElementById("writing-mega-dropdown");
  if (!wrapper || !trigger || !panel) return;

  const setOpen = (open: boolean, returnFocus = false) => {
    trigger.setAttribute("aria-expanded", open ? "true" : "false");
    panel.hidden = !open;
    if (!open && returnFocus) {
      trigger.focus();
    }
  };

  trigger.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const open = trigger.getAttribute("aria-expanded") === "true";
    setOpen(!open);
  });

  document.addEventListener("click", (ev) => {
    if (!panel.hidden && !wrapper.contains(ev.target as Node)) {
      setOpen(false);
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !panel.hidden) {
      setOpen(false, true);
    }
  });
}

function initMobileMenu(): void {
  const btn = document.getElementById(
    "mobile-menu-toggle",
  ) as HTMLButtonElement | null;
  const drawer = document.getElementById("mobile-nav-drawer");
  if (!btn || !drawer) return;

  const setOpen = (open: boolean, returnFocus = false) => {
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.textContent = open ? "CLOSE" : "MENU";
    drawer.hidden = !open;
    if (!open && returnFocus) {
      btn.focus();
    }
  };

  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") === "true";
    setOpen(!open);
  });

  drawer.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !drawer.hidden) {
      setOpen(false, true);
    }
  });
}

function initSearchModal(): void {
  const modal = document.getElementById("search-modal");
  const input = document.getElementById(
    "search-modal-input",
  ) as HTMLInputElement | null;
  const clearBtn = document.getElementById(
    "search-modal-clear",
  ) as HTMLButtonElement | null;
  const closeBtn = document.getElementById(
    "search-modal-close",
  ) as HTMLButtonElement | null;
  const statusEl = document.getElementById("search-modal-status");
  const resultsEl = document.getElementById("search-modal-results");
  if (!modal || !input || !clearBtn || !closeBtn || !statusEl || !resultsEl)
    return;

  let lastTrigger: HTMLElement | null = null;
  let timer: number | undefined;
  let searchSeq = 0;

  const getFocusable = (): HTMLElement[] =>
    Array.from(
      modal.querySelectorAll<HTMLElement>(
        "a[href], button:not([disabled]), input:not([disabled])",
      ),
    );

  const openModal = (trigger?: HTMLElement | null) => {
    lastTrigger = trigger ?? (document.activeElement as HTMLElement | null);
    modal.hidden = false;
    input.focus();
  };

  const closeModal = () => {
    modal.hidden = true;
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
    }
    lastTrigger = null;
  };

  document.querySelectorAll<HTMLElement>(".js-open-search").forEach((el) => {
    el.addEventListener("click", (ev) => {
      ev.preventDefault();
      openModal(el);
    });
  });

  closeBtn.addEventListener("click", closeModal);

  modal.addEventListener("click", (ev) => {
    if (ev.target === modal) {
      closeModal();
    }
  });

  clearBtn.addEventListener("click", () => {
    input.value = "";
    resultsEl.innerHTML = "";
    statusEl.textContent = "输入关键词开始检索公开内容。";
    input.focus();
  });

  document.addEventListener("keydown", (ev) => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
      ev.preventDefault();
      if (modal.hidden) {
        openModal(document.activeElement as HTMLElement | null);
      } else {
        closeModal();
      }
      return;
    }

    if (modal.hidden) return;

    if (ev.key === "Escape") {
      ev.preventDefault();
      closeModal();
      return;
    }

    if (ev.key === "Tab") {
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

  input.addEventListener("input", () => {
    window.clearTimeout(timer);
    const query = input.value.trim();
    if (!query) {
      resultsEl.innerHTML = "";
      statusEl.textContent = "输入关键词开始检索公开内容。";
      return;
    }
    timer = window.setTimeout(async () => {
      const seq = ++searchSeq;
      statusEl.textContent = "SEARCHING...";
      try {
        const items = await runArchiveSearch(query, 12);
        if (seq !== searchSeq) return;
        resultsEl.innerHTML = "";
        if (items.length === 0) {
          statusEl.textContent = "NO RESULTS — 未找到匹配的公开文章或项目。";
          return;
        }
        statusEl.textContent = `找到 ${items.length} 条公开结果`;
        for (const item of items) {
          const li = document.createElement("li");
          li.className = "py-3";
          const a = document.createElement("a");
          a.href = item.url;
          a.className =
            "block no-underline text-[var(--text-primary)] hover:underline";
          const title = document.createElement("div");
          title.className = "font-medium text-sm mb-1";
          title.textContent = item.title;
          const excerpt = document.createElement("div");
          excerpt.className =
            "text-xs text-[var(--text-muted)] leading-relaxed";
          excerpt.innerHTML = item.excerptHtml;
          a.append(title, excerpt);
          li.appendChild(a);
          resultsEl.appendChild(li);
        }
      } catch {
        if (seq !== searchSeq) return;
        resultsEl.innerHTML = "";
        statusEl.textContent =
          "搜索索引尚未构建或暂不可用，请访问 /search 查看详情。";
      }
    }, 160);
  });
}

function initEmailCopyButtons(): void {
  document
    .querySelectorAll<HTMLButtonElement>(".js-copy-email")
    .forEach((btn) => {
      btn.addEventListener("click", async () => {
        const text = btn.dataset.copyText || "";
        if (!text) return;
        const result = await copyTextWithFallback(text);
        const hint = btn
          .closest("div")
          ?.parentElement?.querySelector<HTMLElement>(".js-copy-fallback-hint");
        if (result === "copied") {
          btn.textContent = "COPIED";
          if (hint) {
            hint.classList.add("hidden");
            hint.textContent = "";
          }
          window.setTimeout(() => {
            btn.textContent = "COPY";
          }, 1800);
        } else {
          btn.textContent = "COPY FAILED";
          if (hint) {
            hint.textContent = `剪贴板受限，请手动复制：${text}`;
            hint.classList.remove("hidden");
          }
        }
      });
    });
}

function initMagneticVisuals(): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  document
    .querySelectorAll<HTMLElement>("[data-magnetic-zone]")
    .forEach((zone) => {
      const inner = zone.querySelector<HTMLElement>(".magnetic-visual-inner");
      if (!inner) return;
      zone.addEventListener("mousemove", (ev) => {
        if (document.documentElement.dataset.theme !== "night") {
          inner.style.transform = "";
          return;
        }
        const rect = zone.getBoundingClientRect();
        const dx = ((ev.clientX - rect.left) / rect.width - 0.5) * 6;
        const dy = ((ev.clientY - rect.top) / rect.height - 0.5) * 6;
        const cx = Math.max(-3, Math.min(3, dx));
        const cy = Math.max(-3, Math.min(3, dy));
        inner.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
      });
      zone.addEventListener("mouseleave", () => {
        inner.style.transform = "";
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
