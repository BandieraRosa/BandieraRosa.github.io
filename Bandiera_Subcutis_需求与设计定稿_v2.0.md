# Bandiera / Subcutis — 产品需求与设计定稿文档（v2.0）

> **BANDIERA — VERMILION MODERNISM**  
> *Noon without end.*
>
> **版本**：v2.0 · 2026-11-25  
> **文档范围**：产品需求（PRD）、技术规格（Tech Spec）、视觉与交互规范（Design Spec）、开发验收  
> **状态**：日间艺术方向已认可；工程实施基线待实现、测试与验收。本文替代 v1.0 中与新版冲突的条款。

## 0. 版本变更与决策边界

本版以原《Bandiera / Subcutis — 产品需求与设计定稿文档（v1.0）》为底稿，整合后续讨论中已认可的朱砂现代主义日间方向。未变更的产品目标、内容功能、夜间精神母题及隐藏层定位继续有效。

| 项目 | v1.0 | v2.0 |
|---|---|---|
| 日间艺术方向 | 克莱因蓝、古典版画与辐射线 | **Vermilion Modernism：朱砂单色印刷、样式主义人体、现代主义编辑排版** |
| 日间母题 | 蓝晒秩序 | 伊卡洛斯、伊克西翁；执迷、越界、精神耗损、无尽循环 |
| 日间首页 | 55% / 45%，终端卡片与放射线 | 44% / 56%，伊卡洛斯主视觉；终端卡片移出 Hero |
| 第二艺术作品 | 未独立定义 | 伊克西翁完整圆形铜版画，位于正文之后、联系区之前 |
| 公共刊头 | 居中品牌字标 | 日间左侧刊头，清晰导航；默认推荐公共布局共享左对齐结构 |
| 色彩 | 电光蓝 × 纯白 | 朱砂红 × 象牙白 × 暖墨；取消融蜡金 |
| 日间交互 | 可继承较强的几何动效 | 近乎静止，不自动旋转、不闪烁、不强制过场 |
| 三态关系 | 强调渐进演变 | 保留基础产品规范，取消强制符号对应；三套艺术语言独立 |
| 私密发布 | 云端构建时加密；sessionStorage 暂存密钥 | **新增工程基线**：本地加密、云端仅密文、密钥与明文仅在当前文档内存 |
| 质量规范 | 桌面视觉与基本减弱动效 | 补充响应式、键盘交互、安全边界、性能预算与发布验收 |

决策说明：

- 日间红色艺术方向、独立双版画、去除首屏终端卡、减少等宽字体、近乎静止的交互、拒绝跨主题强制象征关系，均来自后续已认可的设计方案。
- 本地加密、会话状态、安全头、夜间可读性修订及动效收敛，是基于此前评审补入的**推荐工程实施基线**；不是另行取得用户确认的需求。如需偏离，应在开发前记录原因，尤其不得以降低私密内容保护为代价。
- 精确的图像裁切、个人身份文案、夜间及隐藏层最终艺术母版、部署域名、评论服务配置，仍需在实现阶段确认。本文不虚构个人项目、姓名、履历和联系方式。
- 本文中的艺术指导名称为项目自定义术语，不宣称为已有艺术流派。

---

# 第一部分：产品与技术需求文档（PRD & Tech Spec）

## 1. 项目定位与受众矩阵

### 1.1 产品定位

- **主站**：`Bandiera`，工程师个人展示站与公开双轨博客。
- **隐藏层**：`Subcutis`，承接极私密情绪文集；名称保留“皮下组织”的意涵。
- **门禁**：`Suture`，默认路径 `/suture`。
- **语言**：导航、按钮、状态、分类、编号与 UI 微文案使用英文；个人介绍、项目说明、履历与文章正文以中文为主，支持中英混排。
- **内容优先级**：面试官及技术同行必须能快速理解站长身份、技术方向、项目成果与联系方式；艺术表达不构成功能使用门槛。

Bandiera 是具有独立艺术指导的个人数字刊物，而非商业 AI 产品官网、仿终端作品集或以神话解谜为主的互动装置。Subcutis 是隔离的私密阅读空间，而非公开博客的另一种主题。

### 1.2 受众与公开策略

| 层级 | 访问对象 | 内容 | 发布与索引 |
|---|---|---|---|
| Bandiera | 面试官、技术同行、普通访客 | 个人介绍、精选项目、履历、技术笔记、公开随笔、联系方式 | 可收录；公开 Pagefind、RSS、Sitemap |
| Suture | 知晓入口或 URL 的访客 | 口令输入、验证状态、返回操作 | `noindex, nofollow`；不进入导航、索引、RSS、Sitemap |
| Subcutis | 站长及持有口令的少数读者 | 私密篇目索引与正文 | 仅密文发布；解密后本地渲染；无公开搜索、评论、分析脚本或订阅 |

**隐藏入口仅承担艺术与仪式作用，不承担安全控制。** 其路径、静态页面及密文可能被外部发现；保密性依赖加密、口令强度、运行环境和发布流程，而非 URL 的隐蔽程度。

### 1.3 非目标

- 不建设账号注册、在线写作后台、公开私信、社交关系或完整 CMS。
- 不让读者通过完成谜题才能访问公开内容。
- 不以页面故障、无法停止的动画、强制滚动或难读的排版模拟焦虑。
- 不将私人情绪解释为站长的职业身份，不要求公开作品、个人履历承担神话叙事。

## 2. 信息架构与路由

| 路径 | 页面职责 | 核心模块 |
|---|---|---|
| `/` | 个人展示首页 | Hero、精选项目、经历、近期写作、独立艺术页幅、联系与页脚 |
| `/projects` | 项目索引 | 作品列表、技术栈、摘要、项目主图 |
| `/projects/[slug]` | 项目详情 | 背景、问题、本人职责、方案、架构、成果、技术栈、仓库/演示链接 |
| `/blog` | 公开双轨博客 | `ALL / TECH / ESSAY`、TAG 筛选、日期排序 |
| `/blog/[slug]` | 公开文章 | 元数据、正文、按需 TOC、代码/公式、阅读进度、Waline |
| `/archive` | 时间归档 | 按年份倒序索引、TECH / ESSAY 分类 |
| `/search` | 独立搜索页 | Pagefind 查询、中文检索、高亮、空结果与失败状态 |
| 全局 `Cmd/Ctrl + K` | 快捷搜索 | 搜索弹窗、键盘导航、结果跳转 |
| `/suture` | 门禁壳 | 口令输入、验证、返回；不包含私人文章数据 |
| `/subcutis` | 私密应用壳 | 未解锁时显示门禁；解锁后切换篇目索引与阅读视图 |
| `/404`（404.html） | 不存在的页面 | 清楚的错误信息、返回首页、公开搜索入口 |
| `/rss.xml` | 公开订阅 | 已发布技术文章与公开随笔 |
| `/sitemap.xml` / sitemap index | 公开站点地图 | 仅收录允许索引的规范 URL |

公共页面均可直接打开、刷新及使用浏览器历史，不依赖客户端 SPA 路由。私密层例外，采用同一文档内的轻量客户端状态机。

`/suture` 为默认入口路径，可在开发配置中替换；不通过公开导航、页脚、公开 HTML 站点地图展示私密入口。

## 3. 核心功能需求

### 3.1 主题系统

- 公共主题：`day`、`night`；首次访问读取 `prefers-color-scheme`，显式选择写入 `localStorage`。
- 仅在不存在有效手动选择时监听系统主题变化。存储不可用时应有系统主题或默认主题回退。
- 在 `<head>` 首屏 CSS/绘制前执行尽可能小的同步内联主题初始化脚本，设置根节点 `data-theme`，规避 FOUC。
- 主题切换不得导致公共正文重排、焦点丢失、滚动跳转或强制重新加载。
- Subcutis 强制使用独立 `subcutis` 主题；不读取公共主题作为视觉状态，不提供日夜切换。
- 主题间只共享必要的设计 Tokens、UI 规则、语义内容与工程组件，不规定图案、神话意象、动画或颜色之间必须存在对应关系。

### 3.2 首页与作品集

首页保留以下功能区：

