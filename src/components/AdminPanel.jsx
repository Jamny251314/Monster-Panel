import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, Check, Database, Download, FileJson, Image as ImageIcon, Inbox,
  ListTree, LockKeyhole, LogOut, Palette, Pencil, Plus, Save, ScrollText, Settings,
  ShieldCheck, Trash2, Type, Upload, UserCog, Users, X,
} from 'lucide-react';
import LinkEditor from './LinkEditor.jsx';
import TweakcnThemeEditor from './TweakcnThemeEditor.jsx';
import { api } from '../lib/api.js';
import { mergeNavigation, replaceNavigation, toCardTab } from '../../shared/card-tab.js';
import { BACKUP_FORMAT, parseBackupFile } from '../../shared/backup.js';

const newId = (prefix) => `${prefix}-${crypto.randomUUID()}`;

function SortButtons({ index, length, onMove, onDelete, deleteLabel = '删除' }) {
  return (
    <span className="sort-buttons">
      <button type="button" className="icon-button" disabled={index === 0} onClick={() => onMove(-1)} aria-label="上移"><ArrowUp size={14} /></button>
      <button type="button" className="icon-button" disabled={index === length - 1} onClick={() => onMove(1)} aria-label="下移"><ArrowDown size={14} /></button>
      {onDelete && <button type="button" className="icon-button danger" onClick={onDelete} aria-label={deleteLabel}><Trash2 size={14} /></button>}
    </span>
  );
}

function SectionBlock({ title, description, children }) {
  return (
    <section className="editor-section">
      <div className="editor-section-heading">
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
      {children}
    </section>
  );
}

function SimpleLinkList({ items, onChange, addLabel }) {
  const setItem = (index, key, value) => onChange(items.map((item, itemIndex) => (
    itemIndex === index ? { ...item, [key]: value } : item
  )));
  const move = (index, direction) => {
    const next = [...items];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    onChange(next);
  };
  return (
    <div className="simple-link-list">
      {items.map((item, index) => (
        <div className="simple-link-row" key={item.id}>
          <input aria-label={`链接 ${index + 1} 文字`} value={item.label} onChange={(event) => setItem(index, 'label', event.target.value)} placeholder="链接文字" />
          <input aria-label={`链接 ${index + 1} 地址`} value={item.url} onChange={(event) => setItem(index, 'url', event.target.value)} placeholder="https://" inputMode="url" />
          <SortButtons index={index} length={items.length} onMove={(direction) => move(index, direction)} onDelete={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))} />
        </div>
      ))}
      <button type="button" className="text-button" onClick={() => onChange([...items, { id: newId('link'), label: '新链接', url: 'https://example.com' }])}>
        <Plus size={14} />{addLabel}
      </button>
    </div>
  );
}

