import { isHttpUrl, isSafeImageUrl } from './default-content.js';

function makeId(prefix) {
  const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${id}`;
}

function plainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function asText(value) {
  return typeof value === 'string' ? value.trim() : value == null ? '' : String(value).trim();
}

function firstText(record, keys) {
  for (const key of keys) {
    const value = asText(record?.[key]);
    if (value) return value;
  }
  return '';
}

function normalizeUrl(value) {
  let url = asText(value);
  if (!url) return '';
  if (!/^https?:\/\//i.test(url)) {
    if (/^(www\.)?[a-z0-9.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(url) || /^localhost([/:?#].*)?$/i.test(url) || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(url)) {
      url = `https://${url}`;
    }
  }
  return url;
}

function normalizedUrlKey(value) {
  const url = new URL(value.trim());
  url.hash = '';
  return url.toString().replace(/\/$/, '');
}

function toBoolean(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'private', '是', '私密'].includes(v)) return true;
    if (['false', '0', 'no', 'n', 'public', '否', '公开', ''].includes(v)) return false;
  }
  return fallback;
}

function pickIcon(record) {
  const icon = firstText(record, ['icon', 'logo', 'favicon', 'img', 'image', 'avatar', 'iconUrl']);
  return isSafeImageUrl(icon) ? icon : '';
}

function pickDescription(record) {
  return firstText(record, ['tips', 'description', 'desc', 'remark', 'note', 'subtitle', 'intro', 'summary']);
}

function pickName(record) {
  return firstText(record, ['name', 'title', 'label', 'text', 'siteName', 'site_name']);
}

function pickUrl(record) {
  return normalizeUrl(firstText(record, ['url', 'href', 'link', 'site', 'website', 'home', 'path']));
}

function pickCategory(record, fallback = '') {
  return firstText(record, ['category', 'categoryName', 'group', 'type', 'cate', 'folder', 'parent', 'section']) || fallback;
}

function looksLikeLink(value) {
  if (!plainObject(value)) return false;
  return Boolean(pickUrl(value) && (pickName(value) || firstText(value, ['url', 'href', 'link'])));
}

function hasNestedLinks(value) {
  if (!plainObject(value)) return false;
  return ['links', 'items', 'children', 'sites', 'bookmarks', 'list', 'rows'].some((key) => Array.isArray(value[key]));
}

function nestedItems(value) {
  for (const key of ['links', 'items', 'children', 'sites', 'bookmarks', 'list', 'rows']) {
    if (Array.isArray(value?.[key])) return value[key];
  }
  return null;
}

function readRecordStrict(raw, path, parentCategory) {
  if (!plainObject(raw)) throw new Error(`${path} 必须是书签对象`);
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  const url = typeof raw.url === 'string' ? raw.url.trim() : '';
  const category = typeof raw.category === 'string' && raw.category.trim()
    ? raw.category.trim()
    : parentCategory;
  if (!name) throw new Error(`${path}.name 缺少书签名称`);
  if (!isHttpUrl(url)) throw new Error(`${path}.url 不是有效的 HTTP/HTTPS 地址`);
  if (!category) throw new Error(`${path}.category 缺少所属分类`);
  if (parentCategory && category !== parentCategory) throw new Error(`${path}.category 与 categories 中的分类名不一致`);
  if (raw.tips !== undefined && typeof raw.tips !== 'string') throw new Error(`${path}.tips 必须是文字`);
  if (raw.icon !== undefined && typeof raw.icon !== 'string') throw new Error(`${path}.icon 必须是图片地址`);
  if (raw.isPrivate !== undefined && typeof raw.isPrivate !== 'boolean') throw new Error(`${path}.isPrivate 必须是布尔值`);
  const icon = raw.icon || '';
  if (!isSafeImageUrl(icon)) throw new Error(`${path}.icon 不是安全的图片地址`);
  return {
    name,
    url,
    description: raw.tips || '',
    icon,
    category,
    isPrivate: raw.isPrivate ?? false,
  };
}