1. `00 / HERO`：个人宣言、真实身份、技术方向、`VIEW PROJECTS` 与 `READ WRITING`、独立艺术主视觉与隐藏热区。
2. `01 / SELECTED PROJECTS`：2–4 项精选作品，优先展示真实架构、系统截图、实验或成果；移动端单列。
3. `02 / EXPERIENCE`：时间、组织与职责、关键成果；允许在本区末尾放置简洁 `whoami` 终端式个人摘要（可选，不必为保留组件而重复身份）。
4. `03 / WRITING`：近期公开内容，支持 ALL / TECH / ESSAY 快速筛选。
5. 日间独立艺术页幅：完整伊克西翁作品，无需添加新的导航栏目；不挤占作品集、联系方式的可达性。
6. `04 / CONTACT & FOOTER`：Email、GitHub 及经确认的其他链接；版权与 `BACK TO TOP`。

项目详情须明确本人贡献，不以虚构数据、模拟图表或神话插画替代实际工程证据。可选仓库与演示链接为空时隐藏对应入口；私有项目只展示经许可的内容。

### 3.3 写作、排版与阅读

- 公开内容本地 Markdown / MDX 编写，推送私有 Git 仓库，由 Cloudflare Pages 构建部署。
- Astro Content Collections 管理 `projects`、`tech`、`essays`。禁止将私密文章注册到公共集合或通过通配 loader 意外读入。
- `tech`：无衬线正文，Shiki 日夜语法高亮、代码语言标头与复制反馈、KaTeX、可选多级 TOC。
- `essays`：中文衬线正文、更宽松行高与段距；TOC 默认不展示，长文可通过 Frontmatter 显式启用。
- 日期显示采用一致的 `YYYY.MM.DD` 格式。原始发布日期、修订日期、分类、标签应可区分；中文标题不强制大写。
- 图像提供适当 alt、图注和尺寸；代码块及宽公式容器允许独立横向滚动，不撑破页面。
- 阅读进度：日间为安静的线性细进度条，不使用火轮 UI；夜间可使用 Burning Thread，Subcutis 独立处理。
- 草稿不得出现在正式路由、列表、搜索、RSS、Sitemap、预览卡片及部署资产中。预览草稿仅限明确隔离的本地流程。
- 复制操作应提供可读反馈（如 `COPIED`），剪贴板不可用时提供手动复制方式。

### 3.4 检索、评论与统计

**Pagefind**

- Astro 完成静态构建后，仅以公开页面白名单生成全文索引；门禁、私密壳及不应收录的页面同时加 `data-pagefind-ignore` 作为纵深保护。
- 正文用 `data-pagefind-body` 明确索引范围，排除页眉、重复导航、评论、艺术图注中不必要的内容。
- 搜索弹窗支持打开/关闭、Escape、焦点捕获及返回触发点、键盘选择；无 JavaScript 时导航仍可访问 `/search`，并告知搜索所需条件。
- 实测中文词组、中文单字、英文技术名词、中英混合、标签以及代码中的典型查询；不把“支持中文”当作无需验证的保证。

**Waline**

- 保留原需求：仅公开博客详情页挂载，日夜主题使用直角、同色系样式，按需加载。
- Waline 后端需独立配置，定义允许来源、反垃圾、审核、评论数据保留及删除策略；明确告知评论服务的第三方属性。
- 评论后端故障不得影响正文阅读。未配置时不显示失效表单；可延后启用但不得假称已上线。
- 门禁、Subcutis、项目与非博客页面不加载 Waline。

**Cloudflare Web Analytics**

- 保留公开流量统计；前端不展示阅读量。
- 关闭无法按页面排除的全站自动注入，改为经验证仅在公开布局加载的统计脚本（若实际托管方案支持）。
- 私密壳、解密内容和密文请求不得被前端分析脚本主动追踪；不得发送口令、篇名、阅读状态或正文。
- CDN 仍可能保留正常 HTTP 请求元数据，不能承诺访问私密路由完全匿名或不可观察。

### 3.5 Subcutis：入口与阅读功能

- 首页艺术画布包含一个不可见的固定热区，日间位置选在伊卡洛斯原作可辨识局部，夜间从自身版画独立选点。
- 不为两种热区编造共同形态；热区须随各主题最终裁切单独标定，不绑定任何旋转图层。
- 鼠标悬停无夸张提示（可保持默认光标）；触屏可单击；键盘焦点有可见样式、语义化名称与正常激活行为。建议命中区至少 44×44 CSS px，不覆盖普通导航或正文。
- 隐藏不是无障碍豁免；知晓入口者可直接访问门禁 URL。
- 入口点击可执行约 180ms 的局部切分/撕裂转场；日间允许更干净的短切换，不强行继承夜间的剥离效果。减弱动效模式下直接进入。
- 口令输入支持键盘提交与密码管理器粘贴；错误显示通用 `ACCESS DENIED` 或 `VERIFICATION FAILED`，不得泄露明文、口令正确性线索或内部堆栈。
- 正常加载、派生密钥、验证失败、资源加载失败应有区分且可理解的界面状态；验证失败不得产生可被误认为永久锁死的倒计时。
- 解锁后显示私密篇目列表与阅读视图；篇名、日期、正文、情绪元数据等均从解密后的数据读取。
- `LOCK & EXIT` 在列表和阅读状态始终可达。锁定后清除应用所持有的明文与密钥引用，回到公开站点或门禁；再次访问必须验证。

## 4. 私密层安全架构

> v2.0 推荐的安全基线：本地离线加密 + 静态密文分发 + 浏览器内存解密。此处替换 v1.0 的云端加密及 sessionStorage 持钥方案。

### 4.1 威胁模型与边界

| 风险 | 防护或限制 |
|---|---|
| 外部访客发现私密 URL 或下载密文 | 高熵随机口令、PBKDF2、AES-GCM |
| 私密内容误入静态构建、搜索及 Git | 明文存放于部署仓库之外；构建白名单与泄漏检查 |
| CDN / CI 能接触私人明文 | 本地先加密，部署仓库与 CI 只处理密文 |
| 错误口令或篡改密文 | AES-GCM 认证失败时拒绝渲染；通用失败提示 |
| 公开第三方脚本侵入私密页面 | 独立布局、无第三方脚本、CSP、依赖审查 |
| 本地浏览器恢复、返回与共享设备 | 不持久化密钥/明文；恢复和锁定测试；必要时重新验证 |
| 知晓口令的人保存或传播文章 | 无法技术性保证阻止截屏、复制、转发 |
| 旧密文已被下载或旧部署仍可访问 | 换口令只能保护未来版本；不能追溯撤销已获得的数据 |
| 站点代码、CDN 或用户设备被控制 | 恶意代码可能截获口令/解密结果；静态客户端加密无法独立抵御该情形 |

这一机制不是完整身份认证系统，不提供逐人授权、审计、在线吊销、可靠的离线猜测限流或对受控浏览器的安全保证。若需此类能力，应另行设计服务端访问控制与加密方案，而不是在静态门禁上叠加伪安全 UI。

### 4.2 本地发布流程

```text
Local private workspace (outside deployment repository)
    |  private Markdown, titles, dates, optional mood metadata
    v
Local validation + safe Markdown rendering
    |  sanitized HTML + private index JSON (memory)
    v
PBKDF2-HMAC-SHA256 + AES-256-GCM
    |  versioned encrypted envelope
    v
Private deployment Git repository (ciphertext only)
    v
Cloudflare Pages / Astro build
    v
Static site + ciphertext
```

- 私密原稿放在部署仓库之外的本地加密存储目录，建议使用系统磁盘加密并维护独立加密备份。
- `scripts/encrypt-subcutis.mjs` 只在本地手动执行，通过交互式无回显输入或可信本地秘密提供方式获得口令；禁止将口令写入代码、命令行参数、Git、`.env` 提交记录、CI 环境变量、日志或源映射。
- 私密 Markdown 使用受限语法，不使用 MDX、脚本、嵌入 iframe 或外部资源。编译 HTML 须经过允许列表净化；渲染前再验证数据结构及安全性。
- v2.0 首发建议只支持私密文字与本地预置的公共艺术素材。若未来加入私密附件，附件、文件名及清单均须加密，并使用内存对象 URL 渲染，锁定时撤销；不可仅加密正文。
- 所有私密篇名、日期、标签、情绪状态与内部 ID 均放入加密负载，外部封套仅包含解密所需参数和密文。
- 本地加密成功后提交密文文件。云端不再执行需要私人原稿或口令的构建任务。
- 如果旧方案曾实际将明文提交 Git，单纯删除文件或加入 `.gitignore` 不足以清除历史；需要评估并清理仓库历史、构建缓存及部署历史，并更换受影响口令。

