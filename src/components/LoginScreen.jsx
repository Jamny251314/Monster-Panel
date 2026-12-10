import { useState } from 'react';
import { LockKeyhole, ShieldCheck, UserRound, UserRoundPlus, X } from 'lucide-react';

// 本地项目主题插画（开发 / AI / 云服务 / 数据 / 设计 / 协作），供登录门禁的滚动背景墙使用。
const WALL_ART = [
  '/login-gate/dev.svg',
  '/login-gate/ai.svg',
  '/login-gate/cloud.svg',
  '/login-gate/data.svg',
  '/login-gate/design.svg',
  '/login-gate/team.svg',
];

const WALL_COLUMNS = Array.from({ length: 10 }, (_, columnIndex) => {
  const base = Array.from({ length: 4 }, (_, rowIndex) => (
    WALL_ART[(columnIndex + rowIndex * 2) % WALL_ART.length]
  ));
  return {
    id: columnIndex,
    tiles: [...base, ...base],
    duration: 26 + ((columnIndex * 37) % 18),
    delay: -(columnIndex * 1.7),
  };
});

export default function LoginScreen({
  onLogin,
  onRegister,
  onGuest,
  onClose,
  registrationEnabled = true,
}) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submitting = mode === 'register';

  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;
    if (!username.trim()) return setError('请输入用户名');
    if (!password) return setError('请输入密码');
    if (submitting) {
      if (password.length < 8) return setError('密码至少需要 8 个字符');
      if (password !== confirm) return setError('两次输入的密码不一致');
    }
    setLoading(true);
    setError('');
    try {
      if (submitting) await onRegister(username.trim(), password, displayName.trim());
      else await onLogin(username.trim(), password);
    } catch (reason) {
      setError(reason?.message || '操作失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setConfirm('');
  };

  return (
    <div className="login-gate-screen">
      <div className="login-gate-wall" aria-hidden="true">
        {WALL_COLUMNS.map((column) => (
          <div className="login-gate-column" key={column.id}>
            <div
              className="login-gate-track"
              style={{ animationDuration: `${column.duration}s`, animationDelay: `${column.delay}s` }}
            >
              {column.tiles.map((src, index) => (
                <span
                  className="login-gate-tile"
                  key={`${src}-${index}`}
                  style={{ backgroundImage: `url("${src}")` }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="login-gate-mask" aria-hidden="true" />

      <section
        className="login-gate"
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-gate-title"
        aria-describedby="login-gate-desc"
      >
        {onClose && (
          <button type="button" className="login-gate-close" onClick={onClose} aria-label="关闭登录窗口">
            <X size={18} />
          </button>
        )}
        <div className="login-gate-avatar" aria-hidden="true">
          {submitting ? <UserRoundPlus size={44} strokeWidth={1.35} /> : <UserRound size={46} strokeWidth={1.35} />}
        </div>
        <span className="login-gate-kicker">Monster Panel</span>
        <h1 id="login-gate-title">{submitting ? '创建账户' : '账户验证'}</h1>
        <p className="login-gate-sub" id="login-gate-desc">
          {submitting ? '注册后可以收藏站点、管理个人分类并提交新站点' : '登录后可访问受限分类与个人空间'}
        </p>

        <div className="login-gate-tabs" role="tablist" aria-label="登录或注册">
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>登录</button>
          {registrationEnabled && (
            <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'active' : ''} onClick={() => switchMode('register')}>注册</button>
          )}
        </div>

        <form onSubmit={submit} noValidate>
          <input
            className="login-gate-input"
            type="text"
            name="username"
            autoComplete="username"
            placeholder="用户名"
            aria-label="用户名"
            autoFocus
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            disabled={loading}
          />
          {submitting && (
            <input
              className="login-gate-input"
              type="text"
              name="displayName"
              placeholder="显示名称（可选）"
              aria-label="显示名称"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              disabled={loading}
            />
          )}
          <input
            className="login-gate-input"
            type="password"
            name="password"
            autoComplete={submitting ? 'new-password' : 'current-password'}
            placeholder="密码"
            aria-label="密码"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={loading}
          />
          {submitting && (
            <input
              className="login-gate-input"
              type="password"
              name="confirm"
              autoComplete="new-password"
              placeholder="再次输入密码"
              aria-label="再次输入密码"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              disabled={loading}
            />
          )}
          {error && <p className="login-gate-error" role="alert">{error}</p>}
          <button type="submit" className="login-gate-submit" disabled={loading}>
            <ShieldCheck size={16} aria-hidden="true" />
            {loading ? '正在处理…' : (submitting ? '注册并登录' : '进入导航')}
          </button>
        </form>

        <button type="button" className="login-gate-guest" onClick={onGuest}>
          以游客身份浏览公开分类
        </button>

        <p className="login-gate-note">
          <LockKeyhole size={12} aria-hidden="true" />
          游客只能浏览公开分类，登录后解锁受限分类
        </p>
      </section>
    </div>
  );
}
