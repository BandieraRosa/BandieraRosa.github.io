import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import {
  applyPrintPreset,
  getBlueNoiseTile,
  normalizePreset,
  smoothstep,
} from "./dither-presets.mjs";

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

/**
 * Separable 3x3 / 5x5 box approximation for fast local mean estimation (high-pass line boost).
 */
function boxBlurGray(buf, width, height, radius = 2) {
  const tmp = new Float32Array(width * height);
  const out = new Float32Array(width * height);
  const invSpan = 1 / (radius * 2 + 1);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const sx = Math.min(width - 1, Math.max(0, x + k));
        sum += buf[row + sx];
      }
      tmp[row + x] = sum * invSpan;
    }
  }

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const sy = Math.min(height - 1, Math.max(0, y + k));
        sum += tmp[sy * width + x];
      }
      out[row + x] = sum * invSpan;
    }
  }
  return out;
}

/**
 * Computes normalized tone buffer (`0 = darkest ink`, `1 = lightest paper`)
 * with optional high-pass engraved-line emphasis.
 */
export async function extractNormalizedTones({
  inputPath,
  crop,
  targetWidth = null,
  targetHeight = null,
  blackPoint = 48,
  whitePoint = 212,
  gamma = 1.0,
  lineBoost = 0.0,
  lineRadius = 3,
}) {
  let pipeline = sharp(inputPath).extract(crop).grayscale();
  if (targetWidth || targetHeight) {
    pipeline = pipeline.resize(targetWidth, targetHeight, {
      fit: "fill",
      kernel: sharp.kernel.lanczos3,
    });
  }
  const { data, info } = await pipeline
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const len = width * height;
  const tones = new Float32Array(len);
  const denom = Math.max(1, whitePoint - blackPoint);

  for (let i = 0; i < len; i++) {
    const t = clamp01((data[i] - blackPoint) / denom);
    tones[i] = Math.pow(t, gamma);
  }

  if (lineBoost > 0) {
    const localAvg = boxBlurGray(tones, width, height, lineRadius);
    for (let i = 0; i < len; i++) {
      // Positive delta means pixel is darker than its immediate engraving neighborhood (a burin stroke)
      const stroke = Math.max(0, localAvg[i] - tones[i]);
      tones[i] = clamp01(tones[i] - stroke * lineBoost);
    }
  }

  return { tones, width, height };
}

/**
 * Evaluates a radial/box or multi-lobe focus field in [0, 1] for dissolving edges into ground color.
 */
function evalFocusMask(x, y, width, height, focusConfig) {
  if (!focusConfig) return 1.0;
  const u = x / width;
  const v = y / height;

  if (focusConfig.type === "multi-ellipse") {
    let maxVal = 0;
    for (const lobe of focusConfig.lobes) {
      const dx = Math.abs(u - lobe.cx) / lobe.rx;
      const dy = Math.abs(v - lobe.cy) / lobe.ry;
      const power = lobe.power ?? 2.0;
      const dist = Math.pow(
        Math.pow(dx, power) + Math.pow(dy, power),
        1 / power,
      );
      const val =
        (1 - smoothstep(lobe.inner ?? 0.45, lobe.outer ?? 1.0, dist)) *
        (lobe.weight ?? 1.0);
      if (val > maxVal) maxVal = val;
    }
    return clamp01(maxVal);
  }

  if (focusConfig.type === "ellipse") {
    const {
      cx = 0.5,
      cy = 0.5,
      rx = 0.45,
      ry = 0.45,
      innerRatio = 0.62,
      outerRatio = 0.98,
      power = 2.0,
    } = focusConfig;
    const dx = Math.abs(u - cx) / rx;
    const dy = Math.abs(v - cy) / ry;
    const dist = Math.pow(Math.pow(dx, power) + Math.pow(dy, power), 1 / power);
    return 1 - smoothstep(innerRatio, outerRatio, dist);
  }

  if (focusConfig.type === "box") {
    const {
      left = 0.06,
      right = 0.06,
      top = 0.06,
      bottom = 0.06,
    } = focusConfig;
    const fx = Math.min(smoothstep(0, left, u), smoothstep(0, right, 1 - u));
    const fy = Math.min(smoothstep(0, top, v), smoothstep(0, bottom, 1 - v));
    return fx * fy;
  }

  return 1.0;
}

/**
 * Computes Goltzius roundel clip mask aligned with Icarus's original circular copperplate edge,
 * keeping inner engraving intact while softly clipping outside rim & Latin margin inscriptions.
 */
function evalRoundelMask(u, v, roundel = null) {
  if (!roundel) return 1.0;
  const dx = (u - roundel.cx) / roundel.r;
  const dy = (v - roundel.cy) / roundel.r;
  const dist = Math.hypot(dx, dy);
  return 1 - smoothstep(roundel.inner ?? 0.94, roundel.outer ?? 0.995, dist);
}

/**
 * Renders Icarus Negative Plate proof:
 * Ivory (#FFF8EF) engraved lines fused seamlessly onto Vermilion (#C72D20) ground.
 * Strips blank paper floor and outer circular inscription rim so linework emerges directly from #C72D20.
 */
export async function renderIcarusNegativePlate({
  inputPath,
  crop,
  widths,
  outDir,
  outputBase,
  groundRgb = [199, 45, 32],
  inkRgb = [255, 248, 239],
  preset = "none",
  quality = 78,
  alphaQuality = 76,
  roundel = { cx: 0.482, cy: 0.512, r: 0.576, inner: 0.918, outer: 0.985 },
  focus = {
    type: "multi-ellipse",
    lobes: [
      {
        cx: 0.46,
        cy: 0.49,
        rx: 0.48,
        ry: 0.47,
        inner: 0.64,
        outer: 1.04,
        power: 2.1,
        weight: 1.0,
      },
      {
        cx: 0.16,
        cy: 0.87,
        rx: 0.24,
        ry: 0.21,
        inner: 0.5,
        outer: 1.06,
        power: 2.0,
        weight: 1.0,
      },
      {
        cx: 0.89,
        cy: 0.72,
        rx: 0.18,
        ry: 0.22,
        inner: 0.42,
        outer: 1.02,
        power: 2.0,
        weight: 0.94,
      },
    ],
  },
}) {
  const outputs = [];
  for (const w of widths) {
    const outW = Math.min(w, crop.width);
    const outH = Math.round((outW * crop.height) / crop.width);
    const { tones, width, height } = await extractNormalizedTones({
      inputPath,
      crop,
      targetWidth: outW,
      targetHeight: outH,
      blackPoint: 56,
      whitePoint: 206,
      gamma: 1.12,
      lineBoost: 0.88,
      lineRadius: 4,
    });

    const localAvg = boxBlurGray(tones, width, height, 6);
    const lineBuffer = new Float32Array(width * height);
    for (let y = 0; y < height; y++) {
      const v = y / height;
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const i = row + x;
        const mask =
          evalFocusMask(x, y, width, height, focus) *
          evalRoundelMask(u, v, roundel);
        const rawDark = clamp01(1 - tones[i]);
        const localStroke = clamp01((localAvg[i] - tones[i]) * 2.35);
        const negativeDensity = clamp01(rawDark * 0.54 + localStroke * 0.8);
        const floorCleaned = smoothstep(0.11, 0.91, negativeDensity);
        lineBuffer[i] = floorCleaned * mask;
      }
    }

    let finalDensity = lineBuffer;
    if (preset && preset !== "none") {
      finalDensity = applyPrintPreset({
        tones: lineBuffer,
        width,
        height,
        preset,
        contrast: 1.08,
        grainMix: 0.55,
        softness: 0.35,
      });
    }

    const rgba = Buffer.alloc(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      const d = finalDensity[i] < 0.03 ? 0 : clamp01(finalDensity[i]);
      const o = i * 4;
      rgba[o] = inkRgb[0];
      rgba[o + 1] = inkRgb[1];
      rgba[o + 2] = inkRgb[2];
      rgba[o + 3] = Math.round(d * 255);
    }

    const outName = `${outputBase}-${w}.webp`;
    const outPath = path.join(outDir, outName);
    await sharp(rgba, { raw: { width, height, channels: 4 } })
      .webp({ quality, alphaQuality, smartSubsample: false })
      .toFile(outPath);

    const stat = fs.statSync(outPath);
    outputs.push({ outName, outPath, width, height, bytes: stat.size });
  }
  return outputs;
}