function ContentEditor({ draft, update }) {
  const setSite = (key, value) => update((next) => { next.site[key] = value; });
  const setGroup = (group, key, value) => update((next) => { next.site[group][key] = value; });
  const setRecommendationItem = (index, key, value) => update((next) => { next.site.recommendation.items[index][key] = value; });
  const moveRecommendation = (index, direction) => update((next) => {
    const items = next.site.recommendation.items;
    [items[index], items[index + direction]] = [items[index + direction], items[index]];
  });

  return (
    <>
      <SectionBlock title="品牌与首屏" description="这里的修改会同步显示在左侧预览中。">
        <div className="form-grid two-columns">
          <label className="field"><span>浏览器标题</span><input value={draft.site.pageTitle} onChange={(event) => setSite('pageTitle', event.target.value)} /></label>
          <label className="field"><span>品牌名称</span><input value={draft.site.brandName} onChange={(event) => setSite('brandName', event.target.value)} /></label>
        </div>
        <label className="field"><span>品牌副标</span><input value={draft.site.brandSub} onChange={(event) => setSite('brandSub', event.target.value)} /></label>
        <label className="field"><span>蓝色标题</span><input value={draft.site.hero.accent} onChange={(event) => setGroup('hero', 'accent', event.target.value)} /></label>
        <label className="field"><span>第二行标题</span><input value={draft.site.hero.main} onChange={(event) => setGroup('hero', 'main', event.target.value)} /></label>
        <label className="field"><span>标题下方说明</span><textarea rows={2} value={draft.site.hero.description} onChange={(event) => setGroup('hero', 'description', event.target.value)} /></label>
      </SectionBlock>

      <SectionBlock title="搜索提示">
        <label className="field"><span>搜索框占位文字</span><input value={draft.site.search.placeholder} onChange={(event) => setGroup('search', 'placeholder', event.target.value)} /></label>
        <label className="field"><span>无结果标题</span><input value={draft.site.search.emptyTitle} onChange={(event) => setGroup('search', 'emptyTitle', event.target.value)} /></label>
        <label className="field"><span>无结果说明</span><textarea rows={2} value={draft.site.search.emptyText} onChange={(event) => setGroup('search', 'emptyText', event.target.value)} /></label>
      </SectionBlock>

      <SectionBlock title="顶部链接">
        <SimpleLinkList items={draft.site.topLinks} onChange={(items) => setSite('topLinks', items)} addLabel="添加顶部链接" />
      </SectionBlock>

      <SectionBlock title="右侧推荐栏" description="推荐项支持图片地址，不上传图片时会显示简洁的文字封面。">
        <div className="form-grid two-columns">
          <label className="field"><span>栏目标签</span><input value={draft.site.recommendation.eyebrow} onChange={(event) => setGroup('recommendation', 'eyebrow', event.target.value)} /></label>
          <label className="field"><span>栏目标题</span><input value={draft.site.recommendation.title} onChange={(event) => setGroup('recommendation', 'title', event.target.value)} /></label>
        </div>
        <div className="recommendation-editor-list">
          {draft.site.recommendation.items.map((item, index) => (
            <div className="nested-editor" key={item.id}>
              <div className="nested-editor-heading">
                <strong>推荐项 {index + 1}</strong>
                <SortButtons
                  index={index}
                  length={draft.site.recommendation.items.length}
                  onMove={(direction) => moveRecommendation(index, direction)}
                  onDelete={() => update((next) => { next.site.recommendation.items.splice(index, 1); })}
                />
              </div>
              <div className="form-grid two-columns">
                <label className="field"><span>小标签</span><input value={item.badge} onChange={(event) => setRecommendationItem(index, 'badge', event.target.value)} /></label>
                <label className="field"><span>标题</span><input value={item.title} onChange={(event) => setRecommendationItem(index, 'title', event.target.value)} /></label>
              </div>
              <label className="field"><span>简介</span><textarea rows={2} value={item.description} onChange={(event) => setRecommendationItem(index, 'description', event.target.value)} /></label>
              <label className="field"><span>链接</span><input value={item.url} onChange={(event) => setRecommendationItem(index, 'url', event.target.value)} inputMode="url" /></label>
              <label className="field"><span>图片地址（可选）</span><input value={item.imageUrl} onChange={(event) => setRecommendationItem(index, 'imageUrl', event.target.value)} placeholder="https:// 或上传后的图片地址" /></label>
            </div>
          ))}
        </div>
        <button type="button" className="text-button" onClick={() => update((next) => {
          next.site.recommendation.items.push({ id: newId('recommendation'), badge: '精选', title: '新推荐', description: '填写推荐内容简介', url: 'https://example.com', imageUrl: '' });
        })}><Plus size={14} />添加推荐项</button>
      </SectionBlock>

      <SectionBlock title="页脚">
        <div className="form-grid two-columns">
          <label className="field"><span>页脚品牌</span><input value={draft.site.footer.brand} onChange={(event) => setGroup('footer', 'brand', event.target.value)} /></label>
          <label className="field"><span>备案文字</span><input value={draft.site.footer.recordText} onChange={(event) => setGroup('footer', 'recordText', event.target.value)} placeholder="不需要可留空" /></label>
        </div>
        <label className="field"><span>版权文字</span><input value={draft.site.footer.copyright} onChange={(event) => setGroup('footer', 'copyright', event.target.value)} /></label>
        <label className="field"><span>备案链接</span><input value={draft.site.footer.recordUrl} onChange={(event) => setGroup('footer', 'recordUrl', event.target.value)} placeholder="https://" /></label>
        <SimpleLinkList items={draft.site.footer.links} onChange={(items) => setGroup('footer', 'links', items)} addLabel="添加页脚链接" />
      </SectionBlock>

      <details className="advanced-text">
        <summary>更多界面文字</summary>
        <div className="form-grid two-columns">
          {[
            ['all', '全部标签'], ['uncategorized', '未分组标签'], ['emptyCategory', '空分类提示'],
            ['private', '私密标记'], ['backToTop', '返回顶部'], ['lightTheme', '明亮模式'],
            ['darkTheme', '暗夜模式'], ['systemTheme', '系统模式'], ['appearance', '外观设置标题'],
            ['manage', '管理入口文字'], ['clearSearch', '清空搜索按钮'],
          ].map(([key, label]) => (
            <label className="field" key={key}><span>{label}</span><input value={draft.site.labels[key]} onChange={(event) => setGroup('labels', key, event.target.value)} /></label>
          ))}
        </div>
      </details>
    </>
  );
}

