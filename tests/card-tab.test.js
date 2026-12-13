import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeNavigation, parseCardTab, replaceNavigation, toCardTab } from '../shared/card-tab.js';
import { createDefaultContent } from '../shared/default-content.js';

const alpha = { name: 'Alpha', url: 'https://alpha.example.com', tips: '开发文档', icon: '', category: '开发', isPrivate: false };
const beta = { name: 'Beta', url: 'https://beta.example.com', tips: '内部工具', icon: '', category: '工具', isPrivate: true };
const gamma = { name: 'Gamma', url: 'https://gamma.example.com', category: '资料', isPrivate: false };
const delta = { name: 'Delta', url: 'https://delta.example.com', tips: '设计素材', category: '工具', isPrivate: false };

function fixture() {
  return {
    links: [alpha, beta, gamma],
    categories: {
      开发: [alpha],
      工具: [beta, delta],
      资料: [],
    },
    exportTime: '2026-12-07T08:00:00.000Z',
  };
}

test('按 Card-Tab 分类顺序导入并避免 links/categories 双份数据重复', () => {
  const parsed = parseCardTab(fixture());
  assert.deepEqual(parsed.categories.map((category) => category.name), ['开发', '工具', '资料']);
  assert.deepEqual(parsed.links.map((link) => link.name), ['Alpha', 'Beta', 'Delta', 'Gamma']);
  assert.equal(parsed.links[0].description, '开发文档');
  assert.equal(parsed.links[1].isPrivate, true);
  assert.equal(parsed.links[2].tabId, null);
  assert.equal(parsed.stats.private, 1);
  assert.equal(parsed.stats.supplementedFromCategories, 1);
  assert.equal(parsed.stats.supplementedFromLinks, 1);
  assert.equal(parsed.warnings.length, 2);
});

test('导出为 Card-Tab 后可再次无损解析书签字段和顺序', () => {
  const first = parseCardTab(fixture());
  const current = { ...createDefaultContent(), categories: first.categories, links: first.links };
  const exported = toCardTab(current);
  assert.equal(exported.links.length, 4);
  assert.deepEqual(Object.keys(exported.categories), ['开发', '工具', '资料']);
  const second = parseCardTab(exported);
  assert.deepEqual(second.links.map((link) => [link.name, link.description, link.isPrivate]), first.links.map((link) => [link.name, link.description, link.isPrivate]));
  assert.equal(second.warnings.length, 0);
});

test('合并按分类和规范化网址去重，并保留已有二级标签', () => {
  const current = createDefaultContent();
  current.categories = [{ id: 'existing-dev', name: '开发', tabs: [{ id: 'existing-tab', name: '文档' }] }];
  current.links = [{ id: 'existing-alpha', categoryId: 'existing-dev', tabId: 'existing-tab', name: '旧 Alpha', url: 'https://alpha.example.com/', description: '已有内容', icon: '', isPrivate: false }];
  const imported = parseCardTab({
    links: [{ ...alpha, category: '开发' }],
    categories: { 开发: [{ ...alpha, category: '开发' }] },
  });
  const { content, skipped } = mergeNavigation(current, imported);
  assert.equal(skipped, 0, '不同标签下允许保留同网址书签');
  assert.equal(content.links.length, 2);
  assert.equal(content.categories[0].tabs[0].name, '文档');

  const sameTab = parseCardTab({
    links: [alpha],
    categories: { 开发: [alpha] },
  });
  content.links[1].tabId = null;
  const second = mergeNavigation(content, sameTab);
  assert.equal(second.skipped, 1);
  assert.equal(second.content.links.length, 2);
});

test('替换导航保留站点文案和背景', () => {
  const current = createDefaultContent();
  const imported = parseCardTab(fixture());
  const replaced = replaceNavigation(current, imported);
  assert.equal(replaced.site.brandName, current.site.brandName);
  assert.deepEqual(replaced.appearance, current.appearance);
  assert.equal(replaced.links.length, 4);
});

test('拒绝非法 URL、未知分类和字符串形式的私密标记', () => {
  assert.throws(() => parseCardTab({ links: [{ ...alpha, url: 'javascript:alert(1)' }], categories: { 开发: [] } }), /url/);
  assert.throws(() => parseCardTab({ links: [{ ...alpha, category: '不存在' }], categories: { 开发: [] } }), /不存在的分类/);
  assert.throws(() => parseCardTab({ links: [{ ...alpha, isPrivate: 'false' }], categories: { 开发: [] } }), /isPrivate/);
});
