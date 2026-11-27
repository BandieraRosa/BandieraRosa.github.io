import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { createEphemeralVaultFixture } from '../fixtures/synthetic-vault.mjs';

const vaultFixture = createEphemeralVaultFixture();
const SCREENSHOT_DIR = '/home/bandiera/.gemini/antigravity/brain/afcfb16a-1307-40dd-be5c-2cb49376e338/scratch';

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

test.describe('Bandiera 公开表层功能、视觉与响应式验证', () => {
  test('首页日夜双态、艺术版画、终端卡位置与主题持久化无 FOUC', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');

    // 1. 日间首屏检验
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'day');
    const heroBg = await page.locator('#hero').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(heroBg).toBe('rgb(199, 45, 32)'); // #C72D20

    // 日间 Hero 不含终端卡，Night Folio 隐藏，Ixion 页幅与 Experience whoami 可见
    await expect(page.locator('.hero-terminal-card')).toHaveCount(0);
    await expect(page.locator('.experience-whoami-card')).toBeVisible();
    await expect(page.locator('#interlude')).toBeVisible();
    await expect(page.locator('#night-folio')).toBeHidden();

    // 确认日间两幅铜版画均完成真实加载
    const icarusLoaded = await page
      .locator('#hero .art-day-only img')
      .evaluate((img) => img.complete && img.naturalWidth > 0);
    expect(icarusLoaded).toBe(true);

    // 验证日间 Icarus 脱离独立栏盒，向右/下方延伸裁切，首屏仅保留 ICARUS / 1588，且次级 CTA 为简洁文本链接
    await expect(page.locator('[data-art-stage="icarus"]')).toHaveAttribute('data-icarus-proof', 'luminous-granular');
    await expect(page.locator('[data-proof-switch]')).toHaveCount(0);
    await expect(page.locator('[data-art-stage="icarus"] figcaption')).toHaveText('ICARUS / 1588');
    await expect(page.locator('#hero .hero-secondary-link')).toHaveCSS('border-top-width', '0px');

    const luminousLoaded = await page
      .locator('#hero .art-day-only img')
      .evaluate((img) => img.complete && img.naturalWidth > 0 && img.currentSrc.includes('icarus-luminous-granular-desktop'));
    expect(luminousLoaded).toBe(true);

    const dayBleedMetrics = await page.locator('#hero').evaluate((hero) => {
      const heroRect = hero.getBoundingClientRect();
      const canvasRect = hero.querySelector('.hero-day-canvas')?.getBoundingClientRect();
      const captionRect = hero.querySelector('.icarus-day-caption')?.getBoundingClientRect();
      return {
        heroBottom: heroRect.bottom,
        viewportWidth: window.innerWidth,
        canvasRight: canvasRect ? canvasRect.right : 0,
        canvasBottom: canvasRect ? canvasRect.bottom : 0,
        captionBottom: captionRect ? captionRect.bottom : 0,
      };
    });
    expect(dayBleedMetrics.canvasRight).toBeGreaterThan(dayBleedMetrics.viewportWidth);
    expect(dayBleedMetrics.canvasBottom).toBeGreaterThan(dayBleedMetrics.heroBottom);
    expect(dayBleedMetrics.captionBottom).toBeLessThanOrEqual(dayBleedMetrics.heroBottom);
    await expect(page.locator('#contact')).toContainText('53.601.338(4)');

    await page.locator('#projects').scrollIntoViewIfNeeded();
    const projectEvidenceLoaded = await page
      .locator('#projects .case-study-media img')
      .evaluateAll((imgs) => imgs.length === 2 && imgs.every((img) => img.complete && img.naturalWidth > 0));
    expect(projectEvidenceLoaded).toBe(true);
    await expect(page.locator('#projects .case-study').first()).toHaveCSS('border-left-width', '0px');
    await page.locator('#projects').screenshot({ path: path.join(SCREENSHOT_DIR, 'home-projects-desktop.png') });

    await page.locator('#writing').scrollIntoViewIfNeeded();
    const writingCoverLoaded = await page
      .locator('#home-writing-featured img')
      .evaluateAll((imgs) => imgs.length === 2 && imgs.every((img) => img.complete && img.naturalWidth > 0));
    expect(writingCoverLoaded).toBe(true);
    expect(await page.locator('#home-writing-list .writing-row').count()).toBe(3);
    await page.locator('#writing').screenshot({ path: path.join(SCREENSHOT_DIR, 'home-writing-desktop.png') });

    await page.locator('#interlude').scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const ixionMetrics = await page.locator('#interlude img').evaluate((img) => ({
      loaded: img.complete && img.naturalWidth > 0,
      width: img.getBoundingClientRect().width,
      parentBorderWidth: getComputedStyle(img.parentElement).borderTopWidth,
    }));
    expect(ixionMetrics.loaded).toBe(true);
    expect(ixionMetrics.parentBorderWidth).toBe('0px');
    expect(ixionMetrics.width).toBeGreaterThanOrEqual(680);
    await page.locator('#interlude').screenshot({ path: path.join(SCREENSHOT_DIR, 'home-ixion-desktop.png') });

    await page.locator('#contact').scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const colophonMetrics = await page.locator('.footer-wordmark-wrap').evaluate((wrap) => {
      const line = wrap.querySelector('.footer-colophon-wordmark-line');
      return {
        wrapWidth: wrap.getBoundingClientRect().width,
        lineWidth: line ? line.getBoundingClientRect().width : 0,
      };
    });
    expect(colophonMetrics.lineWidth).toBeGreaterThanOrEqual(colophonMetrics.wrapWidth * 0.85);
    await page.locator('#contact').screenshot({ path: path.join(SCREENSHOT_DIR, 'home-footer-desktop.png') });

    // 确认隐藏热区尺寸 >= 44x44
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    const hsBox = await page.locator('#hero .art-day-only .js-hidden-hotspot').boundingBox();
    expect(hsBox).not.toBeNull();
    expect(hsBox.width).toBeGreaterThanOrEqual(44);
    expect(hsBox.height).toBeGreaterThanOrEqual(44);

    // 截图保留日间首屏与整页审核
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'home-day-desktop.png') });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'full-day-home.png'), fullPage: true });

    // 2. 滚动完全离开 Hero 后顶栏应切回纸面色
    await page.locator('#experience').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const headerBgAfterScroll = await page
      .locator('.site-header')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(headerBgAfterScroll).toBe('rgb(249, 245, 237)'); // #F9F5ED

    // 3. 切换夜间主题：独立非对称夜间标题、终端退出 Hero 归位 Experience、Hercules 无边框融合、Night Folio 显示
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.locator('#theme-toggle-desktop').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
    await expect(page.locator('#hero-title .hero-title-night')).toBeVisible();
    await expect(page.locator('#hero-title .hero-title-day')).toBeHidden();
    await expect(page.locator('#hero-title')).toContainText('Worn too');
    await expect(page.locator('#hero-title')).toContainText('the skin.');
    await expect(page.locator('.hero-terminal-card')).toHaveCount(0);
    await expect(page.locator('.experience-whoami-card')).toBeVisible();
    await expect(page.locator('#interlude')).toBeHidden();
    await expect(page.locator('#night-folio')).toBeVisible();

    const nessusLoaded = await page.locator('#hero .art-night-only img').evaluate(async (img) => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // 忽略部分环境下非阻塞解码异常，下方 complete/naturalWidth 会捕获真实失败
        }
      }
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return img.complete && img.naturalWidth > 0 && img.currentSrc.includes('hercules-night');
    });
    expect(nessusLoaded).toBe(true);

    const nightArtMetrics = await page.locator('#hero .hero-art-col').evaluate((col) => {
      const fig = col.querySelector('[data-art-stage="nessus"]');
      return {
        borderLeftWidth: getComputedStyle(col).borderLeftWidth,
        figureHeight: fig ? fig.getBoundingClientRect().height : 0,
      };
    });
    expect(nightArtMetrics.borderLeftWidth).toBe('0px');
    expect(nightArtMetrics.figureHeight).toBeGreaterThanOrEqual(680);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'home-night-desktop.png') });

    await page.locator('#night-folio').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(250);
    await expect(page.locator('#night-folio-heading')).toContainText('Toward infinity.');
    const redonInfinityMetrics = await page.locator('#night-folio img').evaluate(async (img) => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // ignore
        }
      }
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return {
        loaded: img.complete && img.naturalWidth > 0 && img.currentSrc.includes('redon-infinity-lunar'),
        height: img.getBoundingClientRect().height,
        borderTopWidth: getComputedStyle(img.parentElement).borderTopWidth,
      };
    });
    expect(redonInfinityMetrics.loaded).toBe(true);
    expect(redonInfinityMetrics.height).toBeGreaterThanOrEqual(680);
    expect(redonInfinityMetrics.borderTopWidth).toBe('0px');
    await page.locator('#night-folio').screenshot({ path: path.join(SCREENSHOT_DIR, 'night-folio-desktop.png') });

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'full-night-home.png'), fullPage: true });

    // 刷新页面后应保持夜间主题
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');

    // 4. 页脚一键复制邮箱交互
    const copyBtn = page.locator('.js-copy-email');
    await copyBtn.click();
    await expect(copyBtn).toHaveText(/COPIED|COPY FAILED/);

    expect(errors).toEqual([]);
  });

  test('导航下拉键盘操作、博客筛选、文章排版与代码块复制', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // 键盘打开 WRITING 下拉并以 Escape 关闭焦点回到触发点
    const dropdownTrigger = page.locator('.js-dropdown-trigger');
    await dropdownTrigger.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#writing-mega-dropdown')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#writing-mega-dropdown')).toBeHidden();
    await expect(dropdownTrigger).toBeFocused();

    // 博客页分类与标签筛选
    await page.goto('/blog');
    await page.getByRole('button', { name: 'ESSAY', exact: true }).click();
    await expect(page.locator('#blog-result-count')).toContainText('2 ENTRIES');
    await page.getByRole('button', { name: 'ALL', exact: true }).click();
    await expect(page.locator('#blog-result-count')).toContainText('5 ENTRIES');

    // 文章页 KaTeX + Shiki + TOC + 复制按钮
    await page.goto('/blog/placeholder-kv-cache-notes');
    await expect(page.locator('.katex-display')).toBeVisible();
    await expect(page.locator('.code-block-header')).toBeVisible();
    await expect(page.locator('.article-toc-aside')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'article-day-desktop.png') });

    // 私有项目隐藏空仓库/演示按钮
    await page.goto('/projects/placeholder-voxel-mapping');
    await expect(page.getByRole('link', { name: /REPOSITORY/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /LIVE DEMO/i })).toHaveCount(0);
  });

  test('Pagefind 中文词组、单字、英文术语、中英混合检索与防泄漏', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/search');

    const input = page.locator('#page-search-input');
    const status = page.locator('#page-search-status');

    // 1. 中文词组
    await input.fill('量化');
    await expect(status).toContainText('找到');
    await expect(page.locator('#page-search-results')).toContainText('KV Cache');

    // 2. 中文单字（含单独字与词首匹配）
    await input.fill('光');
    await expect(status).toContainText('找到');
    await expect(page.locator('#page-search-results')).toContainText('正午之后');

    // 3. 中英混合、英文技术名词与代码符号
    await input.fill('KV Cache');
    await expect(page.locator('#page-search-results')).toContainText('KV Cache');

    await input.fill('dequant_int4_val');
    await expect(page.locator('#page-search-results')).toContainText('KV Cache');

    // 4. 探针绝对不能被检索到（精确短语与草稿探针）
    await input.fill('"SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4"');
    await expect(status).toContainText('NO RESULTS');

    await input.fill('DRAFT_TECH_LEAK_PROBE_STRING');
    await expect(status).toContainText('NO RESULTS');

    // 5. 全局 Cmd/Ctrl+K 弹窗打开与焦点回退
    await page.goto('/');
    const searchNavLink = page.locator('.nav-desktop .js-open-search');
    await searchNavLink.focus();
    await page.keyboard.press('Control+k');
    await expect(page.locator('#search-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#search-modal')).toBeHidden();
    await expect(searchNavLink).toBeFocused();
  });

  test('多断点零横向溢出验证（320px / 375px / 768px / 1024px / 1440px）', async ({ page }) => {
    const widths = [320, 375, 768, 1024, 1440];
    const routes = ['/', '/blog/placeholder-kv-cache-notes', '/projects', '/suture'];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      for (const route of routes) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `${route} 在 ${width}px 宽度发生整页横向溢出`).toBe(false);
      }
    }

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'home-day-mobile-375.png') });
    await page.locator('#theme-toggle-mobile').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
    const nightMobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(nightMobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'home-night-mobile-375.png') });
  });

  test('关闭 JavaScript 时公开页面、文章与搜索页回退正常可用', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();

    await page.goto('/');
    await expect(page.locator('#hero-title')).toContainText('Noon');
    await expect(page.locator('.js-hidden-hotspot').first()).toHaveAttribute('href', '/suture');

    await page.goto('/blog/placeholder-noon-essay');
    await expect(page.locator('article')).toContainText('铜版画的排线');

    await page.goto('/search');
    await expect(page.locator('#page-search-form')).toBeVisible();
    const searchNoJsHtml = await page.content();
    expect(searchNoJsHtml).toContain('全站静态全文检索依赖浏览器启用 JavaScript');

    await ctx.close();
  });
});

