async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof ArrayBuffer) && !(options.body instanceof Blob) && !(options.body instanceof Uint8Array)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || '请求失败，请稍后重试');
    error.status = response.status;
    throw error;
  }
  return data;
}

const jsonBody = (method, payload) => ({ method, body: JSON.stringify(payload) });

export const api = {
  getContent: () => request('/api/content'),
  getSession: () => request('/api/session'),
  login: (username, password) => request('/api/login', jsonBody('POST', { username, password })),
  register: (username, password, displayName) => request('/api/register', jsonBody('POST', { username, password, displayName })),
  logout: () => request('/api/logout', { method: 'POST' }),

  // 个人空间
  getPersonalSpace: () => request('/api/me/space'),
  addFavorite: (linkId, userCategoryId = null, userTagId = null) => request('/api/me/favorites', jsonBody('POST', { linkId, userCategoryId, userTagId })),
  removeFavorite: (linkId) => request(`/api/me/favorites/${encodeURIComponent(linkId)}`, { method: 'DELETE' }),
  createPersonalCategory: (name) => request('/api/me/categories', jsonBody('POST', { name })),
  updatePersonalCategory: (id, name) => request(`/api/me/categories/${encodeURIComponent(id)}`, jsonBody('PUT', { name })),
  deletePersonalCategory: (id) => request(`/api/me/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createPersonalTag: (categoryId, name) => request('/api/me/tags', jsonBody('POST', { categoryId, name })),
  updatePersonalTag: (id, name) => request(`/api/me/tags/${encodeURIComponent(id)}`, jsonBody('PUT', { name })),
  deletePersonalTag: (id) => request(`/api/me/tags/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  changePassword: (currentPassword, nextPassword) => request('/api/me/password', jsonBody('PUT', { currentPassword, nextPassword })),

  // 站点提交
  submitSite: (payload) => request('/api/me/submissions', jsonBody('POST', payload)),
  getMySubmissions: () => request('/api/me/submissions'),

  // 内容管理
  getAdminContent: () => request('/api/admin/content'),
  saveContent: (content) => request('/api/admin/content', jsonBody('PUT', content)),
  getAdminMeta: () => request('/api/admin/meta'),
  uploadImage: (file) => request('/api/admin/upload', {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  }),
  classifyLink: (payload) => request('/api/admin/classify', jsonBody('POST', payload)),

  // 审核
  getSubmissions: (status = '') => request(`/api/admin/submissions${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  reviewSubmission: (id, payload) => request(`/api/admin/submissions/${encodeURIComponent(id)}/review`, jsonBody('POST', payload)),

  // 用户与角色
  getUsers: () => request('/api/admin/users'),
  getRoleOptions: () => request('/api/admin/role-options'),
  createUser: (payload) => request('/api/admin/users', jsonBody('POST', payload)),
  updateUser: (id, payload) => request(`/api/admin/users/${encodeURIComponent(id)}`, jsonBody('PUT', payload)),
  deleteUser: (id) => request(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getRoles: () => request('/api/admin/roles'),
  createRole: (payload) => request('/api/admin/roles', jsonBody('POST', payload)),
  updateRole: (id, payload) => request(`/api/admin/roles/${encodeURIComponent(id)}`, jsonBody('PUT', payload)),
  deleteRole: (id) => request(`/api/admin/roles/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getPermissions: () => request('/api/admin/permissions'),
  getAuditLogs: () => request('/api/admin/audit'),
  getSettings: () => request('/api/admin/settings'),
  saveSettings: (payload) => request('/api/admin/settings', jsonBody('PUT', payload)),
};
