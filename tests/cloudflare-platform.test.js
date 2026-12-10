import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloudflarePlatform } from '../serverless/cloudflare-platform.js';
import { createApiFetch } from '../serverless/router.js';
import { createDefaultContent } from '../shared/default-content.js';
import { openSqliteDatabase } from '../server/database.js';

const defaultContent = createDefaultContent();

class MemoryKV {
  constructor() {
    this.values = new Map();
    this.metadata = new Map();
  }
  async get(key, type = 'text') {
    const value = this.values.get(key);
    if (value === undefined) return null;
    if (type === 'arrayBuffer') return value;
    return typeof value === 'string' ? value : new TextDecoder().decode(value);
  }
  async put(key, value, options = {}) {
    this.values.set(key, value);
    if (options.metadata) this.metadata.set(key, options.metadata);
  }
  async delete(key) {
    this.values.delete(key);
    this.metadata.delete(key);
  }
  async getWithMetadata(key) {
    return { value: this.values.has(key) ? this.values.get(key) : null, metadata: this.metadata.get(key) || null };
  }
}

// 用 node:sqlite 模拟 Cloudflare D1 的 prepare/bind/all/run 接口。
function createFakeD1() {
  const raw = openSqliteDatabase(':memory:').raw;
  const prepare = (sql) => {
    const execute = (params) => ({
      async all() {
        return { results: raw.prepare(sql).all(...params) };
      },
      async run() {
        const result = raw.prepare(sql).run(...params);
        return { meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid || 0) } };
      },
    });
    const base = execute([]);
    return {
      bind(...params) {
        return execute(params);
      },
      all: base.all,
      run: base.run,
    };
  };
  return {
    prepare,
    async exec(sql) {
      raw.exec(sql);
    },
  };
}

test('Cloudflare 平台使用 KV 存内容与图片，D1 存 RBAC 并通过路由工作', async () => {
  const kv = new MemoryKV();
  const d1 = createFakeD1();
  const env = {
    NAV_KV: kv,
    NAV_DB: d1,
    ADMIN_PASSWORD: 'cloudflare-password',
    ADMIN_USERNAME: 'admin',
  };
  const platform = createCloudflarePlatform(env);

  const content = await platform.getContent();
  assert.equal(content.links.length, defaultContent.links.length);

  const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const uploaded = await platform.uploadImage({ bytes, mime: 'image/png', filename: 'test-image.png' });
  assert.equal(uploaded.url, '/uploads/test-image.png');
  const image = await platform.getImage('test-image.png');
  assert.equal(image.mime, 'image/png');
  assert.equal(image.bytes.byteLength, bytes.byteLength);

  const handler = createApiFetch(platform);
  const session = await handler(new Request('https://nav.test/api/session'));
  assert.equal((await session.json()).authenticated, false);

  const login = await handler(new Request('https://nav.test/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'cloudflare-password' }),
  }));
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];

  const adminContent = await handler(new Request('https://nav.test/api/admin/content', { headers: { cookie } }));
  assert.equal(adminContent.status, 200);
  assert.equal((await adminContent.json()).links.length, defaultContent.links.length);
});