function readRecordLoose(raw, path, parentCategory, warnings) {
  if (!plainObject(raw)) {
    warnings.push(`${path} 不是对象，已跳过`);
    return null;
  }
  // If it's a container (has nested links/items) and not itself a link, skip here.
  const nested = nestedItems(raw);
  if (nested && !looksLikeLink(raw)) return null;

  const name = pickName(raw);
  const url = pickUrl(raw);
  const category = pickCategory(raw, parentCategory) || '未分类';
  if (!name && !url) {
    warnings.push(`${path} 缺少名称和链接，已跳过`);
    return null;
  }
  if (!name) {
    warnings.push(`${path} 缺少名称，已跳过`);
    return null;
  }
  if (!isHttpUrl(url)) {
    warnings.push(`${path}（${name}）链接无效，已跳过`);
    return null;
  }
  const rawIcon = firstText(raw, ['icon', 'logo', 'favicon', 'img', 'image', 'avatar', 'iconUrl']);
  const icon = pickIcon(raw);
  if (rawIcon && !icon) warnings.push(`${path}（${name}）图标地址不安全，已忽略图标`);
  return {
    name,
    url,
    description: pickDescription(raw),
    icon,
    category: category.trim() || '未分类',
    isPrivate: toBoolean(raw.isPrivate ?? raw.private ?? raw.hidden ?? raw.is_private, false),
  };
}

function recordKey(record) {
  return JSON.stringify([
    record.name, normalizedUrlKey(record.url), record.description,
    record.icon, record.category, record.isPrivate,
  ]);
}

function collectLoose(items, path, parentCategory, warnings, out) {
  if (!Array.isArray(items)) return;
  items.forEach((item, index) => {
    const currentPath = `${path}[${index}]`;
    if (!plainObject(item)) {
      if (typeof item === 'string' && isHttpUrl(normalizeUrl(item))) {
        out.push({ name: item, url: normalizeUrl(item), description: '', icon: '', category: parentCategory || '未分类', isPrivate: false });
      } else {
        warnings.push(`${currentPath} 不是对象，已跳过`);
      }
      return;
    }
    const nested = nestedItems(item);
    if (nested && !looksLikeLink(item)) {
      const categoryName = firstText(item, ['name', 'title', 'label', 'category', 'group', 'type', 'section']) || parentCategory || '未分类';
      collectLoose(nested, `${currentPath}.items`, categoryName, warnings, out);
      // also collect direct link-like fields on container if any (rare)
      return;
    }
    if (nested && looksLikeLink(item)) {
      // could be both a link and a container; treat as container
      const categoryName = firstText(item, ['name', 'title', 'label', 'category', 'group', 'type', 'section']) || parentCategory || '未分类';
      collectLoose(nested, `${currentPath}.items`, categoryName, warnings, out);
      return;
    }
    const record = readRecordLoose(item, currentPath, parentCategory, warnings);
    if (record) out.push(record);
  });
}

function parseCardTabStrict(input) {
  if (!Array.isArray(input.links)) throw new Error('缺少 links 数组，这不是 Card-Tab 备份文件');
  if (!plainObject(input.categories)) throw new Error('缺少 categories 对象，这不是 Card-Tab 备份文件');

  const categoryEntries = Object.entries(input.categories);
  const categoryNames = new Set();
  categoryEntries.forEach(([name, records]) => {
    if (!name.trim()) throw new Error('categories 中存在空分类名');
    if (categoryNames.has(name.trim())) throw new Error(`存在同名分类：${name.trim()}`);
    categoryNames.add(name.trim());
    if (!Array.isArray(records)) throw new Error(`categories.${name} 必须是数组`);
  });

  const topRecords = input.links.map((record, index) => readRecordStrict(record, `links[${index}]`));
  topRecords.forEach((record, index) => {
    if (!categoryNames.has(record.category)) throw new Error(`links[${index}].category 引用了不存在的分类：${record.category}`);
  });

  const availableByKey = new Map();
  topRecords.forEach((record, index) => {
    const key = recordKey(record);
    if (!availableByKey.has(key)) availableByKey.set(key, []);
    availableByKey.get(key).push(index);
  });
  const usedTop = new Set();
  const grouped = new Map([...categoryNames].map((name) => [name, []]));
  const warnings = [];
  let supplementedFromCategories = 0;

  categoryEntries.forEach(([rawName, records]) => {
    const category = rawName.trim();
    records.forEach((raw, index) => {
      const record = readRecordStrict(raw, `categories.${rawName}[${index}]`, category);
      const candidates = availableByKey.get(recordKey(record)) || [];
      const topIndex = candidates.find((candidate) => !usedTop.has(candidate));
      if (topIndex !== undefined) usedTop.add(topIndex);
      else {
        supplementedFromCategories += 1;
        warnings.push(`「${category} / ${record.name}」只存在于 categories，已补入导入结果`);
      }
      grouped.get(category).push(record);
    });
  });

  let supplementedFromLinks = 0;
  topRecords.forEach((record, index) => {
    if (usedTop.has(index)) return;
    grouped.get(record.category).push(record);
    supplementedFromLinks += 1;
    warnings.push(`「${record.category} / ${record.name}」只存在于 links，已补到对应分类末尾`);
  });

  const categories = [...categoryNames].map((name) => ({ id: makeId('category'), name, tabs: [] }));
  const categoryIds = new Map(categories.map((category) => [category.name, category.id]));
  const links = [];
  categories.forEach((category) => {
    grouped.get(category.name).forEach((record) => {
      links.push({
        id: makeId('link'),
        categoryId: categoryIds.get(record.category),
        tabId: null,
        name: record.name,
        url: record.url,
        description: record.description,
        icon: record.icon,
        isPrivate: record.isPrivate,
      });
    });
  });

  return {
    categories,
    links,
    exportTime: typeof input.exportTime === 'string' ? input.exportTime : null,
    stats: {
      categories: categories.length,
      links: links.length,
      private: links.filter((link) => link.isPrivate).length,
      supplementedFromCategories,
      supplementedFromLinks,
      warnings: warnings.length,
    },
    warnings,
  };
}

