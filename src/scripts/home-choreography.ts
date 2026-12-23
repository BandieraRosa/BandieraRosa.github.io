import {
  isImageDecodedReady,
  trackImageDecode,
  type CapturedAnchor,
  type ThemeMode,
} from "./core-shell";

const PAIRED_ANCHOR: Record<string, string> = {
  interlude: "night-folio",
  "night-folio": "interlude",
};

function getNavHeight(): number {
  const header = document.querySelector<HTMLElement>(".site-header");
  return header ? header.getBoundingClientRect().height : 72;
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

function warmHeroThemeImage(theme: ThemeMode): void {
  document
    .querySelectorAll<HTMLImageElement>(`#hero .art-${theme}-only img`)
    .forEach((img) => {
      if (img.loading === "lazy") {
        img.loading = "eager";
      }
      trackImageDecode(img);
    });
}

function isExtraResourcesReady(
  currentTheme: ThemeMode,
  nextTheme: ThemeMode,
): boolean {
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
    ) {
      return false;
    }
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
  return true;
}

function initCriticalImageDecodeTracking(): void {
  const activeTheme: ThemeMode =
    document.documentElement.dataset.theme === "night" ? "night" : "day";
  const inactiveTheme: ThemeMode = activeTheme === "night" ? "day" : "night";

  // 首屏仅立即解码当前激活主题主图，避免隐藏主题大图抢占 LCP 带宽
  warmHeroThemeImage(activeTheme);

  // 空闲时再静默预热对侧主题主图，保障日夜印版转场就绪
  const idleWarm = () => warmHeroThemeImage(inactiveTheme);
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(idleWarm, { timeout: 1800 });
  } else {
    window.setTimeout(idleWarm, 1200);
  }

  const mainImgs = Array.from(
    document.querySelectorAll<HTMLImageElement>("main img"),
  );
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
        if (document.documentElement.classList.contains("is-theme-switching")) {
          return;
        }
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

function initHiddenHotspots(): void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document
    .querySelectorAll<HTMLAnchorElement>(".js-hidden-hotspot")
    .forEach((link) => {
      link.addEventListener("click", (ev) => {
        if (reduced || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) {
          return;
        }
        ev.preventDefault();
        const stage = link.closest("[data-art-stage]") as HTMLElement | null;
        if (stage) {
          stage.classList.add("is-hotspot-shearing");
        }
        window.setTimeout(() => {
          window.location.assign(link.href);
        }, 180);
      });
    });
}

window.__bandieraThemeHooks = {
  captureAnchor: captureAnchorBeforeToggle,
  restoreAnchor: restoreAnchorAfterToggle,
  onThemeCommitted: () => syncHomeHeroVisibleImmediate(),
  isExtraResourcesReady,
  onWarmInactiveTheme: warmHeroThemeImage,
};

initCriticalImageDecodeTracking();
initHomeHeroHeaderObserver();
initMagneticVisuals();
initHiddenHotspots();
