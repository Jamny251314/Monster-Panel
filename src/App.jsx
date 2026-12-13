import { useCallback, useEffect, useMemo, useState } from 'react';
import PublicSite from './components/PublicSite.jsx';
import AdminPanel from './components/AdminPanel.jsx';
import LoginScreen from './components/LoginScreen.jsx';
import StartupLoader from './components/StartupLoader.jsx';
import PersonalSpacePanel from './components/PersonalSpacePanel.jsx';
import useTheme from './hooks/useTheme.js';
import { api, setUnauthorizedHandler } from './lib/api.js';
import { ADMIN_PANEL_PERMISSIONS, hasPermission } from '../shared/rbac.js';

const guestSession = {
  authenticated: false,
  user: null,
  roles: ['guest'],
  permissions: ['content.view'],
  registrationEnabled: true,
};

export default function App() {
  const [content, setContent] = useState(null);
  const [draft, setDraft] = useState(null);
  const [roles, setRoles] = useState([]);
  const [space, setSpace] = useState(null);
  const [session, setSession] = useState(guestSession);
  const [loadError, setLoadError] = useState('');
  const [authChecked, setAuthChecked] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const theme = useTheme();

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  const fetchSiteContent = useCallback(async () => {
    const publicContent = await api.getContent();
    setContent(publicContent);
    return publicContent;
  }, []);

  // 不依赖 session 状态，避免 setSession 触发回调重建导致无限加载。
  const canAccessSpace = useCallback((currentSession) => (
    Boolean(currentSession?.authenticated)
    && ['space.manage', 'favorites.manage'].some((code) => currentSession.permissions.includes(code))
  ), []);

  const fetchSpace = useCallback(async (currentSession) => {
    if (!canAccessSpace(currentSession)) {
      setSpace(null);
      return null;
    }
    const data = await api.getPersonalSpace();
    setSpace(data);
    return data;
  }, [canAccessSpace]);

  const resetToGuest = useCallback(async () => {
    setSession(guestSession);
    setSpace(null);
    setAdminOpen(false);
    setSpaceOpen(false);
    setDraft(null);
    setDirty(false);
    try {
      await fetchSiteContent();
    } catch {
      setContent(null);
    }
  }, [fetchSiteContent]);

  // 所有接口在 401 时都会触发这里，确保任何面板都不会停留在过期会话上。
  useEffect(() => {
    setUnauthorizedHandler(async () => {
      await resetToGuest();
      setGateOpen(true);
      showToast('登录已失效，请重新登录', 'error');
    });
    return () => setUnauthorizedHandler(null);
  }, [resetToGuest, showToast]);

  const handleApiError = useCallback((error) => error?.status === 401, []);

  const load = useCallback(async () => {
    setLoadError('');
    setAuthChecked(false);
    try {
      const current = await api.getSession();
      setSession(current);
      await fetchSiteContent();
      if (canAccessSpace(current)) {
        await fetchSpace(current);
      }
      setGateOpen(!current.authenticated);
    } catch (error) {
      // 401 已由全局处理器重置为游客状态，不应显示整页加载错误。
      if (!handleApiError(error)) setLoadError(error.message);
    } finally {
      setAuthChecked(true);
    }
  }, [canAccessSpace, fetchSpace, fetchSiteContent, handleApiError]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const warn = (event) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (!adminOpen && !spaceOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [adminOpen, spaceOpen]);

  const afterAuth = useCallback(async (nextSession) => {
    setSession(nextSession);
    setGateOpen(false);
    await fetchSiteContent();
    if (canAccessSpace(nextSession)) await fetchSpace(nextSession);
    else setSpace(null);
  }, [canAccessSpace, fetchSpace, fetchSiteContent]);

  const login = async (username, password) => {
    const next = await api.login(username, password);
    await afterAuth(next);
    showToast(`欢迎回来，${next.user?.displayName || next.user?.username || ''}`);
  };

  const register = async (username, password, displayName) => {
    const next = await api.register(username, password, displayName);
    await afterAuth(next);
    showToast('注册成功，已自动登录');
  };

  const logout = async () => {
    if (dirty && !window.confirm('还有未保存的修改，退出后草稿会丢失，确定退出吗？')) return;
    try {
      await api.logout();
    } catch {
      // 会话已失效时同样清理本地状态。
    }
    await resetToGuest();
    showToast('已退出登录');
  };

  const canOpenAdmin = useMemo(
    () => ADMIN_PANEL_PERMISSIONS.some((code) => session.permissions.includes(code)),
    [session.permissions],
  );

  const openAdmin = async () => {
    if (adminOpen || !canOpenAdmin) return;
    try {
      const canEdit = hasPermission(session, 'content.edit');
      if (canEdit || hasPermission(session, 'content.publish')) {
        const fullContent = await api.getAdminContent();
        setDraft(fullContent);
        if (canEdit) {
          const meta = await api.getAdminMeta();
          setRoles(meta.roles || []);
        } else {
          setRoles([]);
        }
      } else {
        setDraft(null);
        setRoles([]);
      }
      setDirty(false);
      setAdminOpen(true);
    } catch (error) {
      if (await handleApiError(error)) return;
      showToast(error.message, 'error');
    }
  };

  const changeDraft = (next) => {
    setDraft(next);
    setDirty(true);
  };

  const save = async () => {
    if (!draft || saving) return;
    setSaving(true);
    try {
      const saved = await api.saveContent(draft);
      await fetchSiteContent();
      setDraft(saved);
      setDirty(false);
      showToast('已保存并发布');
    } catch (error) {
      if (!await handleApiError(error)) showToast(error.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const closeAdmin = () => {
    if (dirty && !window.confirm('还有未保存的修改，确定关闭并丢弃草稿吗？')) return;
    setAdminOpen(false);
    setDraft(null);
    setDirty(false);
  };

  const favoriteIds = useMemo(
    () => new Set((space?.favorites || []).map((favorite) => favorite.linkId)),
    [space],
  );

  const toggleFavorite = async (linkId) => {
    if (!session.authenticated) {
      setGateOpen(true);
      return;
    }
    if (!hasPermission(session, 'favorites.manage')) return;
    try {
      if (favoriteIds.has(linkId)) await api.removeFavorite(linkId);
      else await api.addFavorite(linkId);
      await fetchSpace(session);
      showToast(favoriteIds.has(linkId) ? '已取消收藏' : '已加入收藏');
    } catch (error) {
      if (!await handleApiError(error)) showToast(error.message, 'error');
    }
  };

  const submitSite = async (payload) => {
    await api.submitSite(payload);
    showToast('已提交，等待管理员审核');
    try {
      await fetchSpace(session);
    } catch (error) {
      // 提交已成功，空间刷新失败只做会话处理，不影响提交结果。
      await handleApiError(error);
    }
  };

  const openSpace = async () => {
    try {
      const data = await fetchSpace(session);
      if (!data) return;
      setSpaceOpen(true);
    } catch (error) {
      if (!await handleApiError(error)) showToast(error.message, 'error');
    }
  };

  let screen;
  if (loadError) {
    screen = <div className="error-screen"><div><h1>暂时无法打开导航站</h1><p>{loadError}</p><button type="button" onClick={load}>重新加载</button></div></div>;
  } else if (!authChecked || !content) {
    screen = <div className="loading-screen"><StartupLoader /></div>;
  } else {
    screen = (
      <PublicSite
        content={adminOpen && draft ? draft : content}
        showPrivate={adminOpen}
        session={session}
        canOpenAdmin={canOpenAdmin}
        favoriteIds={favoriteIds}
        space={space}
        onToggleFavorite={toggleFavorite}
        onOpenAdmin={openAdmin}
        onOpenLogin={() => setGateOpen(true)}
        onLogout={logout}
        onOpenSpace={openSpace}
        onSubmitSite={submitSite}
        theme={theme}
      />
    );
  }

  return (
    <>
      {screen}
      {gateOpen && !session.authenticated && (
        <LoginScreen
          onLogin={login}
          onRegister={register}
          onGuest={() => setGateOpen(false)}
          registrationEnabled={session.registrationEnabled}
          onClose={() => setGateOpen(false)}
        />
      )}
      {spaceOpen && space && (
        <PersonalSpacePanel
          space={space}
          content={content}
          permissions={session.permissions}
          onClose={() => setSpaceOpen(false)}
          onRefresh={() => fetchSpace(session)}
          onRemoveFavorite={toggleFavorite}
          showToast={showToast}
        />
      )}
      {adminOpen && (
        <AdminPanel
          draft={draft}
          roles={roles}
          session={session}
          permissions={session.permissions}
          dirty={dirty}
          saving={saving}
          onChange={changeDraft}
          onSave={save}
          onClose={closeAdmin}
          onLogout={logout}
          showToast={showToast}
        />
      )}
      {toast && <div className={`toast ${toast.type}`} role="status" key={toast.id}>{toast.message}</div>}
    </>
  );
}
