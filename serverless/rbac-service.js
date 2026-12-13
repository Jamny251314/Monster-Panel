import { hasPermission } from '../shared/rbac.js';
import { withContentLock } from './content-lock.js';
import { SESSION_AGE_SECONDS, HttpError, clientKey, cookieToken, randomHex } from './http.js';
import { password as passwordApi } from './password.js';
import {
  countUsersForRole,
  countUsersWithRoleCode,
  createSessionRecord,
  createSubmissionRecord,
  createUserRecord,
  deleteOtherUserSessions,
  deleteSessionRecord,
  deleteUserRecord,
  deleteUserSessions,
  findRoleById,
  findRoleByCode,
  findSessionRecord,
  findSubmissionById,
  findUserById,
  findUserByUsername,
  getRolePermissionCodes,
  getRolePermissionsByCode,
  getSettingRecord,
  getUserPermissions,
  getUserRoleCodes,
  getUserRoles,
  getPermissionCodesByIds,
  getPermissionIdsByCodes,
  initializeDatabase,
  insertAuditLog,
  isValidUsername,
  listAuditLogs,
  listSubmissionRecords,
  listUserCategoriesWithTags,
  listUsersWithRoles,
  normalizeUsername,
  reopenSubmissionRecord,
  replaceRolePermissions,
  reviewSubmissionRecord,
  setSettingRecord,
  setUserRoles,
  updateRoleRecord,
  updateUserRecord,
  createRoleRecord,
  deleteRoleRecord,
  findUserCategory,
  findUserTag,
  createUserCategoryRecord,
  updateUserCategoryRecord,
  deleteUserCategoryRecord,
  createUserTagRecord,
  updateUserTagRecord,
  deleteUserTagRecord,
  listFavoriteRecords,
  upsertFavoriteRecord,
  deleteFavoriteRecord,
  findUserBookmark,
  listUserBookmarkRecords,
  createUserBookmarkRecord,
  updateUserBookmarkRecord,
  deleteUserBookmarkRecord,
  listRolesWithDetails,
  listPermissionRecords,
} from './db/repositories.js';

const initialization = new WeakMap();

function databaseKey(db) {
  return db.raw || db;
}

// 三种部署共用同一套初始化流程：建表、同步权限目录、创建系统角色与首个管理员。
export async function ensureDatabase(platform) {
  const db = await platform.getDatabase();
  const key = databaseKey(db);
  if (!initialization.has(key)) {
    const task = initializeDatabase(db, {
      adminUsername: platform.env?.ADMIN_USERNAME || 'admin',
      adminPassword: platform.env?.ADMIN_PASSWORD || '',
      allowDefaultPassword: Boolean(platform.allowDefaultAdminPassword),
      passwordApi,
    }).then(() => db);
    initialization.set(key, task);
    task.catch(() => initialization.delete(key));
  }
  return initialization.get(key);
}

export function requestIp(request) {
  try {
    return clientKey(request);
  } catch {
    return '';
  }
}

export function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    displayName: user.display_name || user.displayName || user.username,
    status: user.status,
    createdAt: user.created_at || user.createdAt || null,
  };
}

async function guestPermissions(db) {
  return getRolePermissionsByCode(db, 'guest');
}

// 统一的登录态解析：后端所有权限判断都基于这个上下文，业务代码不再读取账号角色。
export async function resolveAuth(request, db) {
  const token = cookieToken(request);
  const permissions = await guestPermissions(db);
  const guest = {
    db,
    authenticated: false,
    token: '',
    user: null,
    roles: ['guest'],
    permissions,
  };
  if (!token) return guest;
  const session = await findSessionRecord(db, token);
  if (!session) return guest;
  const [roles, userPermissions] = await Promise.all([
    getUserRoleCodes(db, session.userId),
    getUserPermissions(db, session.userId),
  ]);
  return {
    db,
    authenticated: true,
    token,
    session,
    user: publicUser(session.user),
    roles,
    permissions: userPermissions,
  };
}

// 后端权限拦截器：路由只声明所需权限编码，是否放行统一在这里处理。
export function requirePermission(auth, code) {
  if (!hasPermission(auth, code)) {
    throw new HttpError(auth.authenticated ? 403 : 401, auth.authenticated ? '没有执行该操作的权限' : '请先登录');
  }
  return auth;
}

export function requireAnyPermission(auth, codes) {
  if (!codes.some((code) => hasPermission(auth, code))) {
    throw new HttpError(auth.authenticated ? 403 : 401, auth.authenticated ? '没有执行该操作的权限' : '请先登录');
  }
  return auth;
}