/**
 * Renders Icarus Granular Plate proof:
 * Uses fine Stochastic blue-noise FM or Atkinson dithering with 3-stop tonal anchoring
 * (#360805 deep oxblood core shadows <-> #C72D20 vermilion ground <-> #FFF8EF sunlit highlights)
 * plus macro-tone background suppression so blank sky/sea dissolve organically into #C72D20
 * while anatomical volume and muscular highlights hold sculptural relief.
 */
export async function renderIcarusGranularPlate({
  inputPath,
  crop,
  widths,
  outDir,
  outputBase,
  groundRgb = [199, 45, 32],
  shadowRgb = [46, 7, 4],
  highlightRgb = [255, 248, 239],
  preset = "stochastic",
  quality = 73,
  alphaQuality = 54,
  roundel = { cx: 0.484, cy: 0.51, r: 0.572, inner: 0.905, outer: 0.975 },
  focus = {
    type: "multi-ellipse",
    lobes: [
      {
        cx: 0.3,
        cy: 0.49,
        rx: 0.25,
        ry: 0.34,
        inner: 0.46,
        outer: 1.02,
        power: 2.0,
        weight: 1.0,
      },
      {
        cx: 0.56,
        cy: 0.55,
        rx: 0.31,
        ry: 0.24,
        inner: 0.44,
        outer: 1.0,
        power: 2.0,
        weight: 1.0,
      },
      {
        cx: 0.49,
        cy: 0.26,
        rx: 0.21,
        ry: 0.21,
        inner: 0.38,
        outer: 0.98,
        power: 2.0,
        weight: 0.92,
      },
      {
        cx: 0.135,
        cy: 0.84,
        rx: 0.135,
        ry: 0.155,
        inner: 0.24,
        outer: 0.92,
        power: 2.0,
        weight: 0.78,
      },
      {
        cx: 0.83,
        cy: 0.67,
        rx: 0.19,
        ry: 0.17,
        inner: 0.34,
        outer: 0.96,
        power: 2.0,
        weight: 0.82,
      },
      {
        cx: 0.48,
        cy: 0.86,
        rx: 0.18,
        ry: 0.095,
        inner: 0.18,
        outer: 0.9,
        power: 2.0,
        weight: 0.52,
      },
    ],
  },
}) {
  const blueNoise = getBlueNoiseTile(64);
  const outputs = [];
  const activePreset = normalizePreset(preset, "stochastic");

  for (const w of widths) {
    const outW = Math.min(w, crop.width);
    const outH = Math.round((outW * crop.height) / crop.width);
    const { tones, width, height } = await extractNormalizedTones({
      inputPath,
      crop,
      targetWidth: outW,
      targetHeight: outH,
      blackPoint: 54,
      whitePoint: 210,
      gamma: 1.04,
      lineBoost: 0.62,
      lineRadius: 3,
    });

    const len = width * height;
    const localAvg = boxBlurGray(tones, width, height, 4);

    // Fine tonal density for shadows (burin lines & core shadows -> dark oxblood grain)
    // and restrained sculpted highlights (only where adjacent to fine burin relief,
    // tapering cleanly above pure empty paper sky so no halo ribbon wraps the figure).
    const shadowRaw = new Float32Array(len);
    const lightRaw = new Float32Array(len);

    for (let y = 0; y < height; y++) {
      const v = y / height;
      const row = y * width;
      const ny = (y & 63) * 64;
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const i = row + x;
        const baseMask =
          evalFocusMask(x, y, width, height, focus) *
          evalRoundelMask(u, v, roundel);
        const bn = blueNoise[ny + (x & 63)];

        // Smooth particle dissolve: outer edges break gently into suspended grain on #C72D20
        const dissolveGate =
          baseMask >= 0.92
            ? 1.0
            : baseMask <= 0.02
              ? 0.0
              : clamp01((baseMask - bn * 0.55) / 0.45) * 0.62 + baseMask * 0.38;

        const t = tones[i];
        const stroke = Math.max(0, localAvg[i] - t);
        // Sculptural highlight intensity: peaks on sculpted bright flesh (t ~ 0.72..0.88)
        // and fades back strongly where pure open paper exceeds 0.87 so sky pockets stay #C72D20.
        const skyTaper = 1 - smoothstep(0.86, 0.965, t) * 0.82;

        const sStrength = clamp01(
          Math.pow(clamp01((0.68 - t) / 0.68), 1.1) + stroke * 0.62,
        );
        const lStrength =
          clamp01(Math.pow(clamp01((t - 0.6) / 0.31), 1.05)) * 0.88 * skyTaper;

        shadowRaw[i] = sStrength * dissolveGate;
        // Highlights tighten slightly faster near dissolving edges so periphery melts directly into red
        lightRaw[i] = lStrength * Math.pow(dissolveGate, 1.45);
      }
    }

    const ditherOpts =
      activePreset === "atkinson"
        ? { contrast: 1.1, grainMix: 0.86, softness: 0.0 }
        : activePreset === "bayer"
          ? { bayerSize: 8, contrast: 1.08, grainMix: 0.84, softness: 0.16 }
          : {
              contrast: 1.1,
              grainMix: 0.86,
              softness: 0.22,
              organicWobble: 0.036,
            };

    const shadowDithered = applyPrintPreset({
      tones: shadowRaw,
      width,
      height,
      preset: activePreset,
      ...ditherOpts,
    });
    const lightDithered = applyPrintPreset({
      tones: lightRaw,
      width,
      height,
      preset: activePreset,
      ...ditherOpts,
    });

    const rgba = Buffer.alloc(len * 4);
    for (let i = 0; i < len; i++) {
      const s = clamp01(shadowDithered[i]);
      const l = clamp01(lightDithered[i]);
      const ah = l * (1 - s * 0.72);
      const a = clamp01(1 - (1 - s) * (1 - ah));
      const o = i * 4;
      if (a <= 0.04) {
        rgba[o] = shadowRgb[0];
        rgba[o + 1] = shadowRgb[1];
        rgba[o + 2] = shadowRgb[2];
        rgba[o + 3] = 0;
      } else {
        const wS = s / a;
        const wH = ((1 - s) * ah) / a;
        rgba[o] = Math.round(
          Math.min(255, wS * shadowRgb[0] + wH * highlightRgb[0]),
        );
        rgba[o + 1] = Math.round(
          Math.min(255, wS * shadowRgb[1] + wH * highlightRgb[1]),
        );
        rgba[o + 2] = Math.round(
          Math.min(255, wS * shadowRgb[2] + wH * highlightRgb[2]),
        );
        rgba[o + 3] = Math.round(a * 255);
      }
    }

    const outName = `${outputBase}-${w}.webp`;
    const outPath = path.join(outDir, outName);
    await sharp(rgba, { raw: { width, height, channels: 4 } })
      .webp({ quality, alphaQuality, smartSubsample: false })
      .toFile(outPath);

    const stat = fs.statSync(outPath);
    outputs.push({ outName, outPath, width, height, bytes: stat.size });
  }
  return outputs;
}