### 4.3 密文协议

| 参数 | 推荐基线 |
|---|---|
| KDF | PBKDF2-HMAC-SHA256 |
| KDF 迭代数 | 初始 600,000 次；根据目标移动设备实测调整，不得无记录降低 |
| Salt | 每次生成新密文包时使用 CSPRNG 产生的 16 字节随机值 |
| 对称加密 | AES-256-GCM |
| IV | 每次加密使用 12 字节随机值，保证同一密钥下不复用 |
| 认证标签 | 128 bit |
| 字符编码 | UTF-8，口令按原始字符序列处理，不自动 trim 或变换大小写 |
| 文件 | `/subcutis-vault.enc.json` |
| 口令 | 高熵随机口令，例如密码管理器生成或随机抽取的 6–8 个词；不可使用容易猜中的神话引文 |

建议封套（示意结构，值为占位）：

```json
{
  "version": 1,
  "kdf": {
    "name": "PBKDF2",
    "hash": "SHA-256",
    "iterations": 600000,
    "salt": "<base64>"
  },
  "cipher": {
    "name": "AES-GCM",
    "keyBits": 256,
    "iv": "<base64>",
    "tagBits": 128
  },
  "ciphertext": "<base64 ciphertext including GCM tag>"
}
```

- 实现须固定版本 1 支持的算法与参数范围，验证 JSON 类型、长度、迭代次数、最大密文大小，再进行密钥派生；拒绝未知版本或异常值。
- 用明确规范的 UTF-8 认证附加数据（AAD）绑定封套版本及相关算法参数；Node 与浏览器两端采用同一序列化规范，通过测试向量锁定兼容性。不要直接依赖任意 JSON 属性顺序。
- Node 本地实现输出的 GCM tag 与 Web Crypto 所期待的密文格式应统一，建立正确口令、错误口令、篡改、版本拒绝及跨端解密测试。
- 600,000 次是参考 OWASP PBKDF2-HMAC-SHA256 工作因子的起始建议，不是绝对安全门槛；密文可离线下载，因此高熵口令仍是关键。

### 4.4 浏览器解密与锁定

- 使用浏览器原生 Web Crypto API，要求 HTTPS 安全上下文。
- `/suture` 与 `/subcutis` 使用同一独立应用壳和本地模块。直接访问任何一个地址时初始状态均为锁定。
- 解锁成功后可用 `history.replaceState` 把当前地址更新为 `/subcutis`，不进行导致内存丢失的整页跳转；若服务器路由刷新，则重新进入门禁。
- 密钥使用不可导出的 `CryptoKey`（`extractable: false`），仅存在于当前文档的应用内存；口令输入、明文缓存及密钥均不进入 `localStorage`、`sessionStorage`、IndexedDB、Cookie、Service Worker 缓存或 URL。
- 完成派生后清空输入框及口令引用；可操作的临时字节数组尽量覆盖清零，且尽快释放不再需要的密钥和明文引用。
- 解锁后渲染安全的篇目数据。篇目切换不把真实标题或 ID 放入 URL、浏览器标题、分析事件、日志或错误报告。
- `LOCK & EXIT`、离开私密应用文档、页面刷新、返回缓存（BFCache）恢复等路径必须恢复锁定界面。页面隐藏时建议遮挡私密正文；可另行配置短时自动锁定。
- 锁定时清空 DOM、应用状态、对象 URL、临时引用。浏览器和 JavaScript 的垃圾回收机制无法保证物理内存绝对擦除；不得宣传为安全擦除。
- 密文采用 `fetch` 按需加载；解密失败或网络失败均不回退到任何明文来源。

状态机：

```text
LOCKED -> FETCHING -> VERIFYING -> UNLOCKED_INDEX <-> UNLOCKED_READER
   ^        |             |                 |              |
   |        +-- FAILURE --+                 +---- LOCK ----+
   +------------------ refresh / restore / exit -----------------
```

### 4.5 发布隔离、安全头与泄漏检查

- 门禁与私密应用使用独立 `SubcutisLayout`；不引入公共 Waline、Pagefind、Web Analytics、预取与第三方字体资源。
- 私密页与密文响应使用 `X-Robots-Tag: noindex, nofollow`；HTML 同时使用 robots meta，索引生成采用显式白名单。
- 不通过 `robots.txt` 列出秘密路径作为安全措施，也不把 `noindex` 当作授权机制。
- 私密 HTML 与密文建议设置 `Cache-Control: no-store`；避免浏览器持久缓存，但不得保证所有 CDN、历史部署或第三方副本被删除。
- 私密页面使用严格 CSP：仅允许必要的本地脚本/样式/图像及同源密文请求；禁止对象嵌入、外部脚本、非必要外部连接、外部表单提交与被嵌入。尽量通过外部本地模块、哈希等机制避免 `unsafe-inline` / `unsafe-eval`。
- 建议设置 `Referrer-Policy: no-referrer`、`X-Content-Type-Options: nosniff`，并限制不需要的浏览器权限。
- 若公共页面未来引入不可审计的脚本或更严格的保密目标，优先考虑独立 origin/子域与独立部署；在当前同源方案中，不能把不同布局宣称为完全独立的安全边界。
- CI 只允许公开内容与密文；扫描部署目录、生成的索引、RSS、Sitemap、JS、CSS、源映射、公开附件及日志，使用**合成测试私密文本**作为泄漏探针，不把真实秘密上传到 CI 以供测试。
- 预览环境、旧部署、公共存储、构建日志、仓库历史与备份应纳入独立检查。确认保护配置有效之后才导入真实私密记录。

## 5. 技术栈与项目目录

### 5.1 技术栈

| 技术层面 | 方案 | 约束 |
|---|---|---|
| 核心框架 | Astro 5.x + TypeScript | 静态优先；锁定已测试依赖版本；不用全站 SPA 水合 |
| 样式 | Tailwind CSS + CSS Custom Properties | 设计 Tokens 为唯一主题源；绝对直角 |
| 内容 | Astro Content Layer / Collections | `src/content.config.ts`，公开集合明确声明 glob 范围 |
| Markdown | MDX、remark-math、rehype-katex、Shiki | 私密 Markdown 独立处理、禁用 MDX |
| 搜索 | Pagefind | 构建后仅索引公开白名单 |
| 评论 | Waline | 公开博客独立挂载，后端另行配置 |
| 统计 | Cloudflare Web Analytics | 仅公开布局，经网络检查验收 |
| 托管 | Cloudflare Pages + 私有 Git | 云端不持有私密原稿及口令 |
| 日间艺术 | 离线双色图像 + 响应式 `<picture>` | 不在浏览器实时模拟铜版画 |
| 夜间艺术 | 离线版画 + 必要的 SVG/CSS 色彩映射 | 保留细线，不依赖滤镜制造原作不存在的线稿 |
| Subcutis 艺术 | Canvas 2D + Bayer 4×4 有序抖动 | 只处理公共艺术母版，限制重绘，提供静态降级 |
| 密码学 | 本地 Node crypto + Web Crypto API | 协议版本化，测试向量与泄漏验证 |

Astro 5.x 是继承原 PRD 的目标框架，不代表对其最新版或未来维护状态的承诺。初始化时选择兼容且受维护的具体版本，提交锁文件。

### 5.2 推荐目录

