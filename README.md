# Monster Panel

一个轻量、可自托管的个人/团队导航网站。支持一级分类横向导航 + 二级标签分组、站内搜索、推荐轮播、轻音乐播放器、明暗主题与可视化后台编辑。所有文案、分类、书签、外观都可在后台修改，并兼容导入/导出多种 JSON 书签格式（含 Card-Tab）。

项目仓库：[Jamny251314/Monster-Panel](https://github.com/Jamny251314/Monster-Panel)

## 功能特性

- **搜索优先版式**：首屏为后台可配的两行标题 + 大搜索框，精选内容收在搜索框右侧「精选」入口的浮层中；一级分类以横向胶囊吸顶，收藏以图标网格呈现，进入页面即可找站点；整页版式由 `.public-site.search-first` 控制，方便整体切回混合式。
- **横向分类导航（一级/二级）**：顶部展示一级分类胶囊标签；进入分类后显示二级标签与链接分组。未搜索时仅展开当前一级分类，页面更紧凑；搜索时展示匹配结果。
- **一级导航自动滚动**：当一级分类较多时，点击最左/最右可见标签会自动滚动，方便查看前后分类。
- **站内搜索**：按站点名称、简介、URL、分类名/标签名实时过滤，支持快捷键 `/` 聚焦搜索框。
- **推荐栏轮播**：点击搜索框右侧「精选」展开浮层查看推荐内容（支持自动切换/手动切换，点击外部或按 Esc 关闭，移动端自适应）；未展开时不挂载轮播，后台配置的外部图片不会在首屏提前下载。
- **轻音乐播放器**：内置悬浮播放器，基于免费公共 Meting API 播放歌单；支持“最新热歌 / 飙升热门 / 轻音乐”来源切换、每日推荐列表、播放控制与音量调节。音源与封面在用户展开播放器后才请求，首屏不产生跨域音乐流量。
- **可视化后台编辑**：品牌名、顶部链接、Hero 文案、搜索文案、推荐栏、页脚、界面标签、分类/标签/书签均可在线编辑（草稿模式，保存并发布后生效）。
- **角色与权限（RBAC）**：内置游客、注册用户、管理员三类系统角色，支持自定义角色与权限组合；权限校验统一在后端路由拦截器完成，前端按权限编码控制菜单与按钮。
- **分类可见级别**：每个分类可设置为 `public`（游客可见）、`authenticated`（登录可见）或 `role`（指定角色可见），旧数据自动按公开处理。
- **游客浏览**：未登录可浏览公开分类；登录门禁保留“以游客身份浏览”入口。
- **自助注册与个人空间**：可开关注册；注册用户可收藏站点，也可自建名称/网址保存为独立收藏，并在自己的空间里创建一级标题、二级标题来整理收藏，还可修改自己的密码；会员收藏与标题层级只存于自己的账号，不写入管理员的全站内容，管理员内容调整也不会改动会员的自建收藏。登录后这些内容会以「我的空间」分类显示在首页，按一级、二级标题分组展示，新增标题或收藏后自动切换过去。
- **顶部账号菜单**：登录后出现「提交站点」主操作按钮与账号下拉菜单（我的空间、管理后台、退出登录），菜单项按权限控制显隐。
- **移动端体验**：后台标签在窄屏下改为横向滑动胶囊导航，内容区独立滚动；表单输入在手机上使用 16px 字号，避免 iOS 聚焦自动缩放导致滑动受阻。
- **主题切换**：顶栏常驻亮色 / 暗色 / 跟随系统三种模式，选择会本地持久化并跨标签页同步；不依赖登录状态。
- **字体与可读性**：采用现代字号体系，并针对明暗主题优化文字层级与对比度；不加载 Google Fonts，改用系统字体栈，避免中文字体造成的跨境流量与首屏阻塞；小字号强调文字会自动适配自定义 tweakcn 主题，保持清晰可读。
- **站点提交审核**：注册用户提交站点，管理员通过后自动加入目标分类并发布；拒绝时可填写备注。
- **用户与角色管理**：管理员可创建/停用/删除用户、分配角色、重置密码，并自定义角色权限；系统角色不可删除，且始终保留至少一名管理员。
- **审计日志**：用户、角色、权限、注册开关、站点提交审核等关键变更都会写入审计日志。
- **书签管理**：新增/编辑/删除/排序，支持私密书签；公开页面自动过滤私密链接及空分类/标签。
- **AI 自动分类（MVP）**：在书签编辑中可一键“AI 自动分类”，根据名称/网址/简介推荐一级分类和可选二级标签（仅从现有分类中选择）。支持 Groq OpenAI 兼容接口；未配置 API Key 或调用失败时自动回退到本地规则/默认分类。
- **JSON 导入/导出兼容**：
  - 导出：完整站点备份 JSON（`monster-panel-backup-日期.json`）、Card-Tab 格式 JSON。
  - 导入：支持本项目备份 JSON、Card-Tab 格式，以及常见“分类 + links/items/children”等结构；兼容 BOM、分类对象、URL 简写（如 `www.example.com`）等情况。
  - 导入区支持**点击选择或拖拽文件**；旧版/跨平台备份缺失 `site.labels`、`appearance`、`revision` 等字段时会自动用默认配置补齐，损坏的备份会给出明确错误而不是被误判为书签数据。
  - 支持“替换”或“合并去重”两种导入方式（合并按分类名 + 规范化 URL 去重）。
- **外观设置**：内置背景预设（晴空蓝 / 浅雾紫 / 晨雾灰），支持图片 URL 或本地上传；可分别调节明亮/暗夜模式遮罩；支持导入 tweakcn 主题（CSS / JSON / 分享链接）。
- **背景文字自适应**：根据背景预设或自定义图片亮度自动调整文字明暗色调，提升可读性（跨域图片无法取样时自动回退）。
- **主题与体验**：明亮/暗夜/跟随系统三种模式，主题切换平滑过渡；品牌图标、按钮主色与光晕随明暗主题及 tweakcn 主题一起变化；同一浏览器多窗口同步；移动端状态栏颜色跟随主题。
- **启动加载页**：使用与站点品牌一致的小怪兽加载动画，主题明暗自动适配。
- **首页访问门禁**：打开站点先显示浅色动态登录页（背景为开发 / AI / 云服务 / 数据 / 设计 / 协作主题插画墙），可登录、注册或以游客身份浏览公开分类。
- **权限与安全**：密码使用 PBKDF2-SHA-256 加盐哈希；登录限流；改密后其他会话失效；内容 revision 冲突检测防止覆盖；Cookie 为 `HttpOnly` + `SameSite=Lax`。
- **图片上传校验**：仅允许 PNG/JPEG/WebP/GIF，按文件头签名校验，单张不超过 5 MB。
- **多端部署**：本地 Node、Docker、Vercel、Cloudflare Workers 四种方式，共用前端与 API 路由逻辑。

## 界面预览

| 首页（明亮） | 首页（暗夜） |
| --- | --- |
| ![首页明亮模式](docs/screenshots/home-light.png) | ![首页暗夜模式](docs/screenshots/home-dark.png) |

| 网址导航列表 | 管理后台 - 外观背景 |
| --- | --- |
| ![网址导航列表](docs/screenshots/navigation.png) | ![管理后台 - 外观背景设置](docs/screenshots/admin-appearance.png) |

> 截图来自本地默认数据环境（明亮 / 暗夜主题），仅用于展示布局；实际内容可在后台自行修改。

## 角色与权限

系统角色在数据库首次初始化时写入，可在后台“角色权限”中调整其权限（系统角色不可删除）。

| 角色 | 默认能力 |
| --- | --- |
| `guest` 游客 | 浏览公开分类 |
| `user` 注册用户 | 浏览公开与登录可见分类、收藏站点、自建个人收藏、个人分类/标签、提交站点、修改自己的密码 |
| `admin` 管理员 | 全部权限：内容编辑/发布、图片上传、提交审核、用户与角色管理、站点设置、审计日志 |

权限编码集中定义在 `shared/rbac.js`，后端路由通过 `permission` 字段声明所需权限，统一由 `serverless/router.js` 的 `requirePermission` 拦截；前端使用同一份权限编码控制入口和按钮显隐。新增权限时只需在 `shared/rbac.js` 中登记。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | React 19、Vite 6、原生 CSS |
| 图标 | lucide-react |
| 本地服务端 | Node.js 24、Express，内容使用 JSON 文件，RBAC 使用内置 `node:sqlite` |
| Serverless API | 平台无关 `serverless/` 路由层（Web Standard `fetch`） |
| Vercel 内容存储 | Upstash Redis + Vercel Blob（图片） |
| Vercel RBAC 数据库 | Postgres（`pg`，`DATABASE_URL` / `POSTGRES_URL`） |
| Cloudflare 内容存储 | Workers KV（内容/图片） |
| Cloudflare RBAC 数据库 | D1（`NAV_DB`） |
| 密码哈希 | 跨平台 PBKDF2-SHA-256（WebCrypto） |
| 测试 | Node 内置 `node --test` |

## 快速开始

### 环境要求

- Node.js >= 24（本地服务与测试使用内置 `node:sqlite`）
- npm

### 本地运行

```bash
npm install
npm run dev
```

- 前端预览：`http://localhost:5173`
- 后端 API：`http://localhost:3001`

本地首次启动会生成默认导航内容与 `data/rbac.sqlite` 数据库。默认管理员账号为 **`admin`**（可通过 `ADMIN_USERNAME` 修改）；若未设置 `ADMIN_PASSWORD`，默认管理员密码为 **`admin123`**（控制台会提示），登录后请立即在“账号安全”中修改。

也可以在首次启动前指定账号和密码：

```bash
ADMIN_USERNAME=你的账号 ADMIN_PASSWORD=你的密码 npm run dev
```

> 管理员只会在数据库中不存在管理员时按 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 初始化。已有管理员后，修改环境变量不会覆盖现有密码；请在后台修改，或删除 `data/rbac.sqlite` 后重新初始化（站点内容不受影响）。

### 生产模式

```bash
npm run build
npm start
```

### Docker 快速体验

```bash
cp .env.example .env      # 修改 ADMIN_PASSWORD 后再启动
npm run docker:up         # 或 docker compose up -d --build
```

打开 `http://localhost:3001`。数据持久化在具名卷 `monster-panel-data`（对应容器内 `/app/data`），详见 [部署说明](./DEPLOYMENT.md#docker)。

## 管理后台

登录后可以通过账号下拉菜单进入后台。后台左侧导航按“内容 / 运营 / 用户与权限 / 系统”分组，标签页会按当前账号的权限编码动态显示：

- **页面文案**：品牌、Hero、搜索、推荐栏、页脚、界面标签
- **分类书签**：一级分类/二级标签管理，书签新增、编辑、删除、排序，设置私密
- **外观背景**：背景预设、图片地址/本地上传、明暗遮罩、tweakcn 主题
- **导入备份**：导入 JSON（替换/合并去重），导出备份 JSON 或 Card-Tab JSON
- **提交审核**：查看注册用户提交的站点，通过后自动发布
- **用户管理**：创建、停用/启用、重置密码、删除用户，分配角色
- **角色权限**：新建自定义角色，调整系统/自定义角色的权限组合
- **审计日志**：查看用户、角色、权限和设置变更记录
- **站点设置**：开关自助注册
- **账号安全**：修改当前账号密码

说明：内容编辑为草稿模式，拥有 `content.publish` 权限的账号点击“保存并发布”后才会对访客生效。

## AI 自动分类配置（可选）

不配置也可用（会走本地规则回退）。如需启用 AI 分类，可设置以下环境变量：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `AI_API_KEY` | AI API Key（优先） | 无 |
| `GROQ_API_KEY` | Groq API Key（当未设置 `AI_API_KEY` 时可用） | 无 |
| `AI_BASE_URL` | OpenAI 兼容接口地址 | `https://api.groq.com/openai/v1` |
| `AI_MODEL` | 模型名称 | `llama-3.1-8b-instant` |

示例（本地 PowerShell）：

```powershell
$env:AI_API_KEY="你的key"
npm run dev
```

## 部署

支持四种方式（共用同一套路由，内容存储不同，RBAC 都使用关系型数据库）。完整步骤见 [DEPLOYMENT.md](./DEPLOYMENT.md)。

| 方式 | 内容/图片存储 | RBAC 数据库 | 适用场景 |
| --- | --- | --- | --- |
| 本地 Node | 本地 JSON + 文件系统（`data/`） | `node:sqlite`（`data/rbac.sqlite`） | 内网/个人服务器、快速体验 |
| Docker | 容器内 `/app/data`（具名卷持久化） | `node:sqlite` | 一键自托管、NAS / VPS |
| Vercel | Upstash Redis + Vercel Blob | Postgres | 一键部署、Serverless |
| Cloudflare Workers | Workers KV | D1 | 边缘部署、免费额度友好 |

> `data/`（含站点内容、`rbac.sqlite`、上传图片）已在 `.gitignore` 中忽略，不会提交到 GitHub。  
> **不要**手动将 `data/` 下的数据库或内容文件提交到仓库。

### 管理员与环境变量

- **首次管理员**：仅在 RBAC 数据库中不存在管理员时初始化。`ADMIN_USERNAME` 默认 `admin`；`ADMIN_PASSWORD` 必须是 8–128 个字符。
- **本地默认密码**：本地未设置 `ADMIN_PASSWORD` 时使用 `admin123`；Vercel / Cloudflare 仍要求显式设置 `ADMIN_PASSWORD`。
- **只存哈希**：密码使用 PBKDF2-SHA-256 加盐存储，不保存明文。
- **改密**：后台“账号安全”需验证当前密码；改密后其他会话立即失效。
- **登录限流**：同一客户端 15 分钟内最多 8 次失败尝试，超限返回 429。
- **会话有效期**：7 天，`HttpOnly` + `SameSite=Lax` Cookie。

### 方式一：本地 Node

- RBAC 数据存储在 `data/rbac.sqlite`（首次启动自动建表）。
- 若需重置管理员：删除 `data/rbac.sqlite` 后重启（站点内容不受影响）。
- 可用 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 指定首次初始化账号。

### 方式二：Docker

使用仓库根目录的 `Dockerfile`（多阶段构建）与 `docker-compose.yml`：

```bash
cp .env.example .env
# 编辑 .env，设置 ADMIN_PASSWORD（至少 8 位）与 SITE_URL
npm run docker:up
```

- 镜像基于 `node:24-alpine`，运行时只安装生产依赖，以非 root 用户启动 `node server/index.js --production`。
- `PORT`（宿主机映射，默认 3001）、`ADMIN_USERNAME`、`ADMIN_PASSWORD`、`SITE_URL` 均通过环境变量注入；HTTPS 反向代理下请把 `SITE_URL` 设为 `https://你的域名`，否则登录 Cookie 不会带 `Secure` 标记。
- 站点内容、`rbac.sqlite` 与上传图片都落在 `/app/data`，由具名卷持久化；`HEALTHCHECK` 会探测 `/api/content`。
- 常用命令：`npm run docker:build`、`npm run docker:up`、`npm run docker:down`；`docker compose logs -f` 查看日志。

### 方式三：Vercel

云端首次运行需要准备 Postgres 数据库，并**必须**设置 `ADMIN_PASSWORD`（8–128 位）。

Vercel 环境变量（常用）：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | Postgres 连接串；也兼容 `POSTGRES_URL` |
| `ADMIN_PASSWORD` | 是（首次初始化） | 首次管理员密码（8-128 位） |
| `ADMIN_USERNAME` | 否 | 登录账号，默认 `admin` |
| `KV_REST_API_URL` | 是 | Upstash Redis REST URL（也兼容 `UPSTASH_REDIS_REST_URL`） |
| `KV_REST_API_TOKEN` | 是 | Upstash Redis REST Token（也兼容 `UPSTASH_REDIS_REST_TOKEN`） |
| `BLOB_READ_WRITE_TOKEN` | 上传图片时必填 | 不配则无法使用后台图片上传（URL 背景仍可用） |
| `DATA_KEY_PREFIX` | 否 | Redis 键前缀，默认 `yunzhou` |
| `AI_API_KEY` / `GROQ_API_KEY` 等 | 否 | AI 自动分类配置（可选） |

首次请求 API 时会自动执行建表与权限目录同步。已有管理员后，修改 `ADMIN_PASSWORD` 不会覆盖现有密码。

`vercel.json` 已把 `/api/*` 与 `/uploads/*` 都重写到同一个 API 函数，因此上传到 Blob 的图片可以正常通过 `/uploads/文件名` 访问。

### 方式四：Cloudflare Workers

Cloudflare 版使用 KV 存内容/图片，D1 存 RBAC 数据。首次运行需要：

```bash
# 1. 创建 KV 命名空间，并将 id 填入 wrangler.toml
npx wrangler kv namespace create NAV_KV

# 2. 创建 D1 数据库，并将 database_id 填入 wrangler.toml
npx wrangler d1 create monster-panel

# 3. 初始化 D1 表结构
npx wrangler d1 execute monster-panel --remote --file=serverless/db/schema.sql

# 4. 设置首次管理员密码（8-128 位）
npx wrangler secret put ADMIN_PASSWORD

# 5. 部署
npm run cf:deploy
```

也可在 Worker 首次请求时自动建表；提前执行 `schema.sql` 便于在部署前检查数据库。可选设置 `ADMIN_USERNAME`（默认 `admin`）、`DATA_KEY_PREFIX`、`AI_API_KEY` 等变量/secret。

## 本地数据与迁移

- 站点内容：`data/content.json`
- RBAC 数据库：`data/rbac.sqlite`（用户、角色、权限、会话、审计、个人分类/标签、收藏、自建收藏、提交、设置）
- 本地上传图片：`data/uploads/`

迁移本地数据时，建议同时备份这三个位置。跨部署方式迁移时，可优先使用后台「导入备份」页的**导出本站完整备份 / 选择或拖入 JSON 文件 / 恢复此备份**流程，恢复后需点击「保存并发布」；用户与权限数据需按对应数据库单独迁移。备份解析逻辑集中在 `shared/backup.js`，会自动补齐旧版备份缺失的文案与外观字段。

> 从旧版本升级：旧版 `data/auth.json` 中保存的单管理员密码**不再读取**。首次启动时会根据 `ADMIN_USERNAME` / `ADMIN_PASSWORD`（本地未设置密码时为 `admin123`）在 `data/rbac.sqlite` 中创建管理员；确认新账号可以登录后，可自行删除 `data/auth.json`。站点内容 `data/content.json` 与 `data/uploads/` 会继续沿用。

## 项目结构

```text
.
├── src/                     # React 前端
│   ├── components/          # 页面与后台组件（PublicSite/AdminPanel/LoginScreen 等）
│   ├── hooks/               # 主题等 hooks
│   ├── lib/                 # API 客户端/工具
│   ├── styles.css           # 基础样式与主题变量
│   ├── styles-extra.css     # 组件类名补齐层
│   └── styles-design.css    # 前台版式层（搜索优先版式，最后引入）
├── public/                  # 静态资源（favicon、登录页插画、robots.txt）
├── server/                  # 本地 Node/Express 服务与 SQLite 初始化
├── serverless/              # Vercel / Cloudflare 共用 API 路由、RBAC 服务与平台适配
│   └── db/                  # 数据库适配层、建表 SQL、仓储与初始化
├── cloudflare/              # Cloudflare Worker 入口
├── api/                     # Vercel API 入口
├── shared/                  # 前后端共享逻辑（RBAC/可见性/默认内容/校验/导入导出/AI分类等）
│   └── backup.js            # 备份 JSON 解析、旧版兼容与数据校验
├── tests/                   # node --test 测试
├── docs/screenshots/        # README 中展示的界面截图
├── .github/workflows/       # CI / 部署 / Docker 镜像检查工作流
├── Dockerfile               # 多阶段镜像构建
├── docker-compose.yml       # 本地/服务器一键自托管
├── .dockerignore
├── .env.example             # 环境变量模板
├── DEPLOYMENT.md            # 部署说明
└── README.md
```

## 开发与测试

```bash
npm run dev      # 本地开发（前端 + 本地 API）
npm run build    # 构建前端
npm test         # 运行测试（node --test tests/*.test.js）
npm run check    # 测试 + 构建，等价于 GitHub CI 的检查
```

当前测试覆盖（部分）：
- 游客/注册用户/管理员权限与分类可见级别
- 个人空间、收藏、自建独立收藏、站点提交与审核
- 用户、角色、注册开关与审计日志
- 密码哈希、初始化幂等与改密会话失效
- 内容存储与 revision 冲突
- **备份 JSON 解析**：信封/裸内容/旧版残缺字段/BOM/包装格式/损坏文件，以及 Card-Tab 兼容导入导出与数据校验
- Serverless 路由与 Cloudflare 平台适配
- tweakcn 主题解析与注入防护

## 上传到 GitHub 与代码检查

`.github/workflows/ci.yml` 在 `push` / `pull_request` 时以 Node.js 24 执行 `npm ci`、`npm test`、`npm run build`，无需任何密钥。推送前本地执行 `npm run check` 即可得到一致结果。

另外三个**手动触发**的工作流用于后续部署，不会干扰 CI：

| 工作流 | 用途 | 需要的 Secrets |
| --- | --- | --- |
| `Deploy Vercel` | Vercel 生产部署 | `VERCEL_TOKEN`、`VERCEL_ORG_ID`、`VERCEL_PROJECT_ID` |
| `Deploy Cloudflare` | Workers 部署 | `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID` |
| `Docker Image` | 构建镜像并启动容器做健康检查 | 无 |

推送前可按下面清单自查，确保仓库文件完整且不含隐私数据：

- 必传文件：`index.html`、`package.json` / `package-lock.json`、`vite.config.js`、`src/`、`shared/`、`server/`、`serverless/`、`api/`、`cloudflare/`、`public/`、`tests/`、`Dockerfile`、`docker-compose.yml`、`vercel.json`、`wrangler.toml`、`.env.example`、`.dockerignore`、`.gitignore`、`DEPLOYMENT.md`、`README.md`、`.github/workflows/`。
- 不应上传：`data/`、`dist/`、`node_modules/`、`.env`、`.dev.vars`、`.vercel/`、`.wrangler/`、`*.log`。这些路径均已在 `.gitignore` 中忽略。
- 部署前检查：`wrangler.toml` 中的 KV Namespace ID 与 D1 `database_id` 仍是占位符，Cloudflare 部署前必须替换为真实值（CI 会拦截未替换的占位符）；Vercel / Cloudflare 的 `ADMIN_PASSWORD` 与各数据库/存储变量需在平台控制台配置，不要写进仓库文件。
- 本地执行 `npm run check`（测试 + 构建）可得到与 GitHub CI 一致的结果。

## 界面与可访问性

- **字号体系**：正文 `16px`，导航、按钮、标签、说明文字以 `14px` 为主，卡片上的一句话简介为 `13px` 以弱化层级，主要标题 `16–20px`；移动端正文与表单同样保持足够字号。
- **移动端输入**：表单控件在 `≤640px` 时使用 `16px`，避免 iOS 聚焦输入框时自动放大页面。
- **对比度**：文字层级基于主题变量，重点说明文字满足 WCAG AA；使用自定义 tweakcn 主题时，强调色小字会自动与前景色混合以保持对比度。
- **响应式**：桌面、平板与手机共用同一套布局断点；顶部导航在中等宽度自动精简，后台标签在窄屏下横向滚动。
- **无障碍与 SEO**：装饰性控件补充可访问名称，交互目标不小于 24px；公开页面已通过 Lighthouse Accessibility / Best Practices / SEO 检查，并提供 `robots.txt`。

## 常见问题

### 1. 备份 JSON 无法导入
- 导入区支持点击选择或直接把 `.json` 文件拖进虚线框；导入后先看预览的分类/书签数量，再点「恢复此备份」，最后点「保存并发布」。
- 旧版备份缺少 `site.labels`、`appearance`、`revision` 等字段时会自动补齐；若提示「备份内容校验失败」，按错误信息修正对应书签/分类字段。
- 提示「备份文件缺少完整的 content 内容」说明文件被截断或结构不兼容；提示「文件不是有效的 JSON」说明内容不是完整 JSON（可检查 BOM 与下载是否完整）。
- 上传的图片不包含在 JSON 中，跨服务器迁移请同时备份 `data/uploads/`；用户与权限数据不会随备份 JSON 迁移。

### 2. 本地上传图片失败
- 确认已登录并拥有 `uploads.manage` 权限
- 图片格式仅支持 PNG/JPEG/WebP/GIF，且 <= 5MB
- Vercel 部署时需配置 `BLOB_READ_WRITE_TOKEN`
- 上传后需要点击“保存并发布”

### 3. 网络图片 URL 设置后不显示
- 优先使用 `https://` 图片直链（HTTPS 页面加载 `http://` 图片会被浏览器拦截）
- 确认图片地址可直接访问（不是网页地址、无防盗链/鉴权限制）
- 背景图可显示但文字对比度异常时，可调节遮罩；跨域图片无法采样亮度会自动回退

### 4. `/api/session` 返回什么？
- 未登录时返回 `200 { "authenticated": false, "roles": ["guest"], ... }`，用于前端静默判断登录态。
- 游客可正常访问 `/api/content`，只会返回公开分类；访问无权限的管理接口返回 `401`（未登录）或 `403`（已登录但权限不足）。

### 5. 浏览器里看到 favicon 403 / 扩展日志
- `stackoverflow.com/favicon.ico 403` 等通常是目标站点的防盗链/跨站策略，不是本项目代码错误。
- `Favorites content script loaded` 一类通常是浏览器扩展注入日志。

## 致谢

- 导航数据格式兼容参考：[Card-Tab](https://github.com/hmhm2022/Card-Tab)
- 启动加载动画样式灵感来源：Uiverse.io（组件代码内保留了来源注释）

## License

本项目基于 [MIT License](./LICENSE) 开源。