/**
 * Computes blue-noise-jittered serpentine Atkinson 6/8 error-diffusion stipple
 * over an ivory-on-transparent target density field, keeping deep shadows strictly 0
 * so the vermilion ground forms dark crevices without dust noise.
 */
function quantizeLuminousStipple(
  target,
  width,
  height,
  blueNoise,
  jitter = 0.48,
) {
  const len = width * height;
  const work = Float32Array.from(target);
  const out = new Float32Array(len);

  for (let y = 0; y < height; y++) {
    const rev = (y & 1) === 1;
    const startX = rev ? width - 1 : 0;
    const endX = rev ? -1 : width;
    const dir = rev ? -1 : 1;
    const row = y * width;
    const ny = (y & 63) * 64;

    for (let x = startX; x !== endX; x += dir) {
      const i = row + x;
      if (target[i] <= 0.015) {
        out[i] = 0;
        continue;
      }
      const oldVal = clamp01(work[i]);
      const noise = blueNoise[ny + (x & 63)] - 0.5;
      const wave =
        0.032 *
        (Math.sin(x * 0.039 + y * 0.033) * 0.6 +
          Math.cos(x * 0.019 - y * 0.029) * 0.4);
      const thresh = clamp01(0.5 + noise * jitter + wave);
      const q = oldVal >= thresh ? 1.0 : 0.0;
      out[i] = q;

      const err8 = (oldVal - q) * 0.125;
      const x1 = x + dir;
      const x2 = x + dir * 2;
      const xm1 = x - dir;
      if (x1 >= 0 && x1 < width) work[row + x1] += err8;
      if (x2 >= 0 && x2 < width) work[row + x2] += err8;
      if (y + 1 < height) {
        const nextRow = (y + 1) * width;
        if (xm1 >= 0 && xm1 < width) work[nextRow + xm1] += err8;
        work[nextRow + x] += err8;
        if (x1 >= 0 && x1 < width) work[nextRow + x1] += err8;
      }
      if (y + 2 < height) {
        work[(y + 2) * width + x] += err8;
      }
    }
  }
  return out;
}

/**
 * Renders Icarus Luminous Granular Plate proof (4th Day proof):
 * Combines Negative's razor-sharp burin line carving with Granular's tactile stipple grain.
 * Bright anatomical highlights render as dense Ivory (#FFF8EF) stipple granules,
 * midtones flow through blue-noise-jittered Atkinson halftones & crisp hatching ridges,
 * and shadows dissolve transparently straight into #C72D20 Vermilion.
 */
export async function renderIcarusLuminousGranularPlate({
  inputPath,
  crop,
  widths,
  outDir,
  outputBase,
  highlightRgb = [255, 248, 239],
  quality = 76,
  alphaQuality = 62,
  roundel = { cx: 0.484, cy: 0.51, r: 0.572, inner: 0.86, outer: 0.975 },
  composition = {
    cx: 0.48,
    cy: 0.52,
    rx: 0.49,
    ry: 0.49,
    innerRatio: 0.64,
    outerRatio: 1.04,
  },
}) {
  const blueNoise = getBlueNoiseTile(64);
  const outputs = [];

  for (const w of widths) {
    const outW = Math.min(w, crop.width);
    const outH = Math.round((outW * crop.height) / crop.width);
    const { tones, width, height } = await extractNormalizedTones({
      inputPath,
      crop,
      targetWidth: outW,
      targetHeight: outH,
      blackPoint: 52,
      whitePoint: 210,
      gamma: 1.0,
      lineBoost: 0.48,
      lineRadius: 2,
    });

    const len = width * height;
    const avgSmall = boxBlurGray(tones, width, height, 2);
    const avgMed = boxBlurGray(
      tones,
      width,
      height,
      Math.max(4, Math.round(width / 64)),
    );

    const inkField = new Float32Array(len);
    const wideInk = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      inkField[i] = clamp01((0.58 - tones[i]) / 0.58);
      wideInk[i] = clamp01((0.7 - tones[i]) / 0.7);
    }
    const envClose = boxBlurGray(
      inkField,
      width,
      height,
      Math.max(4, Math.round(width / 64)),
    );
    const envWide = boxBlurGray(
      wideInk,
      width,
      height,
      Math.max(10, Math.round(width / 24)),
    );

    const target = new Float32Array(len);
    for (let y = 0; y < height; y++) {
      const v = y / height;
      const ny = (y & 63) * 64;
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const i = row + x;
        const t = tones[i];
        const stroke = clamp01((avgSmall[i] - t) * 3.0);
        const ridge = clamp01((t - avgSmall[i]) * 2.5);

        const rMask = evalRoundelMask(u, v, roundel);
        const compDist = Math.hypot(
          (u - composition.cx) / composition.rx,
          (v - composition.cy) / composition.ry,
        );
        const cMask =
          1 -
          smoothstep(composition.innerRatio, composition.outerRatio, compDist);
        const frameMask = rMask * cMask;

        const prox = clamp01(envClose[i] * 3.0 + envWide[i] * 1.55);
        const blankSky =
          smoothstep(0.68, 0.88, avgMed[i]) *
          (1 - smoothstep(0.16, 0.44, prox));
        const formGate = 1 - blankSky * 0.94;

        let lum = smoothstep(0.2, 0.83, t);
        lum = Math.pow(lum, 0.9) * 0.89;
        lum = clamp01(
          (lum + ridge * 0.28 * (1 - smoothstep(0.64, 0.9, lum))) *
            (1 - stroke * 0.88),
        );

        const bn = blueNoise[ny + (x & 63)];
        const dissolve =
          frameMask >= 0.9
            ? 1.0
            : frameMask <= 0.02
              ? 0.0
              : clamp01((frameMask - bn * 0.48) / 0.52) * 0.65 +
                frameMask * 0.35;

        target[i] = lum * formGate * dissolve;
      }
    }

    const stipple = quantizeLuminousStipple(
      target,
      width,
      height,
      blueNoise,
      0.48,
    );
    const rgba = Buffer.alloc(len * 4);
    for (let i = 0; i < len; i++) {
      const o = i * 4;
      rgba[o] = highlightRgb[0];
      rgba[o + 1] = highlightRgb[1];
      rgba[o + 2] = highlightRgb[2];
      rgba[o + 3] =
        stipple[i] > 0.05 ? Math.round(clamp01(stipple[i]) * 255) : 0;
    }

    const outName = `${outputBase}-${w}.webp`;
    const outPath = path.join(outDir, outName);
    await sharp(rgba, { raw: { width, height, channels: 4 } })
      .webp({ quality, alphaQuality, smartSubsample: false })
      .toFile(outPath);

    const stat = fs.statSync(outPath);
    outputs.push({ outName, outPath, width, height, bytes: stat.size });
  }
  return outputs;
}