```text
bandiera/                         # deploy repository; no private plaintext
├── scripts/
│   ├── encrypt-subcutis.mjs       # local-only; reads external private source
│   ├── prepare-artwork.mjs        # optional offline image processing
│   ├── build-search.mjs           # public-only staging/index
│   └── verify-dist.mjs            # leak, draft and route checks
├── public/
│   ├── assets/
│   │   ├── engravings/            # public licensed artwork derivatives
│   │   └── fonts/                 # self-hosted permitted font files
│   ├── subcutis-vault.enc.json     # ciphertext only
│   ├── _headers                   # deployed security/robots/cache rules
│   └── robots.txt
├── src/
│   ├── content.config.ts
│   ├── content/
│   │   ├── projects/
│   │   ├── tech/
│   │   └── essays/
│   ├── config/
│   │   ├── site.ts                # identity, links, locale
│   │   └── artworks.ts            # credits and crop metadata
│   ├── components/
│   │   ├── artwork/
│   │   │   ├── IcarusPlate.astro
│   │   │   ├── IxionPlate.astro
│   │   │   ├── NightEngraving.astro
│   │   │   ├── HiddenHotspot.astro
│   │   │   └── DitherCanvas.ts
│   │   ├── layout/
│   │   │   ├── Navbar.astro
│   │   │   ├── Footer.astro
│   │   │   └── ThemeToggle.astro
│   │   ├── home/
│   │   │   ├── Hero.astro
│   │   │   ├── SelectedProjects.astro
│   │   │   ├── Experience.astro
│   │   │   ├── RecentWriting.astro
│   │   │   └── ArtInterlude.astro
│   │   ├── blog/
│   │   │   ├── TOC.astro
│   │   │   ├── ReadingProgress.astro
│   │   │   ├── WalineMount.astro
│   │   │   └── SearchModal.astro
│   │   └── subcutis/
│   │       ├── VaultApp.ts
│   │       ├── PassphraseGate.ts
│   │       ├── VaultReader.ts
│   │       └── crypto.ts
│   ├── layouts/
│   │   ├── BaseLayout.astro
│   │   ├── ArticleLayout.astro
│   │   └── SubcutisLayout.astro
│   ├── pages/
│   │   ├── index.astro
│   │   ├── projects/
│   │   │   ├── index.astro
│   │   │   └── [slug].astro
│   │   ├── blog/
│   │   │   ├── index.astro
│   │   │   └── [slug].astro
│   │   ├── archive.astro
│   │   ├── search.astro
│   │   ├── suture.astro
│   │   ├── subcutis.astro
│   │   ├── rss.xml.ts
│   │   └── 404.astro
│   └── styles/
│       ├── tokens.css
│       ├── typography.css
│       ├── layout.css
│       └── effects.css
├── tests/
│   ├── crypto/
│   ├── accessibility/
│   └── e2e/
└── astro.config.mjs

private-workspace/                 # separate local encrypted storage
└── hidden/                       # never copied to deploy repository
    └── *.md
```

目录仅为实施建议，实际组件可合并；安全隔离、路由和索引边界不得因重构改变。

### 5.3 Content Collections Frontmatter

公开技术文章 / 随笔：

```yaml
title: "文章标题"
description: "列表与 SEO 摘要"
pubDate: 2026-11-25
updatedDate: 2026-11-26 # optional; example only
category: "tech"       # tech | essay; must match collection
tags: ["SLAM", "ROS2"]
draft: false
toc: true              # optional; tech default true, essay default false
```

项目：

```yaml
title: "项目名称"
order: 1
summary: "一句话工程定位"
stack: ["C++", "ROS 2", "CUDA"]
repoUrl: "https://github.com/..." # optional; replace placeholder
demoUrl: ""                     # optional
featured: true
draft: false
```

本地私密 Markdown（不属于 Astro 公共集合）：

```yaml
title: "篇目标题或日期编号"
date: 2026-11-25
temp: "fever"          # optional: low | fever | tear
```

公共 slug 由稳定规则生成或显式指定，避免改标题导致链接失效；同一博客路径下 TECH/ESSAY 的 slug 必须唯一。Schema 应验证必填字段、日期、分类与集合对应关系、重复 slug、URL 安全性。私密 `temp` 仅控制局部装饰强度，不修改正文可读性。

### 5.4 构建与发布

```text
Validate content and configuration
    -> Astro static build
    -> Stage public pages for Pagefind
    -> Generate/copy public search assets
    -> Verify published routes, index, RSS, sitemap and ciphertext
    -> Deploy preview
    -> Acceptance tests
    -> Production
```

- 本地私密加密是独立发布动作，不是 CI 的隐式子任务。
- 明确生产、预览和本地配置。预览站建议限制访问并禁止索引；仅设 noindex 不能替代预览访问控制。
- Canonical、Open Graph、RSS、Sitemap 使用经确认的生产域名；私密壳不得带私人内容元数据。
- 对公开链接、图片、字体及可访问资源做构建检查；不要把示例内容作为真实履历上线。

---

# 第二部分：视觉与交互设计文档（Design Spec）

## 6. 艺术指导总纲

### 6.1 Day — Vermilion Modernism

**朱砂现代主义**（项目自定义艺术方向）。

精神母题为伊卡洛斯（Icarus）与伊克西翁（Ixion）。前者承载追逐、越界、坠落；后者承载刑罚、重复、无休止的耗损。两者共同构成对执迷、自毁倾向及持续焦虑的艺术观照，而不是对原始神话的唯一解释，也不将自毁塑造成应被追求的英雄主义。

> *Noon without end.*

设计以朱砂单色印刷、北方样式主义铜版画与现代主义编辑排版为核心：

- 明亮而炽烈的朱红，不是黑暗中渗出的血色，不依赖火焰特效。
- 精密、扭曲、失重的人体与冷静的文字秩序并置。
- 古典艺术具有独立作品地位，不只是 UI 背景或用来解释组件的隐喻。
- 使用尺度、裁切、色块与留白建立张力，不通过装饰密度制造深刻感。
- 不再以克莱因蓝为日间主色，不保留融蜡金，不叠加密集坐标、准星、科技读数或无意义的几何圆环。
- 不需要将伊卡洛斯与伊克西翁合成为一幅画，也不需要让火轮真的旋转。

视觉参考包括文艺复兴赤粉素描、北方样式主义铜版画、现代主义印刷设计及波兰海报艺术。引用的是构图和材质方法，而非复制现成品牌页面。

### 6.2 Night — The Second Skin

夜间表层继续以涅索斯之衫为精神母题，保留炭黑、骨白、低亮度暗红和织物质感。主要气质为克制、低烧、贴肤与黏连。

夜间可以有自己的雕塑、版画、构图和交互，不要求映射到日间太阳、坠落或火轮的任何元素。

夜间仍是公开职业展示与阅读空间；不能因为访客系统默认深色就弱化身份、作品可读性或操作可达性。

### 6.3 Subcutis — Private Interior

隐藏层强制焦黑与余烬红，艺术素材使用挣扎人体、被织物缠绕的肩颈、手部或肌理特写，经有序抖动处理。

形式是极简暗面文集，剥离常规博客导航、评论、统计、公开搜索和多余组件。表达可以直接、私人，但正文应保持完整、稳定、可读。

不要求 Subcutis 使用 Day 或 Night 的同一艺术母版；沿用夜间母版的局部特写仍是可行选择，不是叙事强制条件。

### 6.4 统一范围与否决范围

| 应统一 | 可独立 / 不强行统一 |
|---|---|
| Bandiera 公共字标、站点身份 | 神话母题与艺术作品 |
| 公共信息架构、语义与操作 | 颜色、构图、局部装饰 |
| 基础字体、网格、间距体系 | 艺术材质与动效节奏 |
| 直角、细线、焦点规则 | 各主题的艺术文字及隐含意义 |
| 可访问性、性能、安全边界 | 每个 UI 组件的符号象征 |

**不得重新引入“轨道 → 织物 → 裂隙”的强制符号转换体系。** 主题一致性来自设计品质和基础规则，而不是三者逐项对应。

## 7. 三态色彩系统（Design Tokens）

### 7.1 日间核心色板

| 名称 | 色值 | 用途 |
|---|---|---|
| Vermilion | `#C72D20` | 满版 Hero、品牌浮层、页脚、正文链接及编号 |
| Ivory | `#FFF8EF` | 反白主标题、双色版画、艺术页幅 |
| Paper | `#F9F5ED` | 公共正文背景 |
| Deep Vermilion | `#8F1D14` | 深色红面、交互激活、版画特殊阴影 |
| Warm Ink | `#221A17` | 正文与工程信息 |
| Ash | `#75665D` | 日期、辅助文字、图注 |
| Rule | `#D8CCC0` | 普通分隔线、表格与卡片边界 |
| Code Surface | `#EEE6DB` | 代码及参数块底色 |
| Solar Scarlet（可选衍生） | `#E34328` | 艺术实验允许使用；不作为全局文字、按钮或必需状态色 |

主视觉原则是**朱砂与象牙白的双色印刷**。暖墨和纸色用于内容区域；不为强调而额外引入金色、蓝色、霓虹或高饱和渐变。

大面积红色主要出现在首页 Hero、联系页脚及必要的品牌浮层。长文、作品详情与搜索以纸面为主，保持长时间阅读的舒适度。

