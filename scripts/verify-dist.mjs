import fs from "node:fs";
import path from "node:path";
import { validateEnvelope } from "../src/lib/subcutis-protocol.ts";
import { deriveEntrySlug, extractFrontmatter } from "./lint-content.mjs";

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, "dist");
const CONTENT_DIR = path.join(ROOT, "src", "content");

const REQUIRED_FILES = [
  "index.html",
  "projects/index.html",
  "blog/index.html",
  "blog/tech/index.html",
  "blog/essay/index.html",
  "archive/index.html",
  "search/index.html",
  "suture/index.html",
  "subcutis/index.html",
  "404.html",
  "rss.xml",
  "robots.txt",
  "sitemap-index.xml",
  "subcutis-vault.enc.json",
  "pagefind/pagefind.js",
  "assets/fonts/cjk-subset.css",
  "assets/fonts/subcutis-lxgw.css",
  "assets/katex/katex.min.css",
  "og/default.png",
  "_headers",
];

const STATIC_FORBIDDEN_PROBES = [
  "SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4",
  "SYNTHETIC TEST ENTRY I",
  "SYNTHETIC TEST ENTRY II",
  "UNPUBLISHED_DRAFT_PROJECT_PROBE",
  "UNPUBLISHED_DRAFT_TECH_PROBE",
  "UNPUBLISHED_DRAFT_ESSAY_PROBE",
];

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

function collectDynamicDraftProbes() {
  const probes = new Set(STATIC_FORBIDDEN_PROBES);
  for (const col of ["projects", "tech", "essays"]) {
    const colDir = path.join(CONTENT_DIR, col);
    if (!fs.existsSync(colDir)) continue;
    for (const file of walkFiles(colDir)) {
      if (!file.endsWith(".md") && !file.endsWith(".mdx")) continue;
      const { meta } = extractFrontmatter(fs.readFileSync(file, "utf8"));
      if (meta?.draft === "true") {
        if (meta.title) probes.add(meta.title);
        const slug = deriveEntrySlug(colDir, file);
        if (slug) probes.add(`/${slug}/`);
      }
    }
  }
  return Array.from(probes);
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`[verify-dist] ${msg}`);
  }
}