/**
 * Renders Night Hero plate with Silver-Bone (#E8E2D7), deep ember crimson midtones (#48100C),
 * and organic tonal integration directly onto transparent Charcoal Obsidian (#0D0C0B) canvas
 * without hard rectangular vignette framing.
 */
export async function renderNessusNightPlate({
  inputPath,
  crop,
  widths,
  outDir,
  outputBase,
  preset = "none",
  quality = 86,
  alphaQuality = 82,
  focus = {
    type: "multi-ellipse",
    lobes: [
      {
        cx: 0.446,
        cy: 0.149,
        rx: 0.276,
        ry: 0.151,
        inner: 0.65,
        outer: 1.12,
        power: 2.0,
        weight: 1.0,
      },
      {
        cx: 0.458,
        cy: 0.482,
        rx: 0.326,
        ry: 0.353,
        inner: 0.66,
        outer: 1.1,
        power: 2.0,
        weight: 1.0,
      },
      {
        cx: 0.258,
        cy: 0.462,
        rx: 0.201,
        ry: 0.162,
        inner: 0.56,
        outer: 1.04,
        power: 2.0,
        weight: 0.96,
      },
      {
        cx: 0.295,
        cy: 0.816,
        rx: 0.213,
        ry: 0.151,
        inner: 0.58,
        outer: 1.12,
        power: 2.0,
        weight: 1.0,
      },
      {
        cx: 0.672,
        cy: 0.775,
        rx: 0.301,
        ry: 0.202,
        inner: 0.6,
        outer: 1.04,
        power: 2.0,
        weight: 1.0,
      },
    ],
  },
}) {
  const activePreset =
    preset && preset !== "none" ? normalizePreset(preset, "bayer") : "none";
  const blueNoise = getBlueNoiseTile(64);
  const outputs = [];
  const bgRgb = [13, 12, 11];
  const crimsonRgb = [72, 16, 12];
  const boneRgb = [232, 226, 215];

  for (const w of widths) {
    const outW = Math.min(w, crop.width);
    const outH = Math.round((outW * crop.height) / crop.width);
    const {
      tones: rawTones,
      width,
      height,
    } = await extractNormalizedTones({
      inputPath,
      crop,
      targetWidth: outW,
      targetHeight: outH,
      blackPoint: 50,
      whitePoint: 212,
      gamma: 1.22,
      lineBoost: 0.18,
      lineRadius: 2,
    });

    const tones =
      activePreset === "none"
        ? rawTones
        : applyPrintPreset({
            tones: rawTones,
            width,
            height,
            preset: activePreset,
            bayerSize: 8,
            contrast: 1.06,
            grainMix: 0.42,
            softness: activePreset === "atkinson" ? 0.0 : 0.28,
          });

    const rgba = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) {
      const v = y / height;
      const ny = (y & 63) * 64;
      const rimY = Math.min(
        smoothstep(0.008, 0.036, v),
        smoothstep(0.008, 0.036, 1 - v),
      );
      const row = y * width;
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const rimX = Math.min(
          smoothstep(0.008, 0.036, u),
          smoothstep(0.008, 0.036, 1 - u),
        );
        const spot = evalFocusMask(x, y, width, height, focus) * rimX * rimY;
        const bNoise = (blueNoise[ny + (x & 63)] - 0.5) * 0.09;
        const i = row + x;

        // Peripheral shadow dissolution: woodcut recesses vanish directly into #0D0C0B obsidian,
        // keeping focal anatomy razor crisp while melting outer edges organically into night canvas.
        const localFloor =
          0.15 + (1 - spot) * 0.64 + bNoise * (1 - spot * 0.85);
        const t = clamp01(
          smoothstep(localFloor, 0.92, tones[i]) * Math.pow(spot, 0.24),
        );

        const [r, g, b] =
          t < 0.34
            ? mixRgb(bgRgb, crimsonRgb, t / 0.34)
            : mixRgb(crimsonRgb, boneRgb, (t - 0.34) / 0.66);
        const alpha = smoothstep(0.015, 0.14, t);

        const o = i * 4;
        rgba[o] = r;
        rgba[o + 1] = g;
        rgba[o + 2] = b;
        rgba[o + 3] = Math.round(alpha * 255);
      }
    }

    const outName = `${outputBase}-${w}.webp`;
    const outPath = path.join(outDir, outName);
    await sharp(rgba, { raw: { width, height, channels: 4 } })
      .webp({ quality, alphaQuality, smartSubsample: false })
      .toFile(outPath);

    const stat = fs.statSync(outPath);
    outputs.push({ outName, outPath, width, height, bytes: stat.size });
  }
  return outputs;
}

function mapSubcutisTriToneRgb(level) {
  // level: 2 = Bone Highlight (#EBE6DF), 1 = Ember Red (#C83E26), 0 = Charcoal Obsidian (#070606)
  if (level >= 2) return [235, 230, 223];
  if (level >= 1) return [200, 62, 38];
  return [7, 6, 6];
}

function writeSubcutisTriToneBuffer(width, height, getLevel) {
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      const [r, g, b] = mapSubcutisTriToneRgb(getLevel(x, y, idx));
      const o = idx * 4;
      rgba[o] = r;
      rgba[o + 1] = g;
      rgba[o + 2] = b;
      rgba[o + 3] = 255;
    }
  }
  return rgba;
}

/**
 * Generates Subcutis close-up source PNG (360x504) plus precomputed 440x616 nearest-neighbor
 * Subcutis tri-tone print derivatives (#070606 / #C83E26 / #EBE6DF) across all 3 presets
 * (`bayer`, `atkinson`, `stochastic`) and writes the selected preset as `subcutis-dither-fallback.png`.
 */
