import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { isHttpUrl, isSafeImageUrl } from '../../shared/default-content.js';
import { api } from '../lib/api.js';

export default function LinkEditor({ initial, categories, onSave, onClose, showToast }) {
  const [form, setForm] = useState(() => ({ ...initial }));
  const [error, setError] = useState('');
  const [classifying, setClassifying] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const category = categories.find((item) => item.id === form.categoryId) || categories[0];

  useEffect(() => {
    const escape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [onClose]);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (['name', 'url', 'description', 'categoryId', 'tabId'].includes(key)) setSuggestion(null);
  };
  const classify = async () => {
    if (!form.url.trim() && !form.name.trim()) {
      setError('先填写名称或网址，再使用 AI 分类');
      return;
    }
    setError('');
    setClassifying(true);
    try {
      const result = await api.classifyLink({
        name: form.name,
        url: form.url,
        description: form.description,
        categories: categories.map((item) => ({
          id: item.id,
          name: item.name,
          tabs: item.tabs.map((tab) => ({ id: tab.id, name: tab.name })),
        })),
      });
      const nextCategory = categories.find((item) => item.id === result.categoryId);
      if (!nextCategory) throw new Error('AI 返回了未知分类');
      const nextTab = nextCategory.tabs.find((tab) => tab.id === result.tabId) || null;
      setForm((current) => ({ ...current, categoryId: nextCategory.id, tabId: nextTab?.id || null }));
      setSuggestion({
        ...result,
        categoryName: nextCategory.name,
        tabName: nextTab?.name || '',
      });
      showToast?.('已应用 AI 分类建议（仍可手动调整）');
    } catch (reason) {
      setError(reason.message || 'AI 分类失败，请稍后重试');
    } finally {
      setClassifying(false);
    }
  };
  const submit = (event) => {
    event.preventDefault();
    if (!form.name.trim()) return setError('请填写书签名称');
    if (!isHttpUrl(form.url)) return setError('请输入以 http:// 或 https:// 开头的有效网址');
    if (!isSafeImageUrl(form.icon)) return setError('图标地址无效，仅支持 HTTP/HTTPS 图片地址');
    if (!form.categoryId) return setError('请选择所属分类');
    onSave({
      ...form,
      id: form.id || `link-${crypto.randomUUID()}`,
      name: form.name.trim(),
      url: form.url.trim(),
      description: form.description.trim(),
      icon: form.icon.trim(),
    });
  };

  return (
    <div className="modal-backdrop link-editor-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal link-editor" onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="link-editor-title">
        <div className="modal-heading">
          <div>
            <span className="eyebrow">书签管理</span>
            <h2 id="link-editor-title">{initial.id ? '编辑书签' : '添加书签'}</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭"><X size={18} /></button>
        </div>
        <div className="form-grid two-columns">
          <label className="field">
            <span>名称 <b>*</b></span>
            <input autoFocus value={form.name} onChange={(event) => set('name', event.target.value)} maxLength={80} placeholder="例如：GitHub" />
          </label>
          <label className="field">
            <span>所属分类</span>
            <select
              value={form.categoryId}
              onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value, tabId: null, }))}
            >
              {categories.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            </select>
          </label>
        </div>
        <div className="ai-classify-row">
          <button type="button" className="button secondary small" onClick={classify} disabled={classifying}>
            <Sparkles size={14} />
            {classifying ? 'AI 正在识别...' : 'AI 自动分类'}
          </button>
          <span className="ai-classify-hint">根据名称/网址/简介推荐分类（可手动调整）</span>
        </div>
        {suggestion && (
          <p className="ai-classify-result">
            已推荐：<strong>{suggestion.categoryName}{suggestion.tabName ? ` / ${suggestion.tabName}` : ''}</strong>
            <span>置信度 {Math.round((suggestion.confidence || 0) * 100)}%</span>
            {suggestion.reason ? <em>{suggestion.reason}</em> : null}
          </p>
        )}
        <label className="field">
          <span>网址 <b>*</b></span>
          <input value={form.url} onChange={(event) => set('url', event.target.value)} placeholder="https://example.com" inputMode="url" />
        </label>
        <label className="field">
          <span>一句话简介</span>
          <textarea value={form.description} onChange={(event) => set('description', event.target.value)} rows={2} maxLength={160} placeholder="说明这个站点的用途，方便查找" />
        </label>
        <div className="form-grid two-columns">
          <label className="field">
            <span>二级标签</span>
            <select value={form.tabId || ''} onChange={(event) => set('tabId', event.target.value || null)}>
              <option value="">未分组</option>
              {category?.tabs.map((tab) => <option value={tab.id} key={tab.id}>{tab.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>自定义图标地址</span>
            <input value={form.icon} onChange={(event) => set('icon', event.target.value)} placeholder="留空则读取网站图标" />
          </label>
        </div>
        <label className="check-field">
          <input type="checkbox" checked={form.isPrivate} onChange={(event) => set('isPrivate', event.target.checked)} />
          <span><strong>设为私密书签</strong><small>仅管理员登录后可见，公开接口不会返回此书签</small></span>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>取消</button>
          <button type="submit" className="button primary">{initial.id ? '保存书签' : '添加书签'}</button>
        </div>
      </form>
    </div>
  );
}
