import { validateContent } from '../shared/default-content.js';
import { toVisibleContent } from '../shared/content-access.js';
import { getImageExtension } from '../shared/image-signature.js';
import { classifyLink } from '../shared/ai-classify.js';
import { withContentLock } from './content-lock.js';
import {
  HttpError, clearSessionCookie, json, readJson, requestPath, sessionCookie,
} from './http.js';
import {
  adminCreateRole,
  adminCreateUser,
  adminDeleteRole,
  adminDeleteUser,
  adminUpdateRole,
  adminUpdateUser,
  authPayload,
  changeOwnPassword,
  createPersonalBookmark,
  createPersonalCategory,
  createPersonalTag,
  createSubmission,
  deletePersonalBookmark,
  deletePersonalCategory,
  deletePersonalTag,
  ensureDatabase,
  getPersonalSpace,
  getSettings,
  listAllSubmissions,
  listAudit,
  listOwnSubmissions,
  listPermissions,
  listRoleOptions,
  listRoles,
  listUsers,
  login,
  logout,
  register,
  removeFavorite,
  requireAnyPermission,
  requirePermission,
  resolveAuth,
  resolveAuthForUser,
  reviewSubmission,
  saveFavorite,
  updatePersonalBookmark,
  updatePersonalCategory,
  updatePersonalTag,
  updateSettings,
} from './rbac-service.js';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function methodIs(request, method) {
  return request.method.toUpperCase() === method;
}

function matchRoute(pattern, path) {
  const patternParts = pattern.split('/').filter(Boolean);
  const pathParts = path.split('/').filter(Boolean);
  if (patternParts.length !== pathParts.length) return null;
  const params = {};
  for (let index = 0; index < patternParts.length; index += 1) {
    const expected = patternParts[index];
    const actual = pathParts[index];
    if (expected.startsWith(':')) params[expected.slice(1)] = decodeURIComponent(actual);
    else if (expected !== actual) return null;
  }
  return params;
}

async function withCookie(payload, token, request) {
  return json(payload, 200, { 'Set-Cookie': sessionCookie(token, request) });
}

function contentFor(auth, content) {
  return toVisibleContent(content, auth);
}

