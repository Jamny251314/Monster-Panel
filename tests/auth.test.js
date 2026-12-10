import test from 'node:test';
import assert from 'node:assert/strict';
import { openSqliteDatabase } from '../server/database.js';
import { password } from '../serverless/password.js';
import {
  findUserByUsername,
  getRolePermissionCodes,
  getUserPermissions,
  getUserRoleCodes,
  initializeDatabase,
  replaceRolePermissions,
  getPermissionIdsByCodes,
} from '../serverless/db/repositories.js';

test('跨平台密码哈希使用 PBKDF2 加盐并安全校验', async () => {
  const record = await password.hash('initial-password');
  assert.equal(record.algo, 'PBKDF2-SHA-256');
  assert.ok(record.salt);
  assert.equal(await password.verify('initial-password', record), true);
  assert.equal(await password.verify('wrong-password', record), false);

  const { hash: _hash, ...tampered } = record;
  assert.equal(await password.verify('initial-password', tampered), false);
});

test('数据库初始化幂等，并且不会覆盖管理员已调整的权限', async () => {
  const db = openSqliteDatabase(':memory:');
  const options = {
    adminUsername: 'admin',
    adminPassword: 'initial-password',
    allowDefaultPassword: false,
    passwordApi: password,
  };

  await initializeDatabase(db, options);
  const admin = await findUserByUsername(db, 'admin');
  assert.ok(admin);
  assert.equal(await password.verify('initial-password', {
    salt: admin.password_salt,
    hash: admin.password_hash,
    params: admin.password_params,
  }), true);
  assert.deepEqual(await getUserRoleCodes(db, admin.id), ['admin']);
  assert.ok((await getUserPermissions(db, admin.id)).includes('roles.manage'));

  // 模拟管理员从 admin 角色移除一个权限，再次初始化不应恢复它。
  const [{ role_id: adminRoleId }] = await db.all('SELECT role_id FROM user_roles WHERE user_id = ?', [admin.id]);
  const adminRoleCodes = await getRolePermissionCodes(db, adminRoleId);
  const keepIds = await getPermissionIdsByCodes(db, adminRoleCodes.filter((code) => code !== 'audit.view'));
  await replaceRolePermissions(db, adminRoleId, keepIds);

  await initializeDatabase(db, options);
  const finalPermissions = await getUserPermissions(db, admin.id);
  assert.ok(!finalPermissions.includes('audit.view'));
  assert.ok(finalPermissions.includes('content.edit'));

  // 已有管理员时不会重复创建用户
  await initializeDatabase(db, options);
  const again = await db.all('SELECT COUNT(*) AS count FROM users');
  assert.equal(Number(again[0].count), 1);
});
