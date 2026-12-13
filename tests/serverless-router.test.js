import test from 'node:test';
import assert from 'node:assert/strict';
import { createApiFetch } from '../serverless/router.js';
import { createMemoryPlatform } from './helpers/memory-platform.js';
import { createDefaultContent } from '../shared/default-content.js';

const defaultContent = createDefaultContent();

function client(platform = createMemoryPlatform()) {
  const handler = createApiFetch(platform);
  return (path, { method = 'GET', body, cookie, headers = {} } = {}) => {
    const requestHeaders = { ...headers };
    if (cookie) requestHeaders.cookie = cookie;
    if (body && !(body instanceof Uint8Array)) requestHeaders['Content-Type'] = 'application/json';
    return handler(new Request(`https://nav.test${path}`, {
      method,
      headers: requestHeaders,
      body: body instanceof Uint8Array ? body : body ? JSON.stringify(body) : undefined,
    }));
  };
}

async function login(call, password = 'serverless-password', username = 'admin') {
  const response = await call('/api/login', { method: 'POST', body: { username, password } });
  assert.equal(response.status, 200);
  return response.headers.get('set-cookie').split(';')[0];
}

async function register(call, username = 'alice', password = 'alice-password') {
  const response = await call('/api/register', { method: 'POST', body: { username, password } });
  assert.equal(response.status, 200);
  return { cookie: response.headers.get('set-cookie').split(';')[0], data: await response.json() };
}

test('游客可浏览公开内容，分类可见级别按登录态与角色过滤', async () => {
  const call = client();

  const guestSession = await (await call('/api/session')).json();
  assert.equal(guestSession.authenticated, false);
  assert.deepEqual(guestSession.roles, ['guest']);
  assert.ok(guestSession.permissions.includes('content.view'));

  const guestContent = await (await call('/api/content')).json();
  assert.equal(guestContent.links.length, defaultContent.links.length);

  const { cookie: userCookie, data: registration } = await register(call);
  assert.equal(registration.authenticated, true);
  assert.ok(registration.permissions.includes('favorites.manage'));
  assert.ok(!registration.permissions.includes('content.edit'));

  // 未登录访问管理接口返回 401，注册用户返回 403
  assert.equal((await call('/api/admin/content')).status, 401);
  assert.equal((await call('/api/admin/content', { cookie: userCookie })).status, 403);

  const adminCookie = await login(call);
  const full = await (await call('/api/admin/content', { cookie: adminCookie })).json();
  full.categories[0].visibility = 'authenticated';
  full.categories[1].visibility = 'role';
  full.categories[1].allowedRoles = ['admin'];
  full.categories[2].visibility = 'role';
  full.categories[2].allowedRoles = ['user'];

  const saved = await call('/api/admin/content', { method: 'PUT', cookie: adminCookie, body: full });
  assert.equal(saved.status, 200);

  const visibleForGuest = await (await call('/api/content')).json();
  assert.equal(visibleForGuest.categories.some((category) => category.id === full.categories[0].id), false);
  assert.equal(visibleForGuest.categories.some((category) => category.id === full.categories[1].id), false);

  const visibleForUser = await (await call('/api/content', { cookie: userCookie })).json();
  assert.equal(visibleForUser.categories.some((category) => category.id === full.categories[0].id), true);
  assert.equal(visibleForUser.categories.some((category) => category.id === full.categories[1].id), false);
  assert.equal(visibleForUser.categories.some((category) => category.id === full.categories[2].id), true);

  const visibleForAdmin = await (await call('/api/content', { cookie: adminCookie })).json();
  assert.equal(visibleForAdmin.categories.some((category) => category.id === full.categories[1].id), true);
});

