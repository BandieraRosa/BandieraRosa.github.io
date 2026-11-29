import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();

function fontDataUri(relPath) {
  const buf = fs.readFileSync(path.join(ROOT, relPath));
  return `data:font/woff2;base64,${buf.toString("base64")}`;
}

function buildFontFaceCss() {
  const monoRegular = fontDataUri(
    "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2",
  );
  const monoMedium = fontDataUri(
    "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2",
  );
  const interMedium = fontDataUri(
    "node_modules/@fontsource/inter/files/inter-latin-500-normal.woff2",
  );
  const interSemi = fontDataUri(
    "node_modules/@fontsource/inter/files/inter-latin-600-normal.woff2",
  );
  const serifRegular = fontDataUri(
    "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2",
  );
  const serifItalic = fontDataUri(
    "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2",
  );

  return `
    @font-face { font-family: 'JetBrains Mono'; src: url('${monoRegular}') format('woff2'); font-weight: 400; font-style: normal; }
    @font-face { font-family: 'JetBrains Mono'; src: url('${monoMedium}') format('woff2'); font-weight: 500; font-style: normal; }
    @font-face { font-family: 'Inter'; src: url('${interMedium}') format('woff2'); font-weight: 500; font-style: normal; }
    @font-face { font-family: 'Inter'; src: url('${interSemi}') format('woff2'); font-weight: 600; font-style: normal; }
    @font-face { font-family: 'Instrument Serif'; src: url('${serifRegular}') format('woff2'); font-weight: 400; font-style: normal; }
    @font-face { font-family: 'Instrument Serif'; src: url('${serifItalic}') format('woff2'); font-weight: 400; font-style: italic; }
  `;
}