### 7.2 主题语义 Tokens

| Token | Day / 红色区域 | Day / 纸面区域 | Night | Subcutis |
|---|---|---|---|---|
| `--bg-primary` | `#C72D20` | `#F9F5ED` | `#0D0C0B` | `#070606` |
| `--bg-surface` | `#8F1D14` | `#FFF8EF` | `#171514` | `#140908` |
| `--text-primary` | `#FFF8EF` | `#221A17` | `#DBD6CE` | `#EBE6DF` |
| `--text-muted` | `#FFF8EF`（实色） | `#75665D` | `#8C857C` | `#A77E76` |
| `--border-hairline` | `rgba(255,248,239,.40)` | `#D8CCC0` | `#262321` | `#4A1813` |
| `--accent-idle` | `#FFF8EF` | `#C72D20` | `#7A1F18` | `#C83E26` |
| `--accent-hot` | `#FFF8EF` | `#8F1D14` | `#C83E26` | `#E83B22` |
| `--art-stroke` | `#FFF8EF` | `#C72D20` | `#D8D3CA` | `#EBE6DF` |
| `--focus-ring` | `#FFF8EF` | `#8F1D14` | `#DBD6CE` | `#EBE6DF` |
| `--radius` | `0px` | `0px` | `0px` | `0px` |

实现时通过 `:root[data-theme="day"]`、`[data-palette="vermilion"]`、`:root[data-theme="night"]` 和独立的 Subcutis 主题定义 CSS 变量；不要用全局 `filter: invert()` 切换主题。

夜间和 Subcutis 的 `--text-muted` 相较 v1.0 适度提亮，以保证阅读；原暗红保留为装饰色、背景及局部交互色，不直接承担小字号的重要文字。暗红按钮可使用通过对比度测试的骨白文字；边框、聚焦和必需状态需独立验证。

### 7.3 可访问性颜色核算

按 sRGB 相对亮度公式核算的静态实色组合：

| 前景 / 背景 | 对比度 | 普通文字 AA（≥4.5:1） |
|---|---:|---|
| Ivory / Vermilion | 5.21:1 | 通过 |
| Vermilion / Paper | 5.05:1 | 通过 |
| Warm Ink / Paper | 15.72:1 | 通过 |
| Ash / Paper | 5.06:1 | 通过 |
| Ivory / Deep Vermilion | 8.47:1 | 通过 |
| Ivory / Solar Scarlet | 3.91:1 | 不作为普通文字组合 |
| Night text-muted / Night background | 5.36:1 | 通过 |
| Subcutis text-muted / Subcutis background | 5.68:1 | 通过 |

以上不是网站无障碍合规认证。透明度、复合底色、主题切换、禁用态、焦点环、图像上文字等仍须在实现中实测。重要 UI 边界和焦点标识遵循非文字对比度要求；装饰性发丝线不等同于必要控件边界。链接、错误和选中状态不能只用颜色区分。

## 8. 字体与排印系统（Typography）

| 角色 | 字体栈 | 桌面推荐 | 规则 |
|---|---|---|---|
| 英文展示标题 | Instrument Serif, Cormorant Garamond, serif | Hero 96–128px；区块 48–72px | 字距约 -0.02em；行高 0.95–1.05；斜体仅用于选择性强调 |
| 品牌字标 | Instrument Serif（可调字距）, serif | 32–42px | 左对齐刊头；字标采用 `Bandiera`，句点可作为艺术排版变体 |
| 英文 UI | Inter, sans-serif | 12–14px | 字重 500–600；按需大写；适度字距，不全站使用等宽 |
| 技术元数据 | JetBrains Mono, IBM Plex Mono, monospace | 12–13px | 日期、编号、代码、语言标签、技术参数 |
| 技术正文 | Inter, Noto Sans SC, sans-serif | 16px / 1.75–1.85 | 中文行宽按实际字宽校正，代码与公式按需独立布局 |
| 随笔正文 | Source Serif 4, Noto Serif SC, serif | 17–18px / 1.9 | 段间距更宽；克制的衬线排版 |
| Subcutis 正文 | Source Serif 4, Noto Serif SC, serif | 17–18px / 1.9 | 保持稳定单栏；不使用持续重影 |
| 中文标题 | Noto Serif SC 或 Noto Sans SC，按文章类型 | 响应式 32–56px | 不照搬英文负字距、窄行高或 uppercase |

- 字体本地托管，保留必要授权。优先 WOFF2 与合法子集，限制首屏 preload 数量；中文完整字库按需加载，避免重复加载多个重量级字体。
- 日间英文 UI 改用 Inter，不要求所有导航、按钮都呈现终端风格。
- 技术文章正文最大宽度建议 720–800px；公开随笔 580–680px；Subcutis 约 64ch 并结合中文字宽约束。
- 在中英文混排、200% 缩放、长英文单词、长标题、无网络字体等情况下保证不裁切、不遮挡。
- 斜体、全大写、编号、小字号用于明确层级，不用作情绪装饰的堆叠。

## 9. 日间古典作品与图像制作

### 9.1 作品选型与授权

日间两幅主作品已选定同一版画系列的两个独立对象：

| 位置 | 作品 | 母版来源 |
|---|---|---|
| Hero | *Icarus, from “The Four Disgracers”*, 1588 | Hendrick Goltzius，after Cornelis Cornelisz van Haarlem；The Metropolitan Museum of Art，53.601.338(4) |
| 独立艺术页幅 | *Ixion, from “The Four Disgracers”*, 1588 | Hendrick Goltzius，after Cornelis Cornelisz van Haarlem；The Metropolitan Museum of Art，53.601.338(65) |

馆藏入口：

- Icarus — https://www.metmuseum.org/art/collection/search/343580
- Ixion — https://www.metmuseum.org/art/collection/search/343582

两件作品馆藏页面均标记为 Public Domain。使用官方开放图像，保存来源、作品名、艺术家、年代、馆藏编号、原始文件校验及处理记录。网站可以在作品图注或 credits 页面列出来源；图像是否为公版不能依据其出现在 Wikimedia Commons 而自动判断，其他素材逐件核验。

### 9.2 Hero：Icarus — The Fall

- **构图**：右侧艺术区放置伊卡洛斯原作局部，人体占艺术画布约 80% 为艺术指导目标。
- **裁切**：在保留原作主要躯干、夸张透视与姿态可读性的前提下，允许人体部分跨越画布边缘；外围题字及多余背景可裁除。不得通过拉伸、镜像重组或生成式补绘伪造原作。
- **焦点**：选择能够体现失重与尺度张力的局部。若所选裁切中的原作太阳或光源可辨识，优先保留；不为补全概念额外叠加一个巨大太阳或几何仪表。
- **色彩**：朱砂与象牙白的反相或正相双色处理，以实际排线与印刷观感确定最终极性；默认先制作反白画面用于满版红首屏，再比较校样。
- **构图关系**：让艺术区与左侧标题保持清楚边界；不遮挡职业身份、导航或按钮。允许图像贴边，不允许正文溢出。
- **标识**：小号 `ICARUS / 1588` 即可；完整出处通过图注或 credits 提供。
- **热区**：最终裁切确认后选定固定、可触达区域。热区不可通过运动偏移，不要求其与夜间热区有象征联系。

### 9.3 艺术页幅：Ixion — The Revolution

- 放置于公开写作区之后、联系区之前，作为首页独立作品，不进入新的功能导航。
- 保留完整圆形版画边界与原始外围题字；不拉伸、不裁成方形人像，不在原图上覆盖现代参数标注。
- 暖象牙白底，朱砂正相版画为默认实验方向；与左侧独立标题或留白组成近似双页刊物构图。
- 可用一句 *And the wheel turns.*，但图像完整度优先于文案，允许文案完全省略。
- 静止呈现；不转动火轮，不把版画当进度条，不将整幅画变为功能按钮。
- 移动端使用完整圆形比例，下方或上方放简短图注，不能裁去题字。

### 9.4 离线处理管线

```text
Public-domain master image
    -> preserve archival original + provenance
    -> grayscale / tonal calibration
    -> manual crop for Icarus; complete plate for Ixion
    -> monochrome ink/paper mapping, preserve fine engraving lines
    -> desktop/mobile art-directed derivatives
    -> optimized WebP / AVIF (and fallback if needed)
    -> visual QA in browser
```

