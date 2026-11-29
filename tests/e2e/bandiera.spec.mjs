import { expect, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { createEphemeralVaultFixture } from "../fixtures/synthetic-vault.mjs";

const vaultFixture = createEphemeralVaultFixture();
const SCREENSHOT_DIR =
  "/home/bandiera/.gemini/antigravity/brain/afcfb16a-1307-40dd-be5c-2cb49376e338/scratch";

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe("Bandiera 公开表层功能、视觉与响应式验证", () => {
  test("首页日夜双态、艺术版画、终端卡位置与主题持久化无 FOUC", async ({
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

    // 1. 日间首屏检验
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    const heroBg = await page
      .locator("#hero")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(heroBg).toBe("rgb(199, 45, 32)"); // #C72D20

    // 日间 Hero 不含终端卡，Night Folio 隐藏，Ixion 页幅与 Experience whoami 可见
    await expect(page.locator(".hero-terminal-card")).toHaveCount(0);
    await expect(page.locator(".experience-whoami-card")).toBeVisible();
    await expect(page.locator("#interlude")).toBeVisible();
    await expect(page.locator("#night-folio")).toBeHidden();

    // 确认日间两幅铜版画均完成真实加载
    const icarusLoaded = await page
      .locator("#hero .art-day-only img")
      .evaluate((img) => img.complete && img.naturalWidth > 0);
    expect(icarusLoaded).toBe(true);

    // 验证日间 Icarus 脱离独立栏盒，向右/下方延伸裁切，首屏仅保留 ICARUS / 1588，且次级 CTA 为简洁文本链接
    await expect(page.locator('[data-art-stage="icarus"]')).toHaveAttribute(
      "data-icarus-proof",
      "luminous-granular",
    );
    await expect(page.locator("[data-proof-switch]")).toHaveCount(0);
    await expect(
      page.locator('[data-art-stage="icarus"] figcaption'),
    ).toHaveText("ICARUS / 1588");
    await expect(page.locator("#hero .hero-secondary-link")).toHaveCSS(
      "border-top-width",
      "0px",
    );

    const luminousLoaded = await page
      .locator("#hero .art-day-only img")
      .evaluate(
        (img) =>
          img.complete &&
          img.naturalWidth > 0 &&
          img.currentSrc.includes("icarus-luminous-granular-desktop"),
      );
    expect(luminousLoaded).toBe(true);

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
    await expect(page.locator("#contact")).toContainText("53.601.338(4)");

    await page.locator("#projects").scrollIntoViewIfNeeded();
    const projectEvidenceLoaded = await page
      .locator("#projects .case-study-media img")
      .evaluateAll(
        (imgs) =>
          imgs.length === 2 &&
          imgs.every((img) => img.complete && img.naturalWidth > 0),
      );
    expect(projectEvidenceLoaded).toBe(true);
    await expect(page.locator("#projects .case-study").first()).toHaveCSS(
      "border-left-width",
      "0px",
    );
    await page.locator("#projects").screenshot({
      path: path.join(SCREENSHOT_DIR, "home-projects-desktop.png"),
    });

    await page.locator("#writing").scrollIntoViewIfNeeded();
    const writingCoverLoaded = await page
      .locator("#home-writing-featured img")
      .evaluateAll(
        (imgs) =>
          imgs.length === 2 &&
          imgs.every((img) => img.complete && img.naturalWidth > 0),
      );
    expect(writingCoverLoaded).toBe(true);
    expect(await page.locator("#home-writing-list .writing-row").count()).toBe(
      3,
    );
    await page.locator("#writing").screenshot({
      path: path.join(SCREENSHOT_DIR, "home-writing-desktop.png"),
    });

    await page.locator("#interlude").scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const ixionMetrics = await page
      .locator("#interlude img")
      .evaluate((img) => ({
        loaded: img.complete && img.naturalWidth > 0,
        width: img.getBoundingClientRect().width,
        parentBorderWidth: getComputedStyle(img.parentElement).borderTopWidth,
      }));
    expect(ixionMetrics.loaded).toBe(true);
    expect(ixionMetrics.parentBorderWidth).toBe("0px");
    expect(ixionMetrics.width).toBeGreaterThanOrEqual(680);
    await page.locator("#interlude").screenshot({
      path: path.join(SCREENSHOT_DIR, "home-ixion-desktop.png"),
    });

    await page.locator("#contact").scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const colophonMetrics = await page
      .locator(".footer-wordmark-wrap")
      .evaluate((wrap) => {
        const line = wrap.querySelector(".footer-colophon-wordmark-line");
        return {
          wrapWidth: wrap.getBoundingClientRect().width,
          lineWidth: line ? line.getBoundingClientRect().width : 0,
        };
      });
    expect(colophonMetrics.lineWidth).toBeGreaterThanOrEqual(
      colophonMetrics.wrapWidth * 0.85,
    );
    await page.locator("#contact").screenshot({
      path: path.join(SCREENSHOT_DIR, "home-footer-desktop.png"),
    });

    // 确认隐藏热区尺寸 >= 44x44
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    const hsBox = await page
      .locator("#hero .art-day-only .js-hidden-hotspot")
      .boundingBox();
    expect(hsBox).not.toBeNull();
    expect(hsBox.width).toBeGreaterThanOrEqual(44);
    expect(hsBox.height).toBeGreaterThanOrEqual(44);

    // 截图保留日间首屏与整页审核
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "home-day-desktop.png"),
    });
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "full-day-home.png"),
      fullPage: true,
    });

    // 2. 滚动完全离开 Hero 后顶栏应切回纸面色
    await page.locator("#experience").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const headerBgAfterScroll = await page
      .locator(".site-header")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(headerBgAfterScroll).toBe("rgb(249, 245, 237)"); // #F9F5ED

    // 3. 切换夜间主题：独立非对称夜间标题、终端退出 Hero 归位 Experience、Hercules 无边框融合、Night Folio 显示
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.locator("#theme-toggle-desktop").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await expect(page.locator("#hero-title .hero-title-night")).toBeVisible();
    await expect(page.locator("#hero-title .hero-title-day")).toBeHidden();
    await expect(page.locator("#hero-title")).toContainText("Worn too");
    await expect(page.locator("#hero-title")).toContainText("the skin.");
    await expect(page.locator(".hero-terminal-card")).toHaveCount(0);
    await expect(page.locator(".experience-whoami-card")).toBeVisible();
    await expect(page.locator("#interlude")).toBeHidden();
    await expect(page.locator("#night-folio")).toBeVisible();

    const nessusLoaded = await page
      .locator("#hero .art-night-only img")
      .evaluate(async (img) => {
        if (typeof img.decode === "function") {
          try {
            await img.decode();
          } catch {
            // 忽略部分环境下非阻塞解码异常，下方 complete/naturalWidth 会捕获真实失败
          }
        }
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        return (
          img.complete &&
          img.naturalWidth > 0 &&
          img.currentSrc.includes("hercules-night")
        );
      });
    expect(nessusLoaded).toBe(true);

    const nightArtMetrics = await page
      .locator("#hero .hero-art-col")
      .evaluate((col) => {
        const fig = col.querySelector('[data-art-stage="nessus"]');
        return {
          borderLeftWidth: getComputedStyle(col).borderLeftWidth,
          figureHeight: fig ? fig.getBoundingClientRect().height : 0,
        };
      });
    expect(nightArtMetrics.borderLeftWidth).toBe("0px");
    expect(nightArtMetrics.figureHeight).toBeGreaterThanOrEqual(680);

    await page.waitForFunction(
      () => !document.documentElement.classList.contains("is-theme-switching"),
    );
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "home-night-desktop.png"),
    });

    await page
      .locator("#night-folio")
      .evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(250);
    await expect(page.locator("#night-folio-heading")).toContainText(
      "Toward infinity.",
    );
    const redonInfinityMetrics = await page
      .locator("#night-folio img")
      .evaluate(async (img) => {
        if (typeof img.decode === "function") {
          try {
            await img.decode();
          } catch {
            // ignore
          }
        }
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        return {
          loaded:
            img.complete &&
            img.naturalWidth > 0 &&
            img.currentSrc.includes("redon-infinity-lunar"),
          height: img.getBoundingClientRect().height,
          borderTopWidth: getComputedStyle(img.parentElement).borderTopWidth,
        };
      });
    expect(redonInfinityMetrics.loaded).toBe(true);
    expect(redonInfinityMetrics.height).toBeGreaterThanOrEqual(680);
    expect(redonInfinityMetrics.borderTopWidth).toBe("0px");
    await page.locator("#night-folio").screenshot({
      path: path.join(SCREENSHOT_DIR, "night-folio-desktop.png"),
    });

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "full-night-home.png"),
      fullPage: true,
    });

    // 刷新页面后应保持夜间主题
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");

    // 4. 页脚一键复制邮箱交互
    const copyBtn = page.locator(".js-copy-email");
    await copyBtn.click();
    await expect(copyBtn).toHaveText(/COPIED|COPY FAILED/);

    expect(errors).toEqual([]);
  });

  test("导航下拉键盘操作、博客筛选、文章排版与代码块复制", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    // 键盘打开 WRITING 下拉并以 Escape 关闭焦点回到触发点
    const dropdownTrigger = page.locator(".js-dropdown-trigger");
    await dropdownTrigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#writing-mega-dropdown")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#writing-mega-dropdown")).toBeHidden();
    await expect(dropdownTrigger).toBeFocused();

    // 博客页分类与标签筛选
    await page.goto("/blog");
    const initialCountText = await page
      .locator("#blog-result-count")
      .innerText();
    const totalMatch = initialCountText.match(/(\d+)\s+ENTRIES/i);
    expect(totalMatch).not.toBeNull();
    const totalEntries = Number(totalMatch?.[1] ?? 0);
    expect(totalEntries).toBeGreaterThanOrEqual(5);
    await page.getByRole("button", { name: "ESSAY", exact: true }).click();
    await expect(page.locator("#blog-result-count")).toContainText("2 ENTRIES");
    await page.getByRole("button", { name: "ALL", exact: true }).click();
    await expect(page.locator("#blog-result-count")).toContainText(
      `${totalEntries} ENTRIES`,
    );

    // 文章页 KaTeX（样式版本对齐与隐藏自动行号）+ Shiki + TOC + 复制按钮
    await page.goto("/blog/placeholder-kv-cache-notes");
    await expect(page.locator(".katex-display")).toBeVisible();
    const katexStyleCheck = await page.evaluate(() => {
      const strut = document.querySelector(".katex .strut");
      const base = document.querySelector(".katex .base");
      const probe = document.createElement("span");
      probe.className = "katex-display";
      probe.innerHTML =
        '<span class="katex"><span class="katex-html">' +
        '<span class="tag auto-only"><span class="eqn-num"></span></span>' +
        '<span class="tag with-explicit"><span class="vlist-t vlist-t2"><span class="mord text">(*)</span></span></span>' +
        "</span></span>";
      document.getElementById("article-body")?.appendChild(probe);
      const autoTag = probe.querySelector(".tag.auto-only");
      const explicitTag = probe.querySelector(".tag.with-explicit");
      const vlistT2 = explicitTag?.querySelector(".vlist-t2");
      const eqn = autoTag?.querySelector(".eqn-num");
      const result = {
        strutDisplay: strut ? getComputedStyle(strut).display : "",
        baseDisplay: base ? getComputedStyle(base).display : "",
        autoTagDisplay: autoTag ? getComputedStyle(autoTag).display : "",
        eqnDisplay: eqn ? getComputedStyle(eqn).display : "",
        eqnContent: eqn ? getComputedStyle(eqn, "::before").content : "",
        explicitTagDisplay: explicitTag
          ? getComputedStyle(explicitTag).display
          : "",
        vlistMarginRight: vlistT2 ? getComputedStyle(vlistT2).marginRight : "",
      };
      probe.remove();
      return result;
    });
    expect(katexStyleCheck).toEqual({
      strutDisplay: "inline-block",
      baseDisplay: "inline-block",
      autoTagDisplay: "none",
      eqnDisplay: "none",
      eqnContent: "none",
      explicitTagDisplay: "block",
      vlistMarginRight: "0px",
    });
    await expect(page.locator(".code-block-header")).toBeVisible();
    await expect(page.locator(".article-toc-aside")).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "article-day-desktop.png"),
    });

    // 私有项目隐藏空仓库/演示按钮
    await page.goto("/projects/placeholder-voxel-mapping");
    await expect(page.getByRole("link", { name: /REPOSITORY/i })).toHaveCount(
      0,
    );
    await expect(page.getByRole("link", { name: /LIVE DEMO/i })).toHaveCount(0);
  });

  test("Pagefind 中文词组、单字、英文术语、中英混合检索与防泄漏", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/search");

    const input = page.locator("#page-search-input");
    const status = page.locator("#page-search-status");

    // 1. 中文词组
    await input.fill("量化");
    await expect(status).toContainText("找到");
    await expect(page.locator("#page-search-results")).toContainText(
      "KV Cache",
    );

    // 2. 中文单字（含单独字与词首匹配）
    await input.fill("光");
    await expect(status).toContainText("找到");
    await expect(page.locator("#page-search-results")).toContainText(
      "正午之后",
    );

    // 3. 中英混合、英文技术名词与代码符号
    await input.fill("KV Cache");
    await expect(page.locator("#page-search-results")).toContainText(
      "KV Cache",
    );

    await input.fill("dequant_int4_val");
    await expect(page.locator("#page-search-results")).toContainText(
      "KV Cache",
    );

    // 4. 探针绝对不能被检索到（精确短语与草稿探针）
    await input.fill('"SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4"');
    await expect(status).toContainText("NO RESULTS");

    await input.fill('"DRAFT_TECH_LEAK_PROBE_STRING"');
    await expect(status).toContainText("NO RESULTS");

    // 5. 全局 Cmd/Ctrl+K 弹窗打开与焦点回退
    await page.goto("/");
    const searchNavLink = page.locator(".nav-desktop .js-open-search");
    await searchNavLink.focus();
    await page.keyboard.press("Control+k");
    await expect(page.locator("#search-modal")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#search-modal")).toBeHidden();
    await expect(searchNavLink).toBeFocused();
  });

  test("多断点零横向溢出验证（320px / 375px / 768px / 1024px / 1440px）", async ({
    page,
  }) => {
    const widths = [320, 375, 768, 1024, 1440];
    const routes = [
      "/",
      "/blog/placeholder-kv-cache-notes",
      "/projects",
      "/suture",
    ];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      for (const route of routes) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `${route} 在 ${width}px 宽度发生整页横向溢出`).toBe(
          false,
        );
      }
    }

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "home-day-mobile-375.png"),
    });
    await page.locator("#theme-toggle-mobile").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await page.waitForFunction(
      () => !document.documentElement.classList.contains("is-theme-switching"),
    );
    const nightMobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(nightMobileOverflow).toBe(false);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "home-night-mobile-375.png"),
    });
  });

  test("关闭 JavaScript 时公开页面、文章与搜索页回退正常可用", async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();

    await page.goto("/");
    await expect(page.locator("#hero-title")).toContainText("Noon");
    await expect(page.locator(".js-hidden-hotspot").first()).toHaveAttribute(
      "href",
      "/suture",
    );

    await page.goto("/blog/placeholder-noon-essay");
    await expect(page.locator("article")).toContainText("铜版画的排线");

    await page.goto("/search");
    await expect(page.locator("#page-search-form")).toBeVisible();
    const searchNoJsHtml = await page.content();
    expect(searchNoJsHtml).toContain(
      "全站静态全文检索依赖浏览器启用 JavaScript",
    );

    await ctx.close();
  });
});

