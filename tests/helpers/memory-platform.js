import { createDefaultContent } from '../../shared/default-content.js';
import { openSqliteDatabase } from '../../server/database.js';

// 测试用平台：SQLite 内存数据库 + 内存内容/图片，接口与生产平台一致。
export function createMemoryPlatform({ adminPassword = 'serverless-password' } = {}) {
  const db = openSqliteDatabase(':memory:');
  let content = createDefaultContent();
  const attempts = new Map();
  const images = new Map();

  return {
    env: { ADMIN_PASSWORD: adminPassword, ADMIN_USERNAME: 'admin' },
    allowDefaultAdminPassword: false,
    async getDatabase() {
      return db;
    },
    async getContent() {
      return structuredClone(content);
    },
    async saveContent(next) {
      content = structuredClone(next);
      return structuredClone(content);
    },
    async loginAllowed(key) {
      return (attempts.get(key) || 0) < 8;
    },
    async loginFailed(key) {
      attempts.set(key, (attempts.get(key) || 0) + 1);
    },
    async loginSucceeded(key) {
      attempts.delete(key);
    },
    async uploadImage({ bytes, mime, filename }) {
      images.set(filename, { bytes: bytes.buffer, mime });
      return { url: `/uploads/${filename}` };
    },
    async getImage(filename) {
      return images.get(filename) || null;
    },
  };
}
