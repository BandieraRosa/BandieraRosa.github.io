import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const MASTERS_DIR = path.join(ROOT, 'assets-masters');
const OUT_DIR = path.join(ROOT, 'public', 'assets', 'engravings');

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
} from '../src/lib/dither-presets.mjs';
import {
  renderIcarusGranularPlate,
  renderIcarusLuminousGranularPlate,
  renderIcarusNegativePlate,
  renderNessusNightPlate,
  renderSubcutisMultiPreset,
} from '../src/lib/plate-renderer.mjs';

function parseArtworkCliArgs(argv = process.argv.slice(2)) {
  let preset = null;
  let nightPreset = 'none';
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--preset' && i + 1 < argv.length) {
      preset = argv[++i];
    } else if (arg.startsWith('--preset=')) {
      preset = arg.slice('--preset='.length);
    } else if (arg === '--night-preset' && i + 1 < argv.length) {
      nightPreset = argv[++i];
    } else if (arg.startsWith('--night-preset=')) {
      nightPreset = arg.slice('--night-preset='.length);
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  if (preset !== null && !isValidPreset(preset.toLowerCase())) {
    throw new Error(
      `Invalid --preset "${preset}". Expected one of: ${PRESET_NAMES.join(', ')}`,
    );
  }
  if (nightPreset !== 'none' && !isValidPreset(nightPreset.toLowerCase())) {
    throw new Error(
      `Invalid --night-preset "${nightPreset}". Expected one of: none, ${PRESET_NAMES.join(', ')}`,
    );
  }

  return {
    help,
    explicitPreset: preset ? normalizePreset(preset) : null,
    subcutisPreset: preset ? normalizePreset(preset) : 'bayer',
    granularPreset: preset ? normalizePreset(preset) : 'stochastic',
    nightPreset: nightPreset === 'none' ? 'none' : normalizePreset(nightPreset),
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
  widths,
  outputBase,
  quality = 82,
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

      if (circleMask) {
        const origX = crop.left + x;
        const origY = crop.top + y;
        const dist = Math.hypot(origX - circleMask.cx, origY - circleMask.cy);
        if (dist > circleMask.radius) {
          const edgeAlpha = clamp01(1 - (dist - circleMask.radius) / (circleMask.feather || 4));
          t = 1 - (1 - t) * edgeAlpha;
        }
      }

      if (edgeFade) {
        const nx = x / info.width;
        const ny = y / info.height;
        const fx = Math.min(smoothstep(0, edgeFade, nx), smoothstep(0, edgeFade, 1 - nx));
        const fy = Math.min(smoothstep(0, edgeFade, ny), smoothstep(0, edgeFade, 1 - ny));
        t *= fx * fy;
      }

      const inkStrength = 1 - t;
      const targetInk = deepInkRgb
        ? [
            inkRgb[0] + (deepInkRgb[0] - inkRgb[0]) * smoothstep(0.65, 1.0, inkStrength),
            inkRgb[1] + (deepInkRgb[1] - inkRgb[1]) * smoothstep(0.65, 1.0, inkStrength),
            inkRgb[2] + (deepInkRgb[2] - inkRgb[2]) * smoothstep(0.65, 1.0, inkStrength),
          ]
        : inkRgb;

      const r = Math.round(paperRgb[0] + (targetInk[0] - paperRgb[0]) * inkStrength);
      const g = Math.round(paperRgb[1] + (targetInk[1] - paperRgb[1]) * inkStrength);
      const b = Math.round(paperRgb[2] + (targetInk[2] - paperRgb[2]) * inkStrength);

      const outIdx = idx * 4;
      rgba[outIdx] = r;
      rgba[outIdx + 1] = g;
      rgba[outIdx + 2] = b;
      rgba[outIdx + 3] = 255;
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
      .webp({ quality, effort: 5 })
      .toFile(outPath);

    const stat = fs.statSync(outPath);
    const meta = await sharp(outPath).metadata();
    results.push({ file: outName, width: meta.width, height: meta.height, bytes: stat.size });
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
  const out = path.join(OUT_DIR, 'grain-texture.png');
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
        'Usage: node scripts/prepare-artwork.mjs [options]',
        '',
        'Digital print material presets (--preset):',
        ...PRESET_NAMES.map((id) => `  - ${id.padEnd(11)} ${PRINT_PRESETS[id].summary} (${PRINT_PRESETS[id].character})`),
        '',
        'Options:',
        '  --preset=<bayer|atkinson|stochastic>         Active preset for Subcutis fallback & Icarus Granular Proof',
        '  --night-preset=<none|bayer|atkinson|stochastic> Optional halftone screen on Night Shirt of Nessus plate',
        '  --help                                       Show this help message',
      ].join('\n'),
    );
    return;
  }

  const icarusPath = path.join(MASTERS_DIR, 'icarus-343580.jpg');
  const ixionPath = path.join(MASTERS_DIR, 'ixion-343582.jpg');
  const herculesNightPath = path.join(MASTERS_DIR, 'hercules-cacus-148337.jpg');

  for (const p of [icarusPath, ixionPath, herculesNightPath]) {
    if (!fs.existsSync(p)) {
      throw new Error(`缺少馆藏原图: ${p}`);
    }
  }

  const VERMILION = [199, 45, 32]; // #C72D20
  const DEEP_VERMILION = [143, 29, 20]; // #8F1D14
  const IVORY = [255, 248, 239]; // #FFF8EF

  // 1. Icarus：经比较校样确认，正相朱砂印于象牙白保留最高排线真实感与人体立体度
  const icarusDesktopCrop = { left: 320, top: 240, width: 1320, height: 1380 };
  const icarusMobileCrop = { left: 295, top: 235, width: 1390, height: 1180 };

  const icarusDesktop = await renderDuotonePlate({
    inputPath: icarusPath,
    crop: icarusDesktopCrop,
    blackPoint: 62,
    whitePoint: 214,
    gamma: 0.94,
    inkRgb: VERMILION,
    deepInkRgb: DEEP_VERMILION,
    paperRgb: IVORY,
    circleMask: { cx: 951, cy: 955, radius: 794, feather: 8 },
    widths: [640, 960, 1440],
    outputBase: 'icarus-day-desktop',
    quality: 82,
  });

  const icarusMobile = await renderDuotonePlate({
    inputPath: icarusPath,
    crop: icarusMobileCrop,
    blackPoint: 62,
    whitePoint: 214,
    gamma: 0.94,
    inkRgb: VERMILION,
    deepInkRgb: DEEP_VERMILION,
    paperRgb: IVORY,
    circleMask: { cx: 951, cy: 955, radius: 794, feather: 8 },
    widths: [640, 960],
    outputBase: 'icarus-day-mobile',
    quality: 82,
  });

  // 移除对比用临时校样文件（如果存在）
  const oldProof = path.join(OUT_DIR, 'icarus-proof-positive-960.webp');
  if (fs.existsSync(oldProof)) fs.unlinkSync(oldProof);

  // 1b. Icarus 校样 I — Negative Plate（象牙白版画线条与朱砂底色融合）
  const icarusNegativeDesktop = await renderIcarusNegativePlate({
    inputPath: icarusPath,
    crop: icarusDesktopCrop,
    widths: [640, 960, 1440],
    outDir: OUT_DIR,
    outputBase: 'icarus-negative-desktop',
  });
  const icarusNegativeMobile = await renderIcarusNegativePlate({
    inputPath: icarusPath,
    crop: icarusMobileCrop,
    widths: [640, 960],
    outDir: OUT_DIR,
    outputBase: 'icarus-negative-mobile',
    roundel: { cx: 0.482, cy: 0.59, r: 0.562, inner: 0.915, outer: 0.985 },
    focus: {
      type: 'multi-ellipse',
      lobes: [
        { cx: 0.46, cy: 0.56, rx: 0.48, ry: 0.46, inner: 0.64, outer: 1.04, power: 2.1, weight: 1.0 },
        { cx: 0.16, cy: 0.91, rx: 0.24, ry: 0.18, inner: 0.48, outer: 1.04, power: 2.0, weight: 0.96 },
        { cx: 0.89, cy: 0.78, rx: 0.18, ry: 0.20, inner: 0.42, outer: 1.02, power: 2.0, weight: 0.94 },
      ],
    },
  });

  // 1c. Icarus 校样 II — Granular Plate（细密颗粒 / 误差扩散抖动，保留人体体积感与边缘消融）
  const icarusGranularDesktop = await renderIcarusGranularPlate({
    inputPath: icarusPath,
    crop: icarusDesktopCrop,
    widths: [640, 960, 1440],
    outDir: OUT_DIR,
    outputBase: 'icarus-granular-desktop',
    preset: cli.granularPreset,
  });
  const icarusGranularMobile = await renderIcarusGranularPlate({
    inputPath: icarusPath,
    crop: icarusMobileCrop,
    widths: [640, 960],
    outDir: OUT_DIR,
    outputBase: 'icarus-granular-mobile',
    preset: cli.granularPreset,
    roundel: { cx: 0.484, cy: 0.59, r: 0.562, inner: 0.905, outer: 0.975 },
    focus: {
      type: 'multi-ellipse',
      lobes: [
        { cx: 0.30, cy: 0.56, rx: 0.25, ry: 0.35, inner: 0.46, outer: 1.02, power: 2.0, weight: 1.0 },
        { cx: 0.56, cy: 0.62, rx: 0.31, ry: 0.25, inner: 0.44, outer: 1.00, power: 2.0, weight: 1.0 },
        { cx: 0.49, cy: 0.31, rx: 0.21, ry: 0.22, inner: 0.38, outer: 0.98, power: 2.0, weight: 0.92 },
        { cx: 0.14, cy: 0.89, rx: 0.14, ry: 0.14, inner: 0.24, outer: 0.92, power: 2.0, weight: 0.78 },
        { cx: 0.83, cy: 0.74, rx: 0.19, ry: 0.17, inner: 0.34, outer: 0.96, power: 2.0, weight: 0.82 },
      ],
    },
  });

  // 1d. Icarus 校样 III — Luminous Granular Plate（兼具 Negative 的刻线锐度与 Granular 的象牙白高亮 stipple 颗粒）
  const icarusLuminousGranularDesktop = await renderIcarusLuminousGranularPlate({
    inputPath: icarusPath,
    crop: icarusDesktopCrop,
    widths: [640, 960, 1440],
    outDir: OUT_DIR,
    outputBase: 'icarus-luminous-granular-desktop',
  });
  const icarusLuminousGranularMobile = await renderIcarusLuminousGranularPlate({
    inputPath: icarusPath,
    crop: icarusMobileCrop,
    widths: [640, 960],
    outDir: OUT_DIR,
    outputBase: 'icarus-luminous-granular-mobile',
    roundel: { cx: 0.484, cy: 0.59, r: 0.562, inner: 0.86, outer: 0.975 },
    composition: { cx: 0.48, cy: 0.60, rx: 0.49, ry: 0.49, innerRatio: 0.64, outerRatio: 1.04 },
  });

  // 2. Ixion：完整圆形版画与外圈题字，正相朱砂印于象牙白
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
    widths: [640, 960, 1440],
    outputBase: 'ixion-day',
    quality: 82,
  });

  // 3. Night Hero：Hendrick Goltzius《Hercules and Cacus》（1588 明暗木刻版画，CMA 1975.60）
  // 紧贴人物主体裁剪以消除左右冗余暗边，放大夜间画面占比使视觉体量与日间 Icarus 对齐
  const herculesNightCrop = { left: 340, top: 40, width: 2040, height: 3080 };
  const herculesNight = await renderNessusNightPlate({
    inputPath: herculesNightPath,
    crop: herculesNightCrop,
    widths: [640, 960, 1280],
    outDir: OUT_DIR,
    outputBase: 'hercules-night',
    preset: cli.nightPreset,
    quality: 86,
  });

  // 清理旧版夜间输出残留
  for (const w of [640, 960, 1280]) {
    for (const oldPrefix of ['laocoon-night', 'nessus-night']) {
      const stale = path.join(OUT_DIR, `${oldPrefix}-${w}.webp`);
      if (fs.existsSync(stale)) fs.unlinkSync(stale);
    }
  }

  // 4. Subcutis 局部近景（赫拉克勒斯与卡库斯烈焰搏斗局部，生成 Bayer / Atkinson / Stochastic 三套预设）
  const subcutisInfo = await renderSubcutisMultiPreset({
    inputPath: herculesNightPath,
    crop: {
      left: 940,
      top: 1620,
      width: 1200,
      height: 1680,
    },
    outDir: OUT_DIR,
    defaultPreset: cli.subcutisPreset,
  });

  const grainBytes = await generateGrainTexture();

  console.log(
    JSON.stringify(
      {
        presetsAvailable: PRESET_NAMES,
        activeSubcutisPreset: cli.subcutisPreset,
        activeGranularPreset: cli.granularPreset,
        activeNightPreset: cli.nightPreset,
        icarusDesktop,
        icarusMobile,
        icarusNegativeDesktop,
        icarusNegativeMobile,
        icarusGranularDesktop,
        icarusGranularMobile,
        icarusLuminousGranularDesktop,
        icarusLuminousGranularMobile,
        ixionPlates,
        herculesNight,
        subcutisInfo,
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