function CategoryManager({ draft, update, onEditLink, roles = [] }) {
  const [selectedId, setSelectedId] = useState(draft.categories[0]?.id || '');
  const selected = draft.categories.find((category) => category.id === selectedId) || draft.categories[0];

  useEffect(() => {
    if (selected && selected.id !== selectedId) setSelectedId(selected.id);
    if (!selected && selectedId) setSelectedId('');
  }, [selected, selectedId]);

  const addCategory = () => {
    const category = { id: newId('category'), name: '新分类', visibility: 'public', allowedRoles: [], tabs: [] };
    update((next) => { next.categories.push(category); });
    setSelectedId(category.id);
  };

  const setCategory = (recipe) => update((next) => {
    const category = next.categories.find((item) => item.id === selected.id);
    recipe(category);
  });
  const visibility = selected?.visibility || 'public';
  const allowedRoles = selected?.allowedRoles || [];
  const toggleRole = (code) => setCategory((category) => {
    const current = new Set(category.allowedRoles || []);
    if (current.has(code)) current.delete(code);
    else current.add(code);
    category.allowedRoles = [...current];
  });
  const moveCategory = (index, direction) => update((next) => {
    [next.categories[index], next.categories[index + direction]] = [next.categories[index + direction], next.categories[index]];
  });
  const removeCategory = (category) => {
    const count = draft.links.filter((link) => link.categoryId === category.id).length;
    if (!window.confirm(`确定删除「${category.name}」吗？分类中的 ${count} 个书签会一并删除。`)) return;
    update((next) => {
      next.categories = next.categories.filter((item) => item.id !== category.id);
      next.links = next.links.filter((link) => link.categoryId !== category.id);
    });
  };
  const moveLink = (link, direction) => update((next) => {
    const categoryLinks = next.links.filter((item) => item.categoryId === link.categoryId);
    const index = categoryLinks.findIndex((item) => item.id === link.id);
    const target = categoryLinks[index + direction];
    if (!target) return;
    const fromGlobal = next.links.findIndex((item) => item.id === link.id);
    const toGlobal = next.links.findIndex((item) => item.id === target.id);
    [next.links[fromGlobal], next.links[toGlobal]] = [next.links[toGlobal], next.links[fromGlobal]];
  });

  return (
    <div className="category-manager">
      <div className="category-list">
        <div className="category-list-heading"><span>全部分类</span><button type="button" className="icon-button" onClick={addCategory} aria-label="新增分类"><Plus size={16} /></button></div>
        {draft.categories.map((category, index) => (
          <div className={`category-list-item ${selected?.id === category.id ? 'active' : ''}`} key={category.id}>
            <button type="button" className="category-select" onClick={() => setSelectedId(category.id)}>{category.name}<span>{draft.links.filter((link) => link.categoryId === category.id).length}</span></button>
            <span className="category-order">
              <button type="button" disabled={index === 0} onClick={() => moveCategory(index, -1)} aria-label="上移分类"><ArrowUp size={12} /></button>
              <button type="button" disabled={index === draft.categories.length - 1} onClick={() => moveCategory(index, 1)} aria-label="下移分类"><ArrowDown size={12} /></button>
            </span>
          </div>
        ))}
        {!draft.categories.length && <button type="button" className="text-button" onClick={addCategory}><Plus size={14} />新建第一个分类</button>}
      </div>

      {selected ? (
        <div className="category-detail">
          <div className="category-title-row">
            <label className="field"><span>分类名称</span><input value={selected.name} onChange={(event) => update((next) => { next.categories.find((item) => item.id === selected.id).name = event.target.value; })} /></label>
            <button type="button" className="icon-button danger" onClick={() => removeCategory(selected)} aria-label="删除当前分类"><Trash2 size={16} /></button>
          </div>

          <div className="visibility-editor">
            <label className="field"><span>可见级别</span>
              <select
                value={visibility}
                onChange={(event) => setCategory((category) => {
                  category.visibility = event.target.value;
                  if (event.target.value !== 'role') category.allowedRoles = [];
                })}
              >
                <option value="public">公开 · 游客可见</option>
                <option value="authenticated">登录可见 · 需要登录</option>
                <option value="role">指定角色可见</option>
              </select>
            </label>
            {visibility === 'role' && (
              <div className="role-checklist">
                <span>允许访问的角色</span>
                {roles.length ? roles.map((role) => (
                  <label key={role.id}>
                    <input type="checkbox" checked={allowedRoles.includes(role.code)} onChange={() => toggleRole(role.code)} />
                    {role.name}
                    <small>{role.code}</small>
                  </label>
                )) : <p className="muted-note">暂无可用角色，请先在「角色权限」中创建。</p>}
              </div>
            )}
          </div>

          <div className="tabs-editor">
            <div className="subsection-heading"><h3>二级标签</h3><button type="button" className="text-button" onClick={() => update((next) => {
              next.categories.find((item) => item.id === selected.id).tabs.push({ id: newId('tab'), name: '新标签' });
            })}><Plus size={13} />添加</button></div>
            {selected.tabs.map((tab, index) => (
              <div className="tab-editor-row" key={tab.id}>
                <input aria-label="标签名称" value={tab.name} onChange={(event) => update((next) => {
                  next.categories.find((item) => item.id === selected.id).tabs[index].name = event.target.value;
                })} />
                <SortButtons
                  index={index}
                  length={selected.tabs.length}
                  onMove={(direction) => update((next) => {
                    const tabs = next.categories.find((item) => item.id === selected.id).tabs;
                    [tabs[index], tabs[index + direction]] = [tabs[index + direction], tabs[index]];
                  })}
                  onDelete={() => update((next) => {
                    next.categories.find((item) => item.id === selected.id).tabs.splice(index, 1);
                    next.links.forEach((link) => { if (link.tabId === tab.id) link.tabId = null; });
                  })}
                />
              </div>
            ))}
            {!selected.tabs.length && <p className="muted-note">没有二级标签时，公开页会隐藏标签栏。</p>}
          </div>

          <div className="bookmarks-heading">
            <div><h3>分类书签</h3><span>{draft.links.filter((link) => link.categoryId === selected.id).length} 个</span></div>
            <button type="button" className="button small secondary" onClick={() => onEditLink({ id: '', categoryId: selected.id, tabId: null, name: '', url: '', description: '', icon: '', isPrivate: false })}><Plus size={14} />添加书签</button>
          </div>
          <div className="bookmark-list">
            {draft.links.filter((link) => link.categoryId === selected.id).map((link, index, links) => (
              <div className="bookmark-row" key={link.id}>
                <button type="button" className="bookmark-main" onClick={() => onEditLink(link)}>
                  <span className="bookmark-letter">{link.name.slice(0, 1).toUpperCase()}</span>
                  <span><strong>{link.name}{link.isPrivate && <LockKeyhole size={11} />}</strong><small>{link.description || link.url}</small></span>
                </button>
                <span className="bookmark-actions">
                  <button type="button" className="icon-button" onClick={() => onEditLink(link)} aria-label={`编辑 ${link.name}`}><Pencil size={13} /></button>
                  <SortButtons
                    index={index}
                    length={links.length}
                    onMove={(direction) => moveLink(link, direction)}
                    onDelete={() => {
                      if (window.confirm(`确定删除书签「${link.name}」吗？`)) update((next) => { next.links = next.links.filter((item) => item.id !== link.id); });
                    }}
                  />
                </span>
              </div>
            ))}
            {!draft.links.some((link) => link.categoryId === selected.id) && <p className="empty-admin-list">这个分类还没有书签，点击“添加书签”开始整理。</p>}
          </div>
        </div>
      ) : <div className="empty-admin-list">先新建一个分类，再向其中添加书签。</div>}
    </div>
  );
}

