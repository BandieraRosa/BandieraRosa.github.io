/**
 * Shared digital print & halftone preset engine for Bandiera / Subcutis.
 * Supports three curated material presets across build-time plates and runtime canvas:
 * - `bayer`: Ordered recursive matrix — regular, geometric, mechanical.
 * - `atkinson`: Bill Atkinson 6/8 error diffusion — crisp contours, retro-digital poise.
 * - `stochastic`: Void-and-Cluster blue noise + organic paper modulation — fine, hazy, organic.
 */

export const PRINT_PRESETS = Object.freeze({
  bayer: {
    id: "bayer",
    label: "Bayer",
    character: "Regular, mechanical ordered screen",
    summary: "规则、机械",
  },
  atkinson: {
    id: "atkinson",
    label: "Atkinson",
    character: "Crisp, high-contrast 6/8 error diffusion",
    summary: "清晰、复古数字感",
  },
  stochastic: {
    id: "stochastic",
    label: "Stochastic",
    character: "Fine blue-noise FM grain with organic fiber modulation",
    summary: "细密、朦胧、有机",
  },
});

export const PRESET_NAMES = Object.freeze(Object.keys(PRINT_PRESETS));

export function isValidPreset(value) {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(PRINT_PRESETS, value)
  );
}

export function normalizePreset(value, fallback = "bayer") {
  if (typeof value === "string") {
    const clean = value.trim().toLowerCase();
    if (isValidPreset(clean)) return clean;
  }
  return fallback;
}

const bayerCache = new Map();
let cachedBlueNoiseTile = null;

/**
 * Recursively constructs a normalized Bayer ordered threshold matrix of size 2^k (4, 8, 16).
 */
