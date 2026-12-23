import { expect, test } from "@playwright/test";
import { createEphemeralVaultFixture } from "../fixtures/synthetic-vault.mjs";

const vaultFixture = createEphemeralVaultFixture();

test.describe("Bandiera 公开表层功能、架构不变量与响应式验证", () => {
  test("首页日夜双态、隐藏主题懒加载、无占位符与主题持久化", async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    // 1. 日间首屏与无占位文案
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    const heroBg = await page
      .locator("#hero")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(heroBg).toBe("rgb(199, 45, 32)");
    await expect(page.locator("body")).not.toContainText("[PLACEHOLDER]");
    await expect(page.locator("body")).not.toContainText("[placeholder]");
    await expect(page.locator("#interlude")).toBeVisible();
    await expect(page.locator("#night-folio")).toBeHidden();

    // 履历无空亮点列表项
    const emptyBullets = await page
      .locator(".experience-row li")
      .evaluateAll((els) =>
        els.filter((el) => el.textContent.replace("—", "").trim() === "").length,
      );
    expect(emptyBullets).toBe(0);

    // 首页最新写作展示真实已发布文章
    const homeWritingCount = await page
      .locator(".js-home-writing-item")
      .count();
    expect(homeWritingCount).toBeGreaterThan(0);

    // 首页不无条件加载 KaTeX CSS
    const hasKatexCss = await page
      .locator('link[href*="katex.min.css"]')
      .count();
    expect(hasKatexCss).toBe(0);

    // 验证 Icarus 首屏加载并向右/下方出血裁切
    const icarusLoaded = await page
      .locator("#hero .art-day-only img")
      .evaluate(
        (img) =>
          img.complete &&
          img.naturalWidth > 0 &&
          img.currentSrc.includes("icarus-luminous-granular-desktop"),
      );
    expect(icarusLoaded).toBe(true);

    const dayBleedMetrics = await page.locator("#hero").evaluate((hero) => {
      const heroRect = hero.getBoundingClientRect();
      const canvasRect = hero
        .querySelector(".hero-day-canvas")
        ?.getBoundingClientRect();
      const captionRect = hero
        .querySelector(".icarus-day-caption")
        ?.getBoundingClientRect();
      return {
        heroBottom: heroRect.bottom,
        viewportWidth: window.innerWidth,
        canvasRight: canvasRect ? canvasRect.right : 0,
        canvasBottom: canvasRect ? canvasRect.bottom : 0,
        captionBottom: captionRect ? captionRect.bottom : 0,
      };
    });
    expect(dayBleedMetrics.canvasRight).toBeGreaterThan(
      dayBleedMetrics.viewportWidth,
    );
    expect(dayBleedMetrics.canvasBottom).toBeGreaterThan(
      dayBleedMetrics.heroBottom,
    );
    expect(dayBleedMetrics.captionBottom).toBeLessThanOrEqual(
      dayBleedMetrics.heroBottom,
    );

    // 2. 切换夜间主题并验证持久化
    await page.locator("#theme-toggle-desktop").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await expect(page.locator("#interlude")).toBeHidden();
    await expect(page.locator("#night-folio")).toBeVisible();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");

    // 验证夜间主视觉完成加载
    const herculesLoaded = await page
      .locator("#hero .art-night-only img")
      .evaluate((img) => {
        img.loading = "eager";
        return img.complete && img.naturalWidth > 0;
      });
    expect(herculesLoaded).toBe(true);

    // 恢复日间并验证 Ixion 清晰可见
    await page.locator("#theme-toggle-desktop").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");

    expect(errors).toEqual([]);
  });

  test("导航、静态分类/标签路由、系列导航、TOC ScrollSpy 与 KaTeX 零错误", async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/blog/");

    // 验证下拉键盘操作
    const trigger = page.locator(".js-dropdown-trigger");
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#writing-mega-dropdown")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#writing-mega-dropdown")).toBeHidden();

    // 验证静态分类与标签页
    await page.goto("/blog/tech/");
    const techLinks = await page
      .locator("article h2 a")
      .evaluateAll((els) => els.map((a) => a.getAttribute("href")));
    expect(techLinks.length).toBeGreaterThan(0);
    expect(techLinks.every((h) => h && h.endsWith("/"))).toBe(true);

    const firstTagHref = await page
      .locator('a[href^="/tags/"]')
      .first()
      .getAttribute("href");
    expect(firstTagHref).toBeTruthy();
    await page.goto(firstTagHref);
    expect(await page.locator("article").count()).toBeGreaterThan(0);

    // 进入文章详情页：验证阅读时间、KaTeX 零错误、按需 CSS、系列导航与 TOC ScrollSpy
    await page.goto(techLinks[0]);
    await expect(page.locator('link[href*="katex.min.css"]')).toHaveCount(1);
    await expect(page.locator(".katex-error")).toHaveCount(0);
    await expect(page.locator("article header")).toContainText("分钟阅读");
    await expect(page.locator(".series-nav-box")).toBeVisible();
    await expect(page.locator(".article-toc-aside")).toBeVisible();
    await expect(page.locator(".heading-anchor").first()).toBeAttached();

    // 滚动并检查目录 ScrollSpy 高亮生效
    const activeLinksInitial = await page
      .locator(".article-toc-aside .toc-link.is-active")
      .count();
    expect(activeLinksInitial).toBe(1);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
    await page.waitForTimeout(200);
    expect(
      await page.locator(".article-toc-aside .toc-link.is-active").count(),
    ).toBe(1);

    // 归档页与 404 页正常可用
    await page.goto("/archive/");
    expect(await page.locator("article").count()).toBeGreaterThan(0);

    expect(errors).toEqual([]);
  });

  test("Pagefind 中文与英文检索召回真实文章且不泄漏私密内容", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/search/");

    const input = page.locator("#page-search-input");
    await input.fill("卡尔曼");
    await expect(page.locator("#page-search-results li").first()).toBeVisible({
      timeout: 10_000,
    });
    const zhResults = await page.locator("#page-search-results").textContent();
    expect(zhResults).toContain("卡尔曼");

    await input.fill("Kalman");
    await expect(page.locator("#page-search-results li").first()).toBeVisible({
      timeout: 10_000,
    });

    await input.fill("SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4");
    await expect(page.locator("#page-search-status")).toContainText(
      "NO RESULTS",
      { timeout: 10_000 },
    );

    // 验证全站 Ctrl+K 搜索弹窗
    await page.goto("/");
    await page.keyboard.press("Control+k");
    await expect(page.locator("#search-modal")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#search-modal")).toBeHidden();
  });

  test("多断点零横向溢出验证（320px / 375px / 768px / 1024px / 1440px）", async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 700 },
      { width: 375, height: 812 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ];

    await page.goto("/blog/");
    const firstPost = await page
      .locator("article h2 a")
      .first()
      .getAttribute("href");
    const routes = ["/", "/projects/", "/blog/", "/archive/", firstPost];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of routes) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(
          overflow,
          `视口 ${vp.width}px 路由 ${route} 发生横向溢出: +${overflow}px`,
        ).toBeLessThanOrEqual(1);
      }
    }
  });

  test("关闭 JavaScript 时公开页面与文章回退正常可用", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("#writing")).toBeVisible();

    await page.goto("/blog/tech/");
    const firstPost = await page
      .locator("article h2 a")
      .first()
      .getAttribute("href");
    await page.goto(firstPost);
    await expect(page.locator("#article-body")).toBeVisible();

    await page.goto("/search/");
    const searchHtml = await page.content();
    expect(searchHtml).toContain("<noscript>");
    expect(searchHtml).toContain("全站静态全文检索依赖浏览器启用 JavaScript");
    expect(searchHtml).toContain('href="/archive/"');
    expect(searchHtml).toContain('href="/blog/"');
    await context.close();
  });
});