export async function renderSubcutisMultiPreset({
  inputPath,
  crop,
  outDir,
  defaultPreset = "bayer",
  sourceWidth = 360,
  sourceHeight = 504,
  ditherWidth = 220,
  ditherHeight = 308,
  outWidth = 440,
  outHeight = 616,
}) {
  const sourcePath = path.join(outDir, "subcutis-source.png");
  const raw = await sharp(inputPath)
    .extract(crop)
    .grayscale()
    .resize(sourceWidth, sourceHeight, { kernel: sharp.kernel.lanczos3 })
    .raw()
    .toBuffer();

  const normGray = Buffer.alloc(sourceWidth * sourceHeight);
  for (let i = 0; i < raw.length; i++) {
    const t = clamp01((raw[i] - 58) / (212 - 58));
    normGray[i] = Math.round(Math.pow(t, 1.35) * 255);
  }
  await sharp(normGray, {
    raw: { width: sourceWidth, height: sourceHeight, channels: 1 },
  })
    .png({ compressionLevel: 9 })
    .toFile(sourcePath);

  const { data: dData } = await sharp(sourcePath)
    .resize(ditherWidth, ditherHeight, { kernel: sharp.kernel.lanczos3 })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const bayer4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  const blueNoise = getBlueNoiseTile(64);
  const presetResults = {};

  // 1. Bayer 4x4 (regular, mechanical)
  {
    const rgba = writeSubcutisTriToneBuffer(
      ditherWidth,
      ditherHeight,
      (x, y, idx) => {
        const lum = dData[idx] / 255;
        const threshold = (bayer4[y & 3][x & 3] + 0.5) / 16;
        if (lum > threshold + 0.12) return 2;
        if (lum > threshold - 0.05) return 1;
        return 0;
      },
    );
    const fileName = "subcutis-dither-bayer.png";
    const filePath = path.join(outDir, fileName);
    await sharp(rgba, {
      raw: { width: ditherWidth, height: ditherHeight, channels: 4 },
    })
      .resize(outWidth, outHeight, { kernel: sharp.kernel.nearest })
      .png({ compressionLevel: 9 })
      .toFile(filePath);
    presetResults.bayer = {
      fileName,
      filePath,
      bytes: fs.statSync(filePath).size,
    };
  }

  // 2. Atkinson 6/8 serpentine error diffusion (crisp, retro-digital with ember-red seams)
  {
    const len = ditherWidth * ditherHeight;
    const work = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      // Crisp slight contrast expansion for woodcut/etching edge clarity
      work[i] = clamp01((dData[i] / 255 - 0.5) * 1.12 + 0.5);
    }
    const levels = new Uint8Array(len);
    for (let y = 0; y < ditherHeight; y++) {
      const rev = (y & 1) === 1;
      const startX = rev ? ditherWidth - 1 : 0;
      const endX = rev ? -1 : ditherWidth;
      const dir = rev ? -1 : 1;
      const row = y * ditherWidth;
      for (let x = startX; x !== endX; x += dir) {
        const idx = row + x;
        const oldVal = clamp01(work[idx]);
        let quant;
        let level;
        if (oldVal >= 0.56) {
          level = 2;
          quant = 1.0;
        } else if (oldVal >= 0.36) {
          level = 1;
          quant = 0.46;
        } else {
          level = 0;
          quant = 0.0;
        }
        levels[idx] = level;
        const err8 = (oldVal - quant) * 0.125;
        const x1 = x + dir;
        const x2 = x + dir * 2;
        const xm1 = x - dir;
        if (x1 >= 0 && x1 < ditherWidth) work[row + x1] += err8;
        if (x2 >= 0 && x2 < ditherWidth) work[row + x2] += err8;
        if (y + 1 < ditherHeight) {
          const nextRow = (y + 1) * ditherWidth;
          if (xm1 >= 0 && xm1 < ditherWidth) work[nextRow + xm1] += err8;
          work[nextRow + x] += err8;
          if (x1 >= 0 && x1 < ditherWidth) work[nextRow + x1] += err8;
        }
        if (y + 2 < ditherHeight) {
          work[(y + 2) * ditherWidth + x] += err8;
        }
      }
    }
    const rgba = writeSubcutisTriToneBuffer(
      ditherWidth,
      ditherHeight,
      (_x, _y, idx) => levels[idx],
    );
    const fileName = "subcutis-dither-atkinson.png";
    const filePath = path.join(outDir, fileName);
    await sharp(rgba, {
      raw: { width: ditherWidth, height: ditherHeight, channels: 4 },
    })
      .resize(outWidth, outHeight, { kernel: sharp.kernel.nearest })
      .png({ compressionLevel: 9 })
      .toFile(filePath);
    presetResults.atkinson = {
      fileName,
      filePath,
      bytes: fs.statSync(filePath).size,
    };
  }

  // 3. Stochastic blue-noise FM + organic paper fiber modulation (fine, hazy, organic)
  {
    const rgba = writeSubcutisTriToneBuffer(
      ditherWidth,
      ditherHeight,
      (x, y, idx) => {
        const lum = dData[idx] / 255;
        const wave =
          0.032 *
          (Math.sin(x * 0.065 + y * 0.041) * 0.6 +
            Math.cos(x * 0.031 - y * 0.053) * 0.4);
        const threshold = clamp01(blueNoise[(y & 63) * 64 + (x & 63)] + wave);
        if (lum > threshold + 0.11) return 2;
        if (lum > threshold - 0.06) return 1;
        return 0;
      },
    );
    const fileName = "subcutis-dither-stochastic.png";
    const filePath = path.join(outDir, fileName);
    await sharp(rgba, {
      raw: { width: ditherWidth, height: ditherHeight, channels: 4 },
    })
      .resize(outWidth, outHeight, { kernel: sharp.kernel.nearest })
      .png({ compressionLevel: 9 })
      .toFile(filePath);
    presetResults.stochastic = {
      fileName,
      filePath,
      bytes: fs.statSync(filePath).size,
    };
  }

  const chosen = normalizePreset(defaultPreset, "bayer");
  const fallbackPath = path.join(outDir, "subcutis-dither-fallback.png");
  fs.copyFileSync(presetResults[chosen].filePath, fallbackPath);

  return {
    sourceBytes: fs.statSync(sourcePath).size,
    fallbackBytes: fs.statSync(fallbackPath).size,
    defaultPreset: chosen,
    presets: presetResults,
  };
}

/**
 * Computes normalized luminance box contrast (mean |tones - localFine|) over a wider radius
 * to naturally isolate drawn lithographic crayon texture from flat blank paper margins.
 */
function computeCrayonTextureField(tones, localFine, width, height, radius) {
  const diff = new Float32Array(width * height);
  for (let i = 0; i < diff.length; i++) {
    diff[i] = Math.abs(tones[i] - localFine[i]);
  }
  return boxBlurGray(diff, width, height, radius);
}

