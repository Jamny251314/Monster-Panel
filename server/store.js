import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDefaultContent, validateContent } from '../shared/default-content.js';
import { toPublicContent } from '../shared/public-content.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, 'data');
export const uploadDir = path.join(dataDir, 'uploads');
const contentFile = path.join(dataDir, 'content.json');

let contentCache;
let writeQueue = Promise.resolve();

async function atomicWrite(file, value) {
  const temporary = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, value, 'utf8');
  await rename(temporary, file);
}

export async function initStore() {
  await mkdir(uploadDir, { recursive: true });
  try {
    const raw = await readFile(contentFile, 'utf8');
    const parsed = JSON.parse(raw);
    const defaultLabels = createDefaultContent().site.labels;
    const needsLabelMigration = Object.keys(defaultLabels).some((key) => parsed.site?.labels?.[key] === undefined);
    parsed.site = { ...parsed.site, labels: { ...defaultLabels, ...parsed.site?.labels } };
    const errors = validateContent(parsed);
    if (errors.length) throw new Error(`已有站点数据校验失败：${errors.join('；')}`);
    contentCache = parsed;
    if (needsLabelMigration) await atomicWrite(contentFile, JSON.stringify(contentCache, null, 2));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    contentCache = createDefaultContent();
    await atomicWrite(contentFile, JSON.stringify(contentCache, null, 2));
  }
  return getContent();
}

export function getContent() {
  if (!contentCache) throw new Error('站点数据尚未初始化');
  return structuredClone(contentCache);
}

export function saveContent(nextContent) {
  const operation = writeQueue.catch(() => {}).then(async () => {
    const errors = validateContent(nextContent);
    if (errors.length) {
      const error = new Error(errors.join('；'));
      error.status = 400;
      throw error;
    }
    await atomicWrite(contentFile, JSON.stringify(nextContent, null, 2));
    contentCache = structuredClone(nextContent);
    return getContent();
  });
  writeQueue = operation;
  return operation;
}

export function getPublicContent() {
  return toPublicContent(getContent());
}
