import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultContent, validateContent } from '../shared/default-content.js';
import { toCardTab } from '../shared/card-tab.js';
import {
  BACKUP_FORMAT, extractBackupContent, isBackupEnvelope, normalizeBackupContent, parseBackupFile,
} from '../shared/backup.js';

const draft = createDefaultContent();
const envelope = (content = draft) => ({
  format: BACKUP_FORMAT,
  version: 1,
  exportedAt: '2026-12-12T00:00:00.000Z',
  content,
});

test('完整备份信封可以解析为备份预览并统计分类与书签', () => {
  const result = parseBackupFile(JSON.stringify(envelope()));
  assert.equal(result.kind, 'backup');
  assert.equal(result.stats.categories, draft.categories.length);
  assert.equal(result.stats.links, draft.links.length);
  assert.equal(result.stats.private, 0);
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(validateContent(result.content), []);
});

test('裸 content.json 与 BOM / 空白字符同样可导入', () => {
  const result = parseBackupFile(`\uFEFF  \n${JSON.stringify(draft, null, 2)}\n`);
  assert.equal(result.kind, 'backup');
  assert.equal(result.stats.links, draft.links.length);
});

test('旧版备份缺少 labels / appearance / revision 时自动补齐并通过校验', () => {
  const legacy = structuredClone(draft);
  delete legacy.site.labels;
  delete legacy.appearance;
  delete legacy.revision;
  delete legacy.site.footer.recordText;

  const result = parseBackupFile(JSON.stringify(envelope(legacy)));
  assert.equal(result.kind, 'backup');
  assert.equal(result.content.revision, 1);
  assert.equal(result.content.site.labels.all, '全部');
  assert.equal(result.content.site.footer.recordText, '');
  assert.equal(result.content.appearance.type, 'preset');
  assert.deepEqual(validateContent(result.content), []);
  // 分类与书签保持备份原样，不被默认值覆盖
  assert.deepEqual(result.content.categories, legacy.categories);
  assert.deepEqual(result.content.links, legacy.links);
});

test('兼容 backup / data 包装与字符串化的 content', () => {
  assert.deepEqual(parseBackupFile(JSON.stringify({ backup: draft })).content.categories, draft.categories);
  assert.equal(parseBackupFile(JSON.stringify({ data: draft })).kind, 'backup');
  assert.equal(parseBackupFile(JSON.stringify(envelope(JSON.stringify(draft)))).kind, 'backup');
  assert.equal(extractBackupContent({ content: draft }).links.length, draft.links.length);
});

test('Card-Tab JSON 仍走导入预览路径', () => {
  const result = parseBackupFile(JSON.stringify(toCardTab(draft)));
  assert.equal(result.kind, 'card-tab');
  assert.equal(result.stats.links, draft.links.length);
  assert.equal(result.stats.categories, draft.categories.length);
});

test('损坏的备份信封给出明确错误，而不是被当成书签数据', () => {
  assert.equal(isBackupEnvelope({ format: BACKUP_FORMAT }), true);
  assert.throws(() => parseBackupFile(JSON.stringify({ format: BACKUP_FORMAT })), /缺少完整的 content/);
  assert.throws(() => parseBackupFile('{ not json'), SyntaxError);
});

test('内容本身不合法时拒绝导入并提示校验失败', () => {
  const broken = structuredClone(draft);
  broken.links[0].url = 'javascript:alert(1)';
  assert.throws(() => parseBackupFile(JSON.stringify(envelope(broken))), /备份内容校验失败/);
  assert.equal(normalizeBackupContent({ categories: [], links: [], site: {} }).links.length, 0);
});