export function requireAuth(auth) {
  if (!auth.authenticated) throw new HttpError(401, '请先登录');
  return auth;
}

export async function registrationEnabled(db) {
  return (await getSettingRecord(db, 'registration_enabled')) !== '0';
}

export async function authPayload(db, auth) {
  return {
    authenticated: auth.authenticated,
    user: auth.user,
    roles: auth.roles,
    permissions: auth.permissions,
    registrationEnabled: await registrationEnabled(db),
  };
}

async function issueSession(db, userId) {
  const token = randomHex(32);
  await createSessionRecord(db, token, userId, Date.now() + SESSION_AGE_SECONDS * 1000);
  return token;
}

export async function recordAudit(db, auth, request, {
  action,
  entityType,
  entityId = '',
  detail = {},
}) {
  await insertAuditLog(db, {
    actorUserId: auth?.user?.id || null,
    actorUsername: auth?.user?.username || '',
    action,
    entityType,
    entityId,
    detail,
    ip: requestIp(request),
  });
}

export async function login(platform, db, request, { username, password }) {
  const key = clientKey(request);
  if (!await platform.loginAllowed(key)) throw new HttpError(429, '尝试次数较多，请稍后再试');
  const record = await findUserByUsername(db, username);
  const valid = record
    && record.status === 'active'
    && await passwordApi.verify(password, {
      salt: record.password_salt,
      hash: record.password_hash,
      params: record.password_params,
    });
  if (!valid) {
    await platform.loginFailed(key);
    throw new HttpError(401, '账号或密码不正确');
  }
  await platform.loginSucceeded(key);
  const token = await issueSession(db, record.id);
  return { token, user: publicUser(record) };
}

export async function register(db, request, { username, password, displayName }) {
  if (!await registrationEnabled(db)) throw new HttpError(403, '当前未开放注册');
  if (!isValidUsername(username)) throw new HttpError(400, '用户名需为 3–32 位且不含空白字符');
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new HttpError(400, '密码需为 8–128 个字符');
  }
  const normalized = normalizeUsername(username);
  if (await findUserByUsername(db, normalized)) throw new HttpError(409, '该用户名已被占用');
  const passwordRecord = await passwordApi.hash(password);
  const created = await createUserRecord(db, {
    username: normalized,
    displayName: typeof displayName === 'string' && displayName.trim() ? displayName.trim().slice(0, 40) : normalized,
    passwordRecord,
  });
  const userRole = await findRoleByCode(db, 'user');
  await setUserRoles(db, created.id, userRole ? [userRole.id] : []);
  const token = await issueSession(db, created.id);
  const auth = await resolveAuthForUser(db, created.id, token);
  await recordAudit(db, auth, request, {
    action: 'user.register',
    entityType: 'user',
    entityId: created.id,
    detail: { username: created.username },
  });
  return { token, auth };
}

export async function logout(db, token) {
  if (token) await deleteSessionRecord(db, token);
}

export async function resolveAuthForUser(db, userId, token) {
  const [roles, permissions, row] = await Promise.all([
    getUserRoleCodes(db, userId),
    getUserPermissions(db, userId),
    findUserById(db, userId),
  ]);
  return {
    db,
    authenticated: true,
    token,
    user: publicUser(row),
    roles,
    permissions,
  };
}

export async function changeOwnPassword(db, auth, request, { currentPassword, nextPassword }) {
  const record = await findUserById(db, auth.user.id);
  if (!record) throw new HttpError(401, '请先登录');
  const valid = await passwordApi.verify(currentPassword, {
    salt: record.password_salt,
    hash: record.password_hash,
    params: record.password_params,
  });
  if (!valid) throw new HttpError(400, '当前密码不正确');
  if (typeof nextPassword !== 'string' || nextPassword.length < 8 || nextPassword.length > 128) {
    throw new HttpError(400, '新密码需为 8–128 个字符');
  }
  await updateUserRecord(db, record.id, { passwordRecord: await passwordApi.hash(nextPassword) });
  await deleteOtherUserSessions(db, record.id, auth.token);
  await recordAudit(db, auth, request, {
    action: 'user.password_change',
    entityType: 'user',
    entityId: record.id,
    detail: {},
  });
  return true;
}

/* ------------------------------ 用户管理 ------------------------------ */

