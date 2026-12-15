import { useMemo, useState } from 'react';
import { BookmarkPlus, FolderHeart, KeyRound, Pencil, Plus, Star, Tag, Trash2, X } from 'lucide-react';
import { api } from '../lib/api.js';

const emptyBookmarkForm = {
  id: '',
  name: '',
  url: '',
  description: '',
  userCategoryId: '',
  userTagId: '',
};

export default function PersonalSpacePanel({
  space, content, permissions = [], onClose, onRefresh, onRemoveFavorite, showToast,
}) {
  const canManageFavorites = permissions.includes('favorites.manage');
  const canManageSpace = permissions.includes('space.manage');
  const canChangePassword = permissions.includes('password.change_self');
  const [categoryName, setCategoryName] = useState('');
  const [tagDrafts, setTagDrafts] = useState({});
  const [bookmarkForm, setBookmarkForm] = useState(emptyBookmarkForm);
  const [busy, setBusy] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', nextPassword: '', confirm: '' });
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  const linksById = useMemo(
    () => new Map((content?.links || []).map((link) => [link.id, link])),
    [content],
  );

  const categoryById = useMemo(
    () => new Map((space.categories || []).map((category) => [category.id, category])),
    [space.categories],
  );

  const tagById = useMemo(
    () => new Map((space.categories || []).flatMap((category) => (
      (category.tags || []).map((tag) => [tag.id, tag])
    ))),
    [space.categories],
  );

  const bookmarks = space.bookmarks || [];
  const editingBookmark = Boolean(bookmarkForm.id);
  const selectedBookmarkCategory = (space.categories || []).find((category) => category.id === bookmarkForm.userCategoryId);
  const bookmarkTagOptions = selectedBookmarkCategory?.tags || [];

  const resetBookmarkForm = () => setBookmarkForm({ ...emptyBookmarkForm });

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
    }, '已创建一级标题');
  };

  const addTag = async (event, categoryId) => {
    event.preventDefault();
    const name = (tagDrafts[categoryId] || '').trim();
    if (!name) return;
    await run(async () => {
      await api.createPersonalTag(categoryId, name);
      setTagDrafts((drafts) => ({ ...drafts, [categoryId]: '' }));
    }, '已添加二级标题');
  };

  const changeBookmarkCategory = (userCategoryId) => {
    setBookmarkForm((form) => {
      const category = (space.categories || []).find((item) => item.id === userCategoryId);
      const keepTag = (category?.tags || []).some((tag) => tag.id === form.userTagId);
      return { ...form, userCategoryId, userTagId: keepTag ? form.userTagId : '' };
    });
  };

  const editBookmark = (bookmark) => {
    setBookmarkForm({
      id: bookmark.id,
      name: bookmark.name,
      url: bookmark.url,
      description: bookmark.description || '',
      userCategoryId: bookmark.userCategoryId || '',
      userTagId: bookmark.userTagId || '',
    });
  };

  const saveBookmark = async (event) => {
    event.preventDefault();
    const payload = {
      name: bookmarkForm.name.trim(),
      url: bookmarkForm.url.trim(),
      description: bookmarkForm.description.trim(),
      userCategoryId: bookmarkForm.userCategoryId || null,
      userTagId: bookmarkForm.userTagId || null,
    };
    if (!payload.name) {
      showToast('请填写收藏名称', 'error');
      return;
    }
    if (!payload.url) {
      showToast('请填写收藏网址', 'error');
      return;
    }
    const editing = editingBookmark;
    await run(async () => {
      if (editing) await api.updatePersonalBookmark(bookmarkForm.id, payload);
      else await api.createPersonalBookmark(payload);
      resetBookmarkForm();
    }, editing ? '已保存收藏' : '已添加收藏');
  };

  const deleteBookmark = async (bookmark) => {
    if (!window.confirm(`删除收藏「${bookmark.name}」？`)) return;
    await run(async () => {
      await api.deletePersonalBookmark(bookmark.id);
      if (bookmarkForm.id === bookmark.id) resetBookmarkForm();
    }, '已删除收藏');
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
          <div><span className="eyebrow">个人空间</span><h2 id="space-title">我的空间</h2></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭个人空间"><X size={18} /></button>
        </header>

        <div className="dialog-body">

        {canManageFavorites && (
        <section className="space-section">
          <div className="space-heading"><h3><BookmarkPlus size={15} />自建收藏</h3><span>{bookmarks.length} 个</span></div>
          <form className="space-bookmark-form" onSubmit={saveBookmark}>
            <div className="form-grid two-columns">
              <label className="field">
                <span>收藏名称</span>
                <input
                  value={bookmarkForm.name}
                  onChange={(event) => setBookmarkForm({ ...bookmarkForm, name: event.target.value })}
                  placeholder="例如：我的常用工具"
                />
              </label>
              <label className="field">
                <span>网址</span>
                <input
                  value={bookmarkForm.url}
                  onChange={(event) => setBookmarkForm({ ...bookmarkForm, url: event.target.value })}
                  placeholder="https://"
                  inputMode="url"
                />
              </label>
            </div>
            <label className="field">
              <span>简介（可选）</span>
              <textarea
                rows={2}
                value={bookmarkForm.description}
                onChange={(event) => setBookmarkForm({ ...bookmarkForm, description: event.target.value })}
                placeholder="一句话说明这个收藏"
              />
            </label>
            <div className="form-grid two-columns">
              <label className="field">
                <span>一级标题（可选）</span>
                <select value={bookmarkForm.userCategoryId} onChange={(event) => changeBookmarkCategory(event.target.value)}>
                  <option value="">未分类</option>
                  {(space.categories || []).map((category) => (
                    <option value={category.id} key={category.id}>{category.name}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>二级标题（可选）</span>
                <select
                  value={bookmarkForm.userTagId}
                  onChange={(event) => setBookmarkForm({ ...bookmarkForm, userTagId: event.target.value })}
                  disabled={!bookmarkTagOptions.length}
                >
                  <option value="">{bookmarkTagOptions.length ? '未选择' : '先选择一级标题或添加二级标题'}</option>
                  {bookmarkTagOptions.map((tag) => (
                    <option value={tag.id} key={tag.id}>{tag.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="space-bookmark-form-actions">
              <button type="submit" className="button primary" disabled={busy}>
                {editingBookmark ? '保存修改' : '添加收藏'}
              </button>
              {editingBookmark && (
                <button type="button" className="button secondary" onClick={resetBookmarkForm}>取消编辑</button>
              )}
            </div>
          </form>

          {bookmarks.length ? (
            <div className="space-bookmarks">
              {bookmarks.map((bookmark) => {
                const category = bookmark.userCategoryId ? categoryById.get(bookmark.userCategoryId) : null;
                const tag = bookmark.userTagId ? tagById.get(bookmark.userTagId) : null;
                return (
                  <div className="space-bookmark" key={bookmark.id}>
                    <a className="space-bookmark-main" href={bookmark.url} target="_blank" rel="noopener noreferrer">
                      <strong>{bookmark.name}</strong>
                      <small>{bookmark.description || bookmark.url}</small>
                      {(category || tag) && (
                        <span className="space-bookmark-meta">
                          {category && <span>{category.name}</span>}
                          {tag && <span><Tag size={11} />{tag.name}</span>}
                        </span>
                      )}
                    </a>
                    <div className="space-bookmark-actions">
                      <button type="button" className="icon-button" aria-label={`编辑收藏 ${bookmark.name}`} onClick={() => editBookmark(bookmark)}>
                        <Pencil size={14} />
                      </button>
                      <button type="button" className="icon-button danger" aria-label={`删除收藏 ${bookmark.name}`} onClick={() => deleteBookmark(bookmark)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <p className="muted-note">还没有自建收藏。填写名称和网址即可建立只属于自己的收藏，不会写入管理员的全站内容。</p>}
        </section>
        )}

        {canManageFavorites && (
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
        )}

        {canManageSpace && (
        <section className="space-section">
          <div className="space-heading"><h3><FolderHeart size={15} />一级 / 二级标题</h3><span>{space.categories?.length || 0} 个一级标题</span></div>
          <form className="space-inline-form" onSubmit={addCategory}>
            <input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="新建一级标题，例如：工作常用" />
            <button type="submit" className="button secondary" disabled={busy}><Plus size={14} />添加一级标题</button>
          </form>

          <div className="space-categories">
            {(space.categories || []).map((category) => (
              <div className="space-category" key={category.id}>
                <div className="space-category-heading">
                  <strong>{category.name}</strong>
                  <button
                    type="button"
                    className="icon-button danger"
                    aria-label={`删除一级标题 ${category.name}`}
                    onClick={() => {
                      if (window.confirm(`删除一级标题「${category.name}」？它下面的二级标题会一并删除。`)) {
                        run(() => api.deletePersonalCategory(category.id), '已删除一级标题');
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
                      <button type="button" aria-label={`删除二级标题 ${tag.name}`} onClick={() => run(() => api.deletePersonalTag(tag.id), '已删除二级标题')}>
                        <X size={10} />
                      </button>
                    </span>
                  ))}
                </div>
                <form className="space-inline-form compact" onSubmit={(event) => addTag(event, category.id)}>
                  <input
                    value={tagDrafts[category.id] || ''}
                    onChange={(event) => setTagDrafts((drafts) => ({ ...drafts, [category.id]: event.target.value }))}
                    placeholder="添加二级标题"
                  />
                  <button type="submit" className="text-button" disabled={busy}><Plus size={13} />添加</button>
                </form>
              </div>
            ))}
            {!space.categories?.length && <p className="muted-note">一级、二级标题只属于当前账号，完全独立于管理员的全站分类。</p>}
          </div>
        </section>
        )}

        {canChangePassword && (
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
        )}

        </div>

        <footer className="dialog-actions">
          <button type="button" className="button secondary" onClick={onClose}>关闭</button>
        </footer>
      </div>
    </div>
  );
}
