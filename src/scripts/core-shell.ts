import { copyTextWithFallback } from "../lib/clipboard";
import { createSearchController } from "../lib/search-controller";

const THEME_STORAGE_KEY = "bandiera-theme";
const GRAIN_MASK_URL = "/assets/engravings/grain-texture.png";

export type ThemeMode = "day" | "night";

export interface CapturedAnchor {
  id: string;
  el: HTMLElement | null;
  offsetTop: number;
  focalFraction: number;
}

export interface ThemeChoreographyHooks {
  captureAnchor: () => CapturedAnchor | null;
  restoreAnchor: (anchor: CapturedAnchor | null) => void;
  onThemeCommitted: (theme: ThemeMode) => void;
  isExtraResourcesReady: (
    currentTheme: ThemeMode,
    nextTheme: ThemeMode,
  ) => boolean;
  onWarmInactiveTheme?: (nextTheme: ThemeMode) => void;
}

declare global {
  interface Window {
    __bandieraThemeHooks?: ThemeChoreographyHooks;
  }
}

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

const decodedSrcMap = new WeakMap<HTMLImageElement, string>();
const decodingSrcMap = new WeakMap<HTMLImageElement, string>();

export function getEffectiveImageSrc(img: HTMLImageElement): string {
  return img.currentSrc || img.getAttribute("src") || img.src || "";
}

export function trackImageDecode(img: HTMLImageElement | null): void {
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
    ) {
      return;
    }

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

export function isImageDecodedReady(img: HTMLImageElement | null): boolean {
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

function supportsMaskTransition(): boolean {
  if (typeof CSS === "undefined" || typeof CSS.supports !== "function") {
    return false;
  }
  return (
    CSS.supports("mask-image", "linear-gradient(#000, #000)") ||
    CSS.supports("-webkit-mask-image", "linear-gradient(#000, #000)")
  );
}

function isViewportImagesReady(): boolean {
  const vh = window.innerHeight;
  for (const img of document.querySelectorAll<HTMLImageElement>("main img")) {
    const rect = img.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < vh) {
      if (!isImageDecodedReady(img)) return false;
    }
  }
  return true;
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
  const hooks = window.__bandieraThemeHooks;
  if (hooks && !hooks.isExtraResourcesReady(currentTheme, nextTheme)) {
    return false;
  }
  return isViewportImagesReady();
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
    window.__bandieraThemeHooks?.restoreAnchor(anchor);
    window.__bandieraThemeHooks?.onThemeCommitted(targetTheme);
    return true;
  };

  const applyInstantTheme = (targetTheme: ThemeMode, seq: number) => {
    if (seq !== transitionSeq) return;
    const anchor = window.__bandieraThemeHooks?.captureAnchor() ?? null;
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
      const warm = () => {
        const next: ThemeMode = intendedTheme === "night" ? "day" : "night";
        window.__bandieraThemeHooks?.onWarmInactiveTheme?.(next);
      };
      btn.addEventListener("pointerenter", warm, { passive: true });
      btn.addEventListener("focus", warm, { passive: true });

      btn.addEventListener("click", () => {
        const next: ThemeMode = intendedTheme === "night" ? "day" : "night";
        intendedTheme = next;
        window.__bandieraThemeHooks?.onWarmInactiveTheme?.(next);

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

        const anchor = window.__bandieraThemeHooks?.captureAnchor() ?? null;
        const startVT = (
          document as Document & { startViewTransition: StartViewTransitionFn }
        ).startViewTransition.bind(document);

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
      const anchor = window.__bandieraThemeHooks?.captureAnchor() ?? null;
      document.documentElement.classList.add("is-theme-switching");
      delete document.documentElement.dataset.vtDir;
      document.documentElement.dataset.theme = next;
      syncThemeToggleState(next);
      window.__bandieraThemeHooks?.restoreAnchor(anchor);
      window.__bandieraThemeHooks?.onThemeCommitted(next);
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
  if (!modal || !input || !clearBtn || !closeBtn || !statusEl || !resultsEl) {
    return;
  }

  createSearchController({
    input,
    clearBtn,
    statusEl,
    resultsEl,
    limit: 12,
    debounceMs: 160,
    syncUrlQuery: false,
    idleMessage: "输入关键词开始检索公开内容。",
    resultHeadingTag: "div",
    resultItemClass: "py-3",
    resultTitleClass: "font-medium text-sm mb-1",
    resultExcerptClass: "text-xs text-[var(--text-muted)] leading-relaxed",
    unavailableMessage: "搜索索引尚未构建或暂不可用，请访问 /search/ 查看详情。",
  });

  let lastTrigger: HTMLElement | null = null;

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
}

function initDelegatedActions(): void {
  document.addEventListener("click", async (ev) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;

    const codeCopyBtn = target.closest<HTMLButtonElement>("[data-copy-code]");
    if (codeCopyBtn) {
      const wrapper = codeCopyBtn.closest(".code-block-wrapper");
      const codeEl =
        wrapper?.querySelector("pre.astro-code code") ||
        wrapper?.querySelector("pre.astro-code");
      const codeText = codeEl?.textContent || "";
      const res = await copyTextWithFallback(codeText);
      codeCopyBtn.textContent = res === "copied" ? "COPIED" : "COPY FAILED";
      window.setTimeout(() => {
        codeCopyBtn.textContent = "COPY";
      }, 1800);
      return;
    }

    const anchorBtn = target.closest<HTMLButtonElement>("[data-copy-anchor]");
    if (anchorBtn) {
      const id = anchorBtn.dataset.copyAnchor;
      if (!id) return;
      const url = `${window.location.origin}${window.location.pathname}#${id}`;
      window.history.replaceState(null, "", `#${id}`);
      const res = await copyTextWithFallback(url);
      anchorBtn.textContent = res === "copied" ? "✓" : "#";
      window.setTimeout(() => {
        anchorBtn.textContent = "#";
      }, 1400);
      return;
    }

    const emailBtn = target.closest<HTMLButtonElement>(".js-copy-email");
    if (emailBtn) {
      const text = emailBtn.dataset.copyText || "";
      if (!text) return;
      const result = await copyTextWithFallback(text);
      const hint = emailBtn
        .closest("div")
        ?.parentElement?.querySelector<HTMLElement>(".js-copy-fallback-hint");
      if (result === "copied") {
        emailBtn.textContent = "COPIED";
        if (hint) {
          hint.classList.add("hidden");
          hint.textContent = "";
        }
        window.setTimeout(() => {
          emailBtn.textContent = "COPY";
        }, 1800);
      } else {
        emailBtn.textContent = "COPY FAILED";
        if (hint) {
          hint.textContent = `剪贴板受限，请手动复制：${text}`;
          hint.classList.remove("hidden");
        }
      }
    }
  });
}

initThemeControls();
initWritingDropdown();
initMobileMenu();
initSearchModal();
initDelegatedActions();