test('注册用户可自建独立收藏，不影响管理员内容和其他用户', async () => {
  const call = client();
  const adminCookie = await login(call);
  const alice = await register(call, 'alice', 'alice-password');
  const bob = await register(call, 'bob', 'bob-password');

  const adminBefore = await (await call('/api/admin/content', { cookie: adminCookie })).json();

  const category = await (await call('/api/me/categories', {
    method: 'POST',
    cookie: alice.cookie,
    body: { name: '我的工具' },
  })).json();
  const tag = await (await call('/api/me/tags', {
    method: 'POST',
    cookie: alice.cookie,
    body: { categoryId: category.id, name: '常用' },
  })).json();

  const createdResponse = await call('/api/me/bookmarks', {
    method: 'POST',
    cookie: alice.cookie,
    body: {
      name: 'Alice 收藏',
      url: 'https://example.com/tool',
      description: '只属于 Alice 的收藏',
      userCategoryId: category.id,
      userTagId: tag.id,
    },
  });
  assert.equal(createdResponse.status, 201);
  const created = await createdResponse.json();
  assert.equal(created.name, 'Alice 收藏');
  assert.equal(created.url, 'https://example.com/tool');
  assert.equal(created.userCategoryId, category.id);
  assert.equal(created.userTagId, tag.id);

  const aliceSpace = await (await call('/api/me/space', { cookie: alice.cookie })).json();
  assert.equal(aliceSpace.bookmarks.length, 1);
  assert.equal(aliceSpace.favorites.length, 0);
  // 一级标题（分类）下挂二级标题（标签），收藏归属到二级标题
  assert.equal(aliceSpace.categories.length, 1);
  assert.equal(aliceSpace.categories[0].id, category.id);
  assert.equal(aliceSpace.categories[0].tags.length, 1);
  assert.equal(aliceSpace.categories[0].tags[0].id, tag.id);
  assert.equal(aliceSpace.bookmarks[0].userCategoryId, category.id);
  assert.equal(aliceSpace.bookmarks[0].userTagId, tag.id);

  // 其他注册用户看不到、也改不了 Alice 的标题与收藏
  const bobSpace = await (await call('/api/me/space', { cookie: bob.cookie })).json();
  assert.equal(bobSpace.bookmarks.length, 0);
  assert.equal(bobSpace.categories.length, 0);
  assert.equal((await call('/api/me/tags', {
    method: 'POST',
    cookie: bob.cookie,
    body: { categoryId: category.id, name: '蹭用标题' },
  })).status, 404);
  assert.equal((await call('/api/me/bookmarks', {
    method: 'POST',
    cookie: bob.cookie,
    body: { name: '蹭用收藏', url: 'https://example.com/bob', userCategoryId: category.id, userTagId: tag.id },
  })).status, 404);
  assert.equal((await call(`/api/me/bookmarks/${created.id}`, {
    method: 'PUT',
    cookie: bob.cookie,
    body: { name: '篡改', url: 'https://example.org' },
  })).status, 404);
  assert.equal((await call(`/api/me/bookmarks/${created.id}`, {
    method: 'DELETE',
    cookie: bob.cookie,
  })).status, 404);

  // 收藏网址必须合法且不能写入管理员的全站内容
  assert.equal((await call('/api/me/bookmarks', {
    method: 'POST',
    cookie: alice.cookie,
    body: { name: '非法网址', url: 'javascript:alert(1)' },
  })).status, 400);
  const publicContent = await (await call('/api/content', { cookie: alice.cookie })).json();
  assert.equal(publicContent.links.some((link) => link.name === 'Alice 收藏'), false);

  // 二级标题必须属于所选的一级标题
  const otherCategory = await (await call('/api/me/categories', {
    method: 'POST',
    cookie: alice.cookie,
    body: { name: '另一个一级标题' },
  })).json();
  const otherTag = await (await call('/api/me/tags', {
    method: 'POST',
    cookie: alice.cookie,
    body: { categoryId: otherCategory.id, name: '另一个二级标题' },
  })).json();
  assert.equal((await call(`/api/me/bookmarks/${created.id}`, {
    method: 'PUT',
    cookie: alice.cookie,
    body: {
      name: '层级不匹配',
      url: 'https://example.com/mismatch',
      userCategoryId: category.id,
      userTagId: otherTag.id,
    },
  })).status, 400);

  const updatedResponse = await call(`/api/me/bookmarks/${created.id}`, {
    method: 'PUT',
    cookie: alice.cookie,
    body: {
      name: 'Alice 新收藏',
      url: 'https://example.org/new',
      description: '更新后的描述',
      userCategoryId: category.id,
      userTagId: tag.id,
    },
  });
  assert.equal(updatedResponse.status, 200);
  assert.equal((await updatedResponse.json()).name, 'Alice 新收藏');

  // 管理员内容保持原样，管理员个人空间也不会出现会员的收藏
  const adminAfter = await (await call('/api/admin/content', { cookie: adminCookie })).json();
  assert.deepEqual(adminAfter, adminBefore);
  const adminSpace = await (await call('/api/me/space', { cookie: adminCookie })).json();
  assert.equal(adminSpace.bookmarks.length, 0);

  // 管理员调整全站内容后，Alice 的自建收藏仍然保留
  const editedContent = structuredClone(adminBefore);
  editedContent.site.brandName = 'Admin 修改后的站点名';
  assert.equal((await call('/api/admin/content', {
    method: 'PUT',
    cookie: adminCookie,
    body: editedContent,
  })).status, 200);
  const aliceAfterAdminEdit = await (await call('/api/me/space', { cookie: alice.cookie })).json();
  assert.equal(aliceAfterAdminEdit.bookmarks.length, 1);
  assert.equal(aliceAfterAdminEdit.bookmarks[0].name, 'Alice 新收藏');

  assert.equal((await call(`/api/me/bookmarks/${created.id}`, {
    method: 'DELETE',
    cookie: alice.cookie,
  })).status, 200);
  const afterDelete = await (await call('/api/me/space', { cookie: alice.cookie })).json();
  assert.equal(afterDelete.bookmarks.length, 0);
});

