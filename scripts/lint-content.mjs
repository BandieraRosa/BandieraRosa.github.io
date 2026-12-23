import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, "src", "content");
const SITE_CONFIG_PATH = path.join(ROOT, "src", "config", "site.ts");
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function walkMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkMarkdownFiles(full));
    } else if (entry.name.endsWith(".md") || entry.name.endsWith(".mdx")) {
      out.push(full);
    }
  }
  return out.sort();
}

export function extractFrontmatter(rawText) {
  const normalized = rawText.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { meta: null, body: normalized };
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    return { meta: null, body: normalized, unclosed: true };
  }
  const header = normalized.slice(4, endIdx);
  const body = normalized.slice(endIdx + 5);
  const meta = {};
  for (const line of header.split("\n")) {
    const m = line.match(/^([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    meta[m[1]] = val;
  }
  return { meta, body, unclosed: false };
}

export function deriveEntrySlug(collectionDir, filePath) {
  const rel = path.relative(collectionDir, filePath).replaceAll(path.sep, "/");
  return rel.replace(/\/index\.(md|mdx)$/, "").replace(/\.(md|mdx)$/, "");
}

function isValidCalendarDate(dateStr) {
  if (!ISO_DATE_RE.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * 校验单篇 Markdown 文档：日期格式、标题层级、占位标记、相对图片存在性。
 */
export function lintMarkdownContent({
  filePath,
  rawText,
  collection,
  publicDir = path.join(ROOT, "public"),
}) {
  const errors = [];
  const { meta, body, unclosed } = extractFrontmatter(rawText);

  if (unclosed) {
    errors.push(`${filePath}: Frontmatter 未闭合`);
    return errors;
  }
  if (!meta) {
    errors.push(`${filePath}: 缺少 YAML Frontmatter`);
    return errors;
  }

  const isDraft = meta.draft === "true";

  // 1. 严格日期格式校验（防止 2025-7-26 被本地时区解析导致日期减一天）
  for (const field of ["pubDate", "updatedDate"]) {
    if (meta[field] !== undefined && meta[field] !== "") {
      if (!isValidCalendarDate(meta[field])) {
        errors.push(
          `${filePath}: 字段 ${field} 必须为有效的 YYYY-MM-DD 格式（当前: "${meta[field]}"）`,
        );
      }
    }
  }

  // 2. 非草稿禁止占位标记与探针文本
  if (!isDraft) {
    for (const marker of ["[PLACEHOLDER]", "TODO:", "UNPUBLISHED_DRAFT_"]) {
      if (rawText.includes(marker)) {
        errors.push(`${filePath}: 已发布内容包含禁止标记 "${marker}"`);
      }
    }
  }

  // 3. 剥离围栏代码块后检查标题层级（禁止 H1、首标题须为 H2、禁止跳级）
  const lines = body.split("\n");
  let inFence = false;
  let fenceChar = "";
  let prevDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fenceMatch = line.match(/^\s*(```|~~~)/);
    if (fenceMatch) {
      if (!inFence) {
        inFence = true;
        fenceChar = fenceMatch[1][0];
      } else if (fenceMatch[1][0] === fenceChar) {
        inFence = false;
      }
      continue;
    }
    if (inFence) continue;

    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const depth = headingMatch[1].length;
      if (depth === 1) {
        errors.push(
          `${filePath}: 正文第 ${i + 1} 行禁止使用 H1（"# ..."），请从 "## " 开始`,
        );
      } else if (prevDepth === 0 && depth !== 2) {
        errors.push(
          `${filePath}: 正文第 ${i + 1} 行首个标题必须为 H2（"##"），当前为 H${depth}`,
        );
      } else if (prevDepth > 0 && depth > prevDepth + 1) {
        errors.push(
          `${filePath}: 正文第 ${i + 1} 行标题跳级（H${prevDepth} -> H${depth}）`,
        );
      }
      prevDepth = depth;
    }
  }

  // 4. 校验 frontmatter 封面图与正文相对图片路径存在
  const baseDir = path.dirname(filePath);
  const checkAssetRef = (ref, label) => {
    if (!ref || /^https?:\/\//i.test(ref) || ref.startsWith("data:")) return;
    const cleanRef = ref.split("#")[0].split("?")[0];
    if (!cleanRef) return;
    const target = cleanRef.startsWith("/")
      ? path.join(publicDir, cleanRef.slice(1))
      : path.resolve(baseDir, cleanRef);
    if (!fs.existsSync(target)) {
      errors.push(`${filePath}: ${label} 引用的本地资源不存在: ${ref}`);
    }
  };

  if (collection === "projects" && meta.image) {
    checkAssetRef(meta.image, "frontmatter image");
  }
  if ((collection === "tech" || collection === "essays") && meta.cover) {
    checkAssetRef(meta.cover, "frontmatter cover");
  }

  const bodyNoCode = body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/~~~[\s\S]*?~~~/g, "")
    .replace(/`[^`\n]+`/g, "");
  for (const m of bodyNoCode.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) {
    checkAssetRef(m[1], "正文图片");
  }

  return errors;
}

export function lintSiteConfig(siteConfigPath = SITE_CONFIG_PATH) {
  const errors = [];
  if (!fs.existsSync(siteConfigPath)) return errors;
  const text = fs.readFileSync(siteConfigPath, "utf8");
  for (const marker of ["[placeholder]", "[Placeholder]", "[PLACEHOLDER]"]) {
    if (text.includes(marker)) {
      errors.push(`${siteConfigPath}: 检测到未清理的占位标记 "${marker}"`);
    }
  }
  if (/highlights\s*:\s*\[[^\]]*""[^\]]*\]/.test(text)) {
    errors.push(`${siteConfigPath}: experience.highlights 包含空字符串项 ""`);
  }
  return errors;
}

function main() {
  const errors = [];
  errors.push(...lintSiteConfig());

  const postSlugs = new Map();
  let totalFiles = 0;

  for (const collection of ["projects", "tech", "essays"]) {
    const colDir = path.join(CONTENT_DIR, collection);
    for (const filePath of walkMarkdownFiles(colDir)) {
      totalFiles++;
      const rawText = fs.readFileSync(filePath, "utf8");
      const relPath = path.relative(ROOT, filePath);
      errors.push(
        ...lintMarkdownContent({
          filePath: relPath,
          rawText,
          collection,
        }),
      );

      if (collection === "tech" || collection === "essays") {
        const slug = deriveEntrySlug(colDir, filePath);
        if (postSlugs.has(slug)) {
          errors.push(
            `文章 slug 冲突: "${slug}" 同时出现在 ${postSlugs.get(slug)} 与 ${relPath}`,
          );
        } else {
          postSlugs.set(slug, relPath);
        }
      }
    }
  }

  if (errors.length > 0) {
    console.error(`[lint-content] 发现 ${errors.length} 个问题:`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `[lint-content] 内容与配置检查通过（共检查 ${totalFiles} 篇 Markdown 与 site.ts）。`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
