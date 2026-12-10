# 部署说明

本项目支持本地 Node、Vercel 和 Cloudflare Workers。三种方式共用前端与 API 路由，但使用各自适合的持久化存储：

- 内容与图片：本地 JSON/文件系统、Vercel Upstash Redis + Blob、Cloudflare KV。
- 用户 / 角色 / 权限 / 会话 / 审计：本地 `node:sqlite`、Vercel Postgres、Cloudflare D1。

`data/` 中的本地内容和数据库不会随 Git 上传；云端首次运行会初始化默认导航内容与 RBAC 权限目录。不要把 `data/` 提交到仓库。

## 本地预览

```bash
npm install
npm run dev
```

- 前端：`http://localhost:5173`
- API：`http://localhost:3001`
- 本地初始账号：`admin`，初始密码：`admin123`（未设置 `ADMIN_PASSWORD` 时），登录后请在“账号安全”中修改。
- 生产模式：`npm run build && npm start`
- 需要 Node.js >= 24（本地服务与测试使用内置 `node:sqlite`）。
- 可用 `ADMIN_USERNAME` 指定登录账号（默认 `admin`），用 `ADMIN_PASSWORD` 指定首次初始化密码；已有管理员后，修改环境变量不会覆盖数据库中的密码。

本地 RBAC 数据存储在 `data/rbac.sqlite`，首次启动自动建表并创建系统角色与管理员。

> 从旧版本升级：旧版 `data/auth.json` 中的管理员密码不再读取。首次启动会按 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 重新初始化 RBAC 管理员（本地未设置密码时为 `admin123`）；确认可登录后可删除 `data/auth.json`。

## Vercel

### 1. 准备存储

在 Vercel 项目中创建并连接：

1. 一个 Postgres 数据库（Vercel Postgres / Neon / 其他兼容 Postgres 均可），用于用户、角色、权限、会话、审计、个人空间、收藏、提交与设置。
2. 一个 Upstash Redis 数据库，用于站点内容与登录限流。
3. 一个 Blob Store，用于管理员上传的图片。

配置以下环境变量：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | Postgres 连接串；也兼容 `POSTGRES_URL` |
| `KV_REST_API_URL` | 是 | Upstash Redis REST URL；也支持 `UPSTASH_REDIS_REST_URL` |
| `KV_REST_API_TOKEN` | 是 | Upstash Redis REST Token；也支持 `UPSTASH_REDIS_REST_TOKEN` |
| `BLOB_READ_WRITE_TOKEN` | 上传图片时必填 | Blob 读写 Token |
| `ADMIN_PASSWORD` | 是（首次初始化） | 云端首次管理员密码，8–128 位 |
| `ADMIN_USERNAME` | 否 | 首页/后台登录账号，默认 `admin` |
| `DATA_KEY_PREFIX` | 否 | Redis 键前缀；可用于隔离 Preview 与 Production，默认 `yunzhou` |
| `AI_API_KEY` / `GROQ_API_KEY` 等 | 否 | AI 自动分类配置 |

首次请求 API 时会自动创建 RBAC 表、同步权限目录并创建首个管理员。也可以手动执行建表：

```bash
psql "$DATABASE_URL" -f serverless/db/schema.sql
```

云端不会使用本地默认密码 `admin123`。已有管理员后，后台修改密码以数据库记录为准。

### 2. 部署

可以直接在 Vercel 中导入 Git 仓库，系统会读取 `vercel.json`：

- Build Command：`npm run build`
- Output Directory：`dist`

也可以使用 CLI：

```bash
npx vercel login
npx vercel link
npm run vercel:deploy
```

本地模拟 Vercel 环境可运行 `npm run vercel:dev`，但需要先在 Vercel 链接项目并拉取环境变量。

注意：Vercel Functions 的平台请求体限制可能小于项目内的 5 MB 图片校验上限，超过平台限制时会由 Vercel 提前返回 413。

## Cloudflare Workers

### 1. 创建 KV 与 D1

```bash
npx wrangler login
npx wrangler kv namespace create NAV_KV
npx wrangler d1 create monster-panel
```

把返回的 KV namespace `id` 与 D1 `database_id` 填入 `wrangler.toml` 的对应占位符。

### 2. 初始化 D1 表结构

```bash
npx wrangler d1 execute monster-panel --remote --file=serverless/db/schema.sql
```

首次请求 API 时也会自动建表；提前执行便于在部署前检查数据库。

### 3. 设置首次管理员密码

```bash
npx wrangler secret put ADMIN_PASSWORD
```

输入一个 8–128 位密码。也可以在 Workers 的 Variables 中设置 `ADMIN_USERNAME`（登录账号，默认 `admin`）、`DATA_KEY_PREFIX` 隔离不同环境，默认前缀为 `yz`。

### 4. 部署

```bash
npm run cf:deploy
```

Cloudflare 会托管 `dist` 静态文件，同时由 Worker 提供 API。内容与上传图片保存在 `NAV_KV`，RBAC 数据保存在 `NAV_DB`（D1），不需要额外创建 R2。

本地模拟 Workers 可运行 `npm run cf:dev`；仍需先配置 KV Namespace 与 D1 绑定。

注意：KV 是最终一致性存储，内容 revision 检查能避免常见的多窗口误覆盖，但不等同于跨区域强一致事务。RBAC 数据在 D1 中，角色与权限判断以数据库为准。

## 权限模型说明

- 权限编码、系统角色和后台入口权限集合集中定义在 `shared/rbac.js`。
- 系统角色：`guest`（游客）、`user`（注册用户）、`admin`（管理员），首次初始化时写入默认权限；管理员后续在后台调整后不会被重启覆盖。
- 分类可见级别：`public` / `authenticated` / `role`，保存在内容数据的分类字段中；旧数据读取时自动补为 `public`。
- 后端路由通过 `permission` 声明所需权限，由 `serverless/router.js` 统一拦截；前端只根据 `permissions` 控制显示。
- 用户、角色、权限、注册开关、提交审核等变更都会写入 `audit_logs` 表。

## GitHub Actions

### 自动测试和构建

`.github/workflows/ci.yml` 会在 push 和 pull request 时执行：

```bash
npm ci
npm test
npm run build
```

CI 使用 Node.js 24（`node:sqlite` 需要）。不需要配置任何部署密钥。

### 手动部署 Vercel

在 GitHub 仓库 Settings → Secrets and variables → Actions 中添加：

- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`

然后在 Actions 页面手动运行 **Deploy Vercel**。Vercel 项目自身的 Postgres、Redis、Blob 和管理员环境变量仍需在 Vercel 控制台配置。

### 手动部署 Cloudflare

添加：

- `CLOUDFLARE_API_TOKEN`（需要目标 Worker 的部署权限）
- `CLOUDFLARE_ACCOUNT_ID`

并在 `wrangler.toml` 填好 KV Namespace ID 与 D1 database_id，然后手动运行 **Deploy Cloudflare**。

两个部署工作流均为手动触发；Vercel 的 Git 集成与 Actions 部署选择一种即可，避免重复部署。