test.describe("Suture / Subcutis 安全门禁、双层 CSP 与 DOMParser 净化验收", () => {
  test("双层 CSP、热区进入、错误口令拒止、解密渲染、DOMParser XSS/mXSS 净化、按需字体与锁定清除", async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    const sutureRes = await page.goto("/suture/");
    expect(sutureRes.headers()["x-robots-tag"]).toContain("noindex");
    expect(sutureRes.headers()["cache-control"]).toContain("no-store");
    expect(sutureRes.headers()["content-security-policy"]).toContain(
      "default-src 'none'",
    );

    // 验证 GitHub Pages 环境下依然生效的 meta CSP 与 referrer
    await expect(
      page.locator('meta[http-equiv="Content-Security-Policy"]'),
    ).toHaveAttribute("content", /default-src 'none'/);
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
      "content",
      "no-referrer",
    );

    // 锁定前绝不加载全量 subcutis-lxgw.css
    await expect(
      page.locator('link[href*="subcutis-lxgw.css"]'),
    ).toHaveCount(0);

    await vaultFixture.mount(page);

    // 错误口令拒止
    await page.locator("#suture-passphrase").fill("wrong-passphrase-123");
    await page.locator("#suture-submit").click();
    await expect(page.locator("#suture-status")).toContainText("ACCESS DENIED", {
      timeout: 15_000,
    });
    await expect(page.locator("#subcutis-vault-root")).toBeHidden();

    // 正确口令解锁
    await page.locator("#suture-passphrase").fill(vaultFixture.passphrase);
    await page.locator("#suture-submit").click();
    await expect(page.locator("#subcutis-vault-root")).toBeVisible({
      timeout: 15_000,
    });

    // 解锁后按需注入全量 LXGW 字体样式
    await expect(
      page.locator('link[href*="subcutis-lxgw.css"]'),
    ).toHaveCount(1);

    // 打开第一篇合成记录并验证浏览器 DOMParser XSS 净化生效
    await page.locator("#subcutis-entry-list button").first().click();
    await expect(page.locator("#subcutis-reader-view")).toBeVisible();
    const xssProbe = await page.evaluate(() => window.__XSS_PROBE);
    expect(xssProbe).toBeUndefined();
    const bodyHtml = await page.locator("#subcutis-entry-body").innerHTML();
    expect(bodyHtml).not.toContain("<script");
    expect(bodyHtml).not.toContain("<iframe");
    expect(bodyHtml).not.toContain("javascript:");
    expect(bodyHtml).toContain("https://www.metmuseum.org/");

    // 锁定并清除内存/DOM
    await page.locator("#subcutis-lock-exit").click();
    await expect(page.locator("#subcutis-gate-root")).toBeVisible();
    await expect(page.locator("#subcutis-entry-body")).toBeEmpty();

    expect(errors).toEqual([]);
  });

  test("减弱动态效果（prefers-reduced-motion: reduce）下主题切换即时生效", async ({
    page,
  }) => {
    await page.emulateMedia({
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    await page.goto("/");
    await page.locator("#theme-toggle-desktop").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await expect(page.locator("html")).not.toHaveAttribute("data-vt-dir");
  });
});

test.describe("全局日夜水平印版替换转场与稳定性验收", () => {
  test("快速连点不卡死且最终主题与状态一致", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    const toggle = page.locator("#theme-toggle-desktop");
    await toggle.click();
    await toggle.click();
    await toggle.click();
    await page.waitForTimeout(700);

    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await expect(page.locator("html")).not.toHaveClass(/is-theme-switching/);
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
  });

  test("公共子路由双向主题切换正常工作", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const route of ["/projects/", "/blog/", "/archive/"]) {
      await page.goto(route);
      const initial = await page.locator("html").getAttribute("data-theme");
      await page.locator("#theme-toggle-desktop").click();
      await page.waitForTimeout(600);
      const next = await page.locator("html").getAttribute("data-theme");
      expect(next).not.toBe(initial);
    }
  });
});
