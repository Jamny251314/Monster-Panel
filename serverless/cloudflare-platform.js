import { createDefaultContent } from '../shared/default-content.js';
import { createD1Database } from './db/database.js';

// Cloudflare Workers 平台适配器：
// - 内容与图片继续使用 KV（NAV_KV）
// - 用户 / 角色 / 权限 / 会话 / 审计使用 D1（NAV_DB）
export function createCloudflarePlatform(env) {
  const kv = () => {
    if (!env.NAV_KV) throw new Error('缺少 NAV_KV 绑定，请在 wrangler.toml 中配置 KV Namespace');
    return env.NAV_KV;
  };
  const prefix = env.DATA_KEY_PREFIX || 'yz';
  const keys = {
    content: `${prefix}:content`,
    image: (filename) => `${prefix}:image:${filename}`,
    login: (key) => `${prefix}:login:${key}:${Math.floor(Date.now() / (15 * 60 * 1000))}`,
  };

  const getJson = async (key) => {
    const value = await kv().get(key, 'text');
    return value === null ? null : JSON.parse(value);
  };
  const putJson = (key, value, options) => kv().put(key, JSON.stringify(value), options);

  let database;
  return {
    env,

    async getDatabase() {
      if (!env.NAV_DB) throw new Error('缺少 NAV_DB 绑定，请在 wrangler.toml 中配置 D1 数据库');
      if (!database) database = createD1Database(env.NAV_DB);
      return database;
    },

    async getContent() {
      const existing = await getJson(keys.content);
      if (existing) return existing;
      const created = createDefaultContent();
      await putJson(keys.content, created);
      return created;
    },

    async saveContent(content) {
      await putJson(keys.content, content);
      return content;
    },

    async loginAllowed(key) {
      const attempts = Number(await kv().get(keys.login(key), 'text') || 0);
      return attempts < 8;
    },

    async loginFailed(key) {
      const storageKey = keys.login(key);
      const attempts = Number(await kv().get(storageKey, 'text') || 0);
      await kv().put(storageKey, String(attempts + 1), { expirationTtl: 16 * 60 });
    },

    async loginSucceeded(key) {
      await kv().delete(keys.login(key));
    },

    async uploadImage({ bytes, mime, filename }) {
      await kv().put(keys.image(filename), bytes.buffer, {
        metadata: { mime },
      });
      return { url: `/uploads/${filename}` };
    },

    async getImage(filename) {
      const { value, metadata } = await kv().getWithMetadata(keys.image(filename), { type: 'arrayBuffer' });
      if (!value) return null;
      return { bytes: value, mime: metadata?.mime || 'application/octet-stream' };
    },
  };
}
