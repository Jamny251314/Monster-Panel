import { DatabaseSync } from 'node:sqlite';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createSqliteDatabase } from '../serverless/db/database.js';
import { initializeDatabase } from '../serverless/db/repositories.js';
import { password } from '../serverless/password.js';

// 本地开发与测试使用 node:sqlite（Node 24+ 内置）。生产部署分别使用
// Cloudflare D1 / Vercel Postgres，不依赖此文件。
export function openSqliteDatabase(filename = ':memory:') {
  const database = new DatabaseSync(filename);
  database.exec('PRAGMA foreign_keys = ON;');
  return createSqliteDatabase(database);
}

export async function openLocalDatabase(dataDir) {
  await mkdir(dataDir, { recursive: true });
  const db = openSqliteDatabase(path.join(dataDir, 'rbac.sqlite'));
  await initializeDatabase(db, {
    adminUsername: process.env.ADMIN_USERNAME || 'admin',
    adminPassword: process.env.ADMIN_PASSWORD || '',
    allowDefaultPassword: !process.env.ADMIN_PASSWORD,
    passwordApi: password,
  });
  return db;
}