test('个人空间、收藏与站点提交审核', async () => {
  const call = client();
  const adminCookie = await login(call);
  const { cookie: userCookie } = await register(call);

  const createdCategory = await call('/api/me/categories', {
    method: 'POST',
    cookie: userCookie,
    body: { name: '我的常用' },
  });
  assert.equal(createdCategory.status, 201);
  const category = await createdCategory.json();

  const createdTag = await call('/api/me/tags', {
    method: 'POST',
    cookie: userCookie,
    body: { categoryId: category.id, name: '前端' },
  });
  assert.equal(createdTag.status, 201);
  const tag = await createdTag.json();

  const favorite = await call('/api/me/favorites', {
    method: 'POST',
    cookie: userCookie,
    body: { linkId: defaultContent.links[0].id, userCategoryId: category.id, userTagId: tag.id },
  });
  assert.equal(favorite.status, 201);

  const space = await (await call('/api/me/space', { cookie: userCookie })).json();
  assert.equal(space.categories.length, 1);
  assert.equal(space.categories[0].tags.length, 1);
  assert.equal(space.favorites.length, 1);

  // 收藏的二级标题必须属于所选一级标题
  const otherCategory = await (await call('/api/me/categories', {
    method: 'POST',
    cookie: userCookie,
    body: { name: '另一个一级标题' },
  })).json();
  const otherTag = await (await call('/api/me/tags', {
    method: 'POST',
    cookie: userCookie,
    body: { categoryId: otherCategory.id, name: '另一个二级标题' },
  })).json();
  assert.equal((await call('/api/me/favorites', {
    method: 'POST',
    cookie: userCookie,
    body: { linkId: defaultContent.links[0].id, userCategoryId: category.id, userTagId: otherTag.id },
  })).status, 400);
  assert.equal((await (await call('/api/me/space', { cookie: userCookie })).json()).favorites.length, 1);

  // 游客没有个人空间权限
  assert.equal((await call('/api/me/space')).status, 401);

  const submission = await call('/api/me/submissions', {
    method: 'POST',
    cookie: userCookie,
    body: {
      name: '新站点',
      url: 'https://example.com/tool',
      description: '测试提交',
      categoryId: defaultContent.categories[0].id,
    },
  });
  assert.equal(submission.status, 201);
  const submitted = await submission.json();
  assert.equal(submitted.status, 'pending');

  const pending = await (await call('/api/admin/submissions', { cookie: adminCookie })).json();
  assert.equal(pending.length, 1);

  const approved = await call(`/api/admin/submissions/${submitted.id}/review`, {
    method: 'POST',
    cookie: adminCookie,
    body: { status: 'approved', reviewNote: '收录' },
  });
  assert.equal(approved.status, 200);
  assert.equal((await approved.json()).status, 'approved');

  const adminContent = await (await call('/api/admin/content', { cookie: adminCookie })).json();
  assert.equal(adminContent.links.some((link) => link.name === '新站点'), true);

  const rejectedAgain = await call(`/api/admin/submissions/${submitted.id}/review`, {
    method: 'POST',
    cookie: adminCookie,
    body: { status: 'rejected' },
  });
  assert.equal(rejectedAgain.status, 409);
});