function parseOwnContent(input, outerWarnings = []) {
  // Our own site content shape: { categories: [...], links: [...], site/appearance/revision... }
  const warnings = [...outerWarnings];
  const categories = Array.isArray(input.categories) ? input.categories : [];
  const links = Array.isArray(input.links) ? input.links : [];
  const categoryIds = new Set();
  const normalizedCategories = [];

  categories.forEach((cat, index) => {
    if (!plainObject(cat)) return;
    const name = asText(cat.name) || `分类${index + 1}`;
    const id = asText(cat.id) || makeId('category');
    if (categoryIds.has(id)) return;
    categoryIds.add(id);
    const tabs = Array.isArray(cat.tabs) ? cat.tabs
      .filter((tab) => plainObject(tab) && asText(tab.name))
      .map((tab) => ({ id: asText(tab.id) || makeId('tab'), name: asText(tab.name) })) : [];
    normalizedCategories.push({ id, name, tabs });
  });

  const catById = new Map(normalizedCategories.map((c) => [c.id, c]));
  const catByName = new Map(normalizedCategories.map((c) => [c.name, c.id]));
  const normalizedLinks = [];
  links.forEach((raw, index) => {
    if (!plainObject(raw)) { warnings.push(`links[${index}] 不是对象，已跳过`); return; }
    const name = pickName(raw);
    const url = pickUrl(raw);
    if (!name || !isHttpUrl(url)) { warnings.push(`links[${index}] 缺少有效名称或链接，已跳过`); return; }

    let categoryId = asText(raw.categoryId);
    if (!catById.has(categoryId)) {
      const catName = pickCategory(raw, '');
      categoryId = (catName && catByName.get(catName)) || normalizedCategories[0]?.id || '';
    }
    if (!categoryId) {
      const fallback = { id: makeId('category'), name: '导入书签', tabs: [] };
      normalizedCategories.push(fallback);
      catById.set(fallback.id, fallback);
      categoryId = fallback.id;
    }
    const category = catById.get(categoryId);
    const tabIdRaw = raw.tabId === null ? '' : asText(raw.tabId);
    const tabId = tabIdRaw && category?.tabs.some((t) => t.id === tabIdRaw) ? tabIdRaw : null;

    normalizedLinks.push({
      id: asText(raw.id) || makeId('link'),
      categoryId,
      tabId,
      name,
      url,
      description: pickDescription(raw),
      icon: pickIcon(raw),
      isPrivate: toBoolean(raw.isPrivate ?? raw.private ?? raw.hidden, false),
    });
  });

  if (!normalizedCategories.length && !normalizedLinks.length) {
    throw new Error('未识别到可导入的书签。');
  }

  return {
    categories: normalizedCategories,
    links: normalizedLinks,
    exportTime: typeof input.exportedAt === 'string' ? input.exportedAt : (typeof input.exportTime === 'string' ? input.exportTime : null),
    stats: {
      categories: normalizedCategories.length,
      links: normalizedLinks.length,
      private: normalizedLinks.filter((link) => link.isPrivate).length,
      supplementedFromCategories: 0,
      supplementedFromLinks: 0,
      warnings: warnings.length,
    },
    warnings,
  };
}

