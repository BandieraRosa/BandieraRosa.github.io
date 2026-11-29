import fs from "node:fs";
import path from "node:path";
import { validateEnvelope } from "../src/lib/subcutis-protocol.ts";

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, "dist");

const REQUIRED_FILES = [
  "index.html",
  "projects/index.html",
  "blog/index.html",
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
  "_headers",
];

const FORBIDDEN_LEAK_STRINGS = [
  "UNPUBLISHED_DRAFT_PROJECT_PROBE",
  "DRAFT_PROJECT_LEAK_PROBE",
  "UNPUBLISHED_DRAFT_TECH_PROBE",
  "DRAFT_TECH_LEAK_PROBE_STRING",
  "UNPUBLISHED_DRAFT_ESSAY_PROBE",
  "DRAFT_ESSAY_LEAK_PROBE_STRING",
  "SYNTHETIC_SUBCUTIS_LEAK_PROBE_X9K4",
  "SYNTHETIC TEST ENTRY I",
  "SYNTHETIC TEST ENTRY II",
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

  // 1. 验证密文封套结构合法
  const vaultJson = JSON.parse(
    fs.readFileSync(path.join(DIST_DIR, "subcutis-vault.enc.json"), "utf8"),
  );
  validateEnvelope(vaultJson);

  // 2. 验证公开 RSS / Sitemap / robots.txt 不暴露私密路由或草稿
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

  // 3. 验证私密外壳页严格隔离（无 inline script/style，无统计/评论/搜索/外链字体）
  for (const privRel of ["suture/index.html", "subcutis/index.html"]) {
    const html = fs.readFileSync(path.join(DIST_DIR, privRel), "utf8");
    assert(
      html.includes('name="robots" content="noindex, nofollow"'),
      `${privRel} 缺少 noindex, nofollow`,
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
  }

  // 4. 验证公开索引/页脚/HTML 不暴露私密路径，且所有产物无草稿及合成探针泄漏
  const allFiles = walkFiles(DIST_DIR);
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

  for (const file of allFiles) {
    const ext = path.extname(file).toLowerCase();
    const rel = path.relative(DIST_DIR, file);

    if (
      rel === "index.html" ||
      rel.startsWith("blog/") ||
      rel.startsWith("projects/") ||
      rel === "archive/index.html" ||
      rel === "404.html"
    ) {
      const content = fs.readFileSync(file, "utf8");
      assert(
        !content.includes("subcutis-vault.enc.json"),
        `${rel} 不得引用密文路径`,
      );
    }

    if (textExts.has(ext) || rel.startsWith("pagefind/")) {
      const buf = fs.readFileSync(file);
      const str = buf.toString("utf8");
      for (const probe of FORBIDDEN_LEAK_STRINGS) {
        assert(
          !str.includes(probe),
          `构建产物 ${rel} 中检测到泄漏探针 "${probe}"`,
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

  // 5. 验证首屏图片体积预算
  const mobImg = fs.statSync(
    path.join(
      DIST_DIR,
      "assets/engravings/icarus-luminous-granular-mobile-640.webp",
    ),
  ).size;
  const deskImg = fs.statSync(
    path.join(
      DIST_DIR,
      "assets/engravings/icarus-luminous-granular-desktop-1440.webp",
    ),
  ).size;
  assert(mobImg <= 350 * 1024, `移动端主视觉超出 350KB 预算: ${mobImg}`);
  assert(deskImg <= 600 * 1024, `桌面端主视觉超出 600KB 预算: ${deskImg}`);

  console.log(
    `[verify-dist] 全部构建、隔离、CSP、防泄漏与体积检查通过（共扫描 ${allFiles.length} 个产物文件）。`,
  );
}

main();