function AppearanceEditor({ draft, update, showToast }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const upload = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return showToast('图片不能超过 5 MB', 'error');
    setUploading(true);
    try {
      const result = await api.uploadImage(file);
      update((next) => { next.appearance.type = 'upload'; next.appearance.url = result.url; });
      showToast('图片已上传，保存发布后生效');
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  return (
    <>
      <TweakcnThemeEditor
        theme={draft.appearance.tweakcn || null}
        onChange={(theme) => update((next) => { next.appearance.tweakcn = theme; })}
        showToast={showToast}
      />
      <SectionBlock title="背景预设" description="预设使用柔和的静态色块，不会影响文字阅读。">
        <div className="background-presets">
          {[['blue', '晴空蓝'], ['violet', '浅雾紫'], ['mist', '晨雾灰']].map(([preset, label]) => (
            <button
              type="button"
              className={draft.appearance.type === 'preset' && draft.appearance.preset === preset ? 'active' : ''}
              key={preset}
              onClick={() => update((next) => { next.appearance.type = 'preset'; next.appearance.preset = preset; })}
            >
              <span className={`preset-preview preset-${preset}`} />
              <span>{label}</span>
              {draft.appearance.type === 'preset' && draft.appearance.preset === preset && <Check size={14} />}
            </button>
          ))}
        </div>
      </SectionBlock>
      <SectionBlock title="自定义图片" description="可使用网络图片地址，或上传不超过 5 MB 的 PNG、JPEG、WebP、GIF。">
        <label className="field"><span>图片地址</span><input value={draft.appearance.url} onChange={(event) => update((next) => { next.appearance.url = event.target.value; })} placeholder="https://example.com/background.jpg" /></label>
        <div className="button-row">
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              const value = draft.appearance.url.trim();
              if (/^https?:\/\/(?:www\.)?tweakcn\.com\/(?:r\/)?themes\//i.test(value)) {
                showToast('这是 tweakcn 主题链接，请粘贴到上方「主题代码或链接」输入框', 'error');
                return;
              }
              update((next) => { next.appearance.type = 'url'; });
            }}
          >
            <ImageIcon size={15} />使用图片地址
          </button>
          <button type="button" className="button secondary" disabled={uploading} onClick={() => fileRef.current?.click()}><Upload size={15} />{uploading ? '正在上传…' : '上传本地图片'}</button>
          <input ref={fileRef} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => upload(event.target.files[0])} />
        </div>
        {draft.appearance.type !== 'preset' && draft.appearance.url && <div className="background-current" style={{ backgroundImage: `url(${JSON.stringify(draft.appearance.url)})` }}><span>当前自定义背景</span></div>}
      </SectionBlock>
      <SectionBlock title="阅读遮罩" description="图片较复杂时，适当提高遮罩可让卡片和文字更清楚。">
        <label className="range-field"><span>明亮模式遮罩 <output>{Math.round(draft.appearance.lightOverlay * 100)}%</output></span><input type="range" min="0" max="0.9" step="0.02" value={draft.appearance.lightOverlay} onChange={(event) => update((next) => { next.appearance.lightOverlay = Number(event.target.value); })} /></label>
        <label className="range-field"><span>暗夜模式遮罩 <output>{Math.round(draft.appearance.darkOverlay * 100)}%</output></span><input type="range" min="0" max="0.9" step="0.02" value={draft.appearance.darkOverlay} onChange={(event) => update((next) => { next.appearance.darkOverlay = Number(event.target.value); })} /></label>
      </SectionBlock>
    </>
  );
}

function downloadJson(data, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function readFileText(file) {
  // File.text() 在部分浏览器/WebView 中不可用；回退到 FileReader，避免选择文件后毫无反应。
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error || new Error('无法读取文件'));
    reader.readAsText(file, 'utf-8');
  });
}