export async function adminCreateUser(db, auth, request, { username, password, displayName, roleIds }) {
  if (!isValidUsername(username)) throw new HttpError(400, '用户名需为 3–32 位且不含空白字符');
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new HttpError(400, '密码需为 8–128 个字符');
  }
  const normalized = normalizeUsername(username);
  if (await findUserByUsername(db, normalized)) throw new HttpError(409, '该用户名已被占用');
  const created = await createUserRecord(db, {
    username: normalized,
    displayName: displayName?.trim() || normalized,
    passwordRecord: await passwordApi.hash(password),
  });
  await applyUserRoles(db, created.id, roleIds, { fallbackRoleCode: 'user' });
  await recordAudit(db, auth, request, {
    action: 'user.create',
    entityType: 'user',
    entityId: created.id,
    detail: { username: created.username, roles: await getUserRoleCodes(db, created.id) },
  });
  return publicUser(created);
}

async function applyUserRoles(db, userId, roleIds, { fallbackRoleCode } = {}) {
  const ids = Array.isArray(roleIds) ? roleIds.filter((id) => typeof id === 'string') : [];
  if (ids.length) {
    for (const id of ids) {
      if (!await findRoleById(db, id)) throw new HttpError(400, '包含不存在的角色');
    }
    await setUserRoles(db, userId, ids);
    return;
  }
  const fallback = fallbackRoleCode ? await findRoleByCode(db, fallbackRoleCode) : null;
  await setUserRoles(db, userId, fallback ? [fallback.id] : []);
}

async function assertNotLastAdmin(db, userId, nextRoleIds) {
  const targetRoles = await getUserRoleCodes(db, userId);
  if (!targetRoles.includes('admin')) return;
  if (Array.isArray(nextRoleIds)) {
    const adminRole = await findRoleByCode(db, 'admin');
    if (adminRole && nextRoleIds.includes(adminRole.id)) return;
  }
  if (await countUsersWithRoleCode(db, 'admin') <= 1) {
    throw new HttpError(400, '至少需要保留一名管理员');
  }
}

export async function adminUpdateUser(db, auth, request, userId, { displayName, status, password, roleIds }) {
  const target = await findUserById(db, userId);
  if (!target) throw new HttpError(404, '用户不存在');
  if (status && !['active', 'disabled'].includes(status)) throw new HttpError(400, '用户状态无效');
  if (target.id === auth.user.id && status === 'disabled') throw new HttpError(400, '不能停用当前登录账号');
  if (status === 'disabled' || Array.isArray(roleIds)) await assertNotLastAdmin(db, userId, roleIds);

  const fields = {};
  if (typeof displayName === 'string') fields.displayName = displayName.trim().slice(0, 40) || target.username;
  if (status) fields.status = status;
  if (typeof password === 'string' && password) {
    if (password.length < 8 || password.length > 128) throw new HttpError(400, '密码需为 8–128 个字符');
    fields.passwordRecord = await passwordApi.hash(password);
  }
  if (Object.keys(fields).length) await updateUserRecord(db, userId, fields);
  if (Array.isArray(roleIds)) await applyUserRoles(db, userId, roleIds, { fallbackRoleCode: 'user' });
  if (fields.passwordRecord) {
    // 管理员重置自己的密码时保留当前会话，与自助改密行为保持一致。
    if (target.id === auth.user.id) await deleteOtherUserSessions(db, userId, auth.token);
    else await deleteUserSessions(db, userId);
  } else if (status === 'disabled') {
    await deleteUserSessions(db, userId);
  }
  if (status === 'disabled' && target.id !== auth.user.id) {
    await recordAudit(db, auth, request, {
      action: 'user.disable',
      entityType: 'user',
      entityId: userId,
      detail: { username: target.username },
    });
  } else {
    await recordAudit(db, auth, request, {
      action: 'user.update',
      entityType: 'user',
      entityId: userId,
      detail: {
        username: target.username,
        displayName: fields.displayName,
        status: fields.status,
        passwordReset: Boolean(fields.passwordRecord),
        roles: Array.isArray(roleIds) ? await getUserRoleCodes(db, userId) : undefined,
      },
    });
  }
  const updated = await findUserById(db, userId);
  return { ...publicUser(updated), roles: await getUserRoles(db, userId) };
}

export async function adminDeleteUser(db, auth, request, userId) {
  if (userId === auth.user.id) throw new HttpError(400, '不能删除当前登录账号');
  const target = await findUserById(db, userId);
  if (!target) throw new HttpError(404, '用户不存在');
  await assertNotLastAdmin(db, userId);
  await deleteUserRecord(db, userId);
  await recordAudit(db, auth, request, {
    action: 'user.delete',
    entityType: 'user',
    entityId: userId,
    detail: { username: target.username },
  });
  return true;
}