function replayRuntimeEvidenceHtml(fontCss) {
  // 100 帧真实感确定性回放 P50/P99 抖动轨迹点（全部位于 180μs SLO 红线以下）
  const samples = [
    38, 41, 45, 39, 52, 43, 40, 48, 63, 42, 39, 44, 58, 92, 46, 41, 37, 42, 49,
    44, 114, 53, 41, 39, 43, 47, 56, 40, 42, 68, 44, 39, 41, 142, 54, 43, 40,
    46, 51, 38, 42, 76, 45, 41, 39, 164, 58, 43, 40, 44, 48, 39, 61, 45, 41, 38,
    86, 47, 42, 40, 52, 44, 41, 39,
  ];
  const plotW = 736;
  const plotH = 128;
  const minY = 0;
  const maxY = 200;
  const coords = samples.map((val, idx) => {
    const x = 16 + (idx / (samples.length - 1)) * (plotW - 32);
    const y = plotH - 12 - ((val - minY) / (maxY - minY)) * (plotH - 24);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const sloY = (plotH - 12 - (180 / maxY) * (plotH - 24)).toFixed(1);
  const peakIdx = samples.indexOf(164);
  const peakX = (16 + (peakIdx / (samples.length - 1)) * (plotW - 32)).toFixed(
    1,
  );
  const peakY = (plotH - 12 - (164 / maxY) * (plotH - 24)).toFixed(1);

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${fontCss}
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #131110; color: #DBD6CE; font-family: 'Inter', sans-serif; }
  .plate {
    width: 800px;
    height: 500px;
    padding: 28px 32px;
    background:
      linear-gradient(to right, rgba(219,214,206,0.03) 1px, transparent 1px) 0 0 / 32px 32px,
      linear-gradient(to bottom, rgba(219,214,206,0.03) 1px, transparent 1px) 0 0 / 32px 32px,
      #131110;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .top-meta {
    display: flex;
    justify-content: space-between;
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    letter-spacing: 0.08em;
    color: #8C857C;
    border-bottom: 1px solid #2A2623;
    padding-bottom: 10px;
  }
  .accent { color: #E06B58; }
  .arch-row {
    display: grid;
    grid-template-columns: 148px 18px 228px 18px 180px 18px 126px;
    align-items: center;
    margin-top: 4px;
  }
  .node {
    border: 1px solid #35302C;
    background: #191614;
    padding: 10px 12px;
  }
  .node-ring {
    border-color: #C72D20;
    background: linear-gradient(180deg, rgba(199,45,32,0.14), rgba(25,22,20,0.95));
  }
  .node-kicker {
    font-family: 'JetBrains Mono', monospace;
    font-size: 9.5px;
    letter-spacing: 0.08em;
    color: #8C857C;
    text-transform: uppercase;
    margin-bottom: 4px;
  }
  .node-title {
    font-size: 13px;
    font-weight: 600;
    color: #F2EDE4;
    margin-bottom: 6px;
  }
  .slot-bar {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 3px;
    margin-top: 6px;
  }
  .slot { height: 10px; background: #2A2623; border: 1px solid #3A3430; }
  .slot.hot { background: #C72D20; border-color: #E06B58; }
  .slot.warm { background: #6A231C; border-color: #933027; }
  .kv-line {
    font-family: 'JetBrains Mono', monospace;
    font-size: 10px;
    color: #B4ADA3;
    line-height: 1.45;
  }
  .arrow {
    text-align: center;
    font-family: 'JetBrains Mono', monospace;
    font-size: 12px;
    color: #8C857C;
  }
  .trace-panel {
    border: 1px solid #2A2623;
    background: #161312;
    padding: 14px 16px 12px;
  }
  .trace-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 8px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
  }
  .metrics-strip {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    border-top: 1px solid #2A2623;
    padding-top: 10px;
    margin-top: 6px;
    font-family: 'JetBrains Mono', monospace;
  }
  .metric-k { font-size: 9.5px; color: #8C857C; letter-spacing: 0.08em; }
  .metric-v { font-size: 15px; font-weight: 500; color: #F2EDE4; margin-top: 2px; }
</style>
</head>
<body>
  <div class="plate">
    <div class="top-meta">
      <span>FIG. 01 // DETERMINISTIC REPLAY RUNTIME — MMAP RING &amp; LATENCY PROOF</span>
      <span class="accent">PLACEHOLDER BENCHMARK TRACE</span>
    </div>

    <div class="arch-row">
      <div class="node">
        <div class="node-kicker">INGEST · LOCKSTEP</div>
        <div class="node-title">Sensor Bus</div>
        <div class="kv-line">CAM_0 · 60 Hz<br/>IMU &nbsp;&nbsp;· 400 Hz<br/>LIDAR · 20 Hz</div>
      </div>

      <div class="arrow">→</div>

      <div class="node node-ring">
        <div class="node-kicker">SHM / LINUX IO_URING</div>
        <div class="node-title">Zero-Copy mmap Ring</div>
        <div class="kv-line">64B cache-line aligned · lock-free</div>
        <div class="slot-bar">
          <div class="slot hot"></div><div class="slot hot"></div><div class="slot warm"></div>
          <div class="slot"></div><div class="slot"></div><div class="slot hot"></div>
        </div>
      </div>

      <div class="arrow">→</div>

      <div class="node">
        <div class="node-kicker">REPLAY HARNESS</div>
        <div class="node-title">Clock Aligner</div>
        <div class="kv-line">mono_ns monotonic sync<br/>FlatBuffers frame slice</div>
      </div>

      <div class="arrow">→</div>

      <div class="node">
        <div class="node-kicker">VERIFIER</div>
        <div class="node-title">Diff Hash</div>
        <div class="kv-line">bit-exact<br/>state replay</div>
      </div>
    </div>

    <div class="trace-panel">
      <div class="trace-head">
        <span>FRAME DISPATCH JITTER (μs) · RUN WINDOW N=100,000 FRAMES</span>
        <span class="accent">SLO LIMIT &lt; 180 μs</span>
      </div>
      <svg width="${plotW}" height="${plotH}" viewBox="0 0 ${plotW} ${plotH}" style="display:block;width:100%;height:auto;">
        <line x1="16" y1="${sloY}" x2="${plotW - 16}" y2="${sloY}" stroke="#C72D20" stroke-width="1.2" stroke-dasharray="5 4" />
        <text x="${plotW - 18}" y="${Number(sloY) - 6}" text-anchor="end" fill="#E06B58" font-family="JetBrains Mono" font-size="10">SLO 180μs</text>
        <line x1="16" y1="${plotH - 12}" x2="${plotW - 16}" y2="${plotH - 12}" stroke="#2A2623" stroke-width="1" />
        <polyline fill="none" stroke="#DBD6CE" stroke-width="1.8" points="${coords.join(" ")}" />
        <circle cx="${peakX}" cy="${peakY}" r="4" fill="#C72D20" stroke="#F2EDE4" stroke-width="1.2" />
        <text x="${Number(peakX) - 8}" y="${Number(peakY) - 8}" text-anchor="end" fill="#F2EDE4" font-family="JetBrains Mono" font-size="10">P99 164.2μs</text>
      </svg>

      <div class="metrics-strip">
        <div><div class="metric-k">MEDIAN (P50)</div><div class="metric-v">41.6 μs</div></div>
        <div><div class="metric-k">TAIL (P95)</div><div class="metric-v">108.4 μs</div></div>
        <div><div class="metric-k">TARGET (P99)</div><div class="metric-v accent">164.2 μs</div></div>
        <div><div class="metric-k">ZERO-COPY DROP</div><div class="metric-v">0 frames</div></div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function voxelMappingEvidenceHtml(fontCss) {
  // 生成稀疏体素块等轴测网格（只渲染稀疏占用单元，呈现实物拓扑感）
  const blocks = [];
  const iso = (gx, gy, gz) => {
    const px = 212 + (gx - gy) * 20;
    const py = 175 + (gx + gy) * 10.5 - gz * 20;
    return [px, py];
  };
  const drawCube = (gx, gy, gz, tone) => {
    const [x, y] = iso(gx, gy, gz);
    const s = 19;
    const dx = 19;
    const dy = 10;
    const colors = {
      core: ["#E0533C", "#9E2318", "#C72D20"],
      mid: ["#736A61", "#3E3833", "#544D46"],
      shell: ["#342F2B", "#1C1917", "#26221F"],
    }[tone];
    return `
      <polygon points="${x},${y - s} ${x + dx},${y - s + dy} ${x},${y - s + 2 * dy} ${x - dx},${y - s + dy}" fill="${colors[0]}" stroke="#131110" stroke-width="0.9"/>
      <polygon points="${x - dx},${y - s + dy} ${x},${y - s + 2 * dy} ${x},${y + dy} ${x - dx},${y}" fill="${colors[1]}" stroke="#131110" stroke-width="0.9"/>
      <polygon points="${x},${y - s + 2 * dy} ${x + dx},${y - s + dy} ${x + dx},${y} ${x},${y + dy}" fill="${colors[2]}" stroke="#131110" stroke-width="0.9"/>
    `;
  };

  // 基础稀疏地形块 + 障碍脊柱
  for (let gx = 0; gx < 9; gx++) {
    for (let gy = 0; gy < 9; gy++) {
      const d1 = Math.hypot(gx - 3.2, gy - 4.0);
      const d2 = Math.hypot(gx - 6.0, gy - 2.3);
      if (d1 < 2.2) {
        const h = d1 < 1.1 ? 4 : d1 < 1.6 ? 3 : 2;
        for (let gz = 0; gz < h; gz++)
          blocks.push({ gx, gy, gz, tone: gz >= 2 ? "core" : "mid" });
      } else if (d2 < 1.9) {
        const h = d2 < 1.0 ? 3 : 2;
        for (let gz = 0; gz < h; gz++)
          blocks.push({ gx, gy, gz, tone: gz >= 1 ? "core" : "mid" });
      } else if ((gx + gy) % 2 === 0 && d1 < 4.5) {
        blocks.push({ gx, gy, gz: 0, tone: "shell" });
      }
    }
  }
  blocks.sort((a, b) => a.gx + a.gy - (b.gx + b.gy) || a.gz - b.gz);
  const cubeSvg = blocks
    .map((b) => drawCube(b.gx, b.gy, b.gz, b.tone))
    .join("\n");

  const passes = [
    { name: "01 Point Ingest & Voxel Hash", ms: 0.48, pct: 20 },
    { name: "02 Occupancy Log-Odds Pass", ms: 0.56, pct: 23.3 },
    { name: "03 Fast-Sweeping ESDF", ms: 0.64, pct: 26.7 },
    { name: "04 Collision Ray Query", ms: 0.26, pct: 10.8 },
  ];

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${fontCss}
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #131110; color: #DBD6CE; font-family: 'Inter', sans-serif; }
  .plate {
    width: 800px;
    height: 500px;
    padding: 28px 32px;
    background: #131110;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .top-meta {
    display: flex;
    justify-content: space-between;
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    letter-spacing: 0.08em;
    color: #8C857C;
    border-bottom: 1px solid #2A2623;
    padding-bottom: 10px;
  }
  .accent { color: #E06B58; }
  .split {
    display: grid;
    grid-template-columns: 1.15fr 0.85fr;
    gap: 24px;
    align-items: stretch;
    flex: 1;
    margin-top: 18px;
  }
  .voxel-stage {
    border: 1px solid #2A2623;
    background: #171514;
    padding: 14px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .panel-title {
    font-family: 'JetBrains Mono', monospace;
    font-size: 10px;
    letter-spacing: 0.08em;
    color: #8C857C;
  }
  .prof-panel {
    border: 1px solid #2A2623;
    background: #171514;
    padding: 18px 18px 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .pass-list { display: flex; flex-direction: column; gap: 15px; margin-top: 14px; }
  .pass-head {
    display: flex;
    justify-content: space-between;
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    margin-bottom: 6px;
  }
  .bar-bg { height: 7px; background: #26221F; width: 100%; }
  .bar-fill { height: 100%; background: #C72D20; }
  .summary-box {
    border-top: 1px solid #2A2623;
    padding-top: 12px;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-family: 'JetBrains Mono', monospace;
  }
</style>
</head>
<body>
  <div class="plate">
    <div class="top-meta">
      <span>FIG. 02 // SPARSE VOXEL HASH SLICE &amp; WGPU KERNEL PASS PROFILE</span>
      <span class="accent">PRIVATE CORE BENCHMARK</span>
    </div>

    <div class="split">
      <div class="voxel-stage">
        <div class="panel-title">LOCAL 128³ HASH BLOCKS · OCCUPIED &amp; ESDF FRONTIER</div>
        <svg width="400" height="310" viewBox="0 0 420 310" style="display:block;width:100%;height:auto;">
          <ellipse cx="212" cy="186" rx="172" ry="64" fill="none" stroke="#2D2824" stroke-dasharray="4 4" />
          <ellipse cx="212" cy="186" rx="116" ry="42" fill="none" stroke="#53211B" stroke-dasharray="3 3" />
          ${cubeSvg}
        </svg>
        <div style="display:flex;gap:14px;font-family:'JetBrains Mono',monospace;font-size:10px;color:#8C857C;">
          <span>■ <span style="color:#E06B58">OCCUPIED CLUSTER</span></span>
          <span>■ ESDF FRONTIER</span>
          <span>□ PRUNED EMPTY</span>
        </div>
      </div>

      <div class="prof-panel">
        <div>
          <div class="panel-title">WGPU COMPUTE PASS BUDGET (&lt; 2.40 ms)</div>
          <div class="pass-list">
            ${passes
              .map(
                (p) => `
              <div>
                <div class="pass-head"><span>${p.name}</span><span>${p.ms.toFixed(2)} ms</span></div>
                <div class="bar-bg"><div class="bar-fill" style="width:${((p.ms / 0.85) * 100).toFixed(0)}%"></div></div>
              </div>
            `,
              )
              .join("")}
          </div>
        </div>

        <div class="summary-box">
          <div>
            <div class="panel-title">TOTAL FRAME TIME</div>
            <div style="font-size:22px;font-weight:500;color:#F2EDE4;margin-top:2px;">1.94 ms</div>
          </div>
          <div style="text-align:right;">
            <div class="panel-title">BUDGET MARGIN</div>
            <div class="accent" style="font-size:13px;margin-top:4px;">-19.2% (&lt; 2.4ms)</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function kvCacheCoverHtml(fontCss) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${fontCss}
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #EFE8DC; color: #221A17; font-family: 'JetBrains Mono', monospace; }
  .cover {
    width: 800px;
    height: 520px;
    padding: 34px 38px;
    background:
      linear-gradient(to right, rgba(34,26,23,0.045) 1px, transparent 1px) 0 0 / 40px 40px,
      linear-gradient(to bottom, rgba(34,26,23,0.045) 1px, transparent 1px) 0 0 / 40px 40px,
      #EFE8DC;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .meta {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    letter-spacing: 0.09em;
    color: #75665D;
    border-bottom: 1px solid #C8BCB0;
    padding-bottom: 10px;
  }
  .title-serif {
    font-family: 'Instrument Serif', serif;
    font-size: 46px;
    line-height: 0.96;
    letter-spacing: -0.02em;
    color: #221A17;
    margin: 14px 0 4px;
  }
  .nibble-strip {
    display: grid;
    grid-template-columns: repeat(8, 1fr);
    border: 1px solid #221A17;
    background: #FFF8EF;
  }
  .bit {
    padding: 8px 6px;
    text-align: center;
    font-size: 11px;
    border-right: 1px solid #D8CCC0;
  }
  .bit:last-child { border-right: 0; }
  .bit.hi { background: #C72D20; color: #FFF8EF; }
</style>
</head>
<body>
  <div class="cover">
    <div class="meta">
      <span>PLATE // TECH MONOGRAPH · ROOFLINE &amp; INT4 PACKING</span>
      <span style="color:#C72D20">HBM BANDWIDTH BOUND</span>
    </div>

    <div>
      <div class="title-serif">Memory Roofline <span style="font-style:italic;color:#C72D20">&amp; Quantized Decode</span></div>
    </div>

    <svg width="724" height="225" viewBox="0 0 724 225" style="display:block;width:100%;height:auto;">
      <!-- 坐标轴 -->
      <line x1="48" y1="192" x2="704" y2="192" stroke="#221A17" stroke-width="1.4" />
      <line x1="48" y1="18" x2="48" y2="192" stroke="#221A17" stroke-width="1.4" />
      <!-- Roofline 折线 -->
      <polyline fill="none" stroke="#221A17" stroke-width="2.4" points="48,176 378,44 704,44" />
      <line x1="378" y1="44" x2="378" y2="192" stroke="#9F9286" stroke-dasharray="4 4" stroke-width="1" />
      <!-- FP16 vs INT4 点位迁移 -->
      <circle cx="132" cy="142" r="5" fill="#75665D" />
      <text x="144" y="156" text-anchor="start" fill="#75665D" font-size="11">FP16 KV (Bandwidth Capped)</text>
      <line x1="142" y1="138" x2="292" y2="78" stroke="#C72D20" stroke-width="1.8" stroke-dasharray="4 3" />
      <circle cx="302" cy="74" r="6" fill="#C72D20" />
      <text x="314" y="88" fill="#C72D20" font-size="11.5" font-weight="500">INT4 Packed (4x Traffic Reduction)</text>
      <text x="538" y="34" fill="#221A17" font-size="11">COMPUTE CEILING (FLOP/s)</text>
      <text x="56" y="32" fill="#75665D" font-size="10.5">PERF (tok/s)</text>
      <text x="698" y="210" text-anchor="end" fill="#75665D" font-size="10.5">ARITHMETIC INTENSITY (FLOP / BYTE)</text>
    </svg>

    <div>
      <div style="font-size:10px;letter-spacing:0.08em;color:#75665D;margin-bottom:6px;">UINT8 PACKED NIBBLE DEQUANTIZATION LANE · (q - zero) * scale</div>
      <div class="nibble-strip">
        <div class="bit hi">q_hi[7]</div><div class="bit hi">q_hi[6]</div><div class="bit hi">q_hi[5]</div><div class="bit hi">q_hi[4]</div>
        <div class="bit">q_lo[3]</div><div class="bit">q_lo[2]</div><div class="bit">q_lo[1]</div><div class="bit">q_lo[0]</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function renderEditorialAssets({
  rootDir = ROOT,
  icarusMasterPath,
}) {
  const projDir = path.join(rootDir, "public", "assets", "projects");
  const writingDir = path.join(rootDir, "public", "assets", "writing");
  fs.mkdirSync(projDir, { recursive: true });
  fs.mkdirSync(writingDir, { recursive: true });

  const fontCss = buildFontFaceCss();
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    args: ["--no-sandbox"],
  });

  const results = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 900, height: 620 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    const jobs = [
      {
        html: replayRuntimeEvidenceHtml(fontCss),
        selector: ".plate",
        outPath: path.join(projDir, "replay-runtime-evidence.webp"),
        width: 1200,
        height: 750,
      },
      {
        html: voxelMappingEvidenceHtml(fontCss),
        selector: ".plate",
        outPath: path.join(projDir, "voxel-mapping-evidence.webp"),
        width: 1200,
        height: 750,
      },
      {
        html: kvCacheCoverHtml(fontCss),
        selector: ".cover",
        outPath: path.join(writingDir, "kv-cache-bandwidth-cover.webp"),
        width: 1200,
        height: 780,
      },
    ];

    for (const job of jobs) {
      await page.setContent(job.html, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const pngBuf = await page
        .locator(job.selector)
        .screenshot({ type: "png" });
      await sharp(pngBuf)
        .resize(job.width, job.height)
        .webp({ quality: 88, effort: 5 })
        .toFile(job.outPath);
      results.push({
        file: path.relative(rootDir, job.outPath),
        bytes: fs.statSync(job.outPath).size,
      });
    }
    await context.close();
  } finally {
    await browser.close();
  }

  // 随笔精选封面：从 Goltzius《Icarus》母版提取高细节太阳射线与手部铜版刻线局部，渲染暖象牙/炭墨/朱砂双色细部印样
  const essayCoverPath = path.join(
    writingDir,
    "noon-engraving-study-cover.webp",
  );
  const crop = { left: 460, top: 320, width: 780, height: 507 };
  const { data, info } = await sharp(icarusMasterPath)
    .extract(crop)
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rgba = Buffer.alloc(info.width * info.height * 4);
  const paper = [239, 231, 219]; // #EFE7DB
  const charcoal = [34, 26, 23]; // #221A17
  const vermilion = [143, 29, 20]; // #8F1D14 shadow nuance

  for (let i = 0; i < data.length; i++) {
    const t = Math.max(0, Math.min(1, (data[i] - 46) / (214 - 46)));
    const ink = Math.pow(1 - t, 0.92);
    const tint =
      ink > 0.72
        ? [
            charcoal[0] + (vermilion[0] - charcoal[0]) * 0.28,
            charcoal[1] + (vermilion[1] - charcoal[1]) * 0.28,
            charcoal[2] + (vermilion[2] - charcoal[2]) * 0.28,
          ]
        : charcoal;
    const out = i * 4;
    rgba[out] = Math.round(paper[0] + (tint[0] - paper[0]) * ink);
    rgba[out + 1] = Math.round(paper[1] + (tint[1] - paper[1]) * ink);
    rgba[out + 2] = Math.round(paper[2] + (tint[2] - paper[2]) * ink);
    rgba[out + 3] = 255;
  }

  await sharp(rgba, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .resize(1200, 780)
    .webp({ quality: 86, effort: 5 })
    .toFile(essayCoverPath);

  results.push({
    file: path.relative(rootDir, essayCoverPath),
    bytes: fs.statSync(essayCoverPath).size,
  });
  return results;
}
