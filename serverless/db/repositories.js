import { PERMISSIONS, SYSTEM_ROLE_DEFINITIONS } from '../../shared/rbac.js';
import { SCHEMA_SQL } from './schema.js';

function newId(prefix) {
  const unique = globalThis.crypto?.randomUUID?.()
    || Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${unique}`;
}

function nowIso() {
  return new Date().toISOString();
}

export function normalizeUsername(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function isValidUsername(value) {
  return /^[^\s]{3,32}$/.test(normalizeUsername(value));
}

function parseJson(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name || row.username,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRole(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description || '',
    isSystem: Boolean(row.is_system),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPermission(row) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    group: row.group_name,
    description: row.description || '',
  };
}

function mapFavorite(row) {
  return {
    id: row.id,
    linkId: row.link_id,
    userCategoryId: row.user_category_id || null,
    userTagId: row.user_tag_id || null,
    createdAt: row.created_at,
  };
}

function mapUserBookmark(row) {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    description: row.description || '',
    userCategoryId: row.user_category_id || null,
    userTagId: row.user_tag_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSubmission(row) {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username || '',
    displayName: row.display_name || row.username || '',
    name: row.name,
    url: row.url,
    description: row.description || '',
    categoryId: row.category_id || null,
    tabId: row.tab_id || null,
    status: row.status,
    reviewerId: row.reviewer_id || null,
    reviewNote: row.review_note || '',
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at || null,
  };
}

function mapAuditLog(row) {
  return {
    id: row.id,
    actorUserId: row.actor_user_id || null,
    actorUsername: row.actor_username || '',
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id || '',
    detail: parseJson(row.detail, {}),
    ip: row.ip || '',
    createdAt: row.created_at,
  };
}

function mapUserCategory(row) {
  return {
    id: row.id,
    name: row.name,
    sortOrder: Number(row.sort_order || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapUserTag(row) {
  return {
    id: row.id,
    categoryId: row.category_id || null,
    name: row.name,
    sortOrder: Number(row.sort_order || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/* ------------------------------ 用户 ------------------------------ */

export async function countUsers(db) {
  const rows = await db.all('SELECT COUNT(*) AS count FROM users');
  return Number(rows[0]?.count || 0);
}

export async function countUsersWithRoleCode(db, code) {
  const rows = await db.all(
    `SELECT COUNT(DISTINCT ur.user_id) AS count
     FROM user_roles ur JOIN roles r ON r.id = ur.role_id
     WHERE r.code = ?`,
    [code],
  );
  return Number(rows[0]?.count || 0);
}

export async function findUserByUsername(db, username) {
  const rows = await db.all('SELECT * FROM users WHERE username = ?', [normalizeUsername(username)]);
  return rows[0] || null;
}

export async function findUserById(db, id) {
  const rows = await db.all('SELECT * FROM users WHERE id = ?', [id]);
  return rows[0] || null;
}

export async function createUserRecord(db, { username, displayName, passwordRecord, status = 'active' }) {
  const id = newId('user');
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO users
      (id, username, display_name, password_algo, password_salt, password_hash, password_params, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      normalizeUsername(username),
      displayName || username,
      passwordRecord.algo,
      passwordRecord.salt,
      passwordRecord.hash,
      JSON.stringify(passwordRecord.params || {}),
      status,
      timestamp,
      timestamp,
    ],
  );
  return findUserById(db, id);
}

export async function updateUserRecord(db, id, fields) {
  const existing = await findUserById(db, id);
  if (!existing) return null;
  const next = {
    displayName: fields.displayName ?? existing.display_name,
    status: fields.status ?? existing.status,
    passwordAlgo: fields.passwordRecord?.algo ?? existing.password_algo,
    passwordSalt: fields.passwordRecord?.salt ?? existing.password_salt,
    passwordHash: fields.passwordRecord?.hash ?? existing.password_hash,
    passwordParams: fields.passwordRecord
      ? JSON.stringify(fields.passwordRecord.params || {})
      : existing.password_params,
  };
  await db.run(
    `UPDATE users
     SET display_name = ?, status = ?, password_algo = ?, password_salt = ?, password_hash = ?, password_params = ?, updated_at = ?
     WHERE id = ?`,
    [
      next.displayName,
      next.status,
      next.passwordAlgo,
      next.passwordSalt,
      next.passwordHash,
      next.passwordParams,
      nowIso(),
      id,
    ],
  );
  return findUserById(db, id);
}

export async function deleteUserRecord(db, id) {
  await db.run('DELETE FROM users WHERE id = ?', [id]);
}

export async function listUsersWithRoles(db) {
  const users = await db.all('SELECT * FROM users ORDER BY created_at ASC');
  const roleRows = await db.all(
    `SELECT ur.user_id, r.id, r.code, r.name
     FROM user_roles ur JOIN roles r ON r.id = ur.role_id
     ORDER BY r.name ASC`,
  );
  const rolesByUser = new Map();
  for (const row of roleRows) {
    if (!rolesByUser.has(row.user_id)) rolesByUser.set(row.user_id, []);
    rolesByUser.get(row.user_id).push({ id: row.id, code: row.code, name: row.name });
  }
  return users.map((row) => ({
    ...mapUser(row),
    roles: rolesByUser.get(row.id) || [],
  }));
}

export async function getUserRoles(db, userId) {
  const rows = await db.all(
    `SELECT r.* FROM roles r JOIN user_roles ur ON ur.role_id = r.id
     WHERE ur.user_id = ? ORDER BY r.is_system DESC, r.name ASC`,
    [userId],
  );
  return rows.map(mapRole);
}

export async function getUserRoleCodes(db, userId) {
  const rows = await db.all(
    `SELECT r.code FROM roles r JOIN user_roles ur ON ur.role_id = r.id
     WHERE ur.user_id = ? ORDER BY r.code ASC`,
    [userId],
  );
  return rows.map((row) => row.code);
}

export async function getUserPermissions(db, userId) {
  const rows = await db.all(
    `SELECT DISTINCT p.code
     FROM permissions p
     JOIN role_permissions rp ON rp.permission_id = p.id
     JOIN user_roles ur ON ur.role_id = rp.role_id
     WHERE ur.user_id = ?
     ORDER BY p.code ASC`,
    [userId],
  );
  return rows.map((row) => row.code);
}

export async function getRolePermissionsByCode(db, code) {
  const rows = await db.all(
    `SELECT p.code
     FROM permissions p
     JOIN role_permissions rp ON rp.permission_id = p.id
     JOIN roles r ON r.id = rp.role_id
     WHERE r.code = ?
     ORDER BY p.code ASC`,
    [code],
  );
  return rows.map((row) => row.code);
}

export async function setUserRoles(db, userId, roleIds) {
  await db.run('DELETE FROM user_roles WHERE user_id = ?', [userId]);
  for (const roleId of [...new Set(roleIds)]) {
    await db.run('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?) ON CONFLICT DO NOTHING', [userId, roleId]);
  }
}

/* ------------------------------ 会话 ------------------------------ */

export async function createSessionRecord(db, token, userId, expiresAt) {
  await db.run(
    'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    [token, userId, expiresAt, nowIso()],
  );
}

export async function findSessionRecord(db, token) {
  if (!token) return null;
  const rows = await db.all(
    `SELECT s.token, s.user_id, s.expires_at, s.created_at,
            u.username, u.display_name, u.status
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    [token],
  );
  const row = rows[0];
  if (!row) return null;
  if (Number(row.expires_at) < Date.now() || row.status !== 'active') {
    await deleteSessionRecord(db, token);
    return null;
  }
  return {
    token: row.token,
    userId: row.user_id,
    expiresAt: Number(row.expires_at),
    user: mapUser({ ...row, id: row.user_id }),
  };
}