export async function listUsers(db) {
  return listUsersWithRoles(db);
}

export async function listRoles(db) {
  return listRolesWithDetails(db);
}

export async function listRoleOptions(db) {
  const roles = await listRolesWithDetails(db);
  return roles.map((role) => ({ id: role.id, code: role.code, name: role.name, isSystem: role.isSystem }));
}

/* ------------------------------ 角色与权限管理 ------------------------------ */

export async function adminCreateRole(db, auth, request, { code, name, description, permissionIds }) {
  const normalizedCode = typeof code === 'string' ? code.trim().toLowerCase() : '';
  if (!/^[a-z][a-z0-9_-]{1,31}$/.test(normalizedCode)) {
    throw new HttpError(400, '角色编码需为 2–32 位小写字母、数字、下划线或短横线');
  }
  if (!name?.trim()) throw new HttpError(400, '请填写角色名称');
  if (await findRoleByCode(db, normalizedCode)) throw new HttpError(409, '角色编码已存在');
  const ids = await validatePermissionIds(db, permissionIds);
  const created = await createRoleRecord(db, {
    code: normalizedCode,
    name: name.trim(),
    description: description?.trim() || '',
    permissionIds: ids,
  });
  await recordAudit(db, auth, request, {
    action: 'role.create',
    entityType: 'role',
    entityId: created.id,
    detail: { code: created.code, name: created.name, permissions: await getRolePermissionCodes(db, created.id) },
  });
  return created;
}

async function validatePermissionIds(db, permissionIds) {
  const ids = Array.isArray(permissionIds) ? [...new Set(permissionIds.filter((id) => typeof id === 'string'))] : [];
  if (!ids.length) return [];
  const codes = await getPermissionCodesByIds(db, ids);
  if (codes.length !== ids.length) throw new HttpError(400, '包含不存在的权限');
  return ids;
}

export async function adminUpdateRole(db, auth, request, roleId, { name, description, permissionIds }) {
  const role = await findRoleById(db, roleId);
  if (!role) throw new HttpError(404, '角色不存在');
  if (!name?.trim()) throw new HttpError(400, '请填写角色名称');
  const ids = permissionIds === undefined ? undefined : await validatePermissionIds(db, permissionIds);
  const before = await getRolePermissionCodes(db, roleId);
  await updateRoleRecord(db, roleId, {
    name: name.trim(),
    description: description?.trim() || '',
    permissionIds: ids,
  });
  const after = await getRolePermissionCodes(db, roleId);
  await recordAudit(db, auth, request, {
    action: 'role.update',
    entityType: 'role',
    entityId: roleId,
    detail: { code: role.code, name: name.trim(), permissionsBefore: before, permissionsAfter: after },
  });
  return findRoleById(db, roleId);
}

export async function adminDeleteRole(db, auth, request, roleId) {
  const role = await findRoleById(db, roleId);
  if (!role) throw new HttpError(404, '角色不存在');
  if (role.is_system) throw new HttpError(400, '系统角色不能删除');
  if (await countUsersForRole(db, roleId) > 0) throw new HttpError(400, '仍有用户使用该角色，请先调整用户角色');
  const permissions = await getRolePermissionCodes(db, roleId);
  await deleteRoleRecord(db, roleId);
  await recordAudit(db, auth, request, {
    action: 'role.delete',
    entityType: 'role',
    entityId: roleId,
    detail: { code: role.code, name: role.name, permissions },
  });
  return true;
}

export async function listAudit(db, query) {
  return listAuditLogs(db, query);
}

export async function listPermissions(db) {
  return listPermissionRecords(db);
}

/* ------------------------------ 站点设置 ------------------------------ */

export async function getSettings(db) {
  return {
    registrationEnabled: await registrationEnabled(db),
  };
}

export async function updateSettings(db, auth, request, { registrationEnabled: enabled }) {
  if (typeof enabled !== 'boolean') throw new HttpError(400, '设置值无效');
  await setSettingRecord(db, 'registration_enabled', enabled ? '1' : '0');
  await recordAudit(db, auth, request, {
    action: 'settings.update',
    entityType: 'settings',
    entityId: 'registration_enabled',
    detail: { registrationEnabled: enabled },
  });
  return getSettings(db);
}

/* ------------------------------ 个人空间 ------------------------------ */

