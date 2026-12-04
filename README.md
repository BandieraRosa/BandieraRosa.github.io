# Bandiera

> 个人静态展示站与技术写作归档：[bandierarosa.github.io](https://bandierarosa.github.io)

基于 **Astro 5**、**TypeScript**、**Tailwind CSS v4** 与 **Pagefind** 构建的静态个人站点，涵盖项目案例展示、技术笔记与随笔双轨写作、数学公式排版及离线全文检索。

## 核心特性

* **静态构建与性能优化**：基于 Astro 5 全静态输出，使用自托管字体与预处理 WebP 图像资源，构建阶段自动执行产物完整性校验。

* **双轨内容体系**：通过 Astro Content Collections 管理 `projects`（项目展示）、`tech`（技术笔记）与 `essays`（随笔），支持 Markdown / MDX、Shiki 代码高亮及 KaTeX 数学公式渲染。

* **离线搜索与订阅**：内置 Pagefind 构建期静态索引，支持全站快速检索，并自动生成 RSS 订阅源与 Sitemap。

* **主题与无障碍支持**：支持日/夜双主题切换与响应式阅读排版，配套 Playwright 端到端与 WCAG 无障碍测试。

## 环境要求

* **Node.js**：`>= 22.0.0`（推荐使用 `.nvmrc` 指定的 `26.14.0`）

* **包管理器**：`pnpm`

## 快速开始

```
# 安装依赖
pnpm install

# 启动本地开发服务器
pnpm dev

# 执行 Astro 与 TypeScript 类型检查
pnpm check

# 静态构建、生成搜索索引并校验产物
pnpm build

# 本地预览生产构建结果
pnpm preview

```

其他常用命令：

| 命令                   | 说明                               |
| ---------------------- | ---------------------------------- |
| `pnpm test:e2e`        | 运行 Playwright 端到端与无障碍测试 |
| `pnpm verify`          | 单独运行构建产物校验脚本           |
| `pnpm prepare:artwork` | 重新生成站内视觉衍生图资源         |

## 目录结构

```
.
├── .github/workflows/   # GitHub Pages 自动构建与部署工作流
├── public/              # 静态资源、图标与响应头配置
├── scripts/             # 构建索引、图像生成与产物校验脚本
├── src/
│   ├── components/      # 页面模块与通用 UI 组件
│   ├── config/          # 站点基础信息与展示配置
│   ├── content/         # 内容集合（projects / tech / essays）
│   ├── layouts/         # 页面与文章布局模板
│   ├── lib/             # 工具函数与客户端脚本
│   ├── pages/           # 公开页面路由（首页、项目、博客、归档、搜索等）
│   └── styles/          # 设计 Token、字体与排版样式
└── tests/               # 自动化测试用例

```

## 内容维护与配置

1. **站点配置**：可在 `src/config/site.ts` 中维护站点标题、简介、展示条目与公开链接。

2. **新增文章与项目**：

   * 技术笔记放置于 `src/content/tech/`

   * 随笔文章放置于 `src/content/essays/`

   * 项目案例放置于 `src/content/projects/`

   * Frontmatter 中设置 `draft: true` 的内容不会发布到生产构建中。

3. **环境变量（可选）**：参考 `.env.example` 配置以下变量（请勿将任何敏感凭据提交至仓库）：

   * `SITE_URL`：生产环境站点地址（用于 Canonical、Open Graph、RSS 与 Sitemap）

   * `PUBLIC_WALINE_SERVER_URL`：Waline 评论服务地址（留空时不渲染评论区）

   * `PUBLIC_CF_BEACON_TOKEN`：Cloudflare Web Analytics 手动 Beacon Token（留空时不加载统计脚本）

## 部署

仓库配置了 GitHub Actions 工作流（`.github/workflows/deploy.yml`）。向 `main` 或 `master` 分支推送提交（或手动触发 `workflow_dispatch`）时，将自动完成依赖安装、类型检查、静态构建并部署至 GitHub Pages。