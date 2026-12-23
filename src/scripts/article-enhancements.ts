import { computeReadingProgress } from "../lib/reading-progress";

function initReadingProgress(): void {
  const fill = document.getElementById("article-reading-progress");
  const articleEl = document.getElementById("article-body");
  if (!fill || !articleEl) return;

  let ticking = false;
  const update = () => {
    ticking = false;
    fill.style.width = `${computeReadingProgress(articleEl).toFixed(1)}%`;
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
}

function initHeadingAnchors(): void {
  const articleEl = document.getElementById("article-body");
  if (!articleEl) return;
  articleEl
    .querySelectorAll<HTMLHeadingElement>("h2[id], h3[id]")
    .forEach((heading) => {
      if (heading.querySelector(".heading-anchor")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "heading-anchor";
      btn.dataset.copyAnchor = heading.id;
      btn.setAttribute("aria-label", `复制章节链接：${heading.textContent?.trim() || heading.id}`);
      btn.textContent = "#";
      heading.appendChild(btn);
    });
}

function initTocScrollSpy(): void {
  const tocAside = document.querySelector<HTMLElement>(".article-toc-aside");
  const articleEl = document.getElementById("article-body");
  if (!tocAside || !articleEl || !("IntersectionObserver" in window)) return;

  const links = Array.from(
    tocAside.querySelectorAll<HTMLAnchorElement>("a[href^='#']"),
  );
  if (links.length === 0) return;

  const linkById = new Map<string, HTMLAnchorElement>();
  for (const link of links) {
    const id = decodeURIComponent(link.getAttribute("href")?.slice(1) || "");
    if (id) linkById.set(id, link);
  }

  const headings = Array.from(
    articleEl.querySelectorAll<HTMLElement>("h2[id], h3[id]"),
  ).filter((h) => linkById.has(h.id));
  if (headings.length === 0) return;

  const setActive = (id: string) => {
    links.forEach((link) => {
      const targetId = decodeURIComponent(
        link.getAttribute("href")?.slice(1) || "",
      );
      const active = targetId === id;
      link.classList.toggle("is-active", active);
      if (active) {
        link.setAttribute("aria-current", "location");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  };

  setActive(headings[0].id);

  const visible = new Set<string>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).id;
        if (entry.isIntersecting) {
          visible.add(id);
        } else {
          visible.delete(id);
        }
      }
      if (visible.size > 0) {
        const firstVisible = headings.find((h) => visible.has(h.id));
        if (firstVisible) setActive(firstVisible.id);
      } else {
        // 回退：选取视口上方最近的标题
        let candidate = headings[0].id;
        for (const h of headings) {
          if (h.getBoundingClientRect().top <= 160) {
            candidate = h.id;
          } else {
            break;
          }
        }
        setActive(candidate);
      }
    },
    { rootMargin: "-90px 0px -65% 0px", threshold: [0, 1] },
  );

  headings.forEach((h) => observer.observe(h));
}

function initScrollableMathAccess(): void {
  const formulas = Array.from(
    document.querySelectorAll<HTMLElement>(".katex-display"),
  );
  if (formulas.length === 0) return;
  const sync = () => {
    for (const el of formulas) {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.setAttribute("tabindex", "0");
        el.setAttribute("role", "region");
        el.setAttribute("aria-label", "可横向滚动的数学公式");
      } else if (el.getAttribute("role") === "region") {
        el.removeAttribute("tabindex");
        el.removeAttribute("role");
        el.removeAttribute("aria-label");
      }
    }
  };
  sync();
  window.addEventListener("resize", sync, { passive: true });
}

initReadingProgress();
initHeadingAnchors();
initTocScrollSpy();
initScrollableMathAccess();