test('用户与角色管理、注册开关和审计日志', async () => {
  const call = client();
  const adminCookie = await login(call);

  const permissions = await (await call('/api/admin/permissions', { cookie: adminCookie })).json();
  const userOnly = permissions.filter((permission) => permission.code === 'content.view');

  const roleResponse = await call('/api/admin/roles', {
    method: 'POST',
    cookie: adminCookie,
    body: { code: 'viewer', name: '浏览者', description: '只读角色', permissionIds: userOnly.map((item) => item.id) },
  });
  assert.equal(roleResponse.status, 201);
  const role = await roleResponse.json();

  const roles = await (await call('/api/admin/roles', { cookie: adminCookie })).json();
  assert.ok(roles.some((item) => item.code === 'viewer'));

  const userResponse = await call('/api/admin/users', {
    method: 'POST',
    cookie: adminCookie,
    body: { username: 'viewer-one', password: 'viewer-password', roleIds: [role.id] },
  });
  assert.equal(userResponse.status, 201);
  const createdUser = await userResponse.json();

  const viewerCookie = await login(call, 'viewer-password', 'viewer-one');
  assert.equal((await call('/api/content', { cookie: viewerCookie })).status, 200);
  assert.equal((await call('/api/admin/users', { cookie: viewerCookie })).status, 403);

  const updatedRole = await call(`/api/admin/roles/${role.id}`, {
    method: 'PUT',
    cookie: adminCookie,
    body: { name: '浏览者', description: '可读取公开内容', permissionIds: userOnly.map((item) => item.id) },
  });
  assert.equal(updatedRole.status, 200);

  assert.equal((await call(`/api/admin/roles/${role.id}`, { method: 'DELETE', cookie: adminCookie })).status, 400);

  const audit = await (await call('/api/admin/audit', { cookie: adminCookie })).json();
  assert.ok(audit.some((log) => log.action === 'role.create'));
  assert.ok(audit.some((log) => log.action === 'role.update'));
  assert.ok(audit.some((log) => log.action === 'user.create'));

  const settings = await call('/api/admin/settings', {
    method: 'PUT',
    cookie: adminCookie,
    body: { registrationEnabled: false },
  });
  assert.equal(settings.status, 200);
  assert.equal((await settings.json()).registrationEnabled, false);
  assert.equal((await call('/api/register', { method: 'POST', body: { username: 'blocked', password: 'blocked-password' } })).status, 403);

  // 停用用户后其会话立即失效
  const disabled = await call(`/api/admin/users/${createdUser.id}`, {
    method: 'PUT',
    cookie: adminCookie,
    body: { status: 'disabled' },
  });
  assert.equal(disabled.status, 200);
  assert.equal((await (await call('/api/session', { cookie: viewerCookie })).json()).authenticated, false);
});

