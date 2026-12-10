import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp, ChevronDown, ChevronLeft, ChevronRight, FolderHeart, LockKeyhole, LogIn, LogOut, Music2, Pause, Play,
  Search, Send, Settings2, SkipBack, SkipForward, Star, Volume2, X,
} from 'lucide-react';
import ThemeControl from './ThemeControl.jsx';
import { startThemeTransition } from '../lib/theme-transition.js';
import { tweakcnToCss } from '../../shared/tweakcn.js';

function Brand() {
  return (
    <svg className="brand-mark" viewBox="0 0 36 36" aria-hidden="true">
      <path d="M8 27V10l10 12 10-12v17" />
    </svg>
  );
}

function LinkCard({ link, privateLabel, canFavorite = false, isFavorite = false, onToggleFavorite }) {
  const [iconFailed, setIconFailed] = useState(false);
  let fallbackIcon = '';
  try {
    fallbackIcon = `${new URL(link.url).origin}/favicon.ico`;
  } catch {
    fallbackIcon = '';
  }
  const icon = link.icon || fallbackIcon;
  return (
    <div className={`link-card${canFavorite ? ' has-favorite' : ''}`}>
      <a className="link-card-link" href={link.url} target="_blank" rel="noopener noreferrer" title={link.name}>
        <span className="link-card-top">
          <span className="site-icon">
            {icon && !iconFailed ? (
              <img src={icon} alt="" loading="lazy" onError={() => setIconFailed(true)} />
            ) : (
              <span>{link.name.trim().slice(0, 1).toUpperCase()}</span>
            )}
          </span>
          <span className="link-name">{link.name}</span>
          {link.isPrivate && <LockKeyhole className="private-icon" size={12} aria-label={privateLabel} />}
        </span>
        <span className="link-description">{link.description || new URL(link.url).hostname}</span>
      </a>
      {canFavorite && (
        <button
          type="button"
          className={`favorite-toggle${isFavorite ? ' active' : ''}`}
          aria-label={isFavorite ? `取消收藏 ${link.name}` : `收藏 ${link.name}`}
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite(link.id)}
        >
          <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      )}
    </div>
  );
}