export async function deleteSessionRecord(db, token) {
  if (!token) return;
  await db.run('DELETE FROM sessions WHERE token = ?', [token]);
}

export async function deleteUserSessions(db, userId) {
  await db.run('DELETE FROM sessions WHERE user_id = ?', [userId]);
}

export async function deleteOtherUserSessions(db, userId, keepToken) {
  await db.run('DELETE FROM sessions WHERE user_id = ? AND token <> ?', [userId, keepToken || '']);
}

/* ------------------------------ 角色与权限 ------------------------------ */

export async function listRolesWithDetails(db) {
  const roles = await db.all('SELECT * FROM roles ORDER BY is_system DESC, name ASC');
  const permissionRows = await db.all(
    `SELECT rp.role_id, p.*
     FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
     ORDER BY p.group_name ASC, p.code ASC`,
  );
  const countRows = await db.all(
    'SELECT role_id, COUNT(*) AS count FROM user_roles GROUP BY role_id',
  );
  const permissionsByRole = new Map();
  for (const row of permissionRows) {
    if (!permissionsByRole.has(row.role_id)) permissionsByRole.set(row.role_id, []);
    permissionsByRole.get(row.role_id).push(mapPermission(row));
  }
  const counts = new Map(countRows.map((row) => [row.role_id, Number(row.count || 0)]));
  return roles.map((row) => ({
    ...mapRole(row),
    permissions: permissionsByRole.get(row.id) || [],
    userCount: counts.get(row.id) || 0,
  }));
}

