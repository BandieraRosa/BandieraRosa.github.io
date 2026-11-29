import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const MASTERS_DIR = path.join(ROOT, "assets-masters");
const OUT_DIR = path.join(ROOT, "public", "assets", "engravings");

fs.mkdirSync(OUT_DIR, { recursive: true });

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * 将铜版画灰度母版映射为双色校样衍生图。
 * 保持铜版画原本“暗线为刻痕、亮面为纸光”的明暗关系，避免人像出现负片感。
 */
import {
  PRESET_NAMES,
  PRINT_PRESETS,
  isValidPreset,
  normalizePreset,
} from "../src/lib/dither-presets.mjs";
import {
  renderIcarusLuminousGranularPlate,
  renderNessusNightPlate,
  renderRedonInfinityProofs,
  renderRedonAflameSpectralPlate,
} from "../src/lib/plate-renderer.mjs";
import { renderEditorialAssets } from "./render-editorial-plates.mjs";

function parseArtworkCliArgs(argv = process.argv.slice(2)) {
  let preset = null;
  let nightPreset = "none";
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--preset" && i + 1 < argv.length) {
      preset = argv[++i];
    } else if (arg.startsWith("--preset=")) {
      preset = arg.slice("--preset=".length);
    } else if (arg === "--night-preset" && i + 1 < argv.length) {
      nightPreset = argv[++i];
    } else if (arg.startsWith("--night-preset=")) {
      nightPreset = arg.slice("--night-preset=".length);
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  if (preset !== null && !isValidPreset(preset.toLowerCase())) {
    throw new Error(
      `Invalid --preset "${preset}". Expected one of: ${PRESET_NAMES.join(", ")}`,
    );
  }
  if (nightPreset !== "none" && !isValidPreset(nightPreset.toLowerCase())) {
    throw new Error(
      `Invalid --night-preset "${nightPreset}". Expected one of: none, ${PRESET_NAMES.join(", ")}`,
    );
  }

  return {
    help,
    explicitPreset: preset ? normalizePreset(preset) : null,
    subcutisPreset: preset ? normalizePreset(preset) : "bayer",
    nightPreset: nightPreset === "none" ? "none" : normalizePreset(nightPreset),
  };
}

async function renderDuotonePlate({
  inputPath,
  crop,
  blackPoint,
  whitePoint,
  gamma = 1.0,
  inkRgb,
  paperRgb,
  deepInkRgb = null,
  edgeFade = null,
  circleMask = null,
  transparentOutsideCircle = false,
  widths,
  outputBase,
  quality = 82,
  alphaQuality = 86,
}) {
  const img = sharp(inputPath).extract(crop).grayscale();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const rgba = Buffer.alloc(info.width * info.height * 4);

  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const idx = y * info.width + x;
      const lum = data[idx];

      // t=0 表示最深墨线，t=1 表示最亮高光纸面
      let t = clamp01((lum - blackPoint) / (whitePoint - blackPoint));
      t = Math.pow(t, gamma);

      let alpha = 255;
      if (circleMask) {
        const origX = crop.left + x;
        const origY = crop.top + y;
        const dist = Math.hypot(origX - circleMask.cx, origY - circleMask.cy);
        if (dist > circleMask.radius) {
          const edgeAlpha = clamp01(
            1 - (dist - circleMask.radius) / (circleMask.feather || 4),
          );
          if (transparentOutsideCircle) {
            alpha = Math.round(255 * edgeAlpha);
          } else {
            t = 1 - (1 - t) * edgeAlpha;
          }
        }
      }

      if (edgeFade) {
        const nx = x / info.width;
        const ny = y / info.height;
        const fx = Math.min(
          smoothstep(0, edgeFade, nx),
          smoothstep(0, edgeFade, 1 - nx),
        );
        const fy = Math.min(
          smoothstep(0, edgeFade, ny),
          smoothstep(0, edgeFade, 1 - ny),
        );
        t *= fx * fy;
      }

      const inkStrength = 1 - t;
      const targetInk = deepInkRgb
        ? [
            inkRgb[0] +
              (deepInkRgb[0] - inkRgb[0]) * smoothstep(0.65, 1.0, inkStrength),
            inkRgb[1] +
              (deepInkRgb[1] - inkRgb[1]) * smoothstep(0.65, 1.0, inkStrength),
            inkRgb[2] +
              (deepInkRgb[2] - inkRgb[2]) * smoothstep(0.65, 1.0, inkStrength),
          ]
        : inkRgb;

      const r = Math.round(
        paperRgb[0] + (targetInk[0] - paperRgb[0]) * inkStrength,
      );
      const g = Math.round(
        paperRgb[1] + (targetInk[1] - paperRgb[1]) * inkStrength,
      );
      const b = Math.round(
        paperRgb[2] + (targetInk[2] - paperRgb[2]) * inkStrength,
      );

      const outIdx = idx * 4;
      rgba[outIdx] = r;
      rgba[outIdx + 1] = g;
      rgba[outIdx + 2] = b;
      rgba[outIdx + 3] = alpha;
    }
  }

  const basePipeline = sharp(rgba, {
    raw: { width: info.width, height: info.height, channels: 4 },
  });

  const results = [];
  for (const w of widths) {
    const outName = `${outputBase}-${w}.webp`;
    const outPath = path.join(OUT_DIR, outName);
    await basePipeline
      .clone()
      .resize({ width: w, withoutEnlargement: true })
      .webp(
        transparentOutsideCircle
          ? { quality, alphaQuality, effort: 5 }
          : { quality, effort: 5 },
      )
      .toFile(outPath);

    const stat = fs.statSync(outPath);
    const meta = await sharp(outPath).metadata();
    results.push({
      file: outName,
      width: meta.width,
      height: meta.height,
      bytes: stat.size,
    });
  }
  return results;
}

