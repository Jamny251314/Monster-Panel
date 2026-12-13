import { createDefaultContent, validateContent } from './default-content.js';
import { parseCardTab } from './card-tab.js';

export const BACKUP_FORMAT = 'yunzhou-navigation-backup';

const BACKUP_FORMATS = new Set([BACKUP_FORMAT, 'monster-panel-backup']);
const SITE_OBJECT_KEYS = ['hero', 'search', 'recommendation', 'footer', 'labels'];

function plainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function stripBom(text) {
  return String(text ?? '').replace(/^\uFEFF/, '').trim();
}

function parseNested(value) {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(stripBom(value));
  } catch {
    return null;
  }
}

// 完整站点内容至少要有分类与书签列表，以及任一站点级配置。
// 这里放宽 site / appearance 的必填要求：旧版备份、其他平台导出的内容常缺其中一部分。
export function looksLikeFullContent(value) {
  return plainObject(value)
    && Array.isArray(value.categories)
    && Array.isArray(value.links)
    && (plainObject(value.site) || plainObject(value.appearance) || Number.isInteger(value.revision));
}

export function isBackupEnvelope(data) {
  if (!plainObject(data)) return false;
  const format = typeof data.format === 'string' ? data.format.trim().toLowerCase() : '';
  return BACKUP_FORMATS.has(format) || format.includes('backup') || ('content' in data && !looksLikeFullContent(data));
}

// 兼容：导出备份信封、裸 content.json、{ backup / data / navigation } 包装、字符串化的 content。
export function extractBackupContent(data) {
  if (!plainObject(data)) return null;
  if (looksLikeFullContent(data)) return data;
  for (const candidate of [data.content, data.backup, data.data, data.navigation]) {
    const inner = parseNested(candidate);
    if (looksLikeFullContent(inner)) return inner;
  }
  return null;
}

// 用当前默认配置补齐缺失的文案/外观字段，让旧版备份仍可通过校验并安全恢复。
// 分类与书签数组不做补齐：缺失时视为无效备份，避免静默把站点重置为默认数据。
export function normalizeBackupContent(candidate) {
  if (!looksLikeFullContent(candidate)) return null;
  const defaults = createDefaultContent();
  const content = structuredClone(candidate);
  const site = plainObject(content.site) ? content.site : {};
  const mergedSite = { ...defaults.site, ...site };
  SITE_OBJECT_KEYS.forEach((key) => {
    const fallback = plainObject(defaults.site[key]) ? defaults.site[key] : {};
    mergedSite[key] = { ...fallback, ...(plainObject(site[key]) ? site[key] : {}) };
  });
  if (!Array.isArray(mergedSite.topLinks)) mergedSite.topLinks = defaults.site.topLinks;
  if (!Array.isArray(mergedSite.footer?.links)) mergedSite.footer.links = defaults.site.footer.links;
  if (!Array.isArray(mergedSite.recommendation?.items)) mergedSite.recommendation.items = defaults.site.recommendation.items;
  const mergedAppearance = { ...defaults.appearance, ...(plainObject(content.appearance) ? content.appearance : {}) };
  return {
    ...content,
    revision: Number.isInteger(content.revision) ? content.revision : defaults.revision,
    site: mergedSite,
    appearance: mergedAppearance,
    categories: content.categories,
    links: content.links,
  };
}

function buildStats(content) {
  return {
    categories: content.categories.length,
    links: content.links.length,
    private: content.links.filter((link) => link?.isPrivate).length,
  };
}

// 统一的备份/导入解析入口，供后台「导入备份」与测试共用。
export function parseBackupFile(text) {
  let data;
  try {
    data = JSON.parse(stripBom(text));
  } catch {
    throw new SyntaxError('文件不是有效的 JSON，请检查备份是否完整。');
  }

  const raw = extractBackupContent(data);
  if (raw) {
    const content = normalizeBackupContent(raw);
    const errors = validateContent(content);
    if (errors.length) throw new Error(`备份内容校验失败：${errors.slice(0, 5).join('；')}`);
    return { kind: 'backup', content, parsed: null, stats: buildStats(content), warnings: [] };
  }

  if (isBackupEnvelope(data)) {
    throw new Error('备份文件缺少完整的 content 内容，可能已损坏或来自不兼容的版本。');
  }

  const parsed = parseCardTab(data);
  return { kind: 'card-tab', content: null, parsed, stats: parsed.stats, warnings: parsed.warnings };
}