test('并发审核同一提交只写入一条链接', async () => {
  const call = client();
  const adminCookie = await login(call);
  const { cookie: userCookie } = await register(call);

  const submitted = await (await call('/api/me/submissions', {
    method: 'POST',
    cookie: userCookie,
    body: {
      name: '并发提交站点',
      url: 'https://example.com/concurrent',
      categoryId: defaultContent.categories[0].id,
    },
  })).json();

  const results = await Promise.all([
    call(`/api/admin/submissions/${submitted.id}/review`, {
      method: 'POST',
      cookie: adminCookie,
      body: { status: 'approved' },
    }),
    call(`/api/admin/submissions/${submitted.id}/review`, {
      method: 'POST',
      cookie: adminCookie,
      body: { status: 'approved' },
    }),
  ]);
  assert.deepEqual(results.map((response) => response.status).sort(), [200, 409]);

  const adminContent = await (await call('/api/admin/content', { cookie: adminCookie })).json();
  assert.equal(adminContent.links.filter((link) => link.name === '并发提交站点').length, 1);
});

test('管理员重置自己的密码时保留当前会话', async () => {
  const call = client();
  const firstCookie = await login(call);
  const secondCookie = await login(call);
  const session = await (await call('/api/session', { cookie: firstCookie })).json();

  const reset = await call(`/api/admin/users/${session.user.id}`, {
    method: 'PUT',
    cookie: firstCookie,
    body: { password: 'admin-self-reset' },
  });
  assert.equal(reset.status, 200);

  assert.equal((await (await call('/api/session', { cookie: firstCookie })).json()).authenticated, true);
  assert.equal((await (await call('/api/session', { cookie: secondCookie })).json()).authenticated, false);
  assert.equal((await call('/api/login', {
    method: 'POST',
    body: { username: 'admin', password: 'admin-self-reset' },
  })).status, 200);
});

test('修改密码保留当前会话并注销其他会话', async () => {
  const call = client();
  const firstCookie = await login(call);
  const secondCookie = await login(call);

  const changed = await call('/api/me/password', {
    method: 'PUT',
    cookie: firstCookie,
    body: { currentPassword: 'serverless-password', nextPassword: 'next-serverless-password' },
  });
  assert.equal(changed.status, 200);

  assert.equal((await (await call('/api/session', { cookie: firstCookie })).json()).authenticated, true);
  assert.equal((await (await call('/api/session', { cookie: secondCookie })).json()).authenticated, false);
  assert.equal((await call('/api/login', { method: 'POST', body: { username: 'admin', password: 'serverless-password' } })).status, 401);
  await login(call, 'next-serverless-password');

  const logout = await call('/api/logout', { method: 'POST', cookie: firstCookie });
  assert.equal(logout.status, 200);
});

test('上传权限、签名和大小校验以及图片 GET/HEAD', async () => {
  const call = client();

  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  assert.equal((await call('/api/admin/upload', { method: 'POST', body: png, headers: { 'Content-Type': 'image/png' } })).status, 401);

  const cookie = await login(call);

  const invalid = await call('/api/admin/upload', {
    method: 'POST',
    cookie,
    body: new Uint8Array([1, 2, 3]),
    headers: { 'Content-Type': 'image/png' },
  });
  assert.equal(invalid.status, 400);

  const uploaded = await call('/api/admin/upload', {
    method: 'POST',
    cookie,
    body: png,
    headers: { 'Content-Type': 'image/png' },
  });
  assert.equal(uploaded.status, 201);

  const { url } = await uploaded.json();
  const image = await call(url);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.equal(image.headers.get('x-content-type-options'), 'nosniff');

  // Vercel 会把 /uploads/* 重写到 /api/index?__route=uploads/*，仍需能取到图片
  const rewritten = await call(`/api/index?__route=${url.slice(1)}`);
  assert.equal(rewritten.status, 200);
  assert.equal(rewritten.headers.get('content-type'), 'image/png');

  const head = await call(url, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');

  assert.equal((await call('/api/not-found')).status, 404);
  assert.equal((await call('/api/content', { method: 'DELETE' })).status, 405);
});