function parseLoose(input) {
  const warnings = [];
  const topRecords = [];
  let categoryMap = null; // name -> records array
  let exportTime = null;

  if (Array.isArray(input)) {
    collectLoose(input, 'links', '', warnings, topRecords);
  } else if (plainObject(input)) {
    exportTime = typeof input.exportTime === 'string' ? input.exportTime : (typeof input.exportedAt === 'string' ? input.exportedAt : null);

    // categories as object map { name: [records] } or { name: { links: [...] } }
    if (plainObject(input.categories)) {
      categoryMap = new Map();
      Object.entries(input.categories).forEach(([name, value]) => {
        const catName = asText(name) || '未分类';
        if (!categoryMap.has(catName)) categoryMap.set(catName, []);
        if (Array.isArray(value)) {
          collectLoose(value, `categories.${name}`, catName, warnings, categoryMap.get(catName));
        } else if (plainObject(value)) {
          const nested = nestedItems(value);
          if (nested) {
            collectLoose(nested, `categories.${name}.links`, catName, warnings, categoryMap.get(catName));
          } else {
            warnings.push(`categories.${name} 未找到可识别的链接数组，已跳过`);
          }
        } else {
          warnings.push(`categories.${name} 不是数组，已跳过`);
        }
      });
    } else if (Array.isArray(input.categories)) {
      // categories as array: [{name, links/items/children}]
      categoryMap = new Map();
      input.categories.forEach((cat, index) => {
        if (!plainObject(cat)) { warnings.push(`categories[${index}] 不是对象，已跳过`); return; }
        const catName = firstText(cat, ['name', 'title', 'label', 'category', 'group', 'type', 'section']) || `分类${index + 1}`;
        if (!categoryMap.has(catName)) categoryMap.set(catName, []);
        const nested = nestedItems(cat);
        if (nested) collectLoose(nested, `categories[${index}].items`, catName, warnings, categoryMap.get(catName));
      });
    }

    // top-level link arrays
    const sourceKey = ['links', 'items', 'sites', 'bookmarks', 'data', 'list', 'rows', 'records', 'nav'].find((key) => Array.isArray(input[key]));
    if (sourceKey) {
      collectLoose(input[sourceKey], sourceKey, '', warnings, topRecords);
    }

    // No categories/links keys but object looks like a category map: { "开发": [{...}], ... }
    if (!categoryMap && !sourceKey) {
      const entries = Object.entries(input).filter(([key, value]) => !['exportTime', 'exportedAt', 'version', 'format', 'meta'].includes(key));
      const arrays = entries.filter(([, value]) => Array.isArray(value));
      const looksLikeMap = arrays.length > 0 && arrays.every(([, value]) => value.every((item) => plainObject(item) || typeof item === 'string'));
      if (looksLikeMap) {
        categoryMap = new Map();
        arrays.forEach(([name, value]) => {
          const catName = asText(name) || '未分类';
          if (!categoryMap.has(catName)) categoryMap.set(catName, []);
          collectLoose(value, name, catName, warnings, categoryMap.get(catName));
        });
      }
    }
  } else {
    throw new Error('JSON 格式不支持：请上传对象或数组格式的导航数据');
  }

  // Merge: if we have categoryMap, use it as base; then append unmatched topRecords.
  const grouped = new Map();
  const categoryOrder = [];
  const addCategory = (name) => {
    const n = asText(name) || '未分类';
    if (!grouped.has(n)) { grouped.set(n, []); categoryOrder.push(n); }
    return n;
  };

  if (categoryMap) {
    categoryMap.forEach((records, name) => {
      const n = addCategory(name);
      records.forEach((r) => grouped.get(n).push({ ...r, category: n }));
    });
  }

  // Add top-level records
  const availableByKey = new Map();
  topRecords.forEach((record, index) => {
    const key = recordKey(record);
    if (!availableByKey.has(key)) availableByKey.set(key, []);
    availableByKey.get(key).push(index);
  });
  const usedTop = new Set();
  let supplementedFromCategories = 0;
  categoryOrder.forEach((name) => {
    grouped.get(name).forEach((record) => {
      const candidates = availableByKey.get(recordKey(record)) || [];
      const topIndex = candidates.find((candidate) => !usedTop.has(candidate));
      if (topIndex !== undefined) usedTop.add(topIndex);
      else supplementedFromCategories += 1;
    });
  });
  let supplementedFromLinks = 0;
  topRecords.forEach((record, index) => {
    if (usedTop.has(index)) return;
    const name = addCategory(record.category || '导入书签');
    grouped.get(name).push({ ...record, category: name });
    supplementedFromLinks += 1;
  });

  // If no categoryMap existed (plain link array), topRecords were appended above with categories from records.
  // If categoryMap existed but was empty and no topRecords used, nothing to do.

  const total = categoryOrder.reduce((sum, name) => sum + grouped.get(name).length, 0);
  if (total === 0) {
    throw new Error('未识别到可导入的书签。支持 Card-Tab JSON、本站备份 JSON、或包含 name/url 的链接数组。');
  }

  const categories = categoryOrder.map((name) => ({ id: makeId('category'), name, tabs: [] }));
  const categoryIds = new Map(categories.map((category) => [category.name, category.id]));
  const links = [];
  categories.forEach((category) => {
    grouped.get(category.name).forEach((record) => {
      links.push({
        id: makeId('link'),
        categoryId: categoryIds.get(record.category) || category.id,
        tabId: null,
        name: record.name,
        url: record.url,
        description: record.description,
        icon: record.icon,
        isPrivate: record.isPrivate,
      });
    });
  });

  return {
    categories,
    links,
    exportTime,
    stats: {
      categories: categories.length,
      links: links.length,
      private: links.filter((link) => link.isPrivate).length,
      supplementedFromCategories,
      supplementedFromLinks,
      warnings: warnings.length,
    },
    warnings,
  };
}