- 日间使用高分辨率原作与人工校样，不用粗暴二值化、Bayer 抖动、粗颗粒网点、故障扫描线或大幅失真。
- 去色与提高对比度只能调整色调，不能把普通照片自动变成真正的铜版画。需以原作排线为基础。
- 建议以灰阶蒙版或双色 LUT 保留中间调；根据实际纸色及油墨极性逐张处理。不可假定所有源图适合相同参数。
- 输出适配不同显示宽度的衍生图，例如 Hero 640 / 960 / 1440 / 1920px 宽档；选取实际所需档位，避免无意义放大源图。
- `<picture>` / `srcset` 实现响应式图像；设置 `width`、`height` 或 `aspect-ratio`，消除布局抖动。首屏主图优先加载，第二幅版画与以下折叠区内容延迟加载。
- 夜间与日间独立校样，不能仅靠全局反相得到夜间作品。
- Subcutis 可将公共艺术母版离屏处理为 Bayer 4×4 有序抖动图，低分辨率计算后最近邻放大，限制尺寸与更新频率。优先生成静态 fallback；Canvas 只承担局部材质，不处理正文、私密图像或输入内容。

### 9.5 材质

日间：朱砂满版及艺术图像可以使用约 1%–2% 的微弱油墨颗粒。正文背景、表单和按钮文字不覆盖纹理。不要做旧污渍、羊皮纸、浓重渐变、荧光、红光晕或假划痕。

夜间：保留 v1.0 的约 3.5% 织物噪点层；Subcutis 约 6% 起步，最终以文字可读性和实测为准。纹理层 `pointer-events: none`，不参与布局、不接管命中测试；优先小尺寸静态纹理，避免全屏高成本滤镜持续运行。

## 10. 核心页面布局规格

### 10.1 通用网格与组件

| 项目 | Desktop 基准 | Tablet | Mobile |
|---|---|---|---|
| 设计宽度 | 1440px | 768–1023px | 320–767px |
| 内容最大宽度 | 1440px | 流式 | 流式 |
| 水平边距 | 64–80px，随宽度收敛 | 32–40px | 20–24px；320px 时允许缩为 16px |
| 网格 | 12 列，24px gutter | 8 列，20px gutter | 4 列或单列，16px gutter |
| 导航高度 | 72px | 64px | 56px |
| 区块垂直间距 | 96–128px | 80–96px | 64–80px |
| 控件 | 0px 圆角、清晰边线、无装饰阴影 | 同左 | 建议触摸区 44×44px |
| 正文 | 16–18px | 16–18px | 16–17px（随笔可 18px） |

公共组件统一：按钮、输入框、导航面板、项目卡、搜索弹窗及 Waline 皮肤为绝对直角。装饰阴影和渐变默认不用；必要的焦点样式不受此限制。

### 10.2 Header / 顶部导航

- 左侧 `Bandiera` 刊头；右侧依次提供 `PROJECTS`、`WRITING`、`ARCHIVE`、`SEARCH`、`DAY / NIGHT`、`CONTACT`。较窄屏幕折叠为可访问菜单，搜索和主题切换保持便捷。
- 日间首页进入时为朱砂底、象牙白字；离开实际 Hero 边界后切换为纸面与暖墨字。使用 Hero sentinel / IntersectionObserver，而非硬编码 `100vh` 判定。
- 日间内页默认纸面刊头；夜间以炭黑与骨白为主。
- 建议公共日夜使用相同功能顺序与左对齐结构，以避免切换造成导航跳跃；这是一项 UI 实施默认，不要求夜间艺术构图与日间一致。
- `WRITING` 下拉为可选功能：简洁、直角、支持键盘，不依赖 hover 才能打开。若分类只需在博客页完成，可省略下拉。
- 导航使用原生链接和按钮，明确当前页面（`aria-current`）、主题状态与键盘焦点；不能用装饰性的等宽文字冒充控件。

### 10.3 Day：首页完整版式

#### 00 / HERO — 朱砂满版

```text
+-----------------------------------------------------------------+
| Bandiera                PROJECTS / WRITING / ARCHIVE / SEARCH ... |
+-----------------------------------------------------------------+
| PERSONAL ARCHIVE         |                                     |
|                          |                                     |
| Noon                     |      ICARUS — ENLARGED ENGRAVING    |
| without                  |      (ART-DIRECTED CROP)              |
| end.                     |                                     |
|                          |                                     |
| [REAL NAME / ROLE]       |                                     |
| [ACTUAL TECHNICAL FOCUS]  |                                     |
| [VIEW PROJECTS]          |                                     |
| READ WRITING             |                         ICARUS / 1588 |
+-----------------------------------------------------------------+
|                                SCROLL                           |
+-----------------------------------------------------------------+
```

- 桌面左 44% / 右 56%，建议 `minmax(0, 44fr) minmax(0, 56fr)`，通过实际容器与网格实现，不硬把比例套入 12 列整数。
- Hero 与刊头共同占据约首个视口；使用 `svh` 等适当视口单位作为目标，不强制裁切内容。桌面目标高度约 720px 以上，短屏允许自然滚动。
- 核心标题为 *Noon without end.*，3 行为默认艺术构图，末行可使用 Instrument Serif Italic。
- 标题下明确显示真实姓名、职业身份、技术方向。名称与方向由站长提供；工程领域示意不当作已确认个人事实。
- 主入口 `VIEW PROJECTS` 为象牙白实心块、深朱砂文字；次入口 `READ WRITING` 为明确的文字或线框链接。视觉上主次清晰，点击范围充足。
- 原 `whoami` 终端卡从日间 Hero 移除；不保留大批技术栈标签或坐标装饰。必要身份信息直接排印。
- 右侧独立版画由 `IcarusPlate` 渲染，并包含最终裁切确认后的隐藏入口。
- 页面首屏无需第二张版画、装饰性太阳、自动旋转或程序化仪表。

#### 01 / SELECTED PROJECTS — 纸面作品集

- 纸面背景 `#F9F5ED`，暖墨文字，朱砂编号。
- 桌面双列。项目图像以真实工程证据为优先，保持统一的图像比例及图注；不强制每项有同类型封面。
- 卡片结构：图像/架构图（可选）→ 编号 → 项目名 → 一句话定位 → 个人贡献/核心成果 → 技术栈 → 链接。
- 卡片边线 1px，无浮起阴影；hover 以清晰边线和下划线反馈。
- 精选之外提供 `VIEW ALL PROJECTS`。

#### 02 / EXPERIENCE — 编辑式履历

- 使用水平分隔线构成的表格或语义化列表，`PERIOD / ROLE & ORG / HIGHLIGHTS`。
- 保持重要时间、组织、本人角色及成果可快速扫读。
- 不用伪终端模拟整个履历。可在本区增设极简个人资料块，但不重复首屏所有信息。
- 移动端每段经历独立堆叠，避免缩成小字三列表格。

#### 03 / WRITING — 双轨索引

- 标题 `Notes & essays.`，顶部过滤 `ALL / TECH / ESSAY`，按日期倒序。
- 桌面每行：日期、分类、标题、可选标签、链接。
- 移动端标题可换行，日期与分类作为上方次级元数据；不要截断关键中文标题。
- 保留 `VIEW ALL POSTS`；过滤状态需具备非颜色提示，空状态提供返回 ALL 的操作。

#### ART INTERLUDE — 伊克西翁独立页幅

- 使用象牙白背景，作为与正文不同的开阔留白空间。
- 桌面可采用左侧小标题/题词、右侧完整圆形版画的 40% / 60% 构图，具体比例以原作及现场校样为准。
- 标题可采用 *And the wheel turns.*；图注 `IXION / 1588`。
- 版画不进入卡片容器，也不附加按钮、测量线、进度环或旋转。
- 区域不增加主导航层级；读者可以自然经过，联系入口始终可直接到达。

#### 04 / CONTACT & FOOTER — 朱砂收束

- 页脚采用较简洁的红色块面与象牙白字，重点仍是 Email、GitHub、版权、`BACK TO TOP`。
- 与首屏共享色彩并不意味着必须解释为伊克西翁循环；纯粹作为编辑节奏与品牌收束使用。
- 不在页脚暴露私密入口或密文地址。

### 10.4 Night：首页

保留同样的公开信息结构，Night 使用独立的涅索斯之衫相关作品作为主视觉。炭黑底、骨白线条、暗红细节与低强度织物材质。原 55% / 45% 艺术比例可作为夜间校样起点，亦可共享 44% / 56% 网格以提高实现一致性；由实际艺术作品和响应式测试决定。

