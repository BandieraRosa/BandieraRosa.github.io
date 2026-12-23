import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { generateOgImages } from "./lib/generate-og.mjs";

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, "dist");

function resolvePython() {
  if (process.env.FONTTOOLS_PYTHON) return process.env.FONTTOOLS_PYTHON;
  const venvPy = path.join(ROOT, ".venv-fonts", "bin", "python");
  if (fs.existsSync(venvPy)) return venvPy;
  return "python3";
}

function copyKatexWoff2Only() {
  const srcDir = path.join(ROOT, "node_modules/katex/dist");
  const srcFonts = path.join(srcDir, "fonts");
  const outDir = path.join(DIST_DIR, "assets/katex");
  const outFonts = path.join(outDir, "fonts");

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outFonts, { recursive: true });

  const woff2Files = fs
    .readdirSync(srcFonts)
    .filter((name) => name.endsWith(".woff2"));
  for (const name of woff2Files) {
    fs.copyFileSync(path.join(srcFonts, name), path.join(outFonts, name));
  }

  const rawCss = fs.readFileSync(path.join(srcDir, "katex.min.css"), "utf8");
  const strippedCss = rawCss.replace(
    /,url\(fonts\/KaTeX_[^)]+\.woff\) format\("woff"\),url\(fonts\/KaTeX_[^)]+\.ttf\) format\("truetype"\)/g,
    "",
  );
  fs.writeFileSync(path.join(outDir, "katex.min.css"), strippedCss, "utf8");
  return { woff2Count: woff2Files.length, cssBytes: Buffer.byteLength(strippedCss) };
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error("dist 目录不存在，请先运行 astro build");
  }

  // 1. 生成仅含 WOFF2 的精简 KaTeX 资源
  const katexInfo = copyKatexWoff2Only();

  // 2. 运行构建期 CJK 字体子集化与合并
  const pythonBin = resolvePython();
  const subsetRaw = execFileSync(
    pythonBin,
    [path.join(ROOT, "scripts/subset-fonts.py")],
    { encoding: "utf8" },
  );
  const subsetInfo = JSON.parse(subsetRaw.trim().split("\n").pop());

  // 3. 使用 Satori + Sharp 生成零浏览器 Bandiera 印刷风 OG 图
  const ogInfo = await generateOgImages({
    distDir: DIST_DIR,
    zhuqueTtfPath: subsetInfo.zhuqueTtf,
    fontHash: subsetInfo.hash,
  });

  console.log(
    `[postbuild-assets] KaTeX woff2=${katexInfo.woff2Count} (${(katexInfo.cssBytes / 1024).toFixed(1)}KB CSS) | ` +
      `Fonts hash=${subsetInfo.hash} cacheHit=${subsetInfo.cacheHit} codepoints=${subsetInfo.codepoints} | ` +
      `OG total=${ogInfo.total} (gen=${ogInfo.generated}, cached=${ogInfo.cached})`,
  );
}

main().catch((err) => {
  console.error("[postbuild-assets]", err);
  process.exit(1);
});