export async function findRoleById(db, id) {
  const rows = await db.all('SELECT * FROM roles WHERE id = ?', [id]);
  return rows[0] || null;
}

export async function findRoleByCode(db, code) {
  const rows = await db.all('SELECT * FROM roles WHERE code = ?', [code]);
  return rows[0] || null;
}

export async function createRoleRecord(db, { code, name, description, permissionIds }) {
  const id = newId('role');
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO roles (id, code, name, description, is_system, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, ?, ?)`,
    [id, code, name, description || '', timestamp, timestamp],
  );
  await replaceRolePermissions(db, id, permissionIds || []);
  return findRoleById(db, id);
}

export async function updateRoleRecord(db, id, { name, description, permissionIds }) {
  const role = await findRoleById(db, id);
  if (!role) return null;
  await db.run(
    'UPDATE roles SET name = ?, description = ?, updated_at = ? WHERE id = ?',
    [name, description || '', nowIso(), id],
  );
  if (Array.isArray(permissionIds)) await replaceRolePermissions(db, id, permissionIds);
  return findRoleById(db, id);
}

export async function deleteRoleRecord(db, id) {
  await db.run('DELETE FROM roles WHERE id = ?', [id]);
}

export async function replaceRolePermissions(db, roleId, permissionIds) {
  await db.run('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
  for (const permissionId of [...new Set(permissionIds)]) {
    await db.run(
      'INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?) ON CONFLICT DO NOTHING',
      [roleId, permissionId],
    );
  }
}

export async function getRolePermissionCodes(db, roleId) {
  const rows = await db.all(
    `SELECT p.code FROM permissions p
     JOIN role_permissions rp ON rp.permission_id = p.id
     WHERE rp.role_id = ? ORDER BY p.code ASC`,
    [roleId],
  );
  return rows.map((row) => row.code);
}

export async function listPermissionRecords(db) {
  const rows = await db.all('SELECT * FROM permissions ORDER BY group_name ASC, code ASC');
  return rows.map(mapPermission);
}

export async function getPermissionIdsByCodes(db, codes) {
  if (!codes.length) return [];
  const placeholders = codes.map(() => '?').join(', ');
  const rows = await db.all(`SELECT id, code FROM permissions WHERE code IN (${placeholders})`, codes);
  return rows.map((row) => row.id);
}

export async function getPermissionCodesByIds(db, ids) {
  if (!ids.length) return [];
  const placeholders = ids.map(() => '?').join(', ');
  const rows = await db.all(`SELECT code FROM permissions WHERE id IN (${placeholders}) ORDER BY code ASC`, ids);
  return rows.map((row) => row.code);
}

export async function countUsersForRole(db, roleId) {
  const rows = await db.all('SELECT COUNT(*) AS count FROM user_roles WHERE role_id = ?', [roleId]);
  return Number(rows[0]?.count || 0);
}

/* ------------------------------ 审计日志 ------------------------------ */

export async function insertAuditLog(db, {
  actorUserId = null,
  actorUsername = '',
  action,
  entityType,
  entityId = '',
  detail = {},
  ip = '',
}) {
  await db.run(
    `INSERT INTO audit_logs
      (id, actor_user_id, actor_username, action, entity_type, entity_id, detail, ip, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newId('audit'),
      actorUserId,
      actorUsername,
      action,
      entityType,
      entityId,
      JSON.stringify(detail || {}),
      ip,
      nowIso(),
    ],
  );
}