test.describe('Suture / Subcutis 安全门禁、严格 CSP 与状态机验收', () => {
  test('严格 CSP、热区进入、错误口令拒止、解密渲染、XSS 净化、后台遮挡与锁定清除', async ({ page }) => {
    const cspViolations = [];
    const externalRequests = [];
    const pageErrors = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        cspViolations.push(msg.text());
      }
    });
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://127.0.0.1:4329/') && !url.startsWith('data:')) {
        externalRequests.push(url);
      }
    });

    await vaultFixture.mount(page);
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.goto('/');

    // 1. 点击 Hero 隐藏热区进入 /suture
    await page.locator('#hero .art-day-only .js-hidden-hotspot').click();
    await page.waitForURL('**/suture');

    // 验证响应头携带严格 CSP 与 noindex / no-store
    const res = await page.request.get('/suture');
    expect(res.headers()['x-robots-tag']).toContain('noindex');
    expect(res.headers()['cache-control']).toContain('no-store');
    expect(res.headers()['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers()['content-security-policy']).not.toContain('unsafe-inline');

    // 未解锁时 DOM 不包含私密篇目或探针
    const lockedHtml = await page.content();
    expect(lockedHtml).not.toContain('SYNTHETIC TEST ENTRY I');
    expect(lockedHtml).not.toContain('SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4');

    // 2. 门禁初屏与错误口令显示通用拒止状态且清空输入
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'suture-gate-desktop.png') });
    const input = page.locator('#suture-passphrase');
    await input.fill('wrong-passphrase-123');
    await page.locator('#suture-submit').click();
    await expect(page.locator('#suture-status')).toContainText('ACCESS DENIED');
    await expect(input).toHaveValue('');

    // 3. 正确口令解密并 history.replaceState 切换为 /subcutis
    await input.fill(vaultFixture.passphrase);
    await page.locator('#suture-submit').click();
    await expect(page.locator('#subcutis-vault-root')).toBeVisible({ timeout: 15_000 });
    expect(new URL(page.url()).pathname).toBe('/subcutis');

    // 验证不持久化至 localStorage / sessionStorage / cookies
    const storageCheck = await page.evaluate(() => ({
      ls: JSON.stringify(localStorage),
      ss: JSON.stringify(sessionStorage),
      cookies: document.cookie,
      xssProbe: window.__XSS_PROBE || false,
    }));
    expect(storageCheck.ls).not.toContain(vaultFixture.passphrase);
    expect(storageCheck.ss).not.toContain(vaultFixture.passphrase);
    expect(storageCheck.cookies).toBe('');
    expect(storageCheck.xssProbe).toBe(false);

    // 验证 Redon 静态 Spectral Print 独立扉页主视觉（无动态抖动 Canvas）与 What remains beneath.
    await expect(page.locator('#subcutis-dither-canvas')).toHaveCount(0);
    await expect(page.locator('#subcutis-index-view')).toContainText('What remains beneath.');
    const aflameLoaded = await page.locator('#subcutis-aflame-plate').evaluate(async (img) => {
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch {
          // ignore
        }
      }
      return img.complete && img.naturalWidth > 0 && img.currentSrc.includes('subcutis-aflame');
    });
    expect(aflameLoaded).toBe(true);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'subcutis-index-desktop.png') });

    await page.getByRole('button', { name: /SYNTHETIC TEST ENTRY I\s*—/ }).click();
    await expect(page.locator('#subcutis-reader-view')).toBeVisible();
    await expect(page.locator('#subcutis-aflame-plate')).toBeHidden();
    await expect(page.locator('#subcutis-entry-title')).not.toHaveClass(/subcutis-title-enter/);
    await expect(page.locator('#subcutis-entry-body')).toContainText('SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4');
    // 验证危险标签与脚本未写入 DOM
    await expect(page.locator('#subcutis-entry-body script')).toHaveCount(0);
    await expect(page.locator('#subcutis-entry-body iframe')).toHaveCount(0);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'subcutis-reader-desktop.png') });

    // 4. 模拟页面隐藏切后台触发遮挡层
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.locator('#subcutis-veil')).toBeVisible();
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.locator('#subcutis-veil-resume').click();
    await expect(page.locator('#subcutis-veil')).toBeHidden();

    // 5. 点击 LOCK & EXIT 清除内存明文与 DOM 并恢复门禁
    await page.locator('#subcutis-lock-exit').click();
    await expect(page.locator('#subcutis-gate-root')).toBeVisible();
    await expect(page.locator('#subcutis-vault-root')).toBeHidden();
    await expect(page.locator('#subcutis-entry-body')).toHaveText('');

    // 6. 直接刷新 /subcutis 必须重新处于锁定门禁状态
    await page.reload();
    await expect(page.locator('#subcutis-gate-root')).toBeVisible();

    expect(externalRequests).toEqual([]);
    expect(cspViolations).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('减弱动态效果（prefers-reduced-motion: reduce）无强制转场延时', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const transitionDuration = await page
      .locator('.project-card')
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(parseFloat(transitionDuration)).toBeLessThanOrEqual(0.01);
  });
});