function DataEditor({ draft, onChange, showToast }) {
  const fileRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const readFile = async (file) => {
    if (!file) return;
    setError('');
    setReading(true);
    try {
      const result = parseBackupFile(await readFileText(file));
      setPreview({ ...result, filename: file.name });
    } catch (reason) {
      setPreview(null);
      setError(reason instanceof SyntaxError ? '文件不是有效的 JSON，请检查是否完整。' : (reason.message || '导入失败，请检查文件格式。'));
    } finally {
      // 等文件内容读完后再清空 input，避免个别浏览器在 reset 后让 File 失效。
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const applyReplace = () => {
    if (!preview) return;
    if (preview.kind === 'backup') {
      if (!window.confirm('恢复备份会替换当前全部文案、背景、分类和书签，确定继续吗？')) return;
      onChange({ ...structuredClone(preview.content), revision: draft.revision });
      showToast('备份已恢复到草稿，点击“保存并发布”后生效');
    } else {
      if (!window.confirm('替换会清空当前全部分类和书签，但保留文案与背景，确定继续吗？')) return;
      onChange(replaceNavigation(draft, preview.parsed));
      showToast('Card-Tab 数据已替换到草稿，请核对后保存');
    }
    setPreview(null);
  };
  const applyMerge = () => {
    if (preview?.kind !== 'card-tab') return;
    const result = mergeNavigation(draft, preview.parsed);
    onChange(result.content);
    showToast(`已合并 ${preview.stats.links - result.skipped} 个书签，跳过 ${result.skipped} 个重复项`);
    setPreview(null);
  };
  const date = new Date().toISOString().slice(0, 10);
  return (
    <>
      <SectionBlock title="导入备份 JSON" description="支持本站完整备份、Card-Tab 以及常见分类 + links 结构；可点击选择或直接把文件拖进来。文件只在本地解析，确认保存后才会发布。">
        <div
          className={`file-drop${dragging ? ' is-dragging' : ''}${reading ? ' is-reading' : ''}`}
          role="button"
          tabIndex={0}
          aria-busy={reading}
          aria-label="选择或拖入 JSON 文件进行导入"
          onClick={(event) => {
            // 隐藏 input 自己触发的 click 会冒泡回来，必须跳过，否则会重复打开文件选择框。
            if (reading || event.target === fileRef.current) return;
            fileRef.current?.click();
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (!reading) fileRef.current?.click();
          }}
          onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={(event) => { event.preventDefault(); if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false); }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            readFile(event.dataTransfer?.files?.[0]);
          }}
        >
          <FileJson size={25} strokeWidth={1.5} />
          <strong>{reading ? '正在读取文件…' : dragging ? '松开即可导入' : '选择或拖入 JSON 文件'}</strong>
          <span>{reading ? '正在本地解析备份，请稍候' : '先预览分类和书签数量，再决定如何导入'}</span>
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={(event) => readFile(event.target.files?.[0])} />
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {preview && (
          <div className="import-preview">
            <div className="import-preview-heading"><div><span>待导入文件</span><strong title={preview.filename}>{preview.filename}</strong></div><button type="button" className="icon-button" onClick={() => setPreview(null)} aria-label="取消导入"><X size={15} /></button></div>
            <div className="import-stats"><span><strong>{preview.stats.categories}</strong>分类</span><span><strong>{preview.stats.links}</strong>书签</span><span><strong>{preview.stats.private}</strong>私密</span></div>
            {preview.warnings.length > 0 && <div className="import-warnings"><strong>需要留意</strong>{preview.warnings.slice(0, 5).map((warning) => <p key={warning}>{warning}</p>)}{preview.warnings.length > 5 && <p>另有 {preview.warnings.length - 5} 条提示</p>}</div>}
            <p className="muted-note">{preview.kind === 'backup' ? '这是本站完整备份，恢复会替换所有站点内容。' : '合并会保留现有内容并按网址跳过重复项；替换只覆盖分类和书签。'}</p>
            <div className="button-row">
              {preview.kind === 'card-tab' && <button type="button" className="button secondary" onClick={applyMerge}>合并导入</button>}
              <button type="button" className="button danger-button" onClick={applyReplace}>{preview.kind === 'backup' ? '恢复此备份' : '替换现有导航'}</button>
            </div>
          </div>
        )}
      </SectionBlock>
      <SectionBlock title="导出与备份" description="完整备份保留所有文案、背景和二级标签；Card-Tab 格式用于与其他导航工具交换书签。">
        <div className="backup-options">
          <button type="button" onClick={() => downloadJson({ format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), content: draft }, `monster-panel-backup-${date}.json`)}>
            <Download size={19} /><span><strong>导出本站完整备份</strong><small>包含当前未保存草稿和私密书签</small></span>
          </button>
          <button type="button" onClick={() => downloadJson(toCardTab(draft), `cardtab-backup-${date}.json`)}>
            <FileJson size={19} /><span><strong>导出 Card-Tab JSON</strong><small>使用 links + categories 兼容结构</small></span>
          </button>
        </div>
        <p className="muted-note">上传的图片文件不包含在 JSON 中，跨服务器迁移时请同时备份 data/uploads 目录。</p>
      </SectionBlock>
    </>
  );
}