export async function getPersonalSpace(db, auth) {
  // 按权限返回各自负责的数据，避免仅有单一权限时读到另一部分个人数据。
  const canManageSpace = auth.permissions.includes('space.manage');
  const canManageFavorites = auth.permissions.includes('favorites.manage');
  const categories = canManageSpace ? await listUserCategoriesWithTags(db, auth.user.id) : [];
  const favorites = canManageFavorites ? await listFavoriteRecords(db, auth.user.id) : [];
  const bookmarks = canManageFavorites ? await listUserBookmarkRecords(db, auth.user.id) : [];
  return { categories, favorites, bookmarks };
}

function requireName(value, label = '名称') {
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, `请填写${label}`);
  return value.trim().slice(0, 40);
}

export async function createPersonalCategory(db, auth, request, { name }) {
  const created = await createUserCategoryRecord(db, auth.user.id, requireName(name));
  return created;
}

export async function updatePersonalCategory(db, auth, request, categoryId, { name }) {
  const category = await findUserCategory(db, auth.user.id, categoryId);
  if (!category) throw new HttpError(404, '个人分类不存在');
  return updateUserCategoryRecord(db, auth.user.id, categoryId, requireName(name));
}

export async function deletePersonalCategory(db, auth, categoryId) {
  const category = await findUserCategory(db, auth.user.id, categoryId);
  if (!category) throw new HttpError(404, '个人分类不存在');
  await deleteUserCategoryRecord(db, auth.user.id, categoryId);
  return true;
}

export async function createPersonalTag(db, auth, { categoryId, name }) {
  if (categoryId && !await findUserCategory(db, auth.user.id, categoryId)) {
    throw new HttpError(404, '个人分类不存在');
  }
  return createUserTagRecord(db, auth.user.id, categoryId || null, requireName(name, '标签名称'));
}

export async function updatePersonalTag(db, auth, tagId, { name }) {
  const tag = await findUserTag(db, auth.user.id, tagId);
  if (!tag) throw new HttpError(404, '个人标签不存在');
  return updateUserTagRecord(db, auth.user.id, tagId, requireName(name, '标签名称'));
}

export async function deletePersonalTag(db, auth, tagId) {
  const tag = await findUserTag(db, auth.user.id, tagId);
  if (!tag) throw new HttpError(404, '个人标签不存在');
  await deleteUserTagRecord(db, auth.user.id, tagId);
  return true;
}

export async function saveFavorite(db, auth, { linkId, userCategoryId, userTagId }) {
  if (typeof linkId !== 'string' || !linkId) throw new HttpError(400, '缺少站点标识');
  // 与自建收藏使用同一套层级校验，避免出现标签不属于所选一级标题的数据。
  await assertBookmarkRelations(db, auth, { userCategoryId, userTagId });
  return upsertFavoriteRecord(db, auth.user.id, linkId, userCategoryId || null, userTagId || null);
}

export async function removeFavorite(db, auth, linkId) {
  await deleteFavoriteRecord(db, auth.user.id, linkId);
  return true;
}