/**
 * Generates three continuous-tone lithograph proofs of Odilon Redon's
 * *The Eye, Like a Strange Balloon, Mounts toward Infinity* (1882),
 * preserving eyeball, suspension cords, horizon, and sky spatial structure:
 *   - `noir`: Original Noir (authentic stone-litho polarity & paper warmth)
 *   - `negative`: Silver Negative (calibrated nocturnal tone inversion onto #0D0C0B)
 *   - `lunar`: Lunar Print (continuous grayscale, local tonal calibration & natural obsidian melt)
 */
export async function renderRedonInfinityProofs({
  inputPath,
  crop,
  widths,
  outDir,
  outputBase = "redon-infinity",
  proofs = ["noir", "negative", "lunar"],
  quality = 88,
  alphaQuality = 88,
}) {
  const obsidianRgb = [13, 12, 11]; // #0D0C0B
  const paperRgb = [224, 218, 208]; // archival warm stone highlight
  const charcoalRgb = [17, 15, 14]; // authentic lithographic noir black
  const slateRgb = [74, 70, 65]; // nocturnal twilight cloud slate
  const silverLightRgb = [228, 223, 214]; // moonlight highlight (#E4DFD6)

  const results = {};

  for (const w of widths) {
    const outW = Math.min(w, crop.width);
    const outH = Math.round((outW * crop.height) / crop.width);
    const { tones, width, height } = await extractNormalizedTones({
      inputPath,
      crop,
      targetWidth: outW,
      targetHeight: outH,
      blackPoint: 24,
      whitePoint: 226,
      gamma: 1.04,
      lineBoost: 0,
    });

    const localBroad = boxBlurGray(
      tones,
      width,
      height,
      Math.max(10, Math.round(width * 0.028)),
    );
    const localFine = boxBlurGray(
      tones,
      width,
      height,
      Math.max(2, Math.round(width * 0.004)),
    );
    const crayonField = computeCrayonTextureField(
      tones,
      localFine,
      width,
      height,
      Math.max(8, Math.round(width * 0.02)),
    );

    for (const proof of proofs) {
      const rgba = Buffer.alloc(width * height * 4);
      for (let y = 0; y < height; y++) {
        const v = y / height;
        const row = y * width;
        // 仅在最外缘柔和融入 #0D0C0B，保持中间天空、眼球、悬索与地平线完全连贯
        const edgeY = Math.min(
          smoothstep(0.0, 0.1, v),
          smoothstep(0.0, 0.11, 1 - v),
        );
        const horizonNear = 1 - smoothstep(0.0, 0.06, Math.abs(v - 0.728));
        const earthWeight = smoothstep(0.715, 0.752, v);
        const skyWeight = 1 - earthWeight;

        for (let x = 0; x < width; x++) {
          const u = x / width;
          const i = row + x;
          const t = tones[i];
          const detail = t - localFine[i];
          const edgeX = Math.min(
            smoothstep(0.0, 0.11, u),
            smoothstep(0.0, 0.11, 1 - u),
          );
          const melt = clamp01(edgeX * edgeY);

          let r;
          let g;
          let b;
          let alpha = 255;

          if (proof === "noir") {
            const calibrated = clamp01(
              smoothstep(0.04, 0.96, t + detail * 0.14),
            );
            [r, g, b] = mixRgb(charcoalRgb, paperRgb, calibrated);
            alpha = 255;
          } else if (proof === "negative") {
            const inv = clamp01(Math.pow(1 - t, 1.15) - detail * 0.22);
            const fade =
              Math.min(smoothstep(0.0, 0.05, u), smoothstep(0.0, 0.05, 1 - u)) *
              Math.min(smoothstep(0.0, 0.05, v), smoothstep(0.0, 0.06, 1 - v));
            const sig = inv * fade;
            [r, g, b] = mixRgb(obsidianRgb, silverLightRgb, sig);
            alpha = Math.round(smoothstep(0.015, 0.14, sig) * 255);
          } else {
            // Lunar Print：连续灰阶 + 局部明暗校准 + 与 #0D0C0B 满版自然融底（无矩形边框、无圆形光斑）
            const strokeStrength = Math.max(0, localBroad[i] - t);
            // 用平滑、宽幅的大气包络（随水平与天顶缓慢消散）配合石版画原有纸纹颗粒打破一切几何边界
            const radialX = (u - 0.48) / 0.42;
            const radialSkyY = (v - 0.46) / 0.4;
            const skyAtmosphere = Math.exp(
              -(radialX * radialX + radialSkyY * radialSkyY),
            );
            const horizonSoftX =
              smoothstep(0.0, 0.24, u) * smoothstep(0.0, 0.28, 1 - u);
            const skyMistBreakup = clamp01(
              skyAtmosphere * (0.42 + 0.58 * (1 - smoothstep(0.66, 0.9, t))) +
                crayonField[i] * 2.6 +
                detail * 0.45,
            );

            // 眼球 sclera（收束在眼睑内缘，既保留完整月牙眼白高光又不在睫毛外生出人工光圈）
            const eyeApertureX = (u - 0.495) / 0.125;
            const eyeApertureY = (v - 0.246) / 0.092;
            const insideScleraAperture = Math.exp(
              -(eyeApertureX * eyeApertureX + eyeApertureY * eyeApertureY),
            );
            const scleraHighlight =
              smoothstep(0.68, 0.9, t) * insideScleraAperture;

            // 让悬挂细索在暗空薄雾上保持精细暗刻轮廓，周围云隙带出宽幅自然微光
            const cloudGlow =
              smoothstep(0.4, 0.8, localBroad[i]) *
              (0.24 + 0.76 * smoothstep(0.24, 0.68, t));
            const skyInkDark = smoothstep(0.07, 0.34, t);
            const cordGondolaCorridor = Math.exp(
              -(((u - 0.49) / 0.22) ** 2 + ((v - 0.48) / 0.16) ** 2),
            );
            const cordBackdrop =
              cordGondolaCorridor * smoothstep(0.3, 0.86, t) * 0.34;

            const horizonCloudLeft =
              Math.exp(
                -(((u - 0.16) / 0.15) ** 2 + ((v - 0.712) / 0.045) ** 2),
              ) *
              smoothstep(0.45, 0.82, t) *
              horizonSoftX;

            const skyCalibrated = clamp01(
              scleraHighlight * 0.98 +
                (cloudGlow * 0.3 * skyMistBreakup +
                  cordBackdrop +
                  horizonCloudLeft * 0.72 +
                  Math.max(0, detail) * 0.3) *
                  (0.12 + 0.88 * skyInkDark),
            );

            // 地平线与前景沼泽：深黑土地直接落入 #0D0C0B，仅月光照亮的芦苇、远岸地平线及微波自然浮现后柔和溶入两侧边缘
            const horizonLineGleam =
              horizonNear * smoothstep(0.38, 0.82, t) * 0.48 * horizonSoftX;
            const reedMoonlight =
              smoothstep(0.55, 0.86, t) * 0.84 + Math.max(0, detail) * 0.38;
            const earthBottomFade = smoothstep(0.0, 0.2, 1 - v);
            const earthCalibrated = clamp01(
              (reedMoonlight * horizonSoftX * earthBottomFade +
                horizonLineGleam) *
                (0.2 + 0.8 * smoothstep(0.16, 0.42, t)) +
                strokeStrength * 0.24 * horizonNear * horizonSoftX,
            );

            const finalLum = clamp01(
              skyCalibrated * skyWeight + earthCalibrated * earthWeight,
            );
            [r, g, b] =
              finalLum < 0.36
                ? mixRgb(obsidianRgb, slateRgb, finalLum / 0.36)
                : mixRgb(slateRgb, silverLightRgb, (finalLum - 0.36) / 0.64);

            // 透明边界柔和贴合真实有效明度与宽幅左右/上下溶边，完全融入 #0D0C0B
            const naturalRim =
              smoothstep(0.0, 0.2, u) *
              smoothstep(0.0, 0.28, 1 - u) *
              smoothstep(0.0, 0.12, v) *
              smoothstep(0.0, 0.18, 1 - v);
            const skyPresence = Math.max(
              skyAtmosphere *
                (0.24 + 0.76 * smoothstep(0.02, 0.25, skyCalibrated)),
              horizonNear * horizonSoftX * 0.65,
            );
            alpha = Math.round(
              clamp01(
                skyWeight *
                  smoothstep(
                    0.015,
                    0.16,
                    skyCalibrated + crayonField[i] * 0.55,
                  ) *
                  naturalRim +
                  skyWeight *
                    skyPresence *
                    cordGondolaCorridor *
                    naturalRim *
                    0.82 +
                  earthWeight *
                    smoothstep(0.015, 0.14, earthCalibrated) *
                    earthBottomFade *
                    horizonSoftX,
              ) * 255,
            );
          }

          const o = i * 4;
          rgba[o] = r;
          rgba[o + 1] = g;
          rgba[o + 2] = b;
          rgba[o + 3] = alpha;
        }
      }

      const fileName = `${outputBase}-${proof}-${w}.webp`;
      const outPath = path.join(outDir, fileName);
      await sharp(rgba, { raw: { width, height, channels: 4 } })
        .webp({ quality, alphaQuality, smartSubsample: false })
        .toFile(outPath);

      results[proof] ??= [];
      results[proof].push({
        fileName,
        outPath,
        width,
        height,
        bytes: fs.statSync(outPath).size,
      });
    }
  }

  return results;
}