function AccountEditor({ showToast, onLogout }) {
  const [form, setForm] = useState({ currentPassword: '', nextPassword: '', confirm: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.nextPassword.length < 8) return setError('新密码至少需要 8 个字符');
    if (form.nextPassword !== form.confirm) return setError('两次输入的新密码不一致');
    setSaving(true);
    try {
      await api.changePassword(form.currentPassword, form.nextPassword);
      setForm({ currentPassword: '', nextPassword: '', confirm: '' });
      showToast('密码已修改，其他登录会话已注销');
    } catch (reason) {
      setError(reason.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <SectionBlock title="修改当前账号密码" description="修改后当前窗口保持登录，其他已登录窗口需要重新验证。">
        <form className="password-form" onSubmit={submit}>
          <label className="field"><span>当前密码</span><input type="password" autoComplete="current-password" value={form.currentPassword} onChange={(event) => setForm({ ...form, currentPassword: event.target.value })} /></label>
          <label className="field"><span>新密码</span><input type="password" autoComplete="new-password" value={form.nextPassword} onChange={(event) => setForm({ ...form, nextPassword: event.target.value })} placeholder="至少 8 个字符" /></label>
          <label className="field"><span>再次输入新密码</span><input type="password" autoComplete="new-password" value={form.confirm} onChange={(event) => setForm({ ...form, confirm: event.target.value })} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="button primary" disabled={saving}>{saving ? '正在修改…' : '修改密码'}</button>
        </form>
      </SectionBlock>
      <SectionBlock title="当前会话">
        <button type="button" className="button secondary" onClick={onLogout}><LogOut size={15} />退出管理员登录</button>
      </SectionBlock>
    </>
  );
}

function SubmissionsAdmin({ showToast }) {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('pending');
  const [loading, setLoading] = useState(false);

  const load = async (nextStatus = status) => {
    setLoading(true);
    try {
      setItems(await api.getSubmissions(nextStatus));
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(status); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const review = async (item, next) => {
    let note = '';
    if (next === 'rejected') {
      const input = window.prompt(`拒绝「${item.name}」的原因（可留空）`, '');
      if (input === null) return;
      note = input;
    }
    try {
      await api.reviewSubmission(item.id, { status: next, reviewNote: note });
      showToast(next === 'approved' ? '已通过并发布到分类' : '已拒绝该提交');
      await load(status);
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  return (
    <>
      <SectionBlock title="站点提交审核" description="通过后会自动加入目标分类，并发布到公开页面。">
        <div className="segmented-control">
          {[['pending', '待审核'], ['approved', '已通过'], ['rejected', '已拒绝'], ['', '全部']].map(([value, label]) => (
            <button type="button" key={value || 'all'} className={status === value ? 'active' : ''} onClick={() => setStatus(value)}>{label}</button>
          ))}
        </div>
        {loading ? <p className="muted-note">正在加载…</p> : items.length ? (
          <div className="submission-list">
            {items.map((item) => (
              <div className="submission-item" key={item.id}>
                <div className="submission-main">
                  <strong>{item.name}</strong>
                  <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url}</a>
                  <p>{item.description || '无简介'}</p>
                  <small>{item.displayName || item.username} · {new Date(item.createdAt).toLocaleString()} · {item.status}</small>
                  {item.reviewNote && <small>审核备注：{item.reviewNote}</small>}
                </div>
                {item.status === 'pending' && (
                  <div className="submission-actions">
                    <button type="button" className="button small primary" onClick={() => review(item, 'approved')}><Check size={14} />通过</button>
                    <button type="button" className="button small danger-button" onClick={() => review(item, 'rejected')}><X size={14} />拒绝</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : <p className="muted-note">当前没有{status === 'pending' ? '待审核' : ''}提交。</p>}
      </SectionBlock>
    </>
  );
}

function UsersAdmin({ showToast }) {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [roleDrafts, setRoleDrafts] = useState({});
  const [form, setForm] = useState({ username: '', password: '', displayName: '', roleIds: [] });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [userList, roleList] = await Promise.all([api.getUsers(), api.getRoleOptions()]);
      setUsers(userList);
      setRoles(roleList);
      setRoleDrafts(Object.fromEntries(userList.map((user) => [user.id, user.roles.map((role) => role.id)])));
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async (event) => {
    event.preventDefault();
    try {
      await api.createUser({ ...form, roleIds: form.roleIds });
      setForm({ username: '', password: '', displayName: '', roleIds: [] });
      showToast('用户已创建');
      await load();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const saveRoles = async (user) => {
    try {
      await api.updateUser(user.id, { roleIds: roleDrafts[user.id] || [] });
      showToast(`已更新 ${user.username} 的角色`);
      await load();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const toggleStatus = async (user) => {
    try {
      await api.updateUser(user.id, { status: user.status === 'active' ? 'disabled' : 'active' });
      showToast(user.status === 'active' ? '用户已停用' : '用户已启用');
      await load();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const resetPassword = async (user) => {
    const next = window.prompt(`为 ${user.username} 设置新密码（至少 8 位）`, '');
    if (next === null) return;
    try {
      await api.updateUser(user.id, { password: next });
      showToast('密码已重置，该用户的所有会话已注销');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const remove = async (user) => {
    if (!window.confirm(`确定删除用户「${user.username}」吗？该操作不可恢复。`)) return;
    try {
      await api.deleteUser(user.id);
      showToast('用户已删除');
      await load();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  return (
    <>
      <SectionBlock title="创建用户" description="新用户默认获得所选角色；不选角色时自动分配「注册用户」。">
        <form className="password-form" onSubmit={create}>
          <div className="form-grid two-columns">
            <label className="field"><span>用户名</span><input value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} placeholder="3–32 位，不含空格" /></label>
            <label className="field"><span>初始密码</span><input type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="至少 8 位" /></label>
          </div>
          <label className="field"><span>显示名称</span><input value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} placeholder="可选" /></label>
          <div className="role-checklist">
            <span>分配角色</span>
            {roles.map((role) => (
              <label key={role.id}>
                <input
                  type="checkbox"
                  checked={form.roleIds.includes(role.id)}
                  onChange={() => setForm((current) => ({
                    ...current,
                    roleIds: current.roleIds.includes(role.id)
                      ? current.roleIds.filter((id) => id !== role.id)
                      : [...current.roleIds, role.id],
                  }))}
                />
                {role.name}<small>{role.code}</small>
              </label>
            ))}
          </div>
          <button type="submit" className="button primary"><Plus size={14} />创建用户</button>
        </form>
      </SectionBlock>

      <SectionBlock title="用户列表" description="停用用户会立即注销其所有会话。">
        {loading ? <p className="muted-note">正在加载…</p> : (
          <div className="user-list">
            {users.map((user) => (
              <div className="user-item" key={user.id}>
                <div className="user-item-heading">
                  <strong>{user.displayName || user.username}</strong>
                  <span className={`user-status ${user.status}`}>{user.status === 'active' ? '正常' : '已停用'}</span>
                  <small>@{user.username}</small>
                </div>
                <div className="user-roles">
                  {roles.map((role) => (
                    <label key={role.id}>
                      <input
                        type="checkbox"
                        checked={(roleDrafts[user.id] || []).includes(role.id)}
                        onChange={() => setRoleDrafts((current) => {
                          const selected = new Set(current[user.id] || []);
                          if (selected.has(role.id)) selected.delete(role.id);
                          else selected.add(role.id);
                          return { ...current, [user.id]: [...selected] };
                        })}
                      />
                      {role.name}
                    </label>
                  ))}
                  <button type="button" className="text-button" onClick={() => saveRoles(user)}><Check size={13} />保存角色</button>
                </div>
                <div className="user-actions">
                  <button type="button" className="button small secondary" onClick={() => toggleStatus(user)}>{user.status === 'active' ? '停用' : '启用'}</button>
                  <button type="button" className="button small secondary" onClick={() => resetPassword(user)}>重置密码</button>
                  <button type="button" className="button small danger-button" onClick={() => remove(user)}><Trash2 size={13} />删除</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionBlock>
    </>
  );
}

function RoleEditor({ role, permissions, showToast, onChanged }) {
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description || '');
  const [permissionIds, setPermissionIds] = useState(role.permissions.map((permission) => permission.id));
  const [open, setOpen] = useState(false);

  const save = async () => {
    try {
      await api.updateRole(role.id, { name, description, permissionIds });
      showToast(`角色「${name}」已更新`);
      await onChanged();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  const remove = async () => {
    if (!window.confirm(`确定删除角色「${role.name}」吗？`)) return;
    try {
      await api.deleteRole(role.id);
      showToast('角色已删除');
      await onChanged();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  return (
    <div className="role-item">
      <div className="role-item-heading">
        <button type="button" className="role-summary" onClick={() => setOpen((value) => !value)}>
          <strong>{role.name}</strong>
          <span>{role.code}</span>
          <small>{role.userCount} 位用户 · {role.permissions.length} 项权限</small>
          {role.isSystem && <span className="system-badge">系统</span>}
        </button>
        <div className="role-actions">
          <button type="button" className="text-button" onClick={() => setOpen((value) => !value)}>{open ? '收起' : '编辑'}</button>
          {!role.isSystem && <button type="button" className="icon-button danger" onClick={remove} aria-label={`删除角色 ${role.name}`}><Trash2 size={14} /></button>}
        </div>
      </div>
      {open && (
        <div className="role-editor">
          <div className="form-grid two-columns">
            <label className="field"><span>角色名称</span><input value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label className="field"><span>角色编码</span><input value={role.code} readOnly /></label>
          </div>
          <label className="field"><span>说明</span><input value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          <div className="permission-groups">
            {Object.entries(permissions.reduce((groups, permission) => {
              if (!groups[permission.group]) groups[permission.group] = [];
              groups[permission.group].push(permission);
              return groups;
            }, {})).map(([group, items]) => (
              <div className="permission-group" key={group}>
                <strong>{group}</strong>
                {items.map((permission) => (
                  <label key={permission.id} title={permission.description}>
                    <input
                      type="checkbox"
                      checked={permissionIds.includes(permission.id)}
                      onChange={() => setPermissionIds((current) => (
                        current.includes(permission.id)
                          ? current.filter((id) => id !== permission.id)
                          : [...current, permission.id]
                      ))}
                    />
                    <span className="perm-name">{permission.name}</span>
                    <small>{permission.code}</small>
                  </label>
                ))}
              </div>
            ))}
          </div>
          <button type="button" className="button primary" onClick={save}><Save size={14} />保存角色</button>
        </div>
      )}
    </div>
  );
}

function RolesAdmin({ showToast }) {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', description: '', permissionIds: [] });

  const load = async () => {
    try {
      const [roleList, permissionList] = await Promise.all([api.getRoles(), api.getPermissions()]);
      setRoles(roleList);
      setPermissions(permissionList);
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async (event) => {
    event.preventDefault();
    try {
      await api.createRole(form);
      setForm({ code: '', name: '', description: '', permissionIds: [] });
      showToast('角色已创建');
      await load();
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  return (
    <>
      <SectionBlock title="新建角色" description="角色编码用于分类可见级别等配置，创建后不可修改。">
        <form className="password-form" onSubmit={create}>
          <div className="form-grid two-columns">
            <label className="field"><span>角色编码</span><input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="例如 editor" /></label>
            <label className="field"><span>角色名称</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="例如 内容编辑" /></label>
          </div>
          <label className="field"><span>说明</span><input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          <div className="permission-groups">
            {permissions.map((permission) => (
              <label key={permission.id} title={permission.description}>
                <input
                  type="checkbox"
                  checked={form.permissionIds.includes(permission.id)}
                  onChange={() => setForm((current) => ({
                    ...current,
                    permissionIds: current.permissionIds.includes(permission.id)
                      ? current.permissionIds.filter((id) => id !== permission.id)
                      : [...current.permissionIds, permission.id],
                  }))}
                />
                <span className="perm-name">{permission.name}</span><small>{permission.code}</small>
              </label>
            ))}
          </div>
          <button type="submit" className="button primary"><Plus size={14} />创建角色</button>
        </form>
      </SectionBlock>

      <SectionBlock title="现有角色" description="角色与权限变更会写入审计日志。">
        <div className="role-list">
          {roles.map((role) => (
            <RoleEditor key={role.id} role={role} permissions={permissions} showToast={showToast} onChanged={load} />
          ))}
        </div>
      </SectionBlock>
    </>
  );
}

function AuditAdmin({ showToast }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setLogs(await api.getAuditLogs());
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SectionBlock title="审计日志" description="记录用户、角色、权限、注册开关与提交审核等关键变更。">
      <div className="button-row">
        <button type="button" className="button secondary" onClick={load} disabled={loading}>{loading ? '正在刷新…' : '刷新日志'}</button>
      </div>
      <div className="audit-list">
        {logs.map((log) => (
          <div className="audit-item" key={log.id}>
            <div className="audit-heading"><strong>{log.action}</strong><span>{new Date(log.createdAt).toLocaleString()}</span></div>
            <p>{log.actorUsername || '系统'} · {log.entityType}{log.entityId ? ` · ${log.entityId}` : ''}</p>
            {Object.keys(log.detail || {}).length > 0 && <code>{JSON.stringify(log.detail)}</code>}
          </div>
        ))}
        {!logs.length && !loading && <p className="muted-note">暂无审计记录。</p>}
      </div>
    </SectionBlock>
  );
}

function SettingsAdmin({ showToast }) {
  const [settings, setSettings] = useState({ registrationEnabled: true });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setSettings(await api.getSettings());
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (enabled) => {
    try {
      setSettings(await api.saveSettings({ registrationEnabled: enabled }));
      showToast(enabled ? '已开放自助注册' : '已关闭自助注册');
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  return (
    <SectionBlock title="站点设置" description="关闭注册后，仅管理员可以在用户管理中创建账号。">
      <label className="toggle-field">
        <input
          type="checkbox"
          checked={settings.registrationEnabled}
          disabled={loading}
          onChange={(event) => save(event.target.checked)}
        />
        <span>允许游客自助注册</span>
      </label>
    </SectionBlock>
  );
}

export default function AdminPanel({
  draft,
  roles = [],
  session,
  permissions = [],
  dirty,
  saving,
  onChange,
  onSave,
  onClose,
  onLogout,
  showToast,
}) {
  const availableTabs = [
    { id: 'content', label: '页面文案', icon: Type, permission: 'content.edit', needsDraft: true },
    { id: 'categories', label: '分类书签', icon: ListTree, permission: 'content.edit', needsDraft: true },
    { id: 'appearance', label: '外观背景', icon: Palette, permission: 'content.edit', needsDraft: true },
    { id: 'data', label: '导入备份', icon: Database, permission: 'content.publish', needsDraft: true },
    { id: 'submissions', label: '提交审核', icon: Inbox, permission: 'submissions.review' },
    { id: 'users', label: '用户管理', icon: Users, permission: 'users.manage' },
    { id: 'roles', label: '角色权限', icon: UserCog, permission: 'roles.manage' },
    { id: 'audit', label: '审计日志', icon: ScrollText, permission: 'audit.view' },
    { id: 'settings', label: '站点设置', icon: Settings, permission: 'settings.manage' },
    { id: 'account', label: '账号安全', icon: ShieldCheck, permission: 'password.change_self' },
  ].filter((tab) => permissions.includes(tab.permission) && (!tab.needsDraft || draft));

  // 一级导航按使用场景分组；没有权限的标签不会生成对应分组。
  const navGroups = [
    { id: 'content', label: '内容', tabIds: ['content', 'categories', 'appearance', 'data'] },
    { id: 'operations', label: '运营', tabIds: ['submissions'] },
    { id: 'access', label: '用户与权限', tabIds: ['users', 'roles', 'audit'] },
    { id: 'system', label: '系统', tabIds: ['settings', 'account'] },
  ]
    .map((group) => ({
      ...group,
      tabs: group.tabIds
        .map((id) => availableTabs.find((tab) => tab.id === id))
        .filter(Boolean),
    }))
    .filter((group) => group.tabs.length > 0);

  const [activeTab, setActiveTab] = useState(availableTabs[0]?.id || '');
  const [editingLink, setEditingLink] = useState(null);
  const bodyRef = useRef(null);
  const navRef = useRef(null);
  const update = (recipe) => {
    if (!draft) return;
    const next = structuredClone(draft);
    recipe(next);
    onChange(next);
  };

  useEffect(() => {
    if (!availableTabs.some((tab) => tab.id === activeTab)) setActiveTab(availableTabs[0]?.id || '');
  }, [availableTabs, activeTab]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  // 移动端标签较多时，切换后把当前项滚动到可视区域中间。
  useEffect(() => {
    if (!window.matchMedia('(max-width: 820px)').matches) return;
    navRef.current?.querySelector('button.active')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [activeTab]);

  const canPublish = permissions.includes('content.publish');

  return (
    <>
      <div className="admin-backdrop" onClick={onClose} />
      <aside className="admin-panel" aria-label="导航站管理后台">
        <header className="admin-header">
          <div><span className="eyebrow">可视化管理</span><h2>编辑导航站</h2><p className="admin-user">{session?.user?.displayName || session?.user?.username} · 已登录</p></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭管理后台"><X size={20} /></button>
        </header>
        <div className="admin-shell">
          <nav className="admin-nav" aria-label="管理功能" ref={navRef}>
            {navGroups.map((group) => (
              <div className="admin-nav-group" key={group.id}>
                <span className="admin-nav-label">{group.label}</span>
                {group.tabs.map(({ id, label, icon: Icon }) => (
                  <button type="button" className={activeTab === id ? 'active' : ''} aria-current={activeTab === id ? 'page' : undefined} key={id} onClick={() => setActiveTab(id)}>
                    <Icon size={15} /><span>{label}</span>
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <div className="admin-main">
            {draft && (
              <div className="draft-notice"><span className={dirty ? 'unsaved-dot' : 'saved-dot'} />{dirty ? '当前是未保存草稿，公开页面尚未改变' : '所有更改已发布'}</div>
            )}
            <div className="admin-body" ref={bodyRef}>
              {activeTab === 'content' && draft && <ContentEditor draft={draft} update={update} />}
              {activeTab === 'categories' && draft && <CategoryManager draft={draft} update={update} onEditLink={setEditingLink} roles={roles} />}
              {activeTab === 'appearance' && draft && <AppearanceEditor draft={draft} update={update} showToast={showToast} />}
              {activeTab === 'data' && draft && <DataEditor draft={draft} onChange={onChange} showToast={showToast} />}
              {activeTab === 'submissions' && <SubmissionsAdmin showToast={showToast} />}
              {activeTab === 'users' && <UsersAdmin showToast={showToast} />}
              {activeTab === 'roles' && <RolesAdmin showToast={showToast} />}
              {activeTab === 'audit' && <AuditAdmin showToast={showToast} />}
              {activeTab === 'settings' && <SettingsAdmin showToast={showToast} />}
              {activeTab === 'account' && <AccountEditor showToast={showToast} onLogout={onLogout} />}
            </div>
            {draft && (
              <footer className="admin-footer">
                <span>{dirty ? '有未保存的修改' : '内容与线上版本一致'}</span>
                {canPublish && (
                  <button type="button" className="button primary save-button" disabled={!dirty || saving} onClick={onSave}><Save size={15} />{saving ? '正在保存…' : '保存并发布'}</button>
                )}
                {!canPublish && <span className="muted-note">当前角色可编辑但不能发布</span>}
              </footer>
            )}
          </div>
        </div>
      </aside>
      {editingLink && draft && (
        <LinkEditor
          initial={editingLink}
          categories={draft.categories}
          onClose={() => setEditingLink(null)}
          showToast={showToast}
          onSave={(link) => {
            update((next) => {
              const index = next.links.findIndex((item) => item.id === link.id);
              if (index === -1) next.links.push(link);
              else next.links[index] = link;
            });
            setEditingLink(null);
            showToast('书签已更新到草稿');
          }}
        />
      )}
    </>
  );
}
