import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createDefaultContent } from '../shared/default-content.js';

const directory = await mkdtemp(path.join(tmpdir(), 'yunzhou-store-'));
process.env.DATA_DIR = directory;
const store = await import('../server/store.js');

after(async () => {
  await rm(directory, { recursive: true, force: true });
});

test('首次初始化生成完整默认内容', async () => {
  const expected = createDefaultContent();
  const content = await store.initStore();
  assert.equal(content.categories.length, expected.categories.length);
  assert.equal(content.links.length, expected.links.length);
  const file = JSON.parse(await readFile(path.join(directory, 'content.json'), 'utf8'));
  assert.equal(file.site.brandName, 'Monster Panel');
});

test('保存后持久化，公开读取会过滤私密链接和私密分类', async () => {
  const content = store.getContent();
  content.revision += 1;
  content.categories.push({ id: 'secret-category', name: '内部保密系统', tabs: [] });
  content.links.push({ id: 'secret-link', categoryId: 'secret-category', tabId: null, name: '内部结算后台', url: 'https://secret.example.com', description: '仅管理员可见', icon: '', isPrivate: true });
  await store.saveContent(content);

  const publicContent = store.getPublicContent();
  assert.equal(publicContent.links.some((link) => link.name === '内部结算后台'), false);
  assert.equal(publicContent.categories.some((category) => category.name === '内部保密系统'), false);
  assert.equal('isPrivate' in publicContent.links[0], false);

  const saved = JSON.parse(await readFile(path.join(directory, 'content.json'), 'utf8'));
  assert.equal(saved.revision, 2);
  assert.equal(saved.links.some((link) => link.name === '内部结算后台'), true);
});
