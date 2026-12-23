# Bandiera

> 个人静态展示站与双轨技术写作归档：[bandierarosa.github.io](https://bandierarosa.github.io)

基于 **Astro 5**、**TypeScript**、**Tailwind CSS v4** 与 **Pagefind** 构建的静态个人站点，涵盖项目案例展示、技术笔记与随笔双轨写作、数学公式排版、自动字体子集化、零浏览器 OG 图生成及离线全文检索。

## 核心特性

- **静态构建与字节优化**：全静态输出，构建期自动完成 CJK 字体子集化（`fontTools` 合并 WOFF2 + 哈希缓存）、KaTeX 仅按需加载 WOFF2、以及 `satori` + `sharp` 印刷风 OG 图生成。
- **双轨内容体系与系列导航**：使用目录式文章包（`src/content/{tech,essays,projects}/<slug>/index.md`）管理内容，支持本地相对路径配图自动优化、严格 UTC `YYYY-MM-DD` 日期校验、系列导览、TOC ScrollSpy 与静态分类/标签页。
- **Agent-First 自动化门禁**：通过 `AGENTS.md`、仓库级发布 Skill 与单一门禁命令 `pnpm run publish:check`，串联类型检查、内容 Lint、静态构建、零 `katex-error`、零孤立资源与体积预算校验。
- **离线搜索与无障碍**：内置 Pagefind 白名单静态索引、RSS 与 Sitemap，配套 CI 可移植的 Playwright 端到端与 WCAG 2.2 AA 检查。

## 环境要求

- **Node.js**：`>= 22.0.0`（推荐 `.nvmrc` 指定的 `26.14.0`）
- **pnpm**：`12.26.0`
- **Python 3**：包含 `fonttools` 与 `brotli`（用于构建期 CJK 字体自动子集化）

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动本地开发服务器（含虚拟字体与 KaTeX 资源中间件） |
| `pnpm run publish:check` | 完整发布门禁：类型检查 + 内容 Lint + 构建/子集/OG/索引/产物校验 + 单元测试 |
| `pnpm build` | 静态构建、生成子集字体/OG 图/Pagefind 索引并执行 `verify-dist` |
| `pnpm run lint:content` | 单独运行内容、日期、标题层级与断链检查 |
| `pnpm run test:unit` | 运行加密协议与内容门禁单元测试 |
| `pnpm run test:e2e` | 运行 Playwright 端到端与 WCAG 2.2 AA 无障碍测试 |
| `pnpm run prepare:artwork` | 重新生成馆藏版画衍生图资源 |

## 内容维护与配置

1. **站点配置**：在 `src/config/site.ts` 维护站点基础信息、履历与公开链接。
2. **新增文章与项目**：放置于 `src/content/{tech,essays,projects}/<slug>/index.md`，同目录图片使用相对路径引用，`draft: true` 不会进入生产构建或搜索索引。
3. **环境变量（可选）**：参考 `.env.example` 配置 `SITE_URL`、`PUBLIC_WALINE_*` 与 `PUBLIC_CF_BEACON_TOKEN`（请勿提交敏感凭据）。

## 部署

向 `main` 或 `master` 推送提交（或手动触发 `workflow_dispatch`）时，GitHub Actions（`.github/workflows/deploy.yml`）将自动安装字体工具、执行 `pnpm run publish:check` 与 `pnpm run test:e2e`，全部通过后部署至 GitHub Pages。
