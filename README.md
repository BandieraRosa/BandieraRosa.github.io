# Bandiera / Subcutis

> **Bandiera — Vermilion Modernism** (`Day`) · **The Second Skin** (`Night`) · **Private Interior** (`Subcutis`)

基于 Astro 5、TypeScript、Tailwind CSS v4、Pagefind 与 Web Crypto API 构建的静态个人展示站、双轨博客及本地离线加密私密阅读空间。

## 环境要求

- **Node.js**: `>= 22.0.0`（推荐与 [`.nvmrc`](.nvmrc) 一致使用 `24.22.2`）
- **包管理器**: `npm`

## 常用命令

```bash
npm install              # 安装依赖
npm run dev              # 启动本地开发服务器
npm run check            # TypeScript 与 Astro 模板诊断检查
npm run build            # 静态构建 + 白名单 Pagefind 索引 + 防泄漏与体积校验
npm run test:crypto      # 运行 Node <-> Web Crypto 加密互通与安全边界测试
npm run test:e2e         # 运行 Playwright 全流程端到端与 WCAG 2.2 AA 无障碍验收
npm run prepare:artwork  # 由 assets-masters/ 生成离线双色铜版画与抖动母版衍生图
npm run encrypt:subcutis # 从外部私密工作区编译并加密生成 public/subcutis-vault.enc.json
```

## 上线前必须完成的真实内容替换

当前仓库使用显式 `[PLACEHOLDER]` 占位信息与合成测试密文，以便在不泄露任何个人隐私的前提下完成构建与验收。正式上线前请依次完成：

1. **个人身份与配置**：编辑 `src/config/site.ts`，替换真实姓名、职业身份、技术方向、履历（`experience` / `whoami`）、邮箱、GitHub 与生产域名。
2. **公开项目与文章**：替换 `src/content/projects/`、`src/content/tech/`、`src/content/essays/` 中的占位文章（同时删除不再需要的占位示例与测试探针草稿）。
3. **私密文集加密**：
   - 将私密 Markdown 原稿存放于**部署仓库外部**的独立加密目录（默认读取 `../private-workspace/hidden/*.md`，亦可通过 `--source <path>` 指定）。
   - 私密篇目仅支持受限基础 Markdown（禁止 MDX、脚本与内嵌框架），Frontmatter 格式为 `title`、`date`（`YYYY-MM-DD`）及可选 `temp: low | fever | tear`。
   - 在本地终端执行 `npm run encrypt:subcutis`，通过无回显交互输入高熵随机口令，覆盖生成 `public/subcutis-vault.enc.json`。
   - **严禁**将私密原稿或真实口令写入仓库、命令行参数、CI 环境变量或 `.env`。
4. **可选服务（P1）**：参考 `.env.example` 配置 `SITE_URL`、`PUBLIC_WALINE_SERVER_URL` 与 `PUBLIC_CF_BEACON_TOKEN`。若启用 Cloudflare Web Analytics，请在 Cloudflare 控制台关闭“全站自动注入”，仅使用公开布局中的手动 Beacon Token，以确保 `/suture` 与 `/subcutis` 不被主动追踪。
