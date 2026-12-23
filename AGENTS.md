# Bandiera Repository Contract (`AGENTS.md`)

本仓库为 **Agent-First 静态出版系统**（Astro 5 + Tailwind v4 + Pagefind + GitHub Pages），并内置纯前端加密私密阅读区 **Subcutis**。

## 1. 运行环境

- 系统默认 `/usr/bin/node` 可能过旧，所有命令前必须前置：
  `export PATH="$HOME/.nvm/versions/node/v26.14.0/bin:$PATH"`
- Python 字体子集依赖：`fonttools` 与 `brotli`（CI 中位于 `.venv-fonts/bin/python`，本地优先读取环境变量 `FONTTOOLS_PYTHON` 或 `.venv-fonts` 或系统 `python3`）。

## 2. 写区 vs 保护区

| 区域 | 路径 | 权限约定 |
| :--- | :--- | :--- |
| **日常发文写区** | `src/content/{tech,essays,projects}/<slug>/index.md` 及同目录图片 | 日常发布文章、修改文章时**仅允许改动此处** |
| **站点资料** | `src/config/site.ts` | 仅在用户明确要求更新个人资料/履历时修改 |
| **受保护引擎区** | `src/layouts/`, `src/styles/`, `src/scripts/`, `src/components/`, `scripts/artwork/`, `public/assets/engravings/` | 日常发文严禁擅自改动；仅当用户明确要求重构/改样式/修 Bug 时修改 |

## 3. 内容发布契约

- **目录式文章包**：每篇文章放在 `src/content/<track>/<slug>/index.md`，正文配图放在同目录并使用相对路径（如 `./fig-1.png`），由 `astro:assets` 自动优化为 WebP 并防 CLS。
- **双轨分类**：
  - `tech`：技术笔记、算法推导、工程系统（默认开启 TOC、`Iosevka Slab + Zhuque Fangsong` 排版）；
  - `essay`：随笔、观察、人文写作（默认隐藏 TOC、`LXGW WenKai Mono` 排版）。
- **Frontmatter 硬规范**：
  - `pubDate` / `updatedDate` 必须为带引号的严格 `"YYYY-MM-DD"` 字符串（禁止 `"2025-7-26"`）。
  - `category` 与所在集合一致（`"tech"` 或 `"essay"`）。
  - `tags` 优先复用已有标签，避免同义词分裂。
  - 若属系列文章，填写 `series` 与从 `1` 开始的正整数 `seriesOrder`。
- **正文硬规范**：
  - 正文禁止 `#`（H1），首个标题必须为 `##`（H2），禁止跳级（如 H2 直接跳 H4）。
  - 禁止在 `draft: false` 的内容中留存 `[PLACEHOLDER]`、`TODO:` 或空字符串列表项。
- **URL 规范**：全站启用 `trailingSlash: "always"`，站内链接必须带尾斜杠（如 `/blog/`、`/blog/<slug>/`、`/tags/<tag>/`）。

## 4. Subcutis 私密区安全红线

- **口令绝不进入对话或工具参数**：严禁要求、接收、回显、记录或提交任何 Subcutis 口令。
- 私密草稿只能整理在**仓库外的本地隔离目录**（不进入 Git）。
- 实际加密必须由**用户本人在本地交互终端执行** `pnpm encrypt:subcutis`，生成 `public/subcutis-vault.enc.json` 后再由 Agent 运行校验并提交推送。
- 严禁将 regex HTML 净化器重新引入 Subcutis；构建期使用 `scripts/lib/subcutis-sanitize-node.mjs`（HTML5 AST），浏览器端使用 `src/lib/subcutis-markdown.ts`（原生 `DOMParser`）。

## 5. 强制门禁命令

- **日常发文前必跑**：
  `pnpm run publish:check`
  （串联执行：`astro check` → `lint:content` → `astro build` → 字体子集化/KaTeX WOFF2/OG 图 → `build-search` → `verify-dist` 含零 `katex-error` 与零孤立资源校验 → `test:unit`）
- **改动引擎/样式/脚本/Subcutis 时必跑**：
  `pnpm run publish:check && pnpm run test:e2e`
- 向用户汇报时必须给出：分类、日期、slug、标签、系列归属、门禁命令真实通过输出；在执行 `git push` 前确认用户授权。
