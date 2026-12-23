import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import satori from "satori";
import sharp from "sharp";

const ROOT = process.cwd();
const CACHE_DIR = path.join(ROOT, ".astro", "og-cache");

function buildOgElement({ eyebrow, title, subtitle, footerRight }) {
  return {
    type: "div",
    props: {
      style: {
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#c72d20",
        color: "#fff8ef",
        padding: "56px 64px",
        border: "16px solid #fff8ef",
        fontFamily: "Zhuque Fangsong, Instrument Serif",
      },
      children: [
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottom: "1px solid rgba(255, 248, 239, 0.45)",
              paddingBottom: "20px",
              fontSize: "20px",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            },
            children: [
              { type: "span", props: { children: eyebrow } },
              {
                type: "span",
                props: {
                  style: { fontFamily: "Instrument Serif", fontSize: "30px", letterSpacing: "0.02em", textTransform: "none" },
                  children: "Bandiera",
                },
              },
            ],
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              flexDirection: "column",
              gap: "20px",
              marginTop: "24px",
              marginBottom: "24px",
            },
            children: [
              {
                type: "div",
                props: {
                  style: {
                    fontSize: title.length > 26 ? "50px" : "64px",
                    lineHeight: 1.22,
                    fontWeight: 400,
                    color: "#fff8ef",
                  },
                  children: title,
                },
              },
              subtitle
                ? {
                    type: "div",
                    props: {
                      style: {
                        fontSize: "24px",
                        lineHeight: 1.5,
                        color: "rgba(255, 248, 239, 0.88)",
                        maxWidth: "980px",
                      },
                      children:
                        subtitle.length > 84
                          ? subtitle.slice(0, 82) + "…"
                          : subtitle,
                    },
                  }
                : null,
            ].filter(Boolean),
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid rgba(255, 248, 239, 0.45)",
              paddingTop: "18px",
              fontSize: "18px",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "rgba(255, 248, 239, 0.9)",
            },
            children: [
              { type: "span", props: { children: "bandierarosa.github.io" } },
              { type: "span", props: { children: footerRight } },
            ],
          },
        },
      ],
    },
  };
}

export async function generateOgImages({
  distDir,
  zhuqueTtfPath,
  fontHash,
}) {
  const manifestPath = path.join(distDir, "og-manifest.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`未找到 OG manifest: ${manifestPath}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  fs.rmSync(manifestPath, { force: true });

  const outDir = path.join(distDir, "og");
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  const instrumentPath = path.join(
    ROOT,
    "node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff",
  );
  const instrumentData = fs.readFileSync(instrumentPath);
  const zhuqueData = fs.readFileSync(zhuqueTtfPath);

  const fonts = [
    {
      name: "Zhuque Fangsong",
      data: zhuqueData,
      weight: 400,
      style: "normal",
    },
    {
      name: "Instrument Serif",
      data: instrumentData,
      weight: 400,
      style: "normal",
    },
  ];

  let generated = 0;
  let cached = 0;

  for (const item of manifest.items) {
    const keyPayload = JSON.stringify({ ...item, fontHash });
    const cacheKey = crypto
      .createHash("sha256")
      .update(keyPayload)
      .digest("hex")
      .slice(0, 16);
    const cacheFile = path.join(CACHE_DIR, `${item.file}-${cacheKey}.png`);
    const outFile = path.join(outDir, `${item.file}.png`);

    if (fs.existsSync(cacheFile)) {
      fs.copyFileSync(cacheFile, outFile);
      cached++;
      continue;
    }

    const svg = await satori(buildOgElement(item), {
      width: 1200,
      height: 630,
      fonts,
    });
    const pngBuf = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
    fs.writeFileSync(cacheFile, pngBuf);
    fs.writeFileSync(outFile, pngBuf);
    generated++;
  }

  return { total: manifest.items.length, generated, cached };
}