export function parseCardTab(input) {
  if (Array.isArray(input)) {
    return parseLoose(input);
  }
  if (!plainObject(input)) throw new Error('JSON 格式不支持：请上传对象或数组格式的导航数据');

  // Our own full site content (raw content.json / exported content)
  if (Array.isArray(input.categories) && Array.isArray(input.links) && (input.site || input.appearance || input.revision !== undefined)) {
    return parseOwnContent(input);
  }

  // Strict Card-Tab format: links is array and categories is object map
  if (Array.isArray(input.links) && plainObject(input.categories)) {
    return parseCardTabStrict(input);
  }

  // Everything else: lenient parsing
  return parseLoose(input);
}

export function replaceNavigation(current, imported) {
  return {
    ...current,
    categories: structuredClone(imported.categories),
    links: structuredClone(imported.links),
  };
}

export function mergeNavigation(current, imported) {
  const content = structuredClone(current);
  const categoryMap = new Map(content.categories.map((category) => [category.name.trim(), category]));
  const categoryIds = new Map();
  imported.categories.forEach((category) => {
    let target = categoryMap.get(category.name.trim());
    if (!target) {
      target = { id: makeId('category'), name: category.name, tabs: [] };
      content.categories.push(target);
      categoryMap.set(target.name.trim(), target);
    }
    categoryIds.set(category.id, target.id);
  });

  const existing = new Set(content.links.map((link) => `${link.categoryId}|${link.tabId || ''}|${normalizedUrlKey(link.url)}`));
  let skipped = 0;
  imported.links.forEach((link) => {
    const categoryId = categoryIds.get(link.categoryId) || content.categories[0]?.id;
    if (!categoryId) return;
    const key = `${categoryId}|${link.tabId || ''}|${normalizedUrlKey(link.url)}`;
    if (existing.has(key)) {
      skipped += 1;
      return;
    }
    existing.add(key);
    content.links.push({ ...structuredClone(link), id: makeId('link'), categoryId });
  });
  return { content, skipped };
}

export function toCardTab(content) {
  const result = { links: [], categories: {}, exportTime: new Date().toISOString() };
  content.categories.forEach((category) => {
    const records = content.links
      .filter((link) => link.categoryId === category.id)
      .map((link) => ({
        name: link.name,
        url: link.url,
        tips: link.description,
        icon: link.icon,
        category: category.name,
        isPrivate: Boolean(link.isPrivate),
      }));
    result.categories[category.name] = records;
    result.links.push(...records.map((record) => ({ ...record })));
  });
  return result;
}
