import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { getContent, initStore, saveContent, uploadDir, dataDir } from './store.js';
import { openLocalDatabase } from './database.js';
import { createApiFetch } from '../serverless/router.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = express();
const port = Number(process.env.PORT || 3001);
const isProduction = process.env.NODE_ENV === 'production' || process.argv.includes('--production');

app.disable('x-powered-by');

const attempts = new Map();
const loginWindow = 15 * 60 * 1000;
const siteUrl = () => process.env.SITE_URL || `http://localhost:${port}`;

const db = await openLocalDatabase(dataDir);

// 本地平台适配器：内容仍使用 data/content.json，图片写入 data/uploads，
// 用户 / 角色 / 权限 / 会话 / 审计写入 data/rbac.sqlite。
const localPlatform = {
  env: process.env,
  allowDefaultAdminPassword: true,
  async getDatabase() {
    return db;
  },
  async getContent() {
    return getContent();
  },
  async saveContent(next) {
    return saveContent(next);
  },
  async loginAllowed(key) {
    const record = attempts.get(key);
    if (!record || record.resetAt < Date.now()) return true;
    return record.count < 8;
  },
  async loginFailed(key) {
    const record = attempts.get(key);
    if (!record || record.resetAt < Date.now()) {
      attempts.set(key, { count: 1, resetAt: Date.now() + loginWindow });
    } else {
      record.count += 1;
    }
  },
  async loginSucceeded(key) {
    attempts.delete(key);
  },
  async uploadImage({ bytes, filename }) {
    await writeFile(path.join(uploadDir, filename), bytes);
    return { url: `/uploads/${filename}` };
  },
  async getImage(filename) {
    const extension = path.extname(filename).toLowerCase();
    const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' }[extension];
    if (!mime) return null;
    try {
      return { bytes: await readFile(path.join(uploadDir, filename)), mime };
    } catch {
      return null;
    }
  },
};

const apiFetch = createApiFetch(localPlatform);

app.use('/api', express.raw({ type: () => true, limit: '8mb' }));

app.all(['/api', '/api/*'], async (req, res, next) => {
  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (key === 'content-length' || key === 'host' || typeof value === 'undefined') continue;
      if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
      else headers.set(key, value);
    }
    const method = req.method.toUpperCase();
    const hasBody = !['GET', 'HEAD'].includes(method) && Buffer.isBuffer(req.body);
    const request = new Request(`${siteUrl()}${req.originalUrl}`, {
      method,
      headers,
      body: hasBody ? req.body : undefined,
    });
    const response = await apiFetch(request);
    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() === 'set-cookie') return;
      res.setHeader(key, value);
    });
    const cookies = response.headers.getSetCookie?.() || [];
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    const buffer = Buffer.from(await response.arrayBuffer());
    res.send(buffer);
  } catch (error) {
    next(error);
  }
});

app.use('/uploads', express.static(uploadDir, { maxAge: '7d', fallthrough: false }));

if (isProduction) {
  const dist = path.join(root, 'dist');
  if (!existsSync(dist)) console.warn('dist 目录不存在，请先运行 npm run build');
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((error, req, res, next) => {
  console.error(error);
  const status = error.status || (error.type === 'entity.too.large' ? 413 : 500);
  res.status(status).json({ error: status === 500 ? '服务器处理失败，请稍后重试' : error.message });
});

await initStore();
app.listen(port, '0.0.0.0', () => {
  console.log(`云舟导航服务已启动：http://localhost:${port}`);
});