夜间不必拥有 Ixion 对应的第二幅作品。若日夜切换需要维持相同页面结构，可将独立艺术页幅设计为可选插槽，并在无素材时保留合理内容节奏；不得制造无意义占位或强制神话配对。切换时应保持当前公共内容的阅读位置。

夜间页脚可使用 v1.0 的 *Worn too close to the skin.*，不需要让日间题词与其构成对仗。公开主页的身份与工程证据保持一致。

### 10.5 项目详情、博客与归档

| 页面 | 设计要求 |
|---|---|
| Projects index | 编辑式作品网格；标题、真实图像与贡献优先 |
| Project detail | 大标题、摘要、角色、技术元数据、实际图示、结果与可用链接 |
| Blog index | 紧凑但可读的编辑索引，清楚的筛选和标签 |
| TECH article | 稳定纸面/暗面，Sans 正文，代码、公式、目录、图表清晰 |
| ESSAY article | Serif 正文，适度更大的留白；日间可用朱砂标题 |
| Archive | 年份分组与清晰的时间索引；无自动滚动、无需装饰性火轮 |
| Search | 与普通阅读区一致，清楚的查询、高亮、键盘操作和结果状态 |

文章阅读区不使用全屏大面积朱红、持续动效、正文重影或纹理干扰。代码高亮使用完整可读的多色语法主题，不必把所有语法标记强制改红。

### 10.6 Suture 与 Subcutis 页面

**Suture**

- 全黑视口，居中暗红细线围合的小型终端式模块。
- `SUBCUTIS // VERIFY`、可访问名称的口令输入框、`ENTER`；返回链接 `← RETURN`。
- 输错显示简短可见状态（例如 `ACCESS DENIED`），使用 `aria-live` 提示且不以红色作为唯一反馈。
- 不展示找回链接、不展示文章信息、不提供暗语线索；不得阻止密码管理器或粘贴。

**Subcutis index**

- 不显示公共导航与页脚。
- 桌面左侧窄栏为公共艺术母版的抖动特写、`SUBCUTIS` 字标及 `LOCK & EXIT`；右侧显示私密索引。
- 篇名、日期、状态可由私密数据决定，允许不显示情绪标签。
- 未解锁时不得提前预渲染列表骨架中的真实篇数、篇名或日期。

**Subcutis reader**

- 正文单栏居中、约 64ch（结合中文字宽）、稳定衬线文字和充分留白。
- 顶部一条 1–2px 暗红阅读进度线；返回索引及锁定始终可达。
- 不挂载公开评论、搜索、分享、统计、外部资源。
- 移动端取消固定艺术侧栏；使用简洁顶栏和必要的索引/锁定操作。作品图可以静态缩小或隐藏，但功能与文字不得隐藏。
- 重影与 Canvas 变化仅用于艺术图像或短标题过渡，不覆盖正文。关闭动态效果后全部静态呈现。

## 11. 响应式与交互规范

### 11.1 移动端

- `<768px`：首页采用单列，顺序为标题 → 真实身份 → 快捷入口 → 艺术作品 → 后续内容；Hero 可以自然超过一屏。
- Hero 英文标题建议 `clamp(48px, 10vw, 68px)`，320px 宽设备按实际单词宽度校正，不通过横向裁切文本来维持艺术构图。
- `<1024px`：项目网格和履历按可用宽度调整；技术文章 TOC 改为可展开的 `CONTENTS` 面板。
- Icarus 必须有移动端专用裁切及热区坐标。Ixion 保留完整圆形边界，图注可换行。
- 移动端不触发依赖鼠标移动的磁吸效果；触摸无需 hover 才能获得可用反馈。
- Search、菜单、评论、代码复制、主题开关和门禁在窄屏与软键盘展开时均需可操作。
- 320px 宽度、200% 缩放与典型横屏环境不出现整页横向滚动（代码/宽公式内部滚动除外）。

### 11.2 日间：近乎静止

| 机制 | 范围 | 规格 |
|---|---|---|
| Link feedback | 公共链接、按钮、卡片 | 约 120–180ms，颜色、下划线、边线反馈 |
| Header transition | Hero / 纸面边界 | 约 160–180ms 底色切换；不改变布局 |
| Artwork reveal | 首次进入艺术区 | 可选一次性轻微淡入约 200–300ms；不阻塞首屏内容 |
| Reading progress | 公开文章 | 1–2px 线性进度，实际阅读位置驱动 |
| Hidden entry | 艺术热区 | 约 180ms 的短切换，可直接跳转 |

不自动旋转伊克西翁之轮，不进行自动呼吸、周期扫描、滚动抖动、粒子、浮动光点或模拟画面过曝。图片淡入若使首屏出现空白或影响 LCP，应直接取消。

### 11.3 夜间：克制的有机材质

| 机制 | 范围 | 规格与优先级 |
|---|---|---|
| Thermal Hover | 公开链接、项目卡、文章行 | 约 650ms `cubic-bezier(0.22,1,0.36,1)`；暗红细下划线或微弱底光 |
| Magnetic Tear | 个别非关键艺术元素 | 可选；最大 3px 位移；不移动可点击区域、不影响命中与焦点 |
| Burning Thread | 夜间文章 | 1–2px 进度细线，可有弱余烬端点 |
| Hidden entry shear | 特殊热区 | 约 180ms 局部切分；可直接降级 |

基于原评审，建议删除普通快速滚动触发的 Micro-Shear。保留夜间低烧意象，但不让正常浏览表现为渲染错误。

### 11.4 Subcutis：独立动效

- 标题切入可短暂使用不超过 2px 的红白通道分离；不持续，不用于正文。
- Canvas 抖动阈值可在阅读过程中小幅变化；限制计算像素数量、只在视口内更新并节流，隐藏标签页时停止。性能不足时固定为静态图。
- `LOCK & EXIT`、返回索引与口令反馈优先即时可用，动画不能阻止锁定。

### 11.5 公共无障碍与动效约束

- `prefers-reduced-motion: reduce` 下取消非必要位移、淡入、切分、重影、平滑滚动与持续 Canvas 变化。
- 使用语义 HTML、单一主要 H1、合理标题层级、跳过导航链接、可见焦点、清晰链接文本及状态反馈。
- 搜索/菜单/门禁不形成键盘陷阱；关闭后焦点回到触发点。
- 图像如与艺术内容相关则提供客观简短 alt；纯纹理与装饰使用空 alt 或 aria-hidden；作品图注与热区交互语义分离。
- 不禁止文本缩放、原生滚动、密码粘贴或系统辅助技术。
- 所有连续动效都可停用或自动暂停；本版日间默认没有连续装饰动效。

## 12. 品牌微文案

| 位置 | 推荐英文 |
|---|---|
| Brand | Bandiera |
| Day / Hero | Noon without end. |
| Day / artwork caption | ICARUS / 1588 |
| Day / independent plate | And the wheel turns.（可省略） |
| Night / footer or art copy | Worn too close to the skin. |
| Subcutis / optional title | What remains beneath. |
| Projects | Selected works. |
| Experience | Experience. |
| Writing | Notes & essays. |
| Navigation | PROJECTS / WRITING / ARCHIVE / SEARCH / CONTACT |
| CTAs | VIEW PROJECTS / READ WRITING / VIEW ALL POSTS |
| Gate | SUBCUTIS // VERIFY / ENTER / RETURN |
| Error / gate | ACCESS DENIED / UNABLE TO LOAD |
| Vault | LOCK & EXIT / RETURN TO INDEX |
| Search | SEARCH / NO RESULTS / CLEAR |
| Copy | COPY / COPIED / COPY FAILED |

诗性文案留在展示标题和艺术页幅。导航、错误、搜索、返回、锁定和复制均使用能直接理解的功能性表达。中文长文及项目正文不需要强行翻译为英文。

---

# 第三部分：实施顺序、验收与发布

## 13. 开发阶段与优先级