function main() {
  assert(fs.existsSync(DIST_DIR), "dist 目录不存在");

  for (const rel of REQUIRED_FILES) {
    assert(fs.existsSync(path.join(DIST_DIR, rel)), `缺少构建产物: ${rel}`);
  }
  assert(
    !fs.existsSync(path.join(DIST_DIR, "og-manifest.json")),
    "构建临时文件 og-manifest.json 未清理",
  );

  // 1. 验证密文封套结构合法
  const vaultJson = JSON.parse(
    fs.readFileSync(path.join(DIST_DIR, "subcutis-vault.enc.json"), "utf8"),
  );
  validateEnvelope(vaultJson);

  // 2. 验证公开 RSS / Sitemap / robots.txt 不暴露私密路由
  const rss = fs.readFileSync(path.join(DIST_DIR, "rss.xml"), "utf8");
  const robots = fs.readFileSync(path.join(DIST_DIR, "robots.txt"), "utf8");
  const sitemapFiles = fs
    .readdirSync(DIST_DIR)
    .filter((f) => f.startsWith("sitemap") && f.endsWith(".xml"));
  assert(sitemapFiles.length > 0, "未生成 sitemap xml");

  for (const text of [
    rss,
    robots,
    ...sitemapFiles.map((f) => fs.readFileSync(path.join(DIST_DIR, f), "utf8")),
  ]) {
    const lower = text.toLowerCase();
    assert(!lower.includes("/suture"), "公开索引文件泄露了 /suture");
    assert(!lower.includes("/subcutis"), "公开索引文件泄露了 /subcutis");
    assert(!lower.includes("subcutis-vault"), "公开索引文件泄露了密文路径");
  }

  // 3. 验证私密外壳页严格隔离（meta CSP + referrer + 无内联脚本样式 + 无统计/评论/搜索/外链字体）
  for (const privRel of ["suture/index.html", "subcutis/index.html"]) {
    const html = fs.readFileSync(path.join(DIST_DIR, privRel), "utf8");
    assert(
      html.includes('name="robots" content="noindex, nofollow"'),
      `${privRel} 缺少 noindex, nofollow`,
    );
    assert(
      html.includes('name="referrer" content="no-referrer"'),
      `${privRel} 缺少 meta referrer=no-referrer`,
    );
    assert(
      html.includes('http-equiv="Content-Security-Policy"'),
      `${privRel} 缺少 meta Content-Security-Policy`,
    );
    assert(
      html.includes('data-pagefind-ignore="all"'),
      `${privRel} 缺少 data-pagefind-ignore`,
    );
    assert(
      !/<script(?![^>]*\bsrc=)[^>]*>/i.test(html),
      `${privRel} 存在内联 <script>（违反严格 CSP）`,
    );
    assert(
      !/<style\b/i.test(html),
      `${privRel} 存在内联 <style>（违反严格 CSP）`,
    );
    assert(
      !/\sstyle="/i.test(html),
      `${privRel} 存在内联 style 属性（违反严格 CSP）`,
    );
    assert(
      !html.includes("cloudflareinsights"),
      `${privRel} 不得加载 Web Analytics`,
    );
    assert(!html.includes("waline"), `${privRel} 不得加载 Waline`);
    assert(
      !/\/pagefind\/|pagefind\.js|pagefind\.css/i.test(html),
      `${privRel} 不得加载 Pagefind`,
    );
    assert(
      !html.includes("fonts.googleapis.com"),
      `${privRel} 不得引入第三方字体`,
    );
    assert(
      !html.includes("subcutis-lxgw.css"),
      `${privRel} 锁定前不得预加载全量 subcutis-lxgw.css`,
    );
  }

  // 4. 扫描全部产物：零 katex-error、防草稿/探针泄漏、收集文本引用用于孤立资源检验
  const allFiles = walkFiles(DIST_DIR);
  const forbiddenProbes = collectDynamicDraftProbes();
  const textExts = new Set([
    ".html",
    ".js",
    ".mjs",
    ".css",
    ".json",
    ".xml",
    ".txt",
    ".pf_meta",
    ".pf_fragment",
  ]);
  const combinedRefCorpus = [];

  for (const file of allFiles) {
    const ext = path.extname(file).toLowerCase();
    const rel = path.relative(DIST_DIR, file);

    if (ext === ".html") {
      const html = fs.readFileSync(file, "utf8");
      assert(
        !html.includes('class="katex-error"'),
        `构建产物 ${rel} 中检测到 KaTeX 渲染错误 (katex-error)`,
      );
      if (
        rel === "index.html" ||
        rel.startsWith("blog/") ||
        rel.startsWith("projects/") ||
        rel.startsWith("tags/") ||
        rel === "archive/index.html" ||
        rel === "404.html"
      ) {
        assert(
          !html.includes("subcutis-vault.enc.json"),
          `${rel} 不得引用密文路径`,
        );
      }
      if (rel === "index.html") {
        assert(
          !html.includes("katex.min.css"),
          "首页不得无条件加载 katex.min.css",
        );
      }
    }

    if (textExts.has(ext) || rel.startsWith("pagefind/")) {
      const str = fs.readFileSync(file, "utf8");
      if (ext === ".html" || ext === ".css" || ext === ".js") {
        combinedRefCorpus.push(str);
      }
      for (const probe of forbiddenProbes) {
        assert(
          !str.includes(probe),
          `构建产物 ${rel} 中检测到泄漏探针或草稿 "${probe}"`,
        );
      }
      if (rel.startsWith("pagefind/")) {
        assert(!str.includes("/suture"), `Pagefind 索引 ${rel} 收录了 /suture`);
        assert(
          !str.includes("/subcutis"),
          `Pagefind 索引 ${rel} 收录了 /subcutis`,
        );
      }
    }
  }

  // 5. 校验零孤立版画资源 + 体积预算
  const corpusText = combinedRefCorpus.join("\n");
  const engravingsDir = path.join(DIST_DIR, "assets/engravings");
  for (const name of fs.readdirSync(engravingsDir)) {
    const refPath = `/assets/engravings/${name}`;
    assert(
      corpusText.includes(refPath),
      `检测到未引用的孤立版画资源: ${refPath}`,
    );
    const sz = fs.statSync(path.join(engravingsDir, name)).size;
    assert(
      sz <= 900 * 1024,
      `版画资源 ${name} 超出 900KB 单图预算: ${(sz / 1024).toFixed(1)}KB`,
    );
  }

  // 6. 首屏主图与阻塞 CSS 体积预算
  const mobImg = fs.statSync(
    path.join(
      engravingsDir,
      "icarus-luminous-granular-mobile-640.webp",
    ),
  ).size;
  const deskImg = fs.statSync(
    path.join(
      engravingsDir,
      "icarus-luminous-granular-desktop-1440.webp",
    ),
  ).size;
  assert(mobImg <= 350 * 1024, `移动端主视觉超出 350KB 预算: ${mobImg}`);
  assert(deskImg <= 600 * 1024, `桌面端主视觉超出 600KB 预算: ${deskImg}`);

  const indexHtml = fs.readFileSync(path.join(DIST_DIR, "index.html"), "utf8");
  const stylesheetHrefs = Array.from(
    indexHtml.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g),
    (m) => m[1],
  );
  let totalBlockingCss = 0;
  for (const href of stylesheetHrefs) {
    if (href.startsWith("/")) {
      const cssFile = path.join(DIST_DIR, href.slice(1));
      if (fs.existsSync(cssFile)) {
        totalBlockingCss += fs.statSync(cssFile).size;
      }
    }
  }
  assert(
    totalBlockingCss <= 120 * 1024,
    `首页阻塞 CSS 总体积超出 120KB 预算: ${(totalBlockingCss / 1024).toFixed(1)}KB (${stylesheetHrefs.join(", ")})`,
  );

  // 7. CJK 子集字体体积预算（单文件 <= 500KB）
  const cjkDir = path.join(DIST_DIR, "assets/fonts");
  const subsetFiles = fs
    .readdirSync(cjkDir)
    .filter((f) => f.endsWith(".woff2"));
  assert(subsetFiles.length === 3, `预期生成 3 个 CJK 子集 WOFF2，实际 ${subsetFiles.length}`);
  for (const sf of subsetFiles) {
    const sz = fs.statSync(path.join(cjkDir, sf)).size;
    assert(
      sz <= 500 * 1024,
      `CJK 子集字体 ${sf} 超出 500KB 预算: ${(sz / 1024).toFixed(1)}KB`,
    );
  }

  console.log(
    `[verify-dist] 全部构建、隔离、CSP、防泄漏、零 katex-error、零孤立资源与体积预算通过（扫描 ${allFiles.length} 个文件，首页阻塞 CSS ${(totalBlockingCss / 1024).toFixed(1)}KB）。`,
  );
}

main();