function SubmitSiteDialog({ categories, onClose, onSubmit }) {
  const [form, setForm] = useState({
    name: '',
    url: '',
    description: '',
    categoryId: categories[0]?.id || '',
    tabId: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const category = categories.find((item) => item.id === form.categoryId);
  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      await onSubmit({
        ...form,
        tabId: form.tabId || null,
        categoryId: form.categoryId || null,
      });
      onClose();
    } catch (reason) {
      setError(reason?.message || '提交失败，请稍后重试');
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog-card" role="dialog" aria-modal="true" aria-labelledby="submit-site-title" onClick={(event) => event.stopPropagation()}>
        <header className="dialog-heading">
          <div><span className="eyebrow">提交站点</span><h2 id="submit-site-title">推荐一个网站</h2></div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭"><X size={18} /></button>
        </header>
        <form className="dialog-form" onSubmit={submit}>
          <label className="field"><span>站点名称</span><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="例如 Monster Tools" autoFocus /></label>
          <label className="field"><span>网址</span><input value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} placeholder="https://" inputMode="url" /></label>
          <label className="field"><span>简介</span><textarea rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="一句话说明这个站点" /></label>
          <div className="form-grid two-columns">
            <label className="field"><span>建议分类</span>
              <select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value, tabId: '' })}>
                {categories.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="field"><span>建议标签</span>
              <select value={form.tabId} onChange={(event) => setForm({ ...form, tabId: event.target.value })}>
                <option value="">未分组</option>
                {(category?.tabs || []).map((tab) => <option value={tab.id} key={tab.id}>{tab.name}</option>)}
              </select>
            </label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="button secondary" onClick={onClose}>取消</button>
            <button type="submit" className="button primary" disabled={saving}>{saving ? '正在提交…' : '提交审核'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RecommendationCarousel({ recommendation }) {
  const items = recommendation.items || [];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = items.length;

  useEffect(() => {
    if (index > count - 1) setIndex(0);
  }, [count, index]);

  useEffect(() => {
    if (paused || count <= 1) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % count);
    }, 3800);
    return () => window.clearInterval(timer);
  }, [paused, count]);

  if (!count) return null;
  const safeIndex = Math.min(index, count - 1);
  const go = (next) => setIndex((next + count) % count);

  return (
    <aside
      className="recommendation-carousel glass-panel"
      aria-label={recommendation.title}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="recommendation-heading recommendation-heading-row">
        <div>
          <span>{recommendation.eyebrow}</span>
          <h2>{recommendation.title}</h2>
        </div>
        {count > 1 && (
          <div className="carousel-actions">
            <button type="button" className="carousel-nav" aria-label="上一条推荐" onClick={() => go(safeIndex - 1)}>
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="carousel-nav" aria-label="下一条推荐" onClick={() => go(safeIndex + 1)}>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      <div className="recommendation-viewport">
        <div className="recommendation-track" style={{ transform: `translateX(-${safeIndex * 100}%)` }}>
          {items.map((item) => (
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="recommendation-slide" key={item.id}>
              {item.imageUrl ? (
                <img className="recommendation-image" src={item.imageUrl} alt="" />
              ) : (
                <span className="recommendation-placeholder" aria-hidden="true">
                  <span>{item.title.slice(0, 1)}</span>
                </span>
              )}
              <span className="recommendation-copy">
                <span className="recommendation-badge">{item.badge}</span>
                <strong>{item.title}</strong>
                <span>{item.description}</span>
              </span>
            </a>
          ))}
        </div>
      </div>

      {count > 1 && (
        <div className="carousel-dots" aria-label="推荐轮播分页">
          {items.map((item, dotIndex) => (
            <button
              type="button"
              key={item.id}
              className={dotIndex === safeIndex ? 'active' : ''}
              aria-label={`切换到第 ${dotIndex + 1} 条推荐`}
              aria-pressed={dotIndex === safeIndex}
              onClick={() => setIndex(dotIndex)}
            />
          ))}
        </div>
      )}
    </aside>
  );
}

const MUSIC_SOURCES = [
  { id: 'hot', name: '最新热歌', note: '网易云热歌榜', api: 'https://api.injahow.cn/meting/?server=netease&type=playlist&id=3778678' },
  { id: 'new', name: '飙升热门', note: '网易云飙升榜', api: 'https://api.injahow.cn/meting/?server=netease&type=playlist&id=19723756' },
  { id: 'light', name: '轻音乐', note: '轻音乐歌单', api: 'https://api.injahow.cn/meting/?server=netease&type=playlist&id=26467411' },
];

function dailySeed() {
  const now = new Date();
  const y = now.getFullYear();
  const start = new Date(y, 0, 0);
  const day = Math.floor((now - start) / 86400000);
  return y * 1000 + day;
}

function pickDailyTracks(tracks, count = 12) {
  if (!Array.isArray(tracks) || tracks.length === 0) return [];
  const seed = dailySeed();
  const scored = tracks
    .filter((t) => t && t.url && t.name)
    .map((t, i) => ({ t, score: ((i + 1) * 9301 + seed * 49297) % 233280 }));
  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, Math.min(count, scored.length)).map(({ t }) => ({
    title: t.name,
    artist: t.artist || '未知歌手',
    url: t.url,
    pic: t.pic || '',
  }));
}