test.describe("Suture / Subcutis 安全门禁、严格 CSP 与状态机验收", () => {
  test("严格 CSP、热区进入、错误口令拒止、解密渲染、XSS 净化、后台遮挡与锁定清除", async ({
    page,
  }) => {
    const cspViolations = [];
    const externalRequests = [];
    const pageErrors = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        cspViolations.push(msg.text());
      }
    });
    page.on("request", (req) => {
      const url = req.url();
      if (
        !url.startsWith("http://127.0.0.1:4329/") &&
        !url.startsWith("data:")
      ) {
        externalRequests.push(url);
      }
    });

    await vaultFixture.mount(page);
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto("/");

    // 1. 点击 Hero 隐藏热区进入 /suture
    await page.locator("#hero .art-day-only .js-hidden-hotspot").click();
    await page.waitForURL("**/suture");

    // 验证响应头携带严格 CSP 与 noindex / no-store
    const res = await page.request.get("/suture");
    expect(res.headers()["x-robots-tag"]).toContain("noindex");
    expect(res.headers()["cache-control"]).toContain("no-store");
    expect(res.headers()["content-security-policy"]).toContain(
      "script-src 'self'",
    );
    expect(res.headers()["content-security-policy"]).not.toContain(
      "unsafe-inline",
    );

    // 未解锁时 DOM 不包含私密篇目或探针
    const lockedHtml = await page.content();
    expect(lockedHtml).not.toContain("SYNTHETIC TEST ENTRY I");
    expect(lockedHtml).not.toContain("SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4");

    // 2. 门禁初屏与错误口令显示通用拒止状态且清空输入
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "suture-gate-desktop.png"),
    });
    const input = page.locator("#suture-passphrase");
    await input.fill("wrong-passphrase-123");
    await page.locator("#suture-submit").click();
    await expect(page.locator("#suture-status")).toContainText("ACCESS DENIED");
    await expect(input).toHaveValue("");

    // 3. 正确口令解密并 history.replaceState 切换为 /subcutis
    await input.fill(vaultFixture.passphrase);
    await page.locator("#suture-submit").click();
    await expect(page.locator("#subcutis-vault-root")).toBeVisible({
      timeout: 15_000,
    });
    expect(new URL(page.url()).pathname).toBe("/subcutis");

    // 验证不持久化至 localStorage / sessionStorage / cookies
    const storageCheck = await page.evaluate(() => ({
      ls: JSON.stringify(localStorage),
      ss: JSON.stringify(sessionStorage),
      cookies: document.cookie,
      xssProbe: window.__XSS_PROBE || false,
    }));
    expect(storageCheck.ls).not.toContain(vaultFixture.passphrase);
    expect(storageCheck.ss).not.toContain(vaultFixture.passphrase);
    expect(storageCheck.cookies).toBe("");
    expect(storageCheck.xssProbe).toBe(false);

    // 验证 Redon 静态 Spectral Print 独立扉页主视觉（无动态抖动 Canvas）与 What remains beneath.
    await expect(page.locator("#subcutis-dither-canvas")).toHaveCount(0);
    await expect(page.locator("#subcutis-index-view")).toContainText(
      "What remains beneath.",
    );
    const aflameLoaded = await page
      .locator("#subcutis-aflame-plate")
      .evaluate(async (img) => {
        if (typeof img.decode === "function") {
          try {
            await img.decode();
          } catch {
            // ignore
          }
        }
        return (
          img.complete &&
          img.naturalWidth > 0 &&
          img.currentSrc.includes("subcutis-aflame")
        );
      });
    expect(aflameLoaded).toBe(true);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "subcutis-index-desktop.png"),
    });

    await page
      .getByRole("button", { name: /SYNTHETIC TEST ENTRY I\s*—/ })
      .click();
    await expect(page.locator("#subcutis-reader-view")).toBeVisible();
    await expect(page.locator("#subcutis-aflame-plate")).toBeHidden();
    await expect(page.locator("#subcutis-entry-title")).not.toHaveClass(
      /subcutis-title-enter/,
    );
    await expect(page.locator("#subcutis-entry-body")).toContainText(
      "SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4",
    );
    // 验证危险标签与脚本未写入 DOM
    await expect(page.locator("#subcutis-entry-body script")).toHaveCount(0);
    await expect(page.locator("#subcutis-entry-body iframe")).toHaveCount(0);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "subcutis-reader-desktop.png"),
    });

    // 4. 模拟页面隐藏切后台触发遮挡层
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.locator("#subcutis-veil")).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => false,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.locator("#subcutis-veil-resume").click();
    await expect(page.locator("#subcutis-veil")).toBeHidden();

    // 5. 点击 LOCK & EXIT 清除内存明文与 DOM 并恢复门禁
    await page.locator("#subcutis-lock-exit").click();
    await expect(page.locator("#subcutis-gate-root")).toBeVisible();
    await expect(page.locator("#subcutis-vault-root")).toBeHidden();
    await expect(page.locator("#subcutis-entry-body")).toHaveText("");

    // 6. 直接刷新 /subcutis 必须重新处于锁定门禁状态
    await page.reload();
    await expect(page.locator("#subcutis-gate-root")).toBeVisible();

    expect(externalRequests).toEqual([]);
    expect(cspViolations).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("减弱动态效果（prefers-reduced-motion: reduce）无强制转场延时", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const transitionDuration = await page
      .locator(".project-card")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(parseFloat(transitionDuration)).toBeLessThanOrEqual(0.01);
  });
});