async function generateGrainTexture() {
  const size = 128;
  const buf = Buffer.alloc(size * size * 4);
  let seed = 0x5f3759df;
  for (let i = 0; i < size * size; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    const idx = i * 4;
    buf[idx] = v;
    buf[idx + 1] = v;
    buf[idx + 2] = v;
    buf[idx + 3] = v > 128 ? 220 : 40;
  }
  const out = path.join(OUT_DIR, "grain-texture.png");
  await sharp(buf, { raw: { width: size, height: size, channels: 4 } })
    .png({ compressionLevel: 9 })
    .toFile(out);
  return fs.statSync(out).size;
}

async function main() {
  const cli = parseArtworkCliArgs();
  if (cli.help) {
    console.log(
      [
        "Usage: node scripts/prepare-artwork.mjs [options]",
        "",
        "Digital print material presets (--preset):",
        ...PRESET_NAMES.map(
          (id) =>
            `  - ${id.padEnd(11)} ${PRINT_PRESETS[id].summary} (${PRINT_PRESETS[id].character})`,
        ),
        "",
        "Options:",
        "  --preset=<bayer|atkinson|stochastic>         Active preset for Subcutis fallback dither",
        "  --night-preset=<none|bayer|atkinson|stochastic> Optional halftone screen on Night Hercules & Cacus plate",
        "  --help                                       Show this help message",
      ].join("\n"),
    );
    return;
  }

  const icarusPath = path.join(MASTERS_DIR, "icarus-343580.jpg");
  const ixionPath = path.join(MASTERS_DIR, "ixion-343582.jpg");
  const herculesNightPath = path.join(MASTERS_DIR, "hercules-cacus-148337.jpg");
  const redonBalloonPath = path.join(MASTERS_DIR, "redon-balloon-ma117159.jpg");
  const redonAflamePath = path.join(
    MASTERS_DIR,
    "redon-aflame-1927.477.10.jpg",
  );

  for (const p of [
    icarusPath,
    ixionPath,
    herculesNightPath,
    redonBalloonPath,
    redonAflamePath,
  ]) {
    if (!fs.existsSync(p)) {
      throw new Error(`缺少馆藏原图: ${p}`);
    }
  }

  const VERMILION = [199, 45, 32]; // #C72D20
  const DEEP_VERMILION = [143, 29, 20]; // #8F1D14
  const IVORY = [255, 248, 239]; // #FFF8EF

  // 1. Day Hero：Hendrick Goltzius《Icarus》（1588 铜版画）— 仅保留 Luminous Granular 亮部颗粒版
  const icarusDesktopCrop = { left: 320, top: 240, width: 1320, height: 1380 };
  const icarusMobileCrop = { left: 295, top: 235, width: 1390, height: 1180 };

  const icarusLuminousGranularDesktop = await renderIcarusLuminousGranularPlate(
    {
      inputPath: icarusPath,
      crop: icarusDesktopCrop,
      widths: [640, 960, 1440],
      outDir: OUT_DIR,
      outputBase: "icarus-luminous-granular-desktop",
    },
  );
  const icarusLuminousGranularMobile = await renderIcarusLuminousGranularPlate({
    inputPath: icarusPath,
    crop: icarusMobileCrop,
    widths: [640, 960],
    outDir: OUT_DIR,
    outputBase: "icarus-luminous-granular-mobile",
    roundel: { cx: 0.484, cy: 0.59, r: 0.562, inner: 0.86, outer: 0.975 },
    composition: {
      cx: 0.48,
      cy: 0.6,
      rx: 0.49,
      ry: 0.49,
      innerRatio: 0.64,
      outerRatio: 1.04,
    },
  });

  // 清理已停用的旧版 Icarus 多校样与正相产物
  const staleIcarusPrefixes = [
    "icarus-day-desktop",
    "icarus-day-mobile",
    "icarus-negative-desktop",
    "icarus-negative-mobile",
    "icarus-granular-desktop",
    "icarus-granular-mobile",
  ];
  for (const prefix of staleIcarusPrefixes) {
    for (const w of [640, 960, 1440]) {
      const stale = path.join(OUT_DIR, `${prefix}-${w}.webp`);
      if (fs.existsSync(stale)) fs.unlinkSync(stale);
    }
  }
  const oldProof = path.join(OUT_DIR, "icarus-proof-positive-960.webp");
  if (fs.existsSync(oldProof)) fs.unlinkSync(oldProof);

  // 2. Ixion：完整圆形版画与外圈题字，圆外透明羽化以便直接融入纸面底色
  const ixionCrop = { left: 38, top: 20, width: 1860, height: 1860 };
  const ixionPlates = await renderDuotonePlate({
    inputPath: ixionPath,
    crop: ixionCrop,
    blackPoint: 56,
    whitePoint: 226,
    gamma: 0.96,
    inkRgb: VERMILION,
    deepInkRgb: DEEP_VERMILION,
    paperRgb: IVORY,
    circleMask: { cx: 969, cy: 948, radius: 912, feather: 6 },
    transparentOutsideCircle: true,
    widths: [640, 960, 1440],
    outputBase: "ixion-day",
    quality: 84,
  });

  // 3. Night Hero：Hendrick Goltzius《Hercules and Cacus》（1588 明暗木刻版画，CMA 1975.60）
  // 紧贴人物主体裁剪以消除左右冗余暗边，放大夜间画面占比使视觉体量与日间 Icarus 对齐
  const herculesNightCrop = { left: 340, top: 40, width: 2040, height: 3080 };
  const herculesNight = await renderNessusNightPlate({
    inputPath: herculesNightPath,
    crop: herculesNightCrop,
    widths: [640, 960, 1280],
    outDir: OUT_DIR,
    outputBase: "hercules-night",
    preset: cli.nightPreset,
    quality: 86,
  });

  // 清理旧版夜间输出残留
  for (const w of [640, 960, 1280]) {
    for (const oldPrefix of ["laocoon-night", "nessus-night"]) {
      const stale = path.join(OUT_DIR, `${oldPrefix}-${w}.webp`);
      if (fs.existsSync(stale)) fs.unlinkSync(stale);
    }
  }

  // 4. Night Folio：Odilon Redon《The Eye, Like a Strange Balloon, Mounts toward Infinity》（1882）
  // 同步生成 Original Noir、Silver Negative、Lunar Print 三种连续灰阶校样（线上选用 Lunar Print）
  const redonInfinityCrop = { left: 66, top: 72, width: 1372, height: 1844 };
  const redonInfinityProofs = await renderRedonInfinityProofs({
    inputPath: redonBalloonPath,
    crop: redonInfinityCrop,
    widths: [640, 960, 1280],
    outDir: OUT_DIR,
    outputBase: "redon-infinity",
    proofs: ["noir", "negative", "lunar"],
  });

  // 5. Subcutis：Odilon Redon《Everywhere Eyeballs Are Aflame》（1888，CMA 1927.477.10）
  // 采用 Spectral Print（连续灰阶、原始石版颗粒、局部高光与深黑融底，停用旧版动态抖动产物）
  const redonAflameCrop = { left: 136, top: 130, width: 2408, height: 3128 };
  const subcutisAflame = await renderRedonAflameSpectralPlate({
    inputPath: redonAflamePath,
    crop: redonAflameCrop,
    widths: [640, 960, 1280],
    outDir: OUT_DIR,
    outputBase: "subcutis-aflame",
  });

  for (const staleSubcutis of [
    "subcutis-dither-bayer.png",
    "subcutis-dither-atkinson.png",
    "subcutis-dither-stochastic.png",
    "subcutis-dither-fallback.png",
    "subcutis-source.png",
  ]) {
    const stalePath = path.join(OUT_DIR, staleSubcutis);
    if (fs.existsSync(stalePath)) fs.unlinkSync(stalePath);
  }

  const grainBytes = await generateGrainTexture();
  const editorialAssets = await renderEditorialAssets({
    rootDir: ROOT,
    icarusMasterPath: icarusPath,
  });

  console.log(
    JSON.stringify(
      {
        activeNightPreset: cli.nightPreset,
        icarusLuminousGranularDesktop,
        icarusLuminousGranularMobile,
        ixionPlates,
        herculesNight,
        redonInfinityProofs,
        subcutisAflame,
        editorialAssets,
        grainBytes,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