const routes = [
  // 认证与登录态
  {
    path: '/api/health',
    method: 'GET',
    handler: async () => json({ ok: true }),
  },
  {
    path: '/api/session',
    method: 'GET',
    handler: async ({ db, auth }) => json(await authPayload(db, auth)),
  },
  {
    path: '/api/login',
    method: 'POST',
    handler: async ({ platform, db, request }) => {
      const body = await readJson(request);
      const result = await login(platform, db, request, body);
      const auth = await resolveAuthForUser(db, result.user.id, result.token);
      return withCookie(await authPayload(db, auth), result.token, request);
    },
  },
  {
    path: '/api/register',
    method: 'POST',
    handler: async ({ db, request }) => {
      const body = await readJson(request);
      const result = await register(db, request, body);
      return withCookie(await authPayload(db, result.auth), result.token, request);
    },
  },
  {
    path: '/api/logout',
    method: 'POST',
    handler: async ({ db, auth, request }) => {
      await logout(db, auth.token);
      return json({ success: true }, 200, { 'Set-Cookie': clearSessionCookie(request) });
    },
  },

  // 公开内容：游客与登录用户共用，按分类可见级别与私密标记过滤
  {
    path: '/api/content',
    method: 'GET',
    permission: 'content.view',
    handler: async ({ platform, auth }) => json(contentFor(auth, await platform.getContent())),
  },

  // 个人空间
  {
    path: '/api/me/space',
    method: 'GET',
    permissions: ['space.manage', 'favorites.manage'],
    handler: async ({ db, auth }) => json(await getPersonalSpace(db, auth)),
  },
  {
    path: '/api/me/categories',
    method: 'POST',
    permission: 'space.manage',
    handler: async ({ db, auth, request }) => json(await createPersonalCategory(db, auth, request, await readJson(request)), 201),
  },
  {
    path: '/api/me/categories/:id',
    method: 'PUT',
    permission: 'space.manage',
    handler: async ({ db, auth, request, params }) => json(await updatePersonalCategory(db, auth, request, params.id, await readJson(request))),
  },
  {
    path: '/api/me/categories/:id',
    method: 'DELETE',
    permission: 'space.manage',
    handler: async ({ db, auth, params }) => json({ success: await deletePersonalCategory(db, auth, params.id) }),
  },
  {
    path: '/api/me/tags',
    method: 'POST',
    permission: 'space.manage',
    handler: async ({ db, auth, request }) => json(await createPersonalTag(db, auth, await readJson(request)), 201),
  },
  {
    path: '/api/me/tags/:id',
    method: 'PUT',
    permission: 'space.manage',
    handler: async ({ db, auth, request, params }) => json(await updatePersonalTag(db, auth, params.id, await readJson(request))),
  },
  {
    path: '/api/me/tags/:id',
    method: 'DELETE',
    permission: 'space.manage',
    handler: async ({ db, auth, params }) => json({ success: await deletePersonalTag(db, auth, params.id) }),
  },
  {
    path: '/api/me/favorites',
    method: 'POST',
    permission: 'favorites.manage',
    handler: async ({ db, auth, request }) => json(await saveFavorite(db, auth, await readJson(request)), 201),
  },
  {
    path: '/api/me/favorites/:linkId',
    method: 'DELETE',
    permission: 'favorites.manage',
    handler: async ({ db, auth, params }) => json({ success: await removeFavorite(db, auth, params.linkId) }),
  },
  {
    path: '/api/me/bookmarks',
    method: 'POST',
    permission: 'favorites.manage',
    handler: async ({ db, auth, request }) => json(await createPersonalBookmark(db, auth, await readJson(request)), 201),
  },
  {
    path: '/api/me/bookmarks/:id',
    method: 'PUT',
    permission: 'favorites.manage',
    handler: async ({ db, auth, request, params }) => json(await updatePersonalBookmark(db, auth, params.id, await readJson(request))),
  },
  {
    path: '/api/me/bookmarks/:id',
    method: 'DELETE',
    permission: 'favorites.manage',
    handler: async ({ db, auth, params }) => json({ success: await deletePersonalBookmark(db, auth, params.id) }),
  },
  {
    path: '/api/me/password',
    method: 'PUT',
    permission: 'password.change_self',
    handler: async ({ db, auth, request }) => {
      await changeOwnPassword(db, auth, request, await readJson(request));
      return json({ success: true });
    },
  },
  // 兼容旧前端路径
  {
    path: '/api/admin/password',
    method: 'PUT',
    permission: 'password.change_self',
    handler: async ({ db, auth, request }) => {
      await changeOwnPassword(db, auth, request, await readJson(request));
      return json({ success: true });
    },
  },

  // 站点提交
  {
    path: '/api/me/submissions',
    method: 'GET',
    permission: 'submissions.create',
    handler: async ({ db, auth }) => json(await listOwnSubmissions(db, auth)),
  },
  {
    path: '/api/me/submissions',
    method: 'POST',
    permission: 'submissions.create',
    handler: async ({ db, auth, request }) => json(await createSubmission(db, auth, request, await readJson(request)), 201),
  },
  {
    path: '/api/admin/submissions',
    method: 'GET',
    permission: 'submissions.review',
    handler: async ({ db, request }) => {
      const url = new URL(request.url);
      return json(await listAllSubmissions(db, {
        status: url.searchParams.get('status') || '',
        limit: url.searchParams.get('limit') || undefined,
        offset: url.searchParams.get('offset') || undefined,
      }));
    },
  },
  {
    path: '/api/admin/submissions/:id/review',
    method: 'POST',
    permission: 'submissions.review',
    handler: async ({ platform, db, auth, request, params }) => json(await reviewSubmission(
      platform, db, auth, request, params.id, await readJson(request),
    )),
  },

  // 内容管理
  {
    path: '/api/admin/content',
    method: 'GET',
    permissions: ['content.edit', 'content.publish'],
    handler: async ({ platform }) => json(await platform.getContent()),
  },
  {
    path: '/api/admin/content',
    method: 'PUT',
    permission: 'content.publish',
    handler: async ({ platform, request }) => {
      const body = await readJson(request);
      return withContentLock(platform, async () => {
        const current = await platform.getContent();
        if (body?.revision !== current.revision) throw new HttpError(409, '内容已在另一个窗口更新，请保留当前草稿并刷新后再核对保存');
        const errors = validateContent(body);
        if (errors.length) throw new HttpError(400, errors.slice(0, 8).join('；'));
        const saved = await platform.saveContent({ ...body, revision: current.revision + 1 });
        return json(saved);
      });
    },
  },
  {
    path: '/api/admin/upload',
    method: 'POST',
    permission: 'uploads.manage',
    handler: async ({ platform, request }) => {
      const declared = Number(request.headers.get('content-length') || 0);
      if (declared > MAX_IMAGE_SIZE) throw new HttpError(413, '图片不能超过 5 MB');
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (bytes.byteLength > MAX_IMAGE_SIZE) throw new HttpError(413, '图片不能超过 5 MB');
      const mime = request.headers.get('content-type')?.split(';')[0] || '';
      const extension = getImageExtension(bytes, mime);
      if (!extension) throw new HttpError(400, '请选择有效的 PNG、JPEG、WebP 或 GIF 图片');
      const filename = `${Date.now()}-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}${extension}`;
      return json(await platform.uploadImage({ bytes, mime, filename }), 201);
    },
  },
  {
    path: '/api/admin/classify',
    method: 'POST',
    permission: 'content.edit',
    handler: async ({ platform, request }) => {
      const body = await readJson(request);
      return json(await classifyLink({
        name: typeof body?.name === 'string' ? body.name : '',
        url: typeof body?.url === 'string' ? body.url : '',
        description: typeof body?.description === 'string' ? body.description : '',
        categories: Array.isArray(body?.categories) ? body.categories : [],
      }, { env: platform.env || globalThis.process?.env }));
    },
  },
  {
    path: '/api/admin/meta',
    method: 'GET',
    permission: 'content.edit',
    handler: async ({ db }) => json({ roles: await listRoleOptions(db) }),
  },

  // 用户 / 角色 / 权限 / 审计 / 设置
  {
    path: '/api/admin/users',
    method: 'GET',
    permission: 'users.manage',
    handler: async ({ db }) => json(await listUsers(db)),
  },
  {
    path: '/api/admin/users',
    method: 'POST',
    permission: 'users.manage',
    handler: async ({ db, auth, request }) => json(await adminCreateUser(db, auth, request, await readJson(request)), 201),
  },
  {
    path: '/api/admin/users/:id',
    method: 'PUT',
    permission: 'users.manage',
    handler: async ({ db, auth, request, params }) => json(await adminUpdateUser(db, auth, request, params.id, await readJson(request))),
  },
  {
    path: '/api/admin/users/:id',
    method: 'DELETE',
    permission: 'users.manage',
    handler: async ({ db, auth, request, params }) => json({ success: await adminDeleteUser(db, auth, request, params.id) }),
  },
  {
    path: '/api/admin/role-options',
    method: 'GET',
    permission: 'users.manage',
    handler: async ({ db }) => json(await listRoleOptions(db)),
  },
  {
    path: '/api/admin/roles',
    method: 'GET',
    permission: 'roles.manage',
    handler: async ({ db }) => json(await listRoles(db)),
  },
  {
    path: '/api/admin/roles',
    method: 'POST',
    permission: 'roles.manage',
    handler: async ({ db, auth, request }) => json(await adminCreateRole(db, auth, request, await readJson(request)), 201),
  },
  {
    path: '/api/admin/roles/:id',
    method: 'PUT',
    permission: 'roles.manage',
    handler: async ({ db, auth, request, params }) => json(await adminUpdateRole(db, auth, request, params.id, await readJson(request))),
  },
  {
    path: '/api/admin/roles/:id',
    method: 'DELETE',
    permission: 'roles.manage',
    handler: async ({ db, auth, request, params }) => json({ success: await adminDeleteRole(db, auth, request, params.id) }),
  },
  {
    path: '/api/admin/permissions',
    method: 'GET',
    permission: 'roles.manage',
    handler: async ({ db }) => json(await listPermissions(db)),
  },
  {
    path: '/api/admin/audit',
    method: 'GET',
    permission: 'audit.view',
    handler: async ({ db, request }) => {
      const url = new URL(request.url);
      return json(await listAudit(db, {
        action: url.searchParams.get('action') || '',
        entityType: url.searchParams.get('entityType') || '',
        limit: url.searchParams.get('limit') || undefined,
        offset: url.searchParams.get('offset') || undefined,
      }));
    },
  },
  {
    path: '/api/admin/settings',
    method: 'GET',
    permission: 'settings.manage',
    handler: async ({ db }) => json(await getSettings(db)),
  },
  {
    path: '/api/admin/settings',
    method: 'PUT',
    permission: 'settings.manage',
    handler: async ({ db, auth, request }) => json(await updateSettings(db, auth, request, await readJson(request))),
  },
];

