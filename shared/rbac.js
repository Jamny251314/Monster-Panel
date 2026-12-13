// 统一的 RBAC 权限目录。前端按钮显隐、后端拦截器、数据库种子都从这里读取，
// 避免权限编码散落在业务代码里。
export const PERMISSION_GROUPS = [
  { key: 'content', name: '内容浏览', description: '控制访客与登录用户能看到哪些分类和书签' },
  { key: 'personal', name: '个人功能', description: '收藏、个人分类标签和账号安全' },
  { key: 'submission', name: '站点提交', description: '注册用户提交站点，管理员审核' },
  { key: 'content_admin', name: '内容管理', description: '站点文案、分类、书签、图片与发布' },
  { key: 'user_admin', name: '用户与角色', description: '用户、角色、权限和站点设置' },
  { key: 'audit', name: '审计日志', description: '记录角色、权限和用户变更' },
];

export const PERMISSIONS = [
  { code: 'content.view', name: '浏览公开分类', group: 'content', description: '查看公开展示的分类和站点' },
  { code: 'content.view_restricted', name: '浏览受限分类', group: 'content', description: '查看标记为登录可见或指定角色可见的分类' },
  { code: 'content.view_private', name: '查看私密书签', group: 'content', description: '查看被标记为私密的书签' },
  { code: 'favorites.manage', name: '管理个人收藏', group: 'personal', description: '收藏站点并新建、编辑或删除只属于自己的收藏' },
  { code: 'space.manage', name: '管理个人分类', group: 'personal', description: '创建个人分类和标签，整理自己的收藏' },
  { code: 'password.change_self', name: '修改自己的密码', group: 'personal', description: '修改当前登录账号的密码' },
  { code: 'submissions.create', name: '提交站点', group: 'submission', description: '向管理员提交新的站点' },
  { code: 'submissions.review', name: '审核站点提交', group: 'submission', description: '通过或拒绝注册用户提交的站点' },
  { code: 'content.edit', name: '编辑站点内容', group: 'content_admin', description: '进入后台编辑文案、分类和书签' },
  { code: 'content.publish', name: '发布站点内容', group: 'content_admin', description: '保存并发布站点内容修改' },
  { code: 'uploads.manage', name: '上传图片', group: 'content_admin', description: '上传背景和图标图片' },
  { code: 'users.manage', name: '管理用户', group: 'user_admin', description: '创建、编辑、禁用和删除用户' },
  { code: 'roles.manage', name: '管理角色与权限', group: 'user_admin', description: '创建角色并分配权限' },
  { code: 'settings.manage', name: '管理站点设置', group: 'user_admin', description: '控制注册开关等站点设置' },
  { code: 'audit.view', name: '查看审计日志', group: 'audit', description: '查看角色、权限和用户变更记录' },
];

export const PERMISSION_CODES = PERMISSIONS.map((permission) => permission.code);

export const SYSTEM_ROLE_DEFINITIONS = [
  {
    code: 'guest',
    name: '游客',
    description: '未登录访问者，只能浏览公开分类',
    permissions: ['content.view'],
  },
  {
    code: 'user',
    name: '注册用户',
    description: '可浏览登录可见分类、管理个人收藏与分类、提交站点',
    permissions: [
      'content.view',
      'content.view_restricted',
      'favorites.manage',
      'space.manage',
      'submissions.create',
      'password.change_self',
    ],
  },
  {
    code: 'admin',
    name: '管理员',
    description: '拥有全部权限，可管理内容、用户、角色与审计日志',
    permissions: PERMISSION_CODES,
  },
];

export const SYSTEM_ROLE_CODES = SYSTEM_ROLE_DEFINITIONS.map((role) => role.code);

export function hasPermission(auth, code) {
  return Boolean(auth?.permissions?.includes(code));
}

export function hasAnyPermission(auth, codes) {
  return codes.some((code) => hasPermission(auth, code));
}

export function hasAllPermissions(auth, codes) {
  return codes.every((code) => hasPermission(auth, code));
}

// 前端后台入口、菜单和按钮使用的权限集合，避免在组件里写角色名判断。
export const ADMIN_PANEL_PERMISSIONS = [
  'content.edit',
  'content.publish',
  'submissions.review',
  'users.manage',
  'roles.manage',
  'settings.manage',
  'audit.view',
];