export async function listAuditLogs(db, { limit = 100, offset = 0, action = '', entityType = '' } = {}) {
  const where = [];
  const params = [];
  if (action) {
    where.push('action = ?');
    params.push(action);
  }
  if (entityType) {
    where.push('entity_type = ?');
    params.push(entityType);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = await db.all(
    `SELECT * FROM audit_logs ${clause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    [...params, Math.min(Math.max(Number(limit) || 100, 1), 200), Math.max(Number(offset) || 0, 0)],
  );
  return rows.map(mapAuditLog);
}

/* ------------------------------ 个人分类与标签 ------------------------------ */

export async function findUserCategory(db, userId, id) {
  const rows = await db.all('SELECT * FROM user_categories WHERE id = ? AND user_id = ?', [id, userId]);
  return rows[0] || null;
}

export async function findUserTag(db, userId, id) {
  const rows = await db.all('SELECT * FROM user_tags WHERE id = ? AND user_id = ?', [id, userId]);
  return rows[0] || null;
}

export async function listUserCategoriesWithTags(db, userId) {
  const [categories, tags] = await Promise.all([
    db.all('SELECT * FROM user_categories WHERE user_id = ? ORDER BY sort_order ASC, created_at ASC', [userId]),
    db.all('SELECT * FROM user_tags WHERE user_id = ? ORDER BY sort_order ASC, created_at ASC', [userId]),
  ]);
  const tagsByCategory = new Map();
  for (const row of tags) {
    if (!tagsByCategory.has(row.category_id)) tagsByCategory.set(row.category_id, []);
    tagsByCategory.get(row.category_id).push(mapUserTag(row));
  }
  return categories.map((row) => ({
    ...mapUserCategory(row),
    tags: tagsByCategory.get(row.id) || [],
  }));
}

export async function createUserCategoryRecord(db, userId, name) {
  const id = newId('ucat');
  const timestamp = nowIso();
  await db.run(
    'INSERT INTO user_categories (id, user_id, name, sort_order, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)',
    [id, userId, name, timestamp, timestamp],
  );
  return (await db.all('SELECT * FROM user_categories WHERE id = ?', [id]))[0];
}

export async function updateUserCategoryRecord(db, userId, id, name) {
  await db.run(
    'UPDATE user_categories SET name = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    [name, nowIso(), id, userId],
  );
  return findUserCategory(db, userId, id);
}

export async function deleteUserCategoryRecord(db, userId, id) {
  await db.run('DELETE FROM user_categories WHERE id = ? AND user_id = ?', [id, userId]);
}

export async function createUserTagRecord(db, userId, categoryId, name) {
  const id = newId('utag');
  const timestamp = nowIso();
  await db.run(
    'INSERT INTO user_tags (id, user_id, category_id, name, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)',
    [id, userId, categoryId, name, timestamp, timestamp],
  );
  return (await db.all('SELECT * FROM user_tags WHERE id = ?', [id]))[0];
}

export async function updateUserTagRecord(db, userId, id, name) {
  await db.run(
    'UPDATE user_tags SET name = ?, updated_at = ? WHERE id = ? AND user_id = ?',
    [name, nowIso(), id, userId],
  );
  return findUserTag(db, userId, id);
}

export async function deleteUserTagRecord(db, userId, id) {
  await db.run('DELETE FROM user_tags WHERE id = ? AND user_id = ?', [id, userId]);
}

/* ------------------------------ 收藏 ------------------------------ */

export async function listFavoriteRecords(db, userId) {
  const rows = await db.all('SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC', [userId]);
  return rows.map(mapFavorite);
}

export async function upsertFavoriteRecord(db, userId, linkId, userCategoryId = null, userTagId = null) {
  const id = newId('fav');
  await db.run(
    `INSERT INTO favorites (id, user_id, link_id, user_category_id, user_tag_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, link_id) DO UPDATE SET
       user_category_id = excluded.user_category_id,
       user_tag_id = excluded.user_tag_id`,
    [id, userId, linkId, userCategoryId, userTagId, nowIso()],
  );
  const rows = await db.all('SELECT * FROM favorites WHERE user_id = ? AND link_id = ?', [userId, linkId]);
  return rows[0] ? mapFavorite(rows[0]) : null;
}

export async function deleteFavoriteRecord(db, userId, linkId) {
  await db.run('DELETE FROM favorites WHERE user_id = ? AND link_id = ?', [userId, linkId]);
}

/* ------------------------------ 个人自建收藏 ------------------------------ */

export async function findUserBookmark(db, userId, id) {
  const rows = await db.all('SELECT * FROM user_bookmarks WHERE id = ? AND user_id = ?', [id, userId]);
  return rows[0] ? mapUserBookmark(rows[0]) : null;
}

export async function listUserBookmarkRecords(db, userId) {
  const rows = await db.all(
    'SELECT * FROM user_bookmarks WHERE user_id = ? ORDER BY created_at DESC',
    [userId],
  );
  return rows.map(mapUserBookmark);
}

export async function createUserBookmarkRecord(db, userId, {
  name, url, description = '', userCategoryId = null, userTagId = null,
}) {
  const id = newId('ubm');
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO user_bookmarks
      (id, user_id, name, url, description, user_category_id, user_tag_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, name, url, description, userCategoryId, userTagId, timestamp, timestamp],
  );
  return findUserBookmark(db, userId, id);
}

export async function updateUserBookmarkRecord(db, userId, id, {
  name, url, description = '', userCategoryId = null, userTagId = null,
}) {
  await db.run(
    `UPDATE user_bookmarks
      SET name = ?, url = ?, description = ?, user_category_id = ?, user_tag_id = ?, updated_at = ?
      WHERE id = ? AND user_id = ?`,
    [name, url, description, userCategoryId, userTagId, nowIso(), id, userId],
  );
  return findUserBookmark(db, userId, id);
}

export async function deleteUserBookmarkRecord(db, userId, id) {
  await db.run('DELETE FROM user_bookmarks WHERE id = ? AND user_id = ?', [id, userId]);
}

/* ------------------------------ 站点提交 ------------------------------ */

export async function createSubmissionRecord(db, userId, { name, url, description, categoryId, tabId }) {
  const id = newId('sub');
  const timestamp = nowIso();
  await db.run(
    `INSERT INTO submissions
      (id, user_id, name, url, description, category_id, tab_id, status, review_note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', '', ?)`,
    [id, userId, name, url, description || '', categoryId || null, tabId || null, timestamp],
  );
  return findSubmissionById(db, id);
}

export async function findSubmissionById(db, id) {
  const rows = await db.all(
    `SELECT s.*, u.username, u.display_name
     FROM submissions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ?`,
    [id],
  );
  return rows[0] ? mapSubmission(rows[0]) : null;
}

export async function listSubmissionRecords(db, {
  userId = '',
  status = '',
  limit = 100,
  offset = 0,
} = {}) {
  const where = [];
  const params = [];
  if (userId) {
    where.push('s.user_id = ?');
    params.push(userId);
  }
  if (status) {
    where.push('s.status = ?');
    params.push(status);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const rows = await db.all(
    `SELECT s.*, u.username, u.display_name
     FROM submissions s JOIN users u ON u.id = s.user_id
     ${clause}
     ORDER BY s.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, Math.min(Math.max(Number(limit) || 100, 1), 200), Math.max(Number(offset) || 0, 0)],
  );
  return rows.map(mapSubmission);
}

export async function reviewSubmissionRecord(db, id, {
  status,
  reviewerId,
  reviewNote = '',
}) {
  const result = await db.run(
    `UPDATE submissions SET status = ?, reviewer_id = ?, review_note = ?, reviewed_at = ?
     WHERE id = ? AND status = 'pending'`,
    [status, reviewerId, reviewNote, nowIso(), id],
  );
  return result.changes > 0 ? findSubmissionById(db, id) : null;
}

export async function reopenSubmissionRecord(db, id) {
  await db.run(
    `UPDATE submissions
     SET status = 'pending', reviewer_id = NULL, review_note = '', reviewed_at = NULL
     WHERE id = ?`,
    [id],
  );
  return findSubmissionById(db, id);
}

/* ------------------------------ 设置 ------------------------------ */

export async function getSettingRecord(db, key) {
  const rows = await db.all('SELECT value FROM settings WHERE key = ?', [key]);
  return rows.length ? rows[0].value : null;
}

export async function setSettingRecord(db, key, value) {
  await db.run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

/* ------------------------------ 初始化 ------------------------------ */

export async function initializeDatabase(db, {
  adminUsername = 'admin',
  adminPassword = '',
  allowDefaultPassword = false,
  passwordApi,
} = {}) {
  // 先探测是否已初始化，命中即整体短路。
  // Cloudflare D1 在 Worker 内不支持一次执行多语句脚本，只能逐条 prepare().run()；
  // 若每次冷启动都重跑 23 条 CREATE ... IF NOT EXISTS，会产生 23 次 D1 网络往返，
  // 造成首屏明显延迟（Vercel 的 Postgres 一次 query 即可执行整个 schema）。
  // 已初始化时仅需 1 次轻量查询即可跳过，把冷启动成本从几十次往返降到 1 次。
  let alreadyReady = false;
  try {
    const rows = await db.all('SELECT count(*) AS n FROM permissions');
    // 权限数达到代码定义数量即视为已初始化；若将来新增权限定义会因数量不足而重新同步。
    alreadyReady = Number(rows?.[0]?.n || 0) >= PERMISSIONS.length;
  } catch { /* 表不存在或查询失败，按未初始化处理，继续建表 */ }
  if (alreadyReady) return;

  try {
    await db.exec(SCHEMA_SQL);
  } catch (error) {
    console.warn('SCHEMA_SQL 执行失败，表可能已由 CLI 建好，继续初始化:', error?.message || error);
  }

  // 权限目录以代码为唯一键，新增权限会自动补齐，已有权限只更新展示信息。
  for (const permission of PERMISSIONS) {
    const existing = await db.all('SELECT id FROM permissions WHERE code = ?', [permission.code]);
    if (existing.length) {
      await db.run(
        'UPDATE permissions SET name = ?, group_name = ?, description = ? WHERE code = ?',
        [permission.name, permission.group, permission.description, permission.code],
      );
    } else {
      await db.run(
        'INSERT INTO permissions (id, code, name, group_name, description) VALUES (?, ?, ?, ?, ?)',
        [newId('perm'), permission.code, permission.name, permission.group, permission.description],
      );
    }
  }

  // 系统角色只补齐缺失的角色；默认权限只在角色首次创建时写入，避免覆盖管理员后续调整。
  for (const definition of SYSTEM_ROLE_DEFINITIONS) {
    let role = await findRoleByCode(db, definition.code);
    let created = false;
    if (!role) {
      const id = newId('role');
      const timestamp = nowIso();
      await db.run(
        `INSERT INTO roles (id, code, name, description, is_system, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)`,
        [id, definition.code, definition.name, definition.description, timestamp, timestamp],
      );
      role = await findRoleByCode(db, definition.code);
      created = true;
    } else if (!role.is_system) {
      await db.run('UPDATE roles SET is_system = 1 WHERE id = ?', [role.id]);
    }

    // 只在系统角色首次创建时写入默认权限，避免每次启动覆盖管理员后续调整。
    if (created) {
      const permissionIds = await getPermissionIdsByCodes(db, definition.permissions);
      await replaceRolePermissions(db, role.id, permissionIds);
    }
  }

  if (await getSettingRecord(db, 'registration_enabled') === null) {
    await setSettingRecord(db, 'registration_enabled', '1');
  }

  if (await countUsers(db) === 0) {
    const initialPassword = adminPassword || (allowDefaultPassword ? 'admin123' : '');
    if (typeof initialPassword !== 'string' || initialPassword.length < 8 || initialPassword.length > 128) {
      throw new Error('数据库首次初始化需要设置 8–128 位 ADMIN_PASSWORD');
    }
    if (!passwordApi?.hash) throw new Error('缺少密码哈希实现');
    const username = normalizeUsername(adminUsername || 'admin');
    if (!isValidUsername(username)) throw new Error('ADMIN_USERNAME 必须是 3–32 位且不含空白字符');
    // 多实例冷启动可能同时初始化；唯一约束冲突时复用已创建的账号，避免首个请求 500。
    let user = await findUserByUsername(db, username);
    if (!user) {
      const passwordRecord = await passwordApi.hash(initialPassword);
      try {
        user = await createUserRecord(db, {
          username,
          displayName: username,
          passwordRecord,
        });
      } catch (error) {
        user = await findUserByUsername(db, username);
        if (!user) throw error;
      }
    }
    const adminRole = await findRoleByCode(db, 'admin');
    await setUserRoles(db, user.id, [adminRole.id]);
    if (!adminPassword && allowDefaultPassword) {
      console.warn('未设置 ADMIN_PASSWORD，已使用默认管理员密码 admin123，请尽快登录后修改');
    }
  }
}