const knownPaths = [...new Set(routes.map((route) => route.path))];

export function createApiFetch(platform) {
  return async function apiFetch(request) {
    const path = requestPath(request);
    const method = request.method.toUpperCase();

    try {
      if (path.startsWith('/uploads/') && ['GET', 'HEAD'].includes(method)) {
        const filename = path.slice('/uploads/'.length);
        if (!/^[a-zA-Z0-9-]+\.(png|jpg|webp|gif)$/.test(filename) || !platform.getImage) {
          throw new HttpError(404, '图片不存在');
        }
        const image = await platform.getImage(filename);
        if (!image) throw new HttpError(404, '图片不存在');
        return new Response(methodIs(request, 'HEAD') ? null : image.bytes, {
          status: 200,
          headers: {
            'Content-Type': image.mime,
            'Content-Length': String(image.bytes.byteLength),
            'Cache-Control': 'public, max-age=604800',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }

      const db = await ensureDatabase(platform);
      const auth = await resolveAuth(request, db);

      let pathMatched = false;
      for (const route of routes) {
        const params = matchRoute(route.path, path);
        if (!params) continue;
        pathMatched = true;
        if (route.method !== method) continue;
        if (route.permission) {
          // 统一权限拦截：业务处理器不再判断角色或权限。
          requirePermission(auth, route.permission);
        } else if (route.permissions) {
          requireAnyPermission(auth, route.permissions);
        }
        return await route.handler({ request, platform, db, auth, params });
      }

      if (pathMatched || knownPaths.includes(path)) return json({ error: '请求方法不支持' }, 405);
      return json({ error: '接口不存在' }, 404);
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status);
      console.error('Serverless API error:', error);
      return json({ error: error.status === 400 ? error.message : '服务器处理失败，请稍后重试' }, error.status || 500);
    }
  };
}