function parseBookmarkUrl(value) {
  if (typeof value !== 'string' || !value.trim()) throw new HttpError(400, '请填写收藏网址');
  let parsed;
  try {
    parsed = new URL(value.trim());
  } catch {
    throw new HttpError(400, '请填写有效的网址');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new HttpError(400, '网址必须以 http:// 或 https:// 开头');
  return parsed.toString();
}

function bookmarkInput(input = {}) {
  if (!input || typeof input !== 'object') throw new HttpError(400, '请求内容无效');
  return {
    name: requireName(input.name, '收藏名称'),
    url: parseBookmarkUrl(input.url),
    description: typeof input.description === 'string' ? input.description.trim().slice(0, 200) : '',
    userCategoryId: typeof input.userCategoryId === 'string' && input.userCategoryId ? input.userCategoryId : null,
    userTagId: typeof input.userTagId === 'string' && input.userTagId ? input.userTagId : null,
  };
}

async function assertBookmarkRelations(db, auth, { userCategoryId, userTagId }) {
  if (userCategoryId && !await findUserCategory(db, auth.user.id, userCategoryId)) {
    throw new HttpError(404, '个人分类不存在');
  }
  if (userTagId) {
    const tag = await findUserTag(db, auth.user.id, userTagId);
    if (!tag) throw new HttpError(404, '个人标签不存在');
    if (userCategoryId && tag.category_id && tag.category_id !== userCategoryId) {
      throw new HttpError(400, '个人标签不属于所选分类');
    }
  }
}

export async function createPersonalBookmark(db, auth, input) {
  const fields = bookmarkInput(input);
  await assertBookmarkRelations(db, auth, fields);
  return createUserBookmarkRecord(db, auth.user.id, fields);
}

export async function updatePersonalBookmark(db, auth, bookmarkId, input) {
  const bookmark = await findUserBookmark(db, auth.user.id, bookmarkId);
  if (!bookmark) throw new HttpError(404, '收藏不存在');
  const fields = bookmarkInput(input);
  await assertBookmarkRelations(db, auth, fields);
  return updateUserBookmarkRecord(db, auth.user.id, bookmarkId, fields);
}

export async function deletePersonalBookmark(db, auth, bookmarkId) {
  const bookmark = await findUserBookmark(db, auth.user.id, bookmarkId);
  if (!bookmark) throw new HttpError(404, '收藏不存在');
  await deleteUserBookmarkRecord(db, auth.user.id, bookmarkId);
  return true;
}

/* ------------------------------ 站点提交 ------------------------------ */

export async function createSubmission(db, auth, request, { name, url, description, categoryId, tabId }) {
  if (!name?.trim()) throw new HttpError(400, '请填写站点名称');
  let parsed;
  try {
    parsed = new URL(String(url || '').trim());
  } catch {
    throw new HttpError(400, '请填写有效的网址');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new HttpError(400, '网址必须以 http:// 或 https:// 开头');
  const created = await createSubmissionRecord(db, auth.user.id, {
    name: name.trim().slice(0, 80),
    url: parsed.toString(),
    description: description?.trim().slice(0, 200) || '',
    categoryId: typeof categoryId === 'string' ? categoryId : null,
    tabId: typeof tabId === 'string' ? tabId : null,
  });
  await recordAudit(db, auth, request, {
    action: 'submission.create',
    entityType: 'submission',
    entityId: created.id,
    detail: { name: created.name, url: created.url },
  });
  return created;
}

export async function listOwnSubmissions(db, auth) {
  return listSubmissionRecords(db, { userId: auth.user.id });
}

export async function listAllSubmissions(db, { status, limit, offset } = {}) {
  return listSubmissionRecords(db, { status, limit, offset });
}

export async function reviewSubmission(platform, db, auth, request, submissionId, { status, reviewNote }) {
  if (!['approved', 'rejected'].includes(status)) throw new HttpError(400, '审核结果无效');
  return withContentLock(platform, async () => {
    const submission = await findSubmissionById(db, submissionId);
    if (!submission) throw new HttpError(404, '提交记录不存在');
    if (submission.status !== 'pending') throw new HttpError(409, '该提交已经处理过');

    const review = {
      status,
      reviewerId: auth.user.id,
      reviewNote: reviewNote?.trim().slice(0, 200) || '',
    };

    if (status === 'approved') {
      const content = await platform.getContent();
      const category = content.categories.find((item) => item.id === submission.categoryId);
      if (!category) throw new HttpError(400, '提交的目标分类不存在，请先选择其他分类或拒绝该提交');
      const tabExists = !submission.tabId || (category.tabs || []).some((tab) => tab.id === submission.tabId);
      const link = {
        id: `link-${crypto.randomUUID()}`,
        categoryId: category.id,
        tabId: tabExists ? submission.tabId : null,
        name: submission.name,
        url: submission.url,
        description: submission.description,
        icon: '',
        isPrivate: false,
      };
      // 先原子占用待审核记录，防止并发审核重复写入内容。
      if (!await reviewSubmissionRecord(db, submissionId, review)) {
        throw new HttpError(409, '该提交已经处理过');
      }
      try {
        content.links.push(link);
        content.revision = Number(content.revision || 0) + 1;
        await platform.saveContent(content);
      } catch (error) {
        // 内容写入失败时恢复为待审核，避免提交卡在已通过但没有链接的状态。
        await reopenSubmissionRecord(db, submissionId).catch(() => {});
        throw error;
      }
    } else if (!await reviewSubmissionRecord(db, submissionId, review)) {
      throw new HttpError(409, '该提交已经处理过');
    }

    await recordAudit(db, auth, request, {
      action: status === 'approved' ? 'submission.approve' : 'submission.reject',
      entityType: 'submission',
      entityId: submissionId,
      detail: { name: submission.name, url: submission.url, reviewNote: reviewNote || '' },
    });
    return findSubmissionById(db, submissionId);
  });
}

export { normalizeUsername, getUserRoleCodes, getUserPermissions };
