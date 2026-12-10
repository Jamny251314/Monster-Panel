import { useState } from 'react';
import { Link2, Trash2 } from 'lucide-react';
import { startThemeTransition } from '../lib/theme-transition.js';
import { parseTweakcnTheme, resolveTweakcnThemeUrl } from '../../shared/tweakcn.js';

async function fetchThemeJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      // tweakcn 的 registry 路由会根据 Accept 返回不同内容，必须显式要求 JSON。
      headers: { accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`无法读取该主题（HTTP ${response.status}）`);
    return await response.text();
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('读取主题超时，请稍后重试或直接粘贴主题代码');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function ThemeSwatches({ theme }) {
  const light = theme.light || {};
  const dark = theme.dark || {};
  const colors = [
    light.background,
    light.primary || light.accent,
    dark.background,
    dark.primary || dark.accent,
  ].filter(Boolean);
  return (
    <span className="tweakcn-swatches" aria-hidden="true">
      {colors.map((color, index) => (
        <span className="tweakcn-swatch" style={{ background: color }} key={`${color}-${index}`} />
      ))}
    </span>
  );
}

export default function TweakcnThemeEditor({ theme, onChange, showToast }) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const applied = theme && typeof theme === 'object' ? theme : null;

  const apply = async () => {
    const value = input.trim();
    if (!value) {
      setError('请先粘贴 tweakcn 主题代码或链接');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const fetchUrl = resolveTweakcnThemeUrl(value);
      const text = fetchUrl ? await fetchThemeJson(fetchUrl) : value;
      const parsed = parseTweakcnTheme(text, { source: fetchUrl || 'paste' });
      startThemeTransition();
      onChange(parsed);
      setInput('');
      showToast(`已应用 tweakcn 主题「${parsed.name}」到草稿，保存发布后对访客生效`);
    } catch (reason) {
      setError(reason?.message || '主题解析失败，请检查内容是否完整');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="editor-section">
      <div className="editor-section-heading">
        <h3>tweakcn 主题</h3>
        <p>从 tweakcn.com 导出主题并替换全站配色。只有管理员可以应用或移除主题，访客仅能切换明暗模式。</p>
      </div>

      {applied && (
        <div className="tweakcn-current">
          <div className="tweakcn-current-heading">
            <ThemeSwatches theme={applied} />
            <div>
              <strong>{applied.name || 'tweakcn 主题'}</strong>
              <span>已应用到草稿，保存并发布后生效</span>
            </div>
            <button
              type="button"
              className="icon-button danger"
              aria-label="移除 tweakcn 主题"
              onClick={() => {
                startThemeTransition();
                onChange(null);
                setError('');
                showToast('已移除 tweakcn 主题，保存发布后恢复默认配色');
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
          {applied.source && /^https:\/\/(www\.)?tweakcn\.com\//i.test(applied.source) && (
            <a className="tweakcn-source" href={applied.source} target="_blank" rel="noopener noreferrer">
              <Link2 size={12} />{applied.source}
            </a>
          )}
        </div>
      )}

      <label className="field">
        <span>主题代码或链接</span>
        <textarea
          rows={4}
          value={input}
          onChange={(event) => { setInput(event.target.value); setError(''); }}
          placeholder={'在 tweakcn.com 点击 Code 复制 CSS / JSON，或粘贴 https://tweakcn.com/themes/... 分享链接'}
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="button-row">
        <button type="button" className="button secondary" disabled={loading} onClick={apply}>
          <Link2 size={15} />{loading ? '正在读取主题…' : applied ? '替换当前主题' : '应用 tweakcn 主题'}
        </button>
      </div>
      <p className="muted-note">
        支持 tweakcn 导出的 CSS 变量、shadcn registry JSON 和主题分享链接；主题会写入站点内容，只有登录后的管理员可以修改。
      </p>
    </section>
  );
}
