import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import remarkMath from "remark-math";
import remarkCjkFriendly from "remark-cjk-friendly";
import rehypeKatex from "rehype-katex";
import { rehypeCodeBlockWrapper } from "./scripts/lib/rehype-code-wrapper.mjs";

const SITE_URL = process.env.SITE_URL || "https://bandierarosa.github.io";

function devVirtualStaticAssets() {
  const root = process.cwd();
  const zhuqueCss = path.join(
    root,
    "node_modules/@free-fonts/zhuque-fangsong/zhuque-fangsong.css",
  );
  const lxgwRegCss = path.join(
    root,
    "node_modules/lxgw-wenkai-webfont/lxgwwenkaimono-regular.css",
  );
  const lxgwBoldCss = path.join(
    root,
    "node_modules/lxgw-wenkai-webfont/lxgwwenkaimono-bold.css",
  );
  const katexCssPath = path.join(root, "node_modules/katex/dist/katex.min.css");
  const katexFontsDir = path.join(root, "node_modules/katex/dist/fonts");

  return {
    name: "bandiera-dev-virtual-assets",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url || "").split("?")[0];
        if (url === "/assets/fonts/cjk-subset.css") {
          res.setHeader("Content-Type", "text/css; charset=utf-8");
          res.end(
            [
              `@import "/@fs${zhuqueCss}";`,
              `@import "/@fs${lxgwRegCss}";`,
              `@import "/@fs${lxgwBoldCss}";`,
            ].join("\n"),
          );
          return;
        }
        if (url === "/assets/fonts/subcutis-lxgw.css") {
          res.setHeader("Content-Type", "text/css; charset=utf-8");
          res.end(
            [
              `@import "/@fs${lxgwRegCss}";`,
              `@import "/@fs${lxgwBoldCss}";`,
            ].join("\n"),
          );
          return;
        }
        if (url === "/assets/katex/katex.min.css") {
          res.setHeader("Content-Type", "text/css; charset=utf-8");
          const raw = fs.readFileSync(katexCssPath, "utf8");
          const woff2Only = raw.replace(
            /,url\(fonts\/KaTeX_[^)]+\.woff\) format\("woff"\),url\(fonts\/KaTeX_[^)]+\.ttf\) format\("truetype"\)/g,
            "",
          );
          res.end(woff2Only);
          return;
        }
        if (url.startsWith("/assets/katex/fonts/") && url.endsWith(".woff2")) {
          const fileName = path.basename(url);
          const fontFile = path.join(katexFontsDir, fileName);
          if (fs.existsSync(fontFile)) {
            res.setHeader("Content-Type", "font/woff2");
            fs.createReadStream(fontFile).pipe(res);
            return;
          }
        }
        next();
      });
    },
  };
}

export default defineConfig({
  site: SITE_URL,
  output: "static",
  trailingSlash: "always",
  build: {
    inlineStylesheets: "never",
  },
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => {
        const pathname = new URL(page).pathname.replace(/\/+$/, "") || "/";
        return (
          pathname !== "/suture" &&
          pathname !== "/subcutis" &&
          pathname !== "/404" &&
          pathname !== "/og-manifest.json"
        );
      },
    }),
  ],
  markdown: {
    remarkPlugins: [remarkMath, remarkCjkFriendly],
    rehypePlugins: [rehypeKatex, rehypeCodeBlockWrapper],
    shikiConfig: {
      themes: {
        light: "github-light-high-contrast",
        dark: "github-dark-high-contrast",
      },
      defaultColor: false,
      wrap: false,
    },
  },
  vite: {
    plugins: [tailwindcss(), devVirtualStaticAssets()],
    build: {
      assetsInlineLimit: 0,
    },
  },
});
