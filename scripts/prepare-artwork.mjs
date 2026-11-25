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

async function generateSubcutisAssets(inputPath, crop) {
  const w = 360;
  const h = 504;
  const { data } = await sharp(inputPath)
    .extract(crop)
    .grayscale()
    .resize(w, h)
    .raw()
    .toBuffer({ resolveWithObject: true });

  // 保持正相明暗关系（高光骨白、刻痕焦黑、边缘余烬红），提高明暗雕塑感
  const normGray = Buffer.alloc(w * h);
  for (let i = 0; i < data.length; i++) {
    const t = clamp01((data[i] - 58) / (212 - 58));
    normGray[i] = Math.round(Math.pow(t, 1.35) * 255);
  }
  const sourceOut = path.join(OUT_DIR, 'subcutis-source.png');
  await sharp(normGray, { raw: { width: w, height: h, channels: 1 } })
    .png({ compressionLevel: 9 })
    .toFile(sourceOut);

  const dw = 220;
  const dh = 308;
  const { data: dData } = await sharp(sourceOut)
    .resize(dw, dh)
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const bayer4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  const rgba = Buffer.alloc(dw * dh * 4);
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const idx = y * dw + x;
      const lum = dData[idx] / 255;
      const threshold = (bayer4[y & 3][x & 3] + 0.5) / 16;
      const outIdx = idx * 4;
      if (lum > threshold + 0.12) {
        // #EBE6DF 高光骨白
        rgba[outIdx] = 235;
        rgba[outIdx + 1] = 230;
        rgba[outIdx + 2] = 223;
      } else if (lum > threshold - 0.05) {
        // #C83E26 余烬红边缘过渡
        rgba[outIdx] = 200;
        rgba[outIdx + 1] = 62;
        rgba[outIdx + 2] = 38;
      } else {
        // #070606 焦黑阴影
        rgba[outIdx] = 7;
        rgba[outIdx + 1] = 6;
        rgba[outIdx + 2] = 6;
      }
      rgba[outIdx + 3] = 255;
    }
  }

  const fallbackOut = path.join(OUT_DIR, 'subcutis-dither-fallback.png');
  await sharp(rgba, { raw: { width: dw, height: dh, channels: 4 } })
    .resize(440, 616, { kernel: sharp.kernel.nearest })
    .png({ compressionLevel: 9 })
    .toFile(fallbackOut);

  return {
    sourceBytes: fs.statSync(sourceOut).size,
    fallbackBytes: fs.statSync(fallbackOut).size,
  };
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
  const icarusPath = path.join(MASTERS_DIR, 'icarus-343580.jpg');
  const ixionPath = path.join(MASTERS_DIR, 'ixion-343582.jpg');
  const laocoonPath = path.join(MASTERS_DIR, 'candidate-343592.jpg');

  for (const p of [icarusPath, ixionPath, laocoonPath]) {
    if (!fs.existsSync(p)) {
      throw new Error(`缺少馆藏原图: ${p}`);
    }
  }

  const VERMILION = [199, 45, 32]; // #C72D20
  const DEEP_VERMILION = [143, 29, 20]; // #8F1D14
  const IVORY = [255, 248, 239]; // #FFF8EF
  const CHARCOAL = [13, 12, 11]; // #0D0C0B
  const NIGHT_CRIMSON_SHADOW = [26, 12, 11]; // 微弱暗红深影
  const BONE_MUTED = [208, 202, 192]; // 低饱和暗夜骨白纸光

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

  // 3. Night Hero：Marco Dente《Laocoön》低调明暗对比（高光骨白、刻痕炭黑、四周融入夜色）
  const laocoonNightCrop = { left: 135, top: 120, width: 2570, height: 3175 };
  const laocoonNight = await renderDuotonePlate({
    inputPath: laocoonPath,
    crop: laocoonNightCrop,
    blackPoint: 62,
    whitePoint: 222,
    gamma: 1.5,
    inkRgb: CHARCOAL,
    deepInkRgb: NIGHT_CRIMSON_SHADOW,
    paperRgb: BONE_MUTED,
    edgeFade: 0.08,
    widths: [640, 960, 1280],
    outputBase: 'laocoon-night',
    quality: 78,
  });

  // 4. Subcutis 局部近景（肩颈与紧握蛇身之手）
  const subcutisInfo = await generateSubcutisAssets(laocoonPath, {
    left: 1080,
    top: 880,
    width: 1000,
    height: 1400,
  });

  const grainBytes = await generateGrainTexture();

  console.log(
    JSON.stringify(
      {
        icarusDesktop,
        icarusMobile,
        ixionPlates,
        laocoonNight,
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
