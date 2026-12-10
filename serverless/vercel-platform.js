import { Redis } from '@upstash/redis';
import { put } from '@vercel/blob';
import pg from 'pg';
import { createDefaultContent } from '../shared/default-content.js';
import { createPgDatabase } from './db/database.js';

let client;
let pool;
let database;

function redis() {
  if (client) return client;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('缺少 Upstash Redis 环境变量');
  client = new Redis({ url, token });
  return client;
}

const prefix = () => process.env.DATA_KEY_PREFIX || 'yunzhou';
const keys = {
  content: () => `${prefix()}:content`,
  login: (key) => `${prefix()}:login:${key}`,
};

async function getJson(key) {
  const value = await redis().get(key);
  if (value === null || value === undefined) return null;
  return typeof value === 'string' ? JSON.parse(value) : value;
}

async function setJson(key, value, options) {
  await redis().set(key, JSON.stringify(value), options);
}

function postgresPool() {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) throw new Error('缺少 DATABASE_URL / POSTGRES_URL，无法连接 RBAC 数据库');
  pool = new pg.Pool({ connectionString, max: 5 });
  return pool;
}

export function createVercelPlatform() {
  return {
    env: process.env,

    async getDatabase() {
      if (!database) database = createPgDatabase(postgresPool());
      return database;
    },
    async getContent() {
      const key = keys.content();
      const existing = await getJson(key);
      if (existing) return existing;
      const created = createDefaultContent();
      await setJson(key, created);
      return created;
    },

    async saveContent(content) {
      await setJson(keys.content(), content);
      return content;
    },

    async loginAllowed(key) {
      const attempts = Number(await redis().get(keys.login(key)) || 0);
      return attempts < 8;
    },

    async loginFailed(key) {
      const storageKey = keys.login(key);
      const count = await redis().incr(storageKey);
      if (count === 1) await redis().expire(storageKey, 15 * 60);
    },

    async loginSucceeded(key) {
      await redis().del(keys.login(key));
    },

    async uploadImage({ bytes, mime, filename }) {
      if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error('缺少 BLOB_READ_WRITE_TOKEN，无法上传图片');
      const blob = await put(`uploads/${filename}`, bytes, {
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: mime,
        cacheControlMaxAge: 7 * 24 * 60 * 60,
      });
      return { url: blob.url };
    },
  };
}