| 阶段 | 交付 | 完成条件 |
|---|---|---|
| Phase 01 / Foundation | Astro、内容 Schema、基础 Tokens、字体、公共布局、主题初始化 | 无 FOUC，响应式可用，真实公开内容可录入 |
| Phase 02 / Art & Homepage | Icarus / Ixion 离线校样、日间首页、独立夜间主视觉、热区标定 | 艺术母版、裁切、色彩及首屏层级验收 |
| Phase 03 / Public Content | 项目、履历、双轨博客、归档、RSS、Sitemap、Pagefind | 路由完整、草稿排除、检索与阅读验收 |
| Phase 04 / Private Vault | 本地加密、门禁、阅读器、锁定、无第三方脚本、安全头 | 使用合成测试内容通过安全检查；不得提前导入真实私密文集 |
| Phase 05 / Integrations & QA | Waline、公开统计、动效、性能、安全、无障碍与跨设备测试 | 所有 P0 验收通过，记录可延期的 P1 |
| Phase 06 / Release | 生产域名、真实内容、授权确认、部署和回滚方案 | 人工复核、公开/私密发布边界确认 |

- P0：核心公开路由、主题、真实内容、两幅日间艺术作品、阅读排版、搜索索引隔离、隐藏层安全与锁定、移动端、基础无障碍。
- P1：Waline 与统计接入（原需求保留，若暂缺服务配置可阶段性延期）、夜间可选磁吸、艺术淡入、Subcutis 动态抖动等非必要增强。
- P2：后续可选功能，例如多主题编辑器、私密附件、独立 origin、更加复杂的项目媒体展示；不属于本次默认交付。

## 14. 验收标准

### 14.1 视觉验收

- [ ] 日间首屏为朱砂/象牙白主导，不再出现克莱因蓝或融蜡金作为日间品牌色。
- [ ] Icarus 原作排线清晰，人体裁切具备强烈透视与失重感，无过量坐标或机械射线。
- [ ] Ixion 完整圆形构图及原题字得到保留，独立静止呈现。
- [ ] 日间 Hero 不包含仿终端卡、密集技术标签或多余仪表；真实身份和 CTA 可快速识别。
- [ ] 刊头、正文和页脚形成自然编辑节奏，不要求视觉解释为循环。
- [ ] Night 与 Subcutis 艺术方向独立；没有强制跨主题符号转换。
- [ ] 全站基础 UI 直角，必要焦点与状态清楚；无粗糙的默认组件样式。
- [ ] 技术正文、随笔正文以及暗面正文均不受艺术纹理或动效影响。
- [ ] 授权、来源、衍生处理记录完整，未直接复用 Hermes Agent 专属品牌图像。

### 14.2 功能与内容验收

- [ ] 首页、项目索引及详情、博客索引及详情、归档、搜索、404 均可直接访问与刷新。
- [ ] 所有个人身份、技术方向、履历、作品及联系信息使用真实已确认内容。
- [ ] TECH/ESSAY 筛选与标签正确；长标题、空列表、缺省链接和查询无结果状态合理。
- [ ] Shiki、代码复制、KaTeX、宽公式、TOC、阅读进度正常；中英混排稳定。
- [ ] 搜索对中文、英文和混合查询的典型测试通过，结果链接正确。
- [ ] RSS 与 Sitemap 仅含允许发布的内容；草稿、门禁与隐藏层均被排除。
- [ ] 手动主题选择跨页面保留；系统跟随、无存储回退与首屏主题正确。
- [ ] 已配置的评论/统计仅在指定公开页面启用；第三方失败不阻断阅读。

### 14.3 安全验收（真实私密内容发布前的阻断项）

- [ ] 本地原稿与口令未进入部署仓库、历史提交、CI、公开资产与日志。
- [ ] 密文随机 Salt 与 IV、算法版本、参数、AAD、认证标签及 Node/Web Crypto 互操作测试通过。
- [ ] 正确口令成功；错误口令、篡改密文、异常参数、未知版本与损坏负载均拒绝解密或渲染。
- [ ] 未解锁响应仅含壳与必要公共艺术素材，不包含真实私密元数据。
- [ ] 搜索索引、RSS、Sitemap、JS、源映射、HTML、图片、预览与构建目录不存在合成私密泄漏探针。
- [ ] 不持久化口令、密钥和明文；无第三方请求上传私人内容、状态或篇名。
- [ ] 锁定、刷新、历史返回、BFCache 恢复和直接访问私密路径均按规定重新验证。
- [ ] 私密壳的 CSP、缓存与 robots 头在实际 Cloudflare 响应中核验生效。
- [ ] 站长理解离线猜测、旧密文不可追溯吊销、CDN 元数据及浏览器受控的风险边界。
- [ ] 安全检查失败时禁止发布真实私密内容。

### 14.4 无障碍与设备验收

- [ ] 建议以 WCAG 2.2 AA 为目标，普通文本及必要控件颜色在最终组合下通过。
- [ ] 键盘可完成导航、主题切换、搜索、TOC、门禁、私密阅读及锁定。
- [ ] 320 / 375 / 390 / 768 / 1024 / 1440px 典型宽度与 200% 缩放下无内容遮挡。
- [ ] 触屏热区与正常 CTA 不冲突；软键盘展开时门禁操作可达。
- [ ] 减弱动态效果开启后无强制动画、正文抖动、持续旋转或重影。
- [ ] 图片有明确尺寸、正确 alt；浏览器关闭 JavaScript 时公开基本内容及导航仍可阅读。
- [ ] 至少测试当前可用的 Chrome、Firefox、Safari 与 iOS/Android 主流浏览器；记录实际版本及结果。

### 14.5 性能目标（待实测的预算）

| 指标 | 初始目标 |
|---|---|
| LCP | ≤2.5s |
| INP | ≤200ms |
| CLS | ≤0.1 |
| 公共首屏关键 JS（不含按需第三方） | 尽量 ≤100KB gzip |
| 首屏主视觉 | 移动端尽量 ≤350KB，桌面端尽量 ≤600KB；优先保住排线品质 |
| 字体 | 关键字体少量 preload；中文字体分包/按需加载 |
| 动效 | 无首屏持续 Canvas；非必要动画离屏停止 |
| 私密派生 | 在典型移动设备上实测可接受；不为追求瞬时验证而静默削弱 KDF |

Core Web Vitals 目标以生产环境真实用户数据的第 75 百分位为评价口径；上线前先记录约定网络和设备条件下的实验室结果。其他 KB 数值是起始预算，不代表已测性能或硬性的艺术质量上限。

## 15. 待补齐的实际资产与配置

| 事项 | 状态 |
|---|---|
| 日间艺术方向 | 已认可 |
| Icarus / Ixion 馆藏来源 | 已核对；最终裁切与双色校样待制作 |
| 夜间涅索斯之衫作品 | 精神方向保留；具体馆藏母版与裁切待确认 |
| Subcutis 艺术母版 | 待确认 |
| 实际姓名、简介、项目与履历 | 由站长提供或确认 |
| 域名、Email、GitHub 链接 | 待配置 |
| Waline 后端及统计配置 | 待配置 |
| 本地私密工作区与高熵口令 | 由站长本地设置，不记录于本文 |
| 安全协议实现、性能测试、无障碍检查 | 尚未实施 |
| 视觉稿与浏览器实测 | 尚未实施；本文不是最终截图或可运行网站 |

## 16. 参考与来源

- 原始需求：《Bandiera / Subcutis — 产品需求与设计定稿文档（v1.0）》及后续经认可的 Vermilion Modernism 日间艺术指导讨论。
- The Metropolitan Museum of Art, *Icarus, from “The Four Disgracers”*: https://www.metmuseum.org/art/collection/search/343580
- The Metropolitan Museum of Art, *Ixion, from “The Four Disgracers”*: https://www.metmuseum.org/art/collection/search/343582
- OWASP Password Storage Cheat Sheet（PBKDF2 工作因子参考）：https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP Cryptographic Storage Cheat Sheet（认证加密与密钥管理参考）：https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html
- WCAG 2.2（无障碍验收目标）：https://www.w3.org/TR/WCAG22/

---

## 设计结语

Bandiera 的日间不必象征光明的反面，也不必与夜间的每一个细节互相解释。它可以独立是一部朱砂印刷的当代个人刊物：伊卡洛斯与伊克西翁各自存在，严谨的网格与不安的古典人体并置，而真实的工程工作与写作拥有稳定、自由的阅读空间。

**视觉是炽烈的，排版是冷静的，作品是不安的，阅读是自由的。**

Subcutis 保留为一个真正有边界的私人空间。其保密性不依赖艺术机关；其表达也不需要向表层证明任何东西。
