import { useMemo, useState } from 'react';
import { FolderHeart, KeyRound, Plus, Star, Tag, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.js';

export default function PersonalSpacePanel({ space, content, onClose, onRefresh, onRemoveFavorite, showToast }) {
  const [categoryName, setCategoryName] = useState('');
  const [tagDrafts, setTagDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', nextPassword: '', confirm: '' });
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  const linksById = useMemo(
    () => new Map((content?.links || []).map((link) => [link.id, link])),
    [content],
  );

  const run = async (task, message) => {
    if (busy) return;
    setBusy(true);
    try {
      await task();
      await onRefresh();
      if (message) showToast(message);
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const addCategory = async (event) => {
    event.preventDefault();
    if (!categoryName.trim()) return;
    await run(async () => {
      await api.createPersonalCategory(categoryName.trim());
      setCategoryName('');
    }, '已创建个人分类');
  };

  const addTag = async (event, categoryId) => {
    event.preventDefault();
    const name = (tagDrafts[categoryId] || '').trim();
    if (!name) return;
    await run(async () => {
      await api.createPersonalTag(categoryId, name);
      setTagDrafts((drafts) => ({ ...drafts, [categoryId]: '' }));
    }, '已添加个人标签');
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setPasswordError('');
    if (passwordForm.nextPassword.length < 8) return setPasswordError('新密码至少需要 8 个字符');
    if (passwordForm.nextPassword !== passwordForm.confirm) return setPasswordError('两次输入的新密码不一致');
    setPasswordSaving(true);
    try {
      await api.changePassword(passwordForm.currentPassword, passwordForm.nextPassword);
      setPasswordForm({ currentPassword: '', nextPassword: '', confirm: '' });
      showToast('密码已修改，其他登录会话已注销');
    } catch (error) {
      setPasswordError(error.message);
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog-card wide" role="dialog" aria-modal="true" aria-labelledby="space-title" onClick={(event) => event.stopPropagation()}>
        <header className="dialog-heading">
          <div><span className="eyebrow">个人空间</span><h2 id="space-title">我的收藏与分类</h2></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭个人空间"><X size={18} /></button>
        </header>

        <section className="space-section">
          <div className="space-heading"><h3><Star size={15} />收藏的站点</h3><span>{(space.favorites || []).length} 个</span></div>
          {(space.favorites || []).length ? (
            <div className="space-favorites">
              {space.favorites.map((favorite) => {
                const link = linksById.get(favorite.linkId);
                return (
                  <div className="space-favorite" key={favorite.id}>
                    <span className="space-favorite-main">
                      <strong>{link?.name || favorite.linkId}</strong>
                      <small>{link?.description || link?.url || '站点当前不可见'}</small>
                    </span>
                    <button
                      type="button"
                      className="icon-button danger"
                      aria-label={`取消收藏 ${link?.name || favorite.linkId}`}
                      onClick={() => onRemoveFavorite(favorite.linkId)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : <p className="muted-note">还没有收藏。浏览站点时点击卡片右上角的星标即可收藏。</p>}
        </section>

        <section className="space-section">
          <div className="space-heading"><h3><FolderHeart size={15} />个人分类与标签</h3><span>{space.categories?.length || 0} 个分类</span></div>
          <form className="space-inline-form" onSubmit={addCategory}>
            <input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="新建个人分类，例如：工作常用" />
            <button type="submit" className="button secondary" disabled={busy}><Plus size={14} />添加分类</button>
          </form>

          <div className="space-categories">
            {(space.categories || []).map((category) => (
              <div className="space-category" key={category.id}>
                <div className="space-category-heading">
                  <strong>{category.name}</strong>
                  <button
                    type="button"
                    className="icon-button danger"
                    aria-label={`删除分类 ${category.name}`}
                    onClick={() => {
                      if (window.confirm(`删除分类「${category.name}」？分类下的标签会一并删除。`)) {
                        run(() => api.deletePersonalCategory(category.id), '已删除个人分类');
                      }
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="space-tags">
                  {category.tags.map((tag) => (
                    <span className="space-tag" key={tag.id}>
                      <Tag size={11} />{tag.name}
                      <button type="button" aria-label={`删除标签 ${tag.name}`} onClick={() => run(() => api.deletePersonalTag(tag.id), '已删除个人标签')}>
                        <X size={10} />
                      </button>
                    </span>
                  ))}
                </div>
                <form className="space-inline-form compact" onSubmit={(event) => addTag(event, category.id)}>
                  <input
                    value={tagDrafts[category.id] || ''}
                    onChange={(event) => setTagDrafts((drafts) => ({ ...drafts, [category.id]: event.target.value }))}
                    placeholder="添加标签"
                  />
                  <button type="submit" className="text-button" disabled={busy}><Plus size={13} />添加</button>
                </form>
              </div>
            ))}
            {!space.categories?.length && <p className="muted-note">个人分类与管理员的全站分类完全独立，只用于整理自己的收藏。</p>}
          </div>
        </section>

        <section className="space-section">
          <div className="space-heading"><h3><KeyRound size={15} />修改密码</h3><span>其他会话将自动注销</span></div>
          <form className="password-form" onSubmit={changePassword}>
            <label className="field"><span>当前密码</span><input type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} /></label>
            <label className="field"><span>新密码</span><input type="password" autoComplete="new-password" value={passwordForm.nextPassword} onChange={(event) => setPasswordForm({ ...passwordForm, nextPassword: event.target.value })} placeholder="至少 8 个字符" /></label>
            <label className="field"><span>再次输入新密码</span><input type="password" autoComplete="new-password" value={passwordForm.confirm} onChange={(event) => setPasswordForm({ ...passwordForm, confirm: event.target.value })} /></label>
            {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
            <button type="submit" className="button primary" disabled={passwordSaving}>{passwordSaving ? '正在修改…' : '修改密码'}</button>
          </form>
        </section>

        <footer className="dialog-actions">
          <button type="button" className="button secondary" onClick={onClose}>关闭</button>
        </footer>
      </div>
    </div>
  );
}