/**
 * O(W*H) integral-image box mean filter for exact micro-radius grain & sclera mask smoothing.
 */
function integralBlurGray(buf, width, height, radius) {
  const integ = new Float64Array((width + 1) * (height + 1));
  for (let y = 1; y <= height; y++) {
    let rowSum = 0;
    const sRow = (y - 1) * width;
    const iRow = y * (width + 1);
    const pRow = (y - 1) * (width + 1);
    for (let x = 1; x <= width; x++) {
      rowSum += buf[sRow + x - 1];
      integ[iRow + x] = integ[pRow + x] + rowSum;
    }
  }
  const dst = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius) + 1;
    const dRow = y * width;
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius) + 1;
      dst[dRow + x] =
        (integ[y1 * (width + 1) + x1] -
          integ[y0 * (width + 1) + x1] -
          integ[y1 * (width + 1) + x0] +
          integ[y0 * (width + 1) + x0]) /
        ((x1 - x0) * (y1 - y0));
    }
  }
  return dst;
}

/**
 * Isolates the eyeball sclera naturally via border flood-fill and short geodesic expansion:
 * eliminates hardcoded geometric ellipses while halting strictly at the dark orbital ring.
 */
function extractGeodesicScleraMask(tones, width, height) {
  const n = width * height;
  const inkWall = new Uint8Array(n);
  const sealR = Math.max(1, Math.round(width * 0.0018));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (tones[y * width + x] < 0.6) {
        for (let dy = -sealR; dy <= sealR; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= height) continue;
          for (let dx = -sealR; dx <= sealR; dx++) {
            const xx = x + dx;
            if (xx >= 0 && xx < width) inkWall[yy * width + xx] = 1;
          }
        }
      }
    }
  }

  const outside = new Uint8Array(n);
  const queue = new Int32Array(n);
  let qHead = 0;
  let qTail = 0;
  for (let x = 0; x < width; x++) {
    if (!inkWall[x]) {
      outside[x] = 1;
      queue[qTail++] = x;
    }
    const bot = (height - 1) * width + x;
    if (!inkWall[bot] && !outside[bot]) {
      outside[bot] = 1;
      queue[qTail++] = bot;
    }
  }
  for (let y = 0; y < height; y++) {
    const left = y * width;
    const right = y * width + (width - 1);
    if (!inkWall[left] && !outside[left]) {
      outside[left] = 1;
      queue[qTail++] = left;
    }
    if (!inkWall[right] && !outside[right]) {
      outside[right] = 1;
      queue[qTail++] = right;
    }
  }
  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0 && !outside[idx - 1] && !inkWall[idx - 1]) {
      outside[idx - 1] = 1;
      queue[qTail++] = idx - 1;
    }
    if (x + 1 < width && !outside[idx + 1] && !inkWall[idx + 1]) {
      outside[idx + 1] = 1;
      queue[qTail++] = idx + 1;
    }
    if (y > 0 && !outside[idx - width] && !inkWall[idx - width]) {
      outside[idx - width] = 1;
      queue[qTail++] = idx - width;
    }
    if (y + 1 < height && !outside[idx + width] && !inkWall[idx + width]) {
      outside[idx + width] = 1;
      queue[qTail++] = idx + width;
    }
  }

  const visited = new Uint8Array(n);
  let bestPixels = [];
  for (let i = 0; i < n; i++) {
    if (!outside[i] && !inkWall[i] && !visited[i]) {
      const comp = [i];
      let head = 0;
      visited[i] = 1;
      while (head < comp.length) {
        const p = comp[head++];
        const x = p % width;
        const y = (p - x) / width;
        if (x > 0 && !outside[p - 1] && !inkWall[p - 1] && !visited[p - 1]) {
          visited[p - 1] = 1;
          comp.push(p - 1);
        }
        if (
          x + 1 < width &&
          !outside[p + 1] &&
          !inkWall[p + 1] &&
          !visited[p + 1]
        ) {
          visited[p + 1] = 1;
          comp.push(p + 1);
        }
        if (
          y > 0 &&
          !outside[p - width] &&
          !inkWall[p - width] &&
          !visited[p - width]
        ) {
          visited[p - width] = 1;
          comp.push(p - width);
        }
        if (
          y + 1 < height &&
          !outside[p + width] &&
          !inkWall[p + width] &&
          !visited[p + width]
        ) {
          visited[p + width] = 1;
          comp.push(p + width);
        }
      }
      if (comp.length > bestPixels.length) bestPixels = comp;
    }
  }

  // Smoothly cover shaded cross-hatching inside the orbital bowl while halting at dark ink
  const geoDist = new Int16Array(n).fill(-1);
  const maxSteps = Math.max(8, Math.round(width * 0.015));
  let gh = 0;
  let gt = 0;
  for (const p of bestPixels) {
    geoDist[p] = 0;
    queue[gt++] = p;
  }
  while (gh < gt) {
    const p = queue[gh++];
    const d = geoDist[p];
    if (d >= maxSteps) continue;
    const x = p % width;
    const y = (p - x) / width;
    const tryPush = (nb) => {
      if (geoDist[nb] === -1 && tones[nb] >= 0.34) {
        geoDist[nb] = d + 1;
        queue[gt++] = nb;
      }
    };
    if (x > 0) tryPush(p - 1);
    if (x + 1 < width) tryPush(p + 1);
    if (y > 0) tryPush(p - width);
    if (y + 1 < height) tryPush(p + width);
  }

  const rawMask = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (geoDist[i] >= 0) {
      rawMask[i] = 1 - smoothstep(0, maxSteps, geoDist[i]);
    }
  }
  return integralBlurGray(
    rawMask,
    width,
    height,
    Math.max(2, Math.round(width * 0.0022)),
  );
}

