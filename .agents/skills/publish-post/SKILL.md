---
name: publish-post
description: 将用户提供的原稿（Markdown、纯文本或含图片文件夹）规范化并发布到 Bandiera 静态博客，自动完成元数据、目录式文章包、门禁校验与发布摘要汇报。
---

# 发布文章 SOP (`publish-post`)

## 前置规则
- 所有 shell 命令前置 `export PATH="$HOME/.nvm/versions/node/v26.14.0/bin:$PATH"`。
- 日常发文**仅修改** `src/content/{tech,essays,projects}/<slug>/`，不改动布局/样式/脚本。
- 若用户说明文章属于 **Subcutis 私密区**：只帮用户格式化 Markdown 至仓库外本地目录（如 `../private-workspace/hidden/`），提醒用户自行在交互终端运行 `pnpm encrypt:subcutis`，绝不索要或处理口令。

## 执行步骤

1. **判断轨道与生成 slug**
   - 技术/算法/工程/数学推导 → `src/content/tech/<kebab-slug>/index.md`（`category: "tech"`）
   - 随笔/人文/杂记 → `src/content/essays/<kebab-slug>/index.md`（`category: "essay"`）
   - 项目案例 → `src/content/projects/<kebab-slug>/index.md`
   - 若涉及已有系列，先查 `src/content/<track>/*/index.md` 中已存在的 `series` 与 `tags`，优先复用。

2. **规范化 Frontmatter 与正文**
   - `title`：简洁准确的标题（去除文件名编号或占位标记）。
   - `description`：1 句高信息密度摘要，供列表、RSS、SEO 与 OG 图使用。
   - `pubDate`：严格带引号的 `"YYYY-MM-DD"`（缺省取用户给定日期或当日日期）。
   - `tags`：2–4 个归一化标签。
   - `series` / `seriesOrder`：仅在属于系列时填写。
   - **标题层级检查**：去除正文里的 `# H1`；若首个标题为 `###`，整体提升到 `##` 开始，确保无跳级。
   - **本地图片处理**：将文章自带的图片原样复制至文章同目录，正文引用改为 `./<filename>`；不要把文章配图放进 `public/assets/engravings/`。

3. **运行发布总门禁**
   ```bash
   export PATH="$HOME/.nvm/versions/node/v26.14.0/bin:$PATH"
   pnpm run publish:check
   ```
   若失败（如日期格式、跳级标题、断链图片、`katex-error` 或字数/产物异常），按报错行号修正原稿直至全绿。

4. **输出发布摘要并等待推送确认**
   向用户简洁汇报：
   - 目标文件路径与访问 URL（`/blog/<slug>/`）
   - `title` / `category` / `pubDate` / `tags` / `series`
   - `pnpm run publish:check` 关键结果（字数、公式、OG 图、字体子集与体积）
   - 询问是否执行 `git commit && git push`（若用户已在当前请求明确授权发布上线，则直接提交推送并报告 commit hash）。