function formatTime(value) {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function MusicPlayer() {
  const audioRef = useRef(null);
  const shouldAutoPlayRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [sourceId, setSourceId] = useState('hot');
  const [tracks, setTracks] = useState([]);
  const [trackIndex, setTrackIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.7);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const track = tracks[trackIndex] || null;
  const source = MUSIC_SOURCES.find((item) => item.id === sourceId) || MUSIC_SOURCES[0];

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const order = [source, ...MUSIC_SOURCES.filter((item) => item.id !== source.id)];
        let picked = [];
        let used = source;
        for (const candidate of order) {
          try {
            const res = await fetch(candidate.api);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            picked = pickDailyTracks(Array.isArray(data) ? data : []);
            if (picked.length) { used = candidate; break; }
          } catch {
            // try next source
          }
        }
        if (!picked.length) throw new Error('empty');
        if (!cancelled) {
          setTracks(picked);
          setTrackIndex(0);
          if (used.id !== source.id) setError(`已切换到${used.name}（原来源不可用）`);
        }
      } catch {
        if (!cancelled) {
          setError('音乐加载失败，可稍后重试');
          setTracks([
            { title: '轻音乐电台', artist: '在线电台', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', pic: '' },
          ]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [sourceId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    audio.load();
    setCurrentTime(0);
    setDuration(0);
    if (shouldAutoPlayRef.current || playing) {
      shouldAutoPlayRef.current = false;
      audio.play().catch(() => setPlaying(false));
    }
  }, [trackIndex, track?.url]); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  };

  const changeTrack = (nextIndex, autoplay = playing) => {
    const count = tracks.length;
    if (!count) return;
    shouldAutoPlayRef.current = autoplay;
    if (autoplay) setPlaying(true);
    setTrackIndex((nextIndex + count) % count);
  };

  return (
    <div className={`music-player glass-panel ${open ? 'open' : ''}`}>
      {track?.url ? (
        <audio
          ref={audioRef}
          src={track.url}
          preload="none"
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onEnded={() => changeTrack(trackIndex + 1, true)}
          onPause={() => setPlaying(false)}
          onPlay={() => setPlaying(true)}
          onError={() => { if (tracks.length > 1) changeTrack(trackIndex + 1, playing); }}
        />
      ) : null}
      <button type="button" className="music-toggle" onClick={() => setOpen((v) => !v)} aria-label={open ? '收起音乐播放器' : '展开音乐播放器'}>
        <Music2 size={16} />
        <span>{open ? '收起音乐' : '今日音乐'}</span>
        {!open && tracks.length > 0 && <span className="music-badge">每日推荐</span>}
      </button>
      {open && (
        <div className="music-body">
          <div className="music-source-tabs" aria-label="音乐来源">
            {MUSIC_SOURCES.map((item) => (
              <button
                type="button"
                key={item.id}
                className={item.id === sourceId ? 'active' : ''}
                onClick={() => { if (item.id !== sourceId) { setPlaying(false); shouldAutoPlayRef.current = false; setSourceId(item.id); } }}
              >
                {item.name}
              </button>
            ))}
          </div>
          <div className="music-meta">
            <div className="music-title-marquee" title={track?.title || '暂无可播放音乐'}>
              <div className={track?.title && track.title.length > 14 ? 'music-title-track is-scrolling' : 'music-title-track'}>
                <span>{loading ? '正在加载每日推荐...' : (track?.title || '暂无可播放音乐')}</span>
                {track?.title && track.title.length > 14 && <span aria-hidden="true">{track.title}</span>}
              </div>
            </div>
            <span className="music-artist-line">{track?.artist || (error || `${source.note} ? 每日自动刷新`)}</span>
          </div>
          <div className="music-progress-row">
            <input
              className="music-progress"
              type="range"
              min="0"
              max={duration || 0}
              step="1"
              value={Math.min(currentTime, duration || 0)}
              onChange={(e) => {
                const audio = audioRef.current;
                if (!audio) return;
                audio.currentTime = Number(e.target.value);
                setCurrentTime(audio.currentTime);
              }}
              aria-label="播放进度"
            />
            <div className="music-time">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
          <div className="music-controls">
            <button type="button" className="music-icon-btn" onClick={() => changeTrack(trackIndex - 1)} aria-label="上一首"><SkipBack size={15} /></button>
            <button type="button" className="music-icon-btn primary" onClick={togglePlay} aria-label={playing ? '暂停' : '播放'} disabled={!track}>
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button type="button" className="music-icon-btn" onClick={() => changeTrack(trackIndex + 1)} aria-label="下一首"><SkipForward size={15} /></button>
            <label className="music-volume" aria-label="音量">
              <Volume2 size={14} />
              <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
            </label>
          </div>
          <div className="music-playlist" aria-label="每日推荐列表">
            {tracks.map((item, i) => (
              <button
                type="button"
                key={`${item.url}-${i}`}
                className={i === trackIndex ? 'music-track active' : 'music-track'}
                onClick={() => changeTrack(i, true)}
                title={item.title}
              >
                <span className="music-track-index">{i + 1}</span>
                <span className="music-track-title-wrap">
                  <span className={item.title.length > 12 ? 'music-track-title is-scrolling' : 'music-track-title'}>
                    <span>{item.title}</span>
                    {item.title.length > 12 && <span aria-hidden="true">{item.title}</span>}
                  </span>
                </span>
                <span className="music-track-artist">{item.artist}</span>
              </button>
            ))}
          </div>
          <p className="music-source-note">来源：{source.note}?Meting ?? API?? 每日自动刷新推荐</p>
        </div>
      )}
    </div>
  );
}

function presetTone(preset) {
  // light backgrounds
  if (preset === 'mist' || preset === 'blue' || preset === 'violet') return 'light';
  return 'light';
}

function imageAverageLuminance(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    // Only probe same-origin/data/blob images to avoid noisy CORS console errors.
    // Cross-origin background images still render fine; we fall back to theme tone.
    try {
      const parsed = new URL(url, window.location.href);
      const sameOrigin = parsed.origin === window.location.origin;
      const safeScheme = parsed.protocol === 'data:' || parsed.protocol === 'blob:';
      if (!sameOrigin && !safeScheme) return resolve(null);
    } catch {
      return resolve(null);
    }
    const img = new Image();
    img.decoding = 'async';
    const done = (value) => resolve(value);
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 16;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return done(null);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let total = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3] / 255;
          if (alpha < 0.1) continue;
          const r = data[i] / 255;
          const g = data[i + 1] / 255;
          const b = data[i + 2] / 255;
          // relative luminance
          total += 0.2126 * r + 0.7152 * g + 0.0722 * b;
          count += 1;
        }
        if (!count) return done(null);
        done(total / count);
      } catch {
        // CORS-tainted image/canvas is expected for some hosts; fall back silently.
        done(null);
      }
    };
    img.onerror = () => done(null);
    img.src = url;
  });
}