/**
 * Measures fine paper interstices trapped on opposite sides by dark ink strokes
 * so radial eyelash rays and cross-hatching illuminate without outer silhouette halos.
 */
function computeTrappedIntersticeField(tones, width, height) {
  const n = width * height;
  const slit = new Float32Array(n);
  const stepD = Math.max(3, Math.round(width * 0.0045));
  for (let y = stepD; y < height - stepD; y++) {
    const row = y * width;
    for (let x = stepD; x < width - stepD; x++) {
      const i = row + x;
      const hPair = Math.min(0.75 - tones[i - stepD], 0.75 - tones[i + stepD]);
      const vPair = Math.min(
        0.75 - tones[i - stepD * width],
        0.75 - tones[i + stepD * width],
      );
      const d1Pair = Math.min(
        0.75 - tones[i - stepD * width - stepD],
        0.75 - tones[i + stepD * width + stepD],
      );
      const d2Pair = Math.min(
        0.75 - tones[i - stepD * width + stepD],
        0.75 - tones[i + stepD * width - stepD],
      );
      slit[i] = clamp01(Math.max(hPair, vPair, d1Pair, d2Pair) * 3.0);
    }
  }
  return integralBlurGray(slit, width, height, 1);
}

/**
 * Generates Subcutis Spectral Print derivatives of Odilon Redon's
 * *Everywhere Eyeballs Are Aflame* (1888, CMA 1927.477.10):
 * Continuous grayscale preserving full sclera gradation via topological extraction,
 * authentic lithographic crayon grain, crisp radial rays, and deep #070606 space
 * without geometric masks, wide blur halos, binary dithering, or red glow.
 */
export async function renderRedonAflameSpectralPlate({
  inputPath,
  crop,
  widths,
  outDir,
  outputBase = "subcutis-aflame",
  quality = 88,
  alphaQuality = 88,
}) {
  const abyssRgb = [7, 6, 6]; // #070606
  const mistRgb = [74, 70, 65]; // charcoal smoke midtone
  const boneRgb = [235, 230, 223]; // #EBE6DF spectral silver highlight

  const outputs = [];
  for (const w of widths) {
    const outW = Math.min(w, crop.width);
    const outH = Math.round((outW * crop.height) / crop.width);
    const { tones, width, height } = await extractNormalizedTones({
      inputPath,
      crop,
      targetWidth: outW,
      targetHeight: outH,
      blackPoint: 22,
      whitePoint: 234,
      gamma: 1.0,
      lineBoost: 0,
    });

    const scleraMask = extractGeodesicScleraMask(tones, width, height);
    const microBlur = integralBlurGray(
      tones,
      width,
      height,
      Math.max(2, Math.round(width * 0.0022)),
    );
    const localGrain = computeCrayonTextureField(
      tones,
      microBlur,
      width,
      height,
      Math.max(2, Math.round(width * 0.0032)),
    );
    const trappedSlits = computeTrappedIntersticeField(tones, width, height);
    const rgba = Buffer.alloc(width * height * 4);

    for (let y = 0; y < height; y++) {
      const v = y / height;
      const row = y * width;
      const edgeY = smoothstep(0.0, 0.08, v) * smoothstep(0.0, 0.12, 1 - v);
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const i = row + x;
        const t = tones[i];
        const hi = t - microBlur[i];
        const edgeX = smoothstep(0.0, 0.09, u) * smoothstep(0.0, 0.18, 1 - u);
        const outerMelt = edgeX * edgeY;

        // 1. 眼球内部虹膜与下弧交叉阴影自然连续明暗，保留立体球面质感，无任何几何黑色凹陷
        const scleraTone = clamp01(
          scleraMask[i] * Math.pow(smoothstep(0.18, 0.96, t), 1.32),
        );

        // 2. 真实碳粉烟云、交叉排线、山岩刻面与放射状刻痕缝隙（零外部轮廓平滑光晕）
        const darkInkKeep = smoothstep(0.06, 0.24, t);
        const charcoalGrain = clamp01(localGrain[i] * 11.5);
        const shadedAtmosphere =
          smoothstep(0.22, 0.76, t) *
          clamp01((0.77 - t) * 2.2) *
          (0.36 + charcoalGrain * 0.64);
        const slitHighlight =
          trappedSlits[i] * smoothstep(0.32, 0.86, t) * charcoalGrain * 0.62;
        const sharpChalk =
          Math.max(0, hi) *
          clamp01(charcoalGrain * 1.4 + trappedSlits[i]) *
          1.65;

        const nonSclera =
          (1 - scleraMask[i]) *
          ((shadedAtmosphere * 0.68 + slitHighlight + sharpChalk) *
            (0.14 + 0.86 * darkInkKeep));

        const rawLum = Math.max(scleraTone, nonSclera);
        const rimBreak =
          outerMelt < 0.99
            ? clamp01(outerMelt * (0.85 + Math.min(0.35, charcoalGrain * 0.35)))
            : 1.0;
        const lum = clamp01(rawLum * rimBreak);

        const [r, g, b] =
          lum < 0.36
            ? mixRgb(abyssRgb, mistRgb, lum / 0.36)
            : mixRgb(mistRgb, boneRgb, (lum - 0.36) / 0.64);

        const alpha = smoothstep(0.015, 0.14, lum) * rimBreak;
        const o = i * 4;
        rgba[o] = r;
        rgba[o + 1] = g;
        rgba[o + 2] = b;
        rgba[o + 3] = Math.round(alpha * 255);
      }
    }

    const outName = `${outputBase}-${w}.webp`;
    const outPath = path.join(outDir, outName);
    await sharp(rgba, { raw: { width, height, channels: 4 } })
      .webp({ quality, alphaQuality, smartSubsample: false })
      .toFile(outPath);

    outputs.push({
      outName,
      outPath,
      width,
      height,
      bytes: fs.statSync(outPath).size,
    });
  }
  return outputs;
}