export function getBayerMatrix(size = 8) {
  if (bayerCache.has(size)) return bayerCache.get(size);

  let mat = [
    [0, 2],
    [3, 1],
  ];
  let cur = 2;
  while (cur < size) {
    const nextSize = cur * 2;
    const next = Array.from({ length: nextSize }, () => new Array(nextSize));
    for (let y = 0; y < cur; y++) {
      for (let x = 0; x < cur; x++) {
        const v = mat[y][x] * 4;
        next[y][x] = v;
        next[y][x + cur] = v + 2;
        next[y + cur][x] = v + 3;
        next[y + cur][x + cur] = v + 1;
      }
    }
    mat = next;
    cur = nextSize;
  }

  const denom = cur * cur;
  const out = new Float32Array(denom);
  for (let y = 0; y < cur; y++) {
    for (let x = 0; x < cur; x++) {
      out[y * cur + x] = (mat[y][x] + 0.5) / denom;
    }
  }
  bayerCache.set(size, out);
  return out;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a tileable 64x64 blue-noise threshold matrix via Ulichney's Void-and-Cluster algorithm.
 * Computed deterministically once per process for consistent build-time and browser rendering.
 */
export function getBlueNoiseTile(size = 64) {
  if (size === 64 && cachedBlueNoiseTile) return cachedBlueNoiseTile;

  const total = size * size;
  const radius = 5;
  const kernelSide = radius * 2 + 1;
  const kernel = new Float32Array(kernelSide * kernelSide);
  const twoSigmaSq = 2 * 1.5 * 1.5;

  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const kIdx = (dy + radius) * kernelSide + (dx + radius);
      kernel[kIdx] = Math.exp(-(dx * dx + dy * dy) / twoSigmaSq);
    }
  }

  const updateEnergy = (energy, px, py, sign) => {
    for (let dy = -radius; dy <= radius; dy++) {
      const yy = (py + dy + size) % size;
      const rowOff = yy * size;
      const kRowOff = (dy + radius) * kernelSide;
      for (let dx = -radius; dx <= radius; dx++) {
        const xx = (px + dx + size) % size;
        energy[rowOff + xx] += sign * kernel[kRowOff + (dx + radius)];
      }
    }
  };

  const rand = mulberry32(0x1984b4ad);
  const initialCount = Math.round(total * 0.1);
  const binary = new Uint8Array(total);
  const energy = new Float32Array(total);

  let placed = 0;
  while (placed < initialCount) {
    const idx = Math.floor(rand() * total);
    if (binary[idx] === 0) {
      binary[idx] = 1;
      updateEnergy(energy, idx % size, Math.floor(idx / size), 1);
      placed++;
    }
  }

  const findExtremum = (pattern, energyMap, targetBit, findMax) => {
    let bestIdx = -1;
    let bestVal = findMax ? -Infinity : Infinity;
    for (let i = 0; i < total; i++) {
      if (pattern[i] !== targetBit) continue;
      const v = energyMap[i];
      if (findMax ? v > bestVal : v < bestVal) {
        bestVal = v;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  // Phase 0: relax initial binary pattern into a uniform isotropic distribution
  for (let step = 0; step < initialCount * 2; step++) {
    const clusterIdx = findExtremum(binary, energy, 1, true);
    if (clusterIdx < 0) break;
    binary[clusterIdx] = 0;
    updateEnergy(energy, clusterIdx % size, Math.floor(clusterIdx / size), -1);

    const voidIdx = findExtremum(binary, energy, 0, false);
    if (voidIdx < 0) break;
    binary[voidIdx] = 1;
    updateEnergy(energy, voidIdx % size, Math.floor(voidIdx / size), 1);
    if (voidIdx === clusterIdx) break;
  }

  const rank = new Int32Array(total);

  // Phase 1: remove clusters down to rank 0
  const p1Pattern = new Uint8Array(binary);
  const p1Energy = new Float32Array(energy);
  for (let r = initialCount - 1; r >= 0; r--) {
    const clusterIdx = findExtremum(p1Pattern, p1Energy, 1, true);
    p1Pattern[clusterIdx] = 0;
    updateEnergy(
      p1Energy,
      clusterIdx % size,
      Math.floor(clusterIdx / size),
      -1,
    );
    rank[clusterIdx] = r;
  }

  // Phase 2 & 3: insert into voids (minimizing 1-energy maximizes void openness across all densities)
  const p2Pattern = new Uint8Array(binary);
  const p2Energy = new Float32Array(energy);
  for (let r = initialCount; r < total; r++) {
    const voidIdx = findExtremum(p2Pattern, p2Energy, 0, false);
    p2Pattern[voidIdx] = 1;
    updateEnergy(p2Energy, voidIdx % size, Math.floor(voidIdx / size), 1);
    rank[voidIdx] = r;
  }

  const tile = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    tile[i] = (rank[i] + 0.5) / total;
  }

  if (size === 64) cachedBlueNoiseTile = tile;
  return tile;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Applies a smooth tonal contrast expansion around midpoint before dithering.
 */
function shapeTone(v, contrast = 1.0, bias = 0.0) {
  if (contrast === 1.0 && bias === 0.0) return clamp01(v);
  return clamp01((v - 0.5) * contrast + 0.5 + bias);
}

/**
 * Applies one of the 3 digital print presets (`bayer`, `atkinson`, `stochastic`)
 * onto a normalized grayscale `Float32Array` buffer (`0 = ink`, `1 = paper`).
 *
 * Returns a new `Float32Array` of values in `[0, 1]`. When `softness === 0` and
 * `grainMix === 1`, output is strict binary `0.0` or `1.0` for retro-digital precision.
 */
export function applyPrintPreset({
  tones,
  width,
  height,
  preset = "bayer",
  bayerSize = 8,
  contrast = 1.0,
  bias = 0.0,
  grainMix = 1.0,
  softness = 0.0,
  organicWobble = 0.035,
}) {
  const activePreset = normalizePreset(preset, "bayer");
  const len = width * height;
  const out = new Float32Array(len);

  if (activePreset === "bayer") {
    const matrix = getBayerMatrix(bayerSize);
    const mask = bayerSize - 1;
    const isPow2 = (bayerSize & mask) === 0;
    for (let y = 0; y < height; y++) {
      const my = isPow2 ? y & mask : y % bayerSize;
      const rowOff = y * width;
      const mRowOff = my * bayerSize;
      for (let x = 0; x < width; x++) {
        const mx = isPow2 ? x & mask : x % bayerSize;
        const idx = rowOff + x;
        const src = shapeTone(tones[idx], contrast, bias);
        const threshold = matrix[mRowOff + mx];
        const bit =
          softness > 0
            ? clamp01((src - threshold) / softness + 0.5)
            : src >= threshold
              ? 1
              : 0;
        out[idx] = grainMix >= 1 ? bit : src * (1 - grainMix) + bit * grainMix;
      }
    }
    return out;
  }

  if (activePreset === "atkinson") {
    const work = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      work[i] = shapeTone(tones[i], contrast, bias);
    }

    // Serpentine scan eliminates directional worms while preserving Bill Atkinson's 6/8 crispening.
    for (let y = 0; y < height; y++) {
      const rev = (y & 1) === 1;
      const startX = rev ? width - 1 : 0;
      const endX = rev ? -1 : width;
      const dir = rev ? -1 : 1;
      const rowOff = y * width;

      for (let x = startX; x !== endX; x += dir) {
        const idx = rowOff + x;
        const oldVal = clamp01(work[idx]);
        const bit = oldVal >= 0.5 ? 1 : 0;
        const src = shapeTone(tones[idx], contrast, bias);
        out[idx] = grainMix >= 1 ? bit : src * (1 - grainMix) + bit * grainMix;

        const err8 = (oldVal - bit) * 0.125;
        const x1 = x + dir;
        const x2 = x + dir * 2;
        const xm1 = x - dir;
        if (x1 >= 0 && x1 < width) work[rowOff + x1] += err8;
        if (x2 >= 0 && x2 < width) work[rowOff + x2] += err8;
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

  // 'stochastic': Void-and-Cluster blue noise + subtle multi-harmonic paper fiber wave
  const tile = getBlueNoiseTile(64);
  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    const tyOff = (y & 63) * 64;
    const wy = y * 0.043;
    for (let x = 0; x < width; x++) {
      const idx = rowOff + x;
      const src = shapeTone(tones[idx], contrast, bias);
      const fiberWave =
        organicWobble > 0
          ? organicWobble *
            (Math.sin(x * 0.037 + wy) * 0.6 +
              Math.cos(x * 0.019 - y * 0.029) * 0.4)
          : 0;
      const threshold = clamp01(tile[tyOff + (x & 63)] + fiberWave);
      const bit =
        softness > 0
          ? clamp01((src - threshold) / softness + 0.5)
          : src >= threshold
            ? 1
            : 0;
      out[idx] = grainMix >= 1 ? bit : src * (1 - grainMix) + bit * grainMix;
    }
  }
  return out;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}
