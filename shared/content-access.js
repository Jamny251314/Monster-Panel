import { hasPermission } from './rbac.js';

// 分类可见级别：
// public        游客可见
// authenticated 需要 content.view_restricted 权限
// role          在 authenticated 基础上，还必须命中 allowedRoles 中的角色
export const CATEGORY_VISIBILITIES = ['public', 'authenticated', 'role'];

function normalizeCategory(category) {
  const source = category && typeof category === 'object' ? category : {};
  const visibility = CATEGORY_VISIBILITIES.includes(source.visibility) ? source.visibility : 'public';
  const allowedRoles = Array.isArray(source.allowedRoles)
    ? [...new Set(source.allowedRoles
      .filter((role) => typeof role === 'string' && role.trim())
      .map((role) => role.trim()))]
    : [];
  return { ...source, visibility, allowedRoles };
}

// 兼容旧数据：读取时补齐 visibility / allowedRoles，保存前也统一整理。
export function normalizeContent(content) {
  if (!content || typeof content !== 'object') return content;
  return {
    ...content,
    categories: (Array.isArray(content.categories) ? content.categories : []).map(normalizeCategory),
  };
}

export function canViewCategory(category, auth) {
  const normalized = normalizeCategory(category);
  if (normalized.visibility === 'public') return true;
  if (!auth?.user) return false;
  if (!hasPermission(auth, 'content.view_restricted') && !hasPermission(auth, 'content.view_private')) {
    return false;
  }
  if (normalized.visibility === 'authenticated') return true;
  if (normalized.visibility === 'role') {
    const roles = new Set(auth.roles || []);
    return normalized.allowedRoles.some((role) => roles.has(role));
  }
  return false;
}

// 按当前登录上下文过滤公开内容。管理员可额外看到私密书签。
export function toVisibleContent(content, auth) {
  const normalized = normalizeContent(content);
  const canViewPrivate = hasPermission(auth, 'content.view_private');
  const categories = normalized.categories || [];
  const categoryMap = new Map(categories.map((category) => [category.id, category]));

  const links = (normalized.links || [])
    .filter((link) => {
      if (link.isPrivate && !canViewPrivate) return false;
      const category = categoryMap.get(link.categoryId);
      return category ? canViewCategory(category, auth) : false;
    })
    .map((link) => {
      if (canViewPrivate) return link;
      const { isPrivate, ...publicLink } = link;
      return publicLink;
    });

  const visibleCategoryIds = new Set(links.map((link) => link.categoryId));
  const visibleCategories = categories
    .filter((category) => visibleCategoryIds.has(category.id) && canViewCategory(category, auth))
    .map((category) => ({
      ...category,
      tabs: (category.tabs || []).filter((tab) => (
        links.some((link) => link.categoryId === category.id && link.tabId === tab.id)
      )),
    }));

  return { ...normalized, categories: visibleCategories, links };
}