export default function PublicSite({
  content,
  showPrivate = false,
  session = { authenticated: false, permissions: [] },
  canOpenAdmin = false,
  favoriteIds = new Set(),
  space = null,
  onToggleFavorite,
  onOpenAdmin,
  onOpenLogin,
  onLogout,
  onOpenSpace,
  onSubmitSite,
  theme,
}) {
  const { site, appearance } = content;
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState(content.categories[0]?.id || '');
  const [activeTabs, setActiveTabs] = useState({});
  const [showBackTop, setShowBackTop] = useState(false);
  const [bgTone, setBgTone] = useState('light');
  const [submitOpen, setSubmitOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const canFavorite = Boolean(onToggleFavorite) && session.permissions.includes('favorites.manage');
  const displayName = session.user?.displayName || session.user?.username || '账户';
  const accountInitial = displayName.trim().slice(0, 1).toUpperCase() || 'U';
  const accountRoleLabel = session.roles?.includes('admin') ? '管理员' : '注册用户';
  const searchRef = useRef(null);
  const categoryTabsRef = useRef(null);
  const categoryTabRefs = useRef({});
  const accountRef = useRef(null);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const closeOnPointer = (event) => {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      setAccountOpen(false);
      accountRef.current?.querySelector('.account-trigger')?.focus();
    };
    document.addEventListener('pointerdown', closeOnPointer);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnPointer);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [accountOpen]);

  useEffect(() => {
    if (!session.authenticated) setAccountOpen(false);
  }, [session.authenticated]);

  useEffect(() => {
    const focusSearch = (event) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener('keydown', focusSearch);
    return () => document.removeEventListener('keydown', focusSearch);
  }, []);

  useEffect(() => {
    document.title = site.pageTitle;
  }, [site.pageTitle]);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 520);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!content.categories.some((category) => category.id === activeCategory)) {
      setActiveCategory(content.categories[0]?.id || '');
    }
  }, [content.categories, activeCategory]);

  const visibleLinks = useMemo(
    () => content.links.filter((link) => showPrivate || !link.isPrivate),
    [content.links, showPrivate],
  );

  const normalizedQuery = query.trim().toLocaleLowerCase('zh-CN');
  const matchingLinks = useMemo(() => {
    if (!normalizedQuery) return visibleLinks;
    return visibleLinks.filter((link) => {
      const category = content.categories.find((item) => item.id === link.categoryId);
      const tab = category?.tabs.find((item) => item.id === link.tabId);
      return [link.name, link.description, link.url, category?.name, tab?.name]
        .filter(Boolean)
        .some((value) => value.toLocaleLowerCase('zh-CN').includes(normalizedQuery));
    });
  }, [content.categories, normalizedQuery, visibleLinks]);

  const scrollToCategory = (id) => {
    setActiveCategory(id);
    requestAnimationFrame(() => {
      document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const revealCategoryTab = (id, behavior = 'smooth') => {
    const container = categoryTabsRef.current;
    const button = categoryTabRefs.current[id];
    if (!container || !button) return;
    const tabs = Array.from(container.querySelectorAll('button[data-category-id]'));
    const index = tabs.findIndex((item) => item.dataset.categoryId === id);
    if (index === -1) return;

    const containerRect = container.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    const leftEdge = containerRect.left + 12;
    const rightEdge = containerRect.right - 12;
    const isFirstVisible = buttonRect.left <= leftEdge + 1;
    const isLastVisible = buttonRect.right >= rightEdge - 1;

    if (isFirstVisible && index > 0) {
      const prev = tabs[index - 1];
      const delta = prev.getBoundingClientRect().left - containerRect.left - 12;
      container.scrollTo({ left: Math.max(0, container.scrollLeft + delta), behavior });
      return;
    }

    if (isLastVisible && index < tabs.length - 1) {
      const next = tabs[index + 1];
      const delta = next.getBoundingClientRect().right - containerRect.right + 12;
      container.scrollTo({ left: Math.max(0, container.scrollLeft + delta), behavior });
    }
  };

  const renderedCategories = content.categories.filter((category) => (
    !normalizedQuery || matchingLinks.some((link) => link.categoryId === category.id)
  ));
  const currentCategory = renderedCategories.find((category) => category.id === activeCategory) || renderedCategories[0] || null;
  const displayedCategories = normalizedQuery ? renderedCategories : (currentCategory ? [currentCategory] : []);
  const hasSearchResults = !normalizedQuery || matchingLinks.length > 0;

  useEffect(() => {
    // When not searching we only render the active category, so no scroll-spy is needed.
    // Keep activeCategory valid if categories change.
    if (!renderedCategories.some((category) => category.id === activeCategory)) {
      setActiveCategory(renderedCategories[0]?.id || '');
    }
  }, [renderedCategories, activeCategory, normalizedQuery]);
  const customBackground = appearance.type !== 'preset' && appearance.url;
  const baseOverlay = theme.resolvedTheme === 'dark' ? appearance.darkOverlay : appearance.lightOverlay;
  const tweakcnCss = useMemo(() => tweakcnToCss(appearance.tweakcn), [appearance.tweakcn]);
  const hasTweakcnTheme = tweakcnCss !== '';

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!customBackground) {
        if (!cancelled) setBgTone(presetTone(appearance.preset));
        return;
      }
      const luminance = await imageAverageLuminance(appearance.url);
      if (cancelled) return;
      if (typeof luminance !== 'number') {
        // CORS or load failure: fall back to theme assumption
        setBgTone(theme.resolvedTheme === 'dark' ? 'dark' : 'light');
        return;
      }
      setBgTone(luminance < 0.52 ? 'dark' : 'light');
    };
    run();
    return () => { cancelled = true; };
  }, [customBackground, appearance.url, appearance.preset, theme.resolvedTheme]);

  const overlay = customBackground
    ? Math.min(0.9, baseOverlay + (bgTone === 'dark' ? 0.18 : 0.06))
    : baseOverlay;

  const visualSignature = `${appearance.type}|${appearance.preset}|${tweakcnCss}`;
  const previousVisualRef = useRef(null);

  useLayoutEffect(() => {
    if (previousVisualRef.current === null) {
      previousVisualRef.current = visualSignature;
      return;
    }
    if (previousVisualRef.current === visualSignature) return;
    previousVisualRef.current = visualSignature;
    startThemeTransition();
  }, [visualSignature]);

  useEffect(() => {
    // 让移动端浏览器的状态栏颜色跟随当前主题
    const meta = document.querySelector('meta[name="theme-color"]');
    const background = document.querySelector('.site-background');
    if (!meta || !background) return;
    const color = getComputedStyle(background).getPropertyValue('--page-bg').trim();
    if (color) meta.setAttribute('content', color);
  }, [theme.resolvedTheme, visualSignature]);

  return (
    <div
      className={`public-site${hasTweakcnTheme ? ' tweakcn-theme' : ''}`}
      data-bg-tone={hasTweakcnTheme ? undefined : bgTone}
    >
      {hasTweakcnTheme && <style>{tweakcnCss}</style>}
      <div
        className={`site-background ${customBackground ? 'custom-background' : `preset-${appearance.preset}`}`}
        style={{
          '--custom-background': customBackground ? `url(${JSON.stringify(appearance.url)})` : 'none',
          '--background-overlay': overlay,
        }}
        aria-hidden="true"
      >
        <span className="background-orb orb-one" />
        <span className="background-orb orb-two" />
        <span className="background-geometry geometry-one" />
        <span className="background-geometry geometry-two" />
      </div>

      <header className="site-header page-width">
        <a className="brand" href="#top" aria-label={site.brandName}>
          <Brand />
          <strong>{site.brandName}</strong>
          <span>{site.brandSub}</span>
        </a>
        <nav className="top-navigation" aria-label="顶部导航">
          {site.topLinks.map((link) => (
            <a href={link.url} target="_blank" rel="noopener noreferrer" key={link.id}>{link.label}</a>
          ))}
          <div className="nav-actions">
            {session.authenticated ? (
              <>
                {session.permissions.includes('submissions.create') && (
                  <button type="button" className="nav-cta" onClick={() => setSubmitOpen(true)}>
                    <Send size={14} />
                    <span>提交站点</span>
                  </button>
                )}
                <div className="account-menu" ref={accountRef}>
                  <button
                    type="button"
                    className={`account-trigger${accountOpen ? ' open' : ''}`}
                    aria-haspopup="menu"
                    aria-expanded={accountOpen}
                    onClick={() => setAccountOpen((open) => !open)}
                  >
                    <span className="account-avatar" aria-hidden="true">{accountInitial}</span>
                    <span className="account-name">{displayName}</span>
                    <ChevronDown className="account-chevron" size={14} />
                  </button>
                  {accountOpen && (
                    <div className="account-popover" role="menu" aria-label="账户菜单">
                      <div className="account-popover-head">
                        <strong>{displayName}</strong>
                        <small>@{session.user?.username || 'account'} · {accountRoleLabel}</small>
                      </div>
                      {session.permissions.includes('space.manage') && (
                        <button type="button" role="menuitem" className="account-item" onClick={() => { setAccountOpen(false); onOpenSpace(); }}>
                          <FolderHeart size={16} />
                          <span>我的空间</span>
                          {Boolean(space?.favorites?.length) && <em>{space.favorites.length}</em>}
                        </button>
                      )}
                      {canOpenAdmin && (
                        <button type="button" role="menuitem" className="account-item" onClick={() => { setAccountOpen(false); onOpenAdmin(); }}>
                          <Settings2 size={16} />
                          <span>{site.labels.manage}</span>
                        </button>
                      )}
                      {(session.permissions.includes('space.manage') || canOpenAdmin) && <div className="account-separator" />}
                      <button type="button" role="menuitem" className="account-item danger" onClick={() => { setAccountOpen(false); onLogout(); }}>
                        <LogOut size={16} />
                        <span>退出登录</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <button type="button" className="nav-cta" onClick={onOpenLogin}>
                <LogIn size={14} />
                <span>登录 / 注册</span>
              </button>
            )}
          </div>
        </nav>
      </header>

      <main id="top">
        <section className="hero hero-layout page-width">
          <div className="hero-copy">
            <h1>
              <span>{site.hero.accent}</span>
              <strong>{site.hero.main}</strong>
            </h1>
            <p>{site.hero.description}</p>
            <label className="search-box">
              <Search size={17} strokeWidth={1.8} />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={site.search.placeholder}
                aria-label={site.search.placeholder}
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label={site.labels.clearSearch}>
                  <X size={15} />
                </button>
              )}
              <kbd>/</kbd>
            </label>
          </div>
          <RecommendationCarousel recommendation={site.recommendation} />
        </section>

        <div className="navigation-layout page-width">
          <nav className="category-tabs-bar glass-panel" aria-label="网站分类" ref={categoryTabsRef}>
            <div className="category-tabs">
              {renderedCategories.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  data-category-id={category.id}
                  ref={(node) => {
                    if (node) categoryTabRefs.current[category.id] = node;
                    else delete categoryTabRefs.current[category.id];
                  }}
                  className={activeCategory === category.id ? 'active' : ''}
                  onClick={() => {
                    scrollToCategory(category.id);
                    revealCategoryTab(category.id);
                  }}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </nav>

          <div className="sections-shell glass-panel">
            {hasSearchResults ? displayedCategories.map((category) => {
              const categoryLinks = matchingLinks.filter((link) => link.categoryId === category.id);
              const selectedTab = activeTabs[category.id] || 'all';
              const hasUncategorized = categoryLinks.some((link) => link.tabId === null);
              const displayedLinks = normalizedQuery || selectedTab === 'all'
                ? categoryLinks
                : categoryLinks.filter((link) => (
                  selectedTab === 'uncategorized' ? link.tabId === null : link.tabId === selectedTab
                ));
              const showGroupedSecondary = !normalizedQuery && selectedTab === 'all' && category.tabs.length > 0;
              const secondaryGroups = showGroupedSecondary
                ? [
                    ...category.tabs.map((tab) => ({
                      id: tab.id,
                      name: tab.name,
                      links: categoryLinks.filter((link) => link.tabId === tab.id),
                    })).filter((group) => group.links.length > 0),
                    ...(hasUncategorized ? [{
                      id: 'uncategorized',
                      name: site.labels.uncategorized,
                      links: categoryLinks.filter((link) => link.tabId === null),
                    }] : []),
                  ]
                : [];
              return (
                <section className="category-section is-active" id={`section-${category.id}`} key={category.id}>
                  <div className="section-heading">
                    <h2>{category.name}</h2>
                    <span className="section-line" />
                  </div>
                  {!normalizedQuery && category.tabs.length > 0 && (
                    <div className="tab-list" role="tablist" aria-label={`${category.name}二级分类`}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={selectedTab === 'all'}
                        className={selectedTab === 'all' ? 'active' : ''}
                        onClick={() => setActiveTabs((tabs) => ({ ...tabs, [category.id]: 'all' }))}
                      >
                        {site.labels.all}
                      </button>
                      {category.tabs.map((tab) => (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={selectedTab === tab.id}
                          className={selectedTab === tab.id ? 'active' : ''}
                          key={tab.id}
                          onClick={() => setActiveTabs((tabs) => ({ ...tabs, [category.id]: tab.id }))}
                        >
                          {tab.name}
                        </button>
                      ))}
                      {hasUncategorized && (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={selectedTab === 'uncategorized'}
                          className={selectedTab === 'uncategorized' ? 'active' : ''}
                          onClick={() => setActiveTabs((tabs) => ({ ...tabs, [category.id]: 'uncategorized' }))}
                        >
                          {site.labels.uncategorized}
                        </button>
                      )}
                    </div>
                  )}
                  {showGroupedSecondary ? (
                    secondaryGroups.length ? secondaryGroups.map((group) => (
                      <div className="secondary-group" key={group.id}>
                        <div className="secondary-heading">
                          <h3>{group.name}</h3>
                          <span>{group.links.length}</span>
                        </div>
                        <div className="link-grid">
                          {group.links.map((link) => (
                            <LinkCard
                              link={link}
                              privateLabel={site.labels.private}
                              key={link.id}
                              canFavorite={canFavorite}
                              isFavorite={favoriteIds.has(link.id)}
                              onToggleFavorite={onToggleFavorite}
                            />
                          ))}
                        </div>
                      </div>
                    )) : <p className="empty-category">{site.labels.emptyCategory}</p>
                  ) : displayedLinks.length ? (
                    <div className="link-grid">
                      {displayedLinks.map((link) => (
                        <LinkCard
                          link={link}
                          privateLabel={site.labels.private}
                          key={link.id}
                          canFavorite={canFavorite}
                          isFavorite={favoriteIds.has(link.id)}
                          onToggleFavorite={onToggleFavorite}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="empty-category">{site.labels.emptyCategory}</p>
                  )}
                </section>
              );
            }) : (
              <div className="empty-search">
                <Search size={26} strokeWidth={1.5} />
                <h2>{site.search.emptyTitle}</h2>
                <p>{site.search.emptyText}</p>
                <button type="button" onClick={() => setQuery('')}>{site.labels.clearSearch}</button>
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="site-footer page-width">
        <div className="footer-brand"><Brand /><strong>{site.footer.brand}</strong></div>
        <div className="footer-links">
          {site.footer.links.map((link) => (
            <a href={link.url} target="_blank" rel="noopener noreferrer" key={link.id}>{link.label}</a>
          ))}
        </div>
        <p>{site.footer.copyright}</p>
        {site.footer.recordText && (
          <a className="record-link" href={site.footer.recordUrl || undefined} target="_blank" rel="noopener noreferrer">{site.footer.recordText}</a>
        )}
      </footer>

      <MusicPlayer />

      {submitOpen && (
        <SubmitSiteDialog
          categories={content.categories}
          onClose={() => setSubmitOpen(false)}
          onSubmit={onSubmitSite}
        />
      )}

      <div className="floating-controls">
        <ThemeControl preference={theme.preference} setPreference={theme.setPreference} labels={site.labels} />
        {showBackTop && (
          <button type="button" className="round-control" aria-label={site.labels.backToTop} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <ArrowUp size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
