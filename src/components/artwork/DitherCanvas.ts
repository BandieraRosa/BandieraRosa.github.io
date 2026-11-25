const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export interface DitherController {
  setThresholdBias: (bias: number) => void;
  destroy: () => void;
}

/**
 * 仅对公开公共艺术母版做离线阈值与 Canvas 2D Bayer 4x4 有序抖动，不接触正文或私密数据。
 */
export function mountDitherCanvas(
  canvas: HTMLCanvasElement,
  fallbackImg: HTMLImageElement | null,
  sourceUrl = '/assets/engravings/subcutis-source.png',
): DitherController {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });

  let destroyed = false;
  let sourcePixels: Uint8ClampedArray | null = null;
  let bias = 0;
  let lastRender = 0;
  let rafId = 0;
  let inViewport = true;

  const width = 180;
  const height = 252;
  canvas.width = width;
  canvas.height = height;

  const renderFrame = (currentBias: number) => {
    if (!ctx || !sourcePixels || destroyed) return;
    if (document.hidden || !inViewport) return;

    const imageData = ctx.createImageData(width, height);
    const out = imageData.data;

    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      const bRow = BAYER_4X4[y & 3];
      for (let x = 0; x < width; x++) {
        const idx = rowOffset + x;
        const lum = sourcePixels[idx * 4] / 255 + currentBias;
        const threshold = (bRow[x & 3] + 0.5) / 16;
        const p = idx * 4;
        if (lum > threshold + 0.12) {
          out[p] = 235;
          out[p + 1] = 230;
          out[p + 2] = 223;
        } else if (lum > threshold - 0.05) {
          out[p] = 200;
          out[p + 1] = 62;
          out[p + 2] = 38;
        } else {
          out[p] = 7;
          out[p + 1] = 6;
          out[p + 2] = 6;
        }
        out[p + 3] = 255;
      }
    }

    ctx.putImageData(imageData, 0, 0);
  };

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (destroyed || !ctx) return;
    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = height;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) return;
    offCtx.drawImage(img, 0, 0, width, height);
    sourcePixels = offCtx.getImageData(0, 0, width, height).data;
    renderFrame(0);
    canvas.hidden = false;
    if (fallbackImg) {
      fallbackImg.hidden = true;
    }
  };
  img.onerror = () => {
    canvas.hidden = true;
    if (fallbackImg) fallbackImg.hidden = false;
  };
  img.src = sourceUrl;

  let observer: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver((entries) => {
      inViewport = entries[0]?.isIntersecting ?? true;
    });
    observer.observe(canvas);
  }

  return {
    setThresholdBias(nextBias: number) {
      if (reducedMotion || destroyed || !sourcePixels) return;
      bias = Math.max(-0.08, Math.min(0.08, nextBias));
      const now = performance.now();
      if (now - lastRender < 80) return;
      lastRender = now;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => renderFrame(bias));
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      sourcePixels = null;
    },
  };
}