test.describe("全局日夜水平印版替换转场规范验收", () => {
  test("公共页面全路由双向印版转场、方向边界、桌面与移动端一致及状态焦点无误", async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    const installVtSpy = async () => {
      await page.evaluate(() => {
        window.__vtRecords = [];
        if (window.__vtHooked) return;
        window.__vtHooked = true;
        const orig = document.startViewTransition.bind(document);
        document.startViewTransition = function (arg) {
          const types = Array.isArray(arg?.types) ? [...arg.types] : [];
          const vt = orig(arg);
          vt.ready.then(() => {
            const anims = document.getAnimations();
            const newAnim = anims.find(
              (a) => a.effect?.pseudoElement === "::view-transition-new(root)",
            );
            const oldAnim = anims.find(
              (a) => a.effect?.pseudoElement === "::view-transition-old(root)",
            );
            const timing = newAnim?.effect?.getComputedTiming();
            const newStyle = getComputedStyle(
              document.documentElement,
              "::view-transition-new(root)",
            );
            window.__vtRecords.push({
              types,
              newName: newAnim ? newAnim.animationName : null,
              hasOldAnim: Boolean(oldAnim),
              duration: timing?.duration ?? null,
              timingFn: newStyle.animationTimingFunction,
              mixBlendMode: newStyle.mixBlendMode,
            });
          });
          return vt;
        };
      });
    };

    const routes = [
      "/",
      "/projects",
      "/projects/placeholder-replay-runtime",
      "/blog",
      "/blog/placeholder-kv-cache-notes",
      "/archive",
      "/search",
      "/404",
    ];

    for (const vp of [
      {
        label: "desktop",
        width: 1280,
        height: 800,
        toggleSel: "#theme-toggle-desktop",
      },
      {
        label: "mobile",
        width: 375,
        height: 812,
        toggleSel: "#theme-toggle-mobile",
      },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ colorScheme: "light" });

      for (const route of routes) {
        await page.goto(route);
        await page.evaluate(() => localStorage.removeItem("bandiera-theme"));
        await page.reload();
        await page.waitForLoadState("networkidle");
        await installVtSpy();

        const toggle = page.locator(vp.toggleSel);
        await toggle.focus();

        // Day -> Night (右向左)
        await toggle.click();
        await expect(page.locator("html")).toHaveAttribute(
          "data-theme",
          "night",
        );
        await page.waitForFunction(
          () =>
            !document.documentElement.classList.contains("is-theme-switching"),
        );

        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveAttribute("aria-pressed", "true");
        const lsNight = await page.evaluate(() =>
          localStorage.getItem("bandiera-theme"),
        );
        expect(lsNight).toBe("night");
        const overflowNight = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflowNight, `${vp.label} ${route} Night 溢出`).toBe(false);

        // Night -> Day (左向右)
        await toggle.click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
        await page.waitForFunction(
          () =>
            !document.documentElement.classList.contains("is-theme-switching"),
        );

        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveAttribute("aria-pressed", "false");
        const lsDay = await page.evaluate(() =>
          localStorage.getItem("bandiera-theme"),
        );
        expect(lsDay).toBe("day");
        const overflowDay = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflowDay, `${vp.label} ${route} Day 溢出`).toBe(false);

        const records = await page.evaluate(() => window.__vtRecords);
        expect(
          records.length,
          `${vp.label} ${route} 应触发双向 2 次同文档 View Transition`,
        ).toBe(2);

        const [toNight, toDay] = records;
        expect(toNight.types).toEqual(["theme-to-night"]);
        expect(toNight.newName).toMatch(/^vt-plate-wipe-left(-grained)?$/);
        expect(toNight.hasOldAnim).toBe(false);
        expect(toNight.duration).toBe(480);
        expect(toNight.timingFn).toBe("cubic-bezier(0.33, 1, 0.68, 1)");
        expect(toNight.mixBlendMode).toBe("normal");

        expect(toDay.types).toEqual(["theme-to-day"]);
        expect(toDay.newName).toMatch(/^vt-plate-wipe-right(-grained)?$/);
        expect(toDay.hasOldAnim).toBe(false);
        expect(toDay.duration).toBe(480);
        expect(toDay.timingFn).toBe("cubic-bezier(0.33, 1, 0.68, 1)");
        expect(toDay.mixBlendMode).toBe("normal");
      }
    }

    // 校验显影方向性：t=60ms (~33% 进度) 时，Day->Night 边界应位于画幅右侧 (>720px)，Night->Day 边界应位于画幅左侧 (<560px)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/archive");
    await page.waitForLoadState("networkidle");

    await page.evaluate(() => {
      window.__pauseMid = 60;
      const orig = document.startViewTransition.bind(document);
      document.startViewTransition = function (arg) {
        const vt = orig(arg);
        vt.ready.then(() => {
          const anim = document
            .getAnimations()
            .find(
              (a) => a.effect?.pseudoElement === "::view-transition-new(root)",
            );
          if (anim && window.__pauseMid !== undefined) {
            anim.pause();
            anim.currentTime = window.__pauseMid;
          }
        });
        return vt;
      };
    });

    await page.locator("#theme-toggle-desktop").click();
    await page.waitForTimeout(180);
    const pngToNight = await page.screenshot();

    await page.evaluate(() => {
      for (const a of document.getAnimations()) {
        if (a.effect?.pseudoElement?.startsWith("::view-transition"))
          a.finish();
      }
    });
    await page.waitForTimeout(80);

    await page.locator("#theme-toggle-desktop").click();
    await page.waitForTimeout(180);
    const pngToDay = await page.screenshot();

    const { default: sharp } = await import("sharp");
    const inspectEdge = async (buf) => {
      const { data, info } = await sharp(buf)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      const y = 36; // 导航栏纯色区域
      const px = (x) => {
        const i = (y * info.width + x) * 4;
        return [data[i], data[i + 1], data[i + 2]];
      };
      // 在 y=95 非字区域（纯纸面 #F9F5ED ~249 到 纯夜底 #0D0C0B ~13）精确测量显影边界中心与过渡列宽
      const yBand = 95;
      const mixXs = [];
      for (let x = 150; x < 1130; x++) {
        const r = data[(yBand * info.width + x) * 4];
        if (r > 30 && r < 235) mixXs.push(x);
      }
      const seamX = mixXs.length
        ? mixXs.reduce((a, b) => a + b, 0) / mixXs.length
        : -1;
      return {
        leftEdgeR: px(20)[0],
        rightEdgeR: px(info.width - 20)[0],
        mixCols: mixXs.length,
        seamX,
      };
    };

    const nightEdge = await inspectEdge(pngToNight);
    const dayEdge = await inspectEdge(pngToDay);
    // Day->Night: 从右向左扫过，60ms 时右侧已变夜、左侧仍为昼、边界位于右半区 (> 720px)
    expect(nightEdge.leftEdgeR).toBeGreaterThan(230);
    expect(nightEdge.rightEdgeR).toBeLessThan(30);
    expect(nightEdge.seamX).toBeGreaterThan(720);
    expect(nightEdge.mixCols).toBeGreaterThanOrEqual(4);
    expect(nightEdge.mixCols).toBeLessThanOrEqual(12);

    // Night->Day: 从左向右扫过，60ms 时左侧已变昼、右侧仍为夜、边界位于左半区 (< 560px)
    expect(dayEdge.leftEdgeR).toBeGreaterThan(230);
    expect(dayEdge.rightEdgeR).toBeLessThan(30);
    expect(dayEdge.seamX).toBeLessThan(560);
    expect(dayEdge.mixCols).toBeGreaterThanOrEqual(4);
    expect(dayEdge.mixCols).toBeLessThanOrEqual(12);

    expect(errors).toEqual([]);
  });

  test("日夜 Folio 对应滚动锚点与正文排版度量 / 阅读位置稳定", async ({
    page,
  }) => {
    for (const vp of [
      { width: 1280, height: 800, toggleSel: "#theme-toggle-desktop" },
      { width: 375, height: 812, toggleSel: "#theme-toggle-mobile" },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ colorScheme: "light" });
      await page.goto("/");
      await page.waitForLoadState("networkidle");

      // 滚动至 Day Folio (#interlude)，预热并校准视觉位置
      await page
        .locator("#interlude")
        .evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.waitForFunction(() => {
        const img = document.querySelector("#night-folio img");
        return Boolean(img && img.complete && img.naturalWidth > 0);
      });
      await page.locator("#night-folio img").evaluate(async (img) => {
        if (typeof img.decode === "function") {
          try {
            await img.decode();
          } catch {
            // ignore
          }
        }
        await new Promise((r) => setTimeout(r, 20));
      });
      const interludeTopBefore = await page
        .locator("#interlude")
        .evaluate((el) => el.getBoundingClientRect().top);

      // Day -> Night：Night Folio (#night-folio) 与原 Day Folio 建立对应锚点，垂直起点保持一致
      await page.locator(vp.toggleSel).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
      await page.waitForFunction(
        () =>
          !document.documentElement.classList.contains("is-theme-switching"),
      );
      await expect(page.locator("#night-folio")).toBeVisible();
      const nightFolioTop = await page
        .locator("#night-folio")
        .evaluate((el) => el.getBoundingClientRect().top);
      expect(Math.abs(nightFolioTop - interludeTopBefore)).toBeLessThanOrEqual(
        4,
      );

      // Night -> Day：回到 Day Folio (#interlude)，不跳回 #writing，位置对齐一致
      await page.locator(vp.toggleSel).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
      await page.waitForFunction(
        () =>
          !document.documentElement.classList.contains("is-theme-switching"),
      );
      await expect(page.locator("#interlude")).toBeVisible();
      const interludeTopAfter = await page
        .locator("#interlude")
        .evaluate((el) => el.getBoundingClientRect().top);
      expect(
        Math.abs(interludeTopAfter - interludeTopBefore),
      ).toBeLessThanOrEqual(4);

      // 文章正文页：保持文字度量、段落几何和滚动阅读位置完全不变
      for (const postUrl of [
        "/blog/placeholder-kv-cache-notes",
        "/blog/placeholder-noon-essay",
      ]) {
        await page.goto(postUrl);
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => window.scrollTo(0, 420));
        await page.waitForTimeout(100);

        const beforeMetrics = await page.evaluate(() => {
          const p = document.querySelector("#article-body p");
          const r = p.getBoundingClientRect();
          const cs = getComputedStyle(p);
          return {
            scrollY: window.scrollY,
            fontSize: cs.fontSize,
            lineHeight: cs.lineHeight,
            fontFamily: cs.fontFamily,
            width: r.width,
            height: r.height,
            top: r.top,
          };
        });

        await page.locator(vp.toggleSel).click();
        await expect(page.locator("html")).toHaveAttribute(
          "data-theme",
          "night",
        );
        await page.waitForFunction(
          () =>
            !document.documentElement.classList.contains("is-theme-switching"),
        );

        const nightMetrics = await page.evaluate(() => {
          const p = document.querySelector("#article-body p");
          const r = p.getBoundingClientRect();
          const cs = getComputedStyle(p);
          return {
            scrollY: window.scrollY,
            fontSize: cs.fontSize,
            lineHeight: cs.lineHeight,
            fontFamily: cs.fontFamily,
            width: r.width,
            height: r.height,
            top: r.top,
          };
        });
        expect(nightMetrics).toEqual(beforeMetrics);

        await page.locator(vp.toggleSel).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
        await page.waitForFunction(
          () =>
            !document.documentElement.classList.contains("is-theme-switching"),
        );

        const backDayMetrics = await page.evaluate(() => {
          const p = document.querySelector("#article-body p");
          const r = p.getBoundingClientRect();
          const cs = getComputedStyle(p);
          return {
            scrollY: window.scrollY,
            fontSize: cs.fontSize,
            lineHeight: cs.lineHeight,
            fontFamily: cs.fontFamily,
            width: r.width,
            height: r.height,
            top: r.top,
          };
        });
        expect(backDayMetrics).toEqual(beforeMetrics);
      }
    }
  });

  test("连续快速点击、五类即时降级条件及 Subcutis 视觉隔离", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. 首次加载不触发 ViewTransition，连续 3 次快速点击只保留最新意图且不叠加转场
    await page.addInitScript(() => {
      window.__vtCount = 0;
      const orig = Document.prototype.startViewTransition;
      if (typeof orig === "function") {
        Document.prototype.startViewTransition = function (arg) {
          window.__vtCount++;
          return orig.call(this, arg);
        };
      }
    });

    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => window.__vtCount)).toBe(0); // 首次加载降级即时状态

    const toggle = page.locator("#theme-toggle-desktop");
    await toggle.focus();
    await toggle.click();
    await page.waitForTimeout(80);
    await toggle.click();
    await page.waitForTimeout(80);
    await toggle.click();
    await page.waitForTimeout(650);

    const rapidState = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      ls: localStorage.getItem("bandiera-theme"),
      pressed: document
        .getElementById("theme-toggle-desktop")
        ?.getAttribute("aria-pressed"),
      activeId: document.activeElement?.id,
      switching:
        document.documentElement.classList.contains("is-theme-switching"),
      activeVtAnims: document
        .getAnimations()
        .filter((a) => a.effect?.pseudoElement?.includes("view-transition"))
        .length,
    }));
    expect(rapidState).toEqual({
      theme: "night",
      ls: "night",
      pressed: "true",
      activeId: "theme-toggle-desktop",
      switching: false,
      activeVtAnims: 0,
    });

    // 2. 系统主题变化（无用户显式覆盖时）降级为即时切换
    await page.evaluate(() => {
      localStorage.removeItem("bandiera-theme");
      window.__vtCount = 0;
    });
    await page.emulateMedia({ colorScheme: "light" });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await page.emulateMedia({ colorScheme: "dark" });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "day");
    expect(await page.evaluate(() => window.__vtCount)).toBe(0);

    // 3. Reduced Motion 降级即时切换
    await page.emulateMedia({ reducedMotion: "reduce" });
    await toggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
    expect(await page.evaluate(() => window.__vtCount)).toBe(0);
    await page.emulateMedia({ reducedMotion: "no-preference" });

    // 4. 资源未就绪（阻断颗粒纹理资源请求）降级即时切换
    await page.evaluate(() => localStorage.removeItem("bandiera-theme"));
    const grainBlockedPage = await context.newPage();
    await grainBlockedPage.route(
      "**/assets/engravings/grain-texture.png",
      (route) => route.abort(),
    );
    await grainBlockedPage.addInitScript(() => {
      window.__vtCount = 0;
      const orig = Document.prototype.startViewTransition;
      if (typeof orig === "function") {
        Document.prototype.startViewTransition = function (arg) {
          window.__vtCount++;
          return orig.call(this, arg);
        };
      }
    });
    await grainBlockedPage.goto("/blog");
    await grainBlockedPage.waitForLoadState("networkidle");
    await expect(grainBlockedPage.locator("html")).toHaveAttribute(
      "data-theme",
      "day",
    );
    await grainBlockedPage.locator("#theme-toggle-desktop").click();
    await expect(grainBlockedPage.locator("html")).toHaveAttribute(
      "data-theme",
      "night",
    );
    expect(await grainBlockedPage.evaluate(() => window.__vtCount)).toBe(0);
    await grainBlockedPage.close();

    // 5. 浏览器不支持 startViewTransition 时降级即时切换
    await page.evaluate(() => localStorage.removeItem("bandiera-theme"));
    const noVtPage = await context.newPage();
    await noVtPage.addInitScript(() => {
      Object.defineProperty(Document.prototype, "startViewTransition", {
        configurable: true,
        get: () => undefined,
      });
    });
    await noVtPage.goto("/archive");
    await noVtPage.waitForLoadState("networkidle");
    await expect(noVtPage.locator("html")).toHaveAttribute("data-theme", "day");
    await noVtPage.locator("#theme-toggle-desktop").click();
    await expect(noVtPage.locator("html")).toHaveAttribute(
      "data-theme",
      "night",
    );
    await noVtPage.locator("#theme-toggle-desktop").click();
    await expect(noVtPage.locator("html")).toHaveAttribute("data-theme", "day");
    await noVtPage.close();

    // 6. Subcutis 保持独立视觉体系，不参与公共页面快照转场
    await vaultFixture.mount(page);
    await page.evaluate(() => {
      window.__vtCount = 0;
    });
    await page.goto("/suture");
    await page.locator("#suture-passphrase").fill(vaultFixture.passphrase);
    await page.locator("#suture-submit").click();
    await expect(page.locator("#subcutis-vault-root")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme",
      "subcutis",
    );
    await expect(page.locator(".js-theme-toggle")).toHaveCount(0);
    expect(await page.evaluate(() => window.__vtCount)).toBe(0);
  });

  test("过期转场隔离、Promise 异常清理、视口关键图解码门控及 Hero 临界无二次跳变", async ({
    page,
    context,
  }) => {
    const pageErrors = [];
    const unhandledRejections = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      window.__vtRejections = [];
      window.addEventListener("unhandledrejection", (ev) => {
        window.__vtRejections.push(String(ev.reason));
      });
    });

    // 1. 过期 ViewTransition update 回调（晚到执行或被连续点击抢占后）不得修改 DOM、主题、滚动锚点
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => {
      localStorage.removeItem("bandiera-theme");
      window.scrollTo(0, 620);
    });
    await page.waitForTimeout(80);

    await page.evaluate(() => {
      window.__delayedUpdates = [];
      const capturedFns = [];
      window.__capturedUpdateFns = capturedFns;
      const orig = Document.prototype.startViewTransition;
      Document.prototype.startViewTransition = function (arg) {
        const updateFn = typeof arg === "function" ? arg : arg.update;
        const rejectErr = new DOMException(
          "Aborted for stale callback check",
          "AbortError",
        );
        const vt = {
          updateCallbackDone: Promise.reject(rejectErr),
          ready: Promise.reject(rejectErr),
          finished: Promise.reject(rejectErr),
          skipTransition() {},
        };
        capturedFns.push(updateFn);
        // 延迟 40ms 后依然强行触发过期回调，检验其不得回写任何状态
        setTimeout(() => {
          try {
            updateFn();
            window.__delayedUpdates.push("ran");
          } catch (e) {
            window.__delayedUpdates.push(String(e));
          }
        }, 40);
        return vt;
      };
      window.__origStartVT = orig;
    });

    const scrollBeforeStale = await page.evaluate(() => window.scrollY);
    // 连续同步两次点击：第 1 次排队 -> 第 2 次意图重回 day，并让第 1 次的过期回调 40ms 后执行
    await page.evaluate(() => {
      const btn = document.getElementById("theme-toggle-desktop");
      btn?.click();
      btn?.click();
    });
    await page.waitForTimeout(120);

    const afterStaleCallback = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      ls: localStorage.getItem("bandiera-theme"),
      pressed: document
        .getElementById("theme-toggle-desktop")
        ?.getAttribute("aria-pressed"),
      switching:
        document.documentElement.classList.contains("is-theme-switching"),
      vtDir: document.documentElement.dataset.vtDir || null,
      scrollY: window.scrollY,
      delayedUpdates: window.__delayedUpdates,
      unhandled: window.__vtRejections,
    }));
    expect(afterStaleCallback.theme).toBe("day");
    expect(afterStaleCallback.ls).toBe("day");
    expect(afterStaleCallback.pressed).toBe("false");
    expect(afterStaleCallback.switching).toBe(false);
    expect(afterStaleCallback.vtDir).toBeNull();
    expect(afterStaleCallback.scrollY).toBe(scrollBeforeStale);
    expect(afterStaleCallback.delayedUpdates).toEqual(["ran"]);
    expect(afterStaleCallback.unhandled).toEqual([]);

    // 2. 当前视口内存在未完成/失败的关键图片（含懒加载封面）时，不阻塞点击并立即降级即时切换
    await page.evaluate(() => localStorage.removeItem("bandiera-theme"));
    const blogBrokenCoverPage = await context.newPage();
    await blogBrokenCoverPage.setViewportSize({ width: 1280, height: 800 });
    await blogBrokenCoverPage.emulateMedia({ colorScheme: "light" });
    await blogBrokenCoverPage.route("**/assets/writing/*", (route) =>
      route.abort(),
    );
    await blogBrokenCoverPage.addInitScript(() => {
      window.__vtCount = 0;
      const orig = Document.prototype.startViewTransition;
      if (typeof orig === "function") {
        Document.prototype.startViewTransition = function (arg) {
          window.__vtCount++;
          return orig.call(this, arg);
        };
      }
    });
    await blogBrokenCoverPage.goto("/blog");
    await blogBrokenCoverPage.waitForLoadState("networkidle");
    const coverInViewport = await blogBrokenCoverPage.evaluate(() => {
      const img = document.querySelector("main img");
      const r = img?.getBoundingClientRect();
      return Boolean(
        r && r.width > 0 && r.height > 0 && r.top < window.innerHeight,
      );
    });
    expect(coverInViewport).toBe(true);
    await blogBrokenCoverPage.locator("#theme-toggle-desktop").click();
    await expect(blogBrokenCoverPage.locator("html")).toHaveAttribute(
      "data-theme",
      "night",
    );
    expect(await blogBrokenCoverPage.evaluate(() => window.__vtCount)).toBe(0);
    await blogBrokenCoverPage.close();

    // 3. 中断旧转场期间不污染新转场的颗粒降级标志，也不产生未捕获 Promise 异常
    const rapidCleanPage = await context.newPage();
    await rapidCleanPage.setViewportSize({ width: 1280, height: 800 });
    await rapidCleanPage.addInitScript(() => {
      window.__unhandled = [];
      window.addEventListener("unhandledrejection", (e) =>
        window.__unhandled.push(String(e.reason)),
      );
    });
    await rapidCleanPage
      .evaluate(() => localStorage.removeItem("bandiera-theme"))
      .catch(() => {});
    await rapidCleanPage.goto("/");
    await rapidCleanPage.waitForLoadState("networkidle");
    await rapidCleanPage.evaluate(() =>
      localStorage.removeItem("bandiera-theme"),
    );
    await rapidCleanPage.reload();
    await rapidCleanPage.waitForLoadState("networkidle");

    // 点击 1 后仅隔 16ms 即中断发起点击 2 -> 新转场完成期间与完成后均不得因被中断的 vt1 误触发 vt-no-grain
    await rapidCleanPage.locator("#theme-toggle-desktop").click();
    await rapidCleanPage.waitForTimeout(16);
    await rapidCleanPage.locator("#theme-toggle-desktop").click();
    await rapidCleanPage.waitForTimeout(600);
    const rapidCheck = await rapidCleanPage.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      noGrain: document.documentElement.classList.contains("vt-no-grain"),
      switching:
        document.documentElement.classList.contains("is-theme-switching"),
      unhandled: window.__unhandled,
    }));
    expect(rapidCheck).toEqual({
      theme: "day",
      noGrain: false,
      switching: false,
      unhandled: [],
    });
    await rapidCleanPage.close();

    // 4. Hero 导航栏临界阈值（桌面 & 移动端）切换主题后不发生二次颜色跳变
    for (const vp of [
      { width: 1280, height: 800, toggleSel: "#theme-toggle-desktop" },
      { width: 375, height: 812, toggleSel: "#theme-toggle-mobile" },
    ]) {
      for (const fractionInside of [0.04, 0.005]) {
        await page.evaluate(() => localStorage.removeItem("bandiera-theme"));
        const heroEdgePage = await context.newPage();
        await heroEdgePage.setViewportSize({
          width: vp.width,
          height: vp.height,
        });
        await heroEdgePage.emulateMedia({ colorScheme: "dark" });
        await heroEdgePage.goto("/");
        await heroEdgePage.waitForLoadState("networkidle");

        await expect(heroEdgePage.locator("html")).toHaveAttribute(
          "data-theme",
          "night",
        );
        await heroEdgePage.evaluate((frac) => {
          const hero = document.getElementById("hero");
          const header = document.querySelector(".site-header");
          const navH = header ? header.getBoundingClientRect().height : 72;
          const hRect = hero.getBoundingClientRect();
          const heroTopDoc = hRect.top + window.scrollY;
          const targetScroll =
            heroTopDoc + hRect.height - navH - hRect.height * frac;
          window.scrollTo({
            top: Math.max(0, targetScroll),
            behavior: "instant",
          });
        }, fractionInside);
        await heroEdgePage.waitForTimeout(150);

        await heroEdgePage.locator(vp.toggleSel).click();
        await expect(heroEdgePage.locator("html")).toHaveAttribute(
          "data-theme",
          "day",
        );
        await heroEdgePage.waitForFunction(
          () =>
            !document.documentElement.classList.contains("is-theme-switching"),
        );

        const rightAfter = await heroEdgePage.evaluate(() => ({
          cls: document.body.classList.contains("is-home-hero-visible"),
          bg: getComputedStyle(document.querySelector(".site-header"))
            .backgroundColor,
        }));

        await heroEdgePage.waitForTimeout(260);
        const afterObserverTick = await heroEdgePage.evaluate(() => ({
          cls: document.body.classList.contains("is-home-hero-visible"),
          bg: getComputedStyle(document.querySelector(".site-header"))
            .backgroundColor,
        }));

        expect(
          afterObserverTick,
          `${vp.width}px fraction=${fractionInside}`,
        ).toEqual(rightAfter);
        await heroEdgePage.close();
      }
    }

    expect(pageErrors).toEqual([]);
    expect(unhandledRejections).toEqual([]);
  });
});
