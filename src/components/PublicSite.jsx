import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp, ChevronDown, ChevronLeft, ChevronRight, FolderHeart, LockKeyhole, LogIn, LogOut, Music2, Pause, Play,
  Search, Send, Settings2, SkipBack, SkipForward, Star, Volume2, X,
} from 'lucide-react';
import ThemeControl from './ThemeControl.jsx';
import MonsterLogo from './MonsterLogo.jsx';
import { startThemeTransition } from '../lib/theme-transition.js';
import { tweakcnToCss } from '../../shared/tweakcn.js';

const MY_SPACE_CATEGORY_ID = 'my-space';

function LinkCard({ link, privateLabel, canFavorite = false, isFavorite = false, onToggleFavorite }) {
  const [iconFailed, setIconFailed] = useState(false);
  let fallbackIcon = '';
  let fallbackHost = '';
  try {
    const parsedUrl = new URL(link.url);
    fallbackIcon = `${parsedUrl.origin}/favicon.ico`;
    fallbackHost = parsedUrl.hostname;
  } catch {
    fallbackIcon = '';
    fallbackHost = '';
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
        <span className="link-description">{link.description || fallbackHost || link.url}</span>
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

function PersonalSpaceGrid({ categories, links, labels, searching }) {
  const uncategorizedLabel = labels.uncategorized || '未分组';
  const categoryGroups = categories.map((category) => {
    const categoryLinks = links.filter((link) => link.personalCategoryId === category.id);
    const tagGroups = (category.tags || []).map((tag) => ({
      id: tag.id,
      name: tag.name,
      links: categoryLinks.filter((link) => link.personalTagId === tag.id),
    }));
    return {
      id: category.id,
      name: category.name,
      total: categoryLinks.length,
      tags: searching ? tagGroups.filter((tag) => tag.links.length > 0) : tagGroups,
      untagged: categoryLinks.filter((link) => !link.personalTagId),
    };
  }).filter((group) => !searching || group.total > 0);

  const unassigned = links.filter((link) => !link.personalCategoryId);

  const renderCards = (groupLinks) => (
    <div className="link-grid">
      {groupLinks.map((link) => (
        <LinkCard link={link} privateLabel={labels.private} key={link.id} />
      ))}
    </div>
  );

  return (
    <div className="personal-space">
      {categoryGroups.map((group) => (
        <div className="secondary-group" key={group.id}>
          <div className="secondary-heading">
            <h3>{group.name}</h3>
            <span>{group.total}</span>
          </div>
          {group.tags.map((tag) => (
            <div className="secondary-subgroup" key={tag.id}>
              <div className="secondary-heading secondary-heading-sub">
                <h4>{tag.name}</h4>
                <span>{tag.links.length}</span>
              </div>
              {tag.links.length
                ? renderCards(tag.links)
                : <p className="personal-empty-note">这个二级标题下还没有收藏。</p>}
            </div>
          ))}
          {group.untagged.length > 0 && (
            <div className="secondary-subgroup">
              {group.tags.length > 0 && (
                <div className="secondary-heading secondary-heading-sub">
                  <h4>{uncategorizedLabel}</h4>
                  <span>{group.untagged.length}</span>
                </div>
              )}
              {renderCards(group.untagged)}
            </div>
          )}
          {!group.tags.length && !group.untagged.length && (
            <p className="personal-empty-note">这个一级标题下还没有收藏。</p>
          )}
        </div>
      ))}

      {unassigned.length > 0 && (
        <div className="secondary-group">
          <div className="secondary-heading">
            <h3>{uncategorizedLabel}</h3>
            <span>{unassigned.length}</span>
          </div>
          {renderCards(unassigned)}
        </div>
      )}

      {!categoryGroups.length && !unassigned.length && (
        <p className="empty-category">打开「我的空间」，创建一级、二级标题并添加收藏。</p>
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
    // 跟随 index 重启，手动切换后也会重新计时
    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % count);
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [paused, count, index]);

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
                <img className="recommendation-image" src={item.imageUrl} alt="" loading="lazy" decoding="async" />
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

const MUSIC_ENDPOINTS = [
  // qijieya usually resolves to the full-length netease stream, while injahow
  // sometimes returns a 30s preview for the same song id. Prefer the full one.
  { id: 'qijieya', base: 'https://api.qijieya.cn/meting/' },
  { id: 'injahow', base: 'https://api.injahow.cn/meting/' },
];

const MUSIC_SOURCES = [
  { id: 'hot', name: '最新热歌', note: '网易云热歌榜', playlistId: '3778678' },
  { id: 'new', name: '飙升热门', note: '网易云飙升榜', playlistId: '19723756' },
  { id: 'light', name: '轻音乐', note: '轻音乐歌单', playlistId: '26467411' },
];

const MUSIC_SOURCE_CACHE = new Map();
const MUSIC_FALLBACK_URL = 'https://api.uomg.com/api/rand.music?sort=%E7%83%AD%E6%AD%8C%E6%A6%9C&format=json';
const SAFE_FALLBACK_TRACKS = [1, 2, 3, 4, 5].map((index) => ({
  title: `轻音乐 · 备用曲目 ${index}`,
  artist: 'SoundHelix 免费曲库',
  url: `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${index}.mp3`,
  urls: [`https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${index}.mp3`],
  pic: '',
}));

function dailySeed() {
  const now = new Date();
  const y = now.getFullYear();
  const start = new Date(y, 0, 0);
  const day = Math.floor((now - start) / 86400000);
  return y * 1000 + day;
}

function normalizeAudioUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const withProtocol = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
  if (!/^https?:\/\//i.test(withProtocol)) return '';
  return withProtocol.replace(/^http:\/\//i, 'https://');
}

function extractTrackId(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const id = parsed.searchParams.get('id');
    if (id && /^\d+$/.test(id)) return id;
  } catch {
    // ignore invalid urls
  }
  return '';
}

function buildMusicTrack(item) {
  if (!item || typeof item !== 'object') return null;
  const title = String(item.name || item.song || item.title || '').trim();
  const artist = String(item.artist || item.singer || item.author || '未知歌手').trim();
  const rawUrl = normalizeAudioUrl(item.url || item.link);
  const trackId = extractTrackId(rawUrl) || (item.id ? String(item.id) : '');
  const urls = [];
  if (trackId) {
    MUSIC_ENDPOINTS.forEach((endpoint) => {
      const candidate = `${endpoint.base}?server=netease&type=url&id=${encodeURIComponent(trackId)}`;
      if (!urls.includes(candidate)) urls.push(candidate);
    });
  }
  if (rawUrl && !urls.includes(rawUrl)) urls.push(rawUrl);
  if (!title || !urls.length) return null;
  return {
    title,
    artist: artist || '未知歌手',
    url: urls[0],
    urls,
    pic: normalizeAudioUrl(item.pic || item.cover),
  };
}

function pickDailyTracks(tracks, count = 12) {
  if (!Array.isArray(tracks) || tracks.length === 0) return [];
  const seen = new Set();
  const normalized = tracks
    .map(buildMusicTrack)
    .filter((track) => {
      if (!track) return false;
      const key = `${track.title}|${track.artist}|${track.id || ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  if (!normalized.length) return [];
  const seed = dailySeed();
  const scored = normalized
    .map((track, i) => ({ track, score: ((i + 1) * 9301 + seed * 49297) % 233280 }))
    .sort((a, b) => a.score - b.score);
  return scored.slice(0, Math.min(count, scored.length)).map(({ track }) => track);
}

async function fetchMusicJson(url, signal) {
  const res = await fetch(url, { signal, mode: 'cors', cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function loadMetingTracks(station, endpoint, signal) {
  const url = `${endpoint.base}?server=netease&type=playlist&id=${encodeURIComponent(station.playlistId)}`;
  const data = await fetchMusicJson(url, signal);
  return pickDailyTracks(Array.isArray(data) ? data : []);
}

async function loadRandomFallbackTracks(signal) {
  const results = await Promise.all(
    Array.from({ length: 5 }, () => fetchMusicJson(MUSIC_FALLBACK_URL, signal).catch(() => null)),
  );
  const items = results.flatMap((payload) => {
    const data = payload?.data;
    if (Array.isArray(data)) return data;
    return data ? [data] : [];
  });
  return pickDailyTracks(items);
}

async function loadStationTracks(station, signal) {
  const cacheKey = `${dailySeed()}:${station.id}`;
  const cached = MUSIC_SOURCE_CACHE.get(cacheKey);
  if (cached) return cached;

  for (const endpoint of MUSIC_ENDPOINTS) {
    try {
      const tracks = await loadMetingTracks(station, endpoint, signal);
      if (tracks.length) {
        const result = { tracks, notice: '' };
        MUSIC_SOURCE_CACHE.set(cacheKey, result);
        return result;
      }
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      // Try the next independent meting mirror.
    }
  }

  try {
    const tracks = await loadRandomFallbackTracks(signal);
    if (tracks.length) {
      const result = { tracks, notice: '主音源暂时不可用，已自动切换到备用免费音源' };
      MUSIC_SOURCE_CACHE.set(cacheKey, result);
      return result;
    }
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
  }

  const result = { tracks: SAFE_FALLBACK_TRACKS, notice: '在线音源暂时不可用，已使用备用曲目' };
  MUSIC_SOURCE_CACHE.set(cacheKey, result);
  return result;
}

function formatTime(value) {
  if (!Number.isFinite(value) || value < 0) return '0:00';
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function FlowText({ text = '', threshold = 14, className = '' }) {
  const content = String(text || '');
  const scrolling = content.length > threshold;
  return (
    <span className={`music-flow-text${scrolling ? ' is-scrolling' : ''}${className ? ` ${className}` : ''}`} title={content}>
      <span className="music-flow-inner">
        <span>{content}</span>
        {scrolling && <span aria-hidden="true">{content}</span>}
      </span>
    </span>
  );
}

const MUSIC_PLAYER_PLACEHOLDER = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='92' height='92'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='%236366f1'/><stop offset='1' stop-color='%23a855f7'/></linearGradient></defs><rect width='92' height='92' rx='20' fill='url(%23g)'/><text x='46' y='63' font-size='46' text-anchor='middle' fill='white' font-family='sans-serif'>♪</text></svg>";

function MusicPlayer() {
  const audioRef = useRef(null);
  const playerRef = useRef(null);
  const shouldAutoPlayRef = useRef(false);
  const playIntentRef = useRef(false);
  const failureStreakRef = useRef(0);
  const lastFailedSrcRef = useRef('');

  const [mode, setMode] = useState('edge'); // edge | mini | panel，默认收起为边缘气泡
  // 音源接口只在用户展开播放器后才请求，避免首屏为空壳挂件付出多次跨域请求
  const [musicRequested, setMusicRequested] = useState(false);
  const [tracks, setTracks] = useState([]);
  const [trackIndex, setTrackIndex] = useState(0);
  const [urlAttempt, setUrlAttempt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [themeMode, setThemeMode] = useState('light');

  const source = MUSIC_SOURCES[0];
  const track = tracks[trackIndex] || null;
  const trackUrls = track?.urls?.length ? track.urls : (track?.url ? [track.url] : []);
  const currentSrc = trackUrls[urlAttempt] || '';

  useEffect(() => {
    const syncTheme = () => {
      const rootTheme = document.documentElement.dataset.theme;
      const dark = rootTheme === 'dark'
        || (rootTheme !== 'light' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
      setThemeMode(dark ? 'dark' : 'light');
    };
    syncTheme();
    const mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    if (mediaQuery) {
      if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', syncTheme);
      else if (mediaQuery.addListener) mediaQuery.addListener(syncTheme);
    }
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      if (mediaQuery) {
        if (mediaQuery.removeEventListener) mediaQuery.removeEventListener('change', syncTheme);
        else if (mediaQuery.removeListener) mediaQuery.removeListener(syncTheme);
      }
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!musicRequested) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    const controller = new AbortController();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    playIntentRef.current = false;
    shouldAutoPlayRef.current = false;
    failureStreakRef.current = 0;
    lastFailedSrcRef.current = '';
    setPlaying(false);
    setTracks([]);
    setTrackIndex(0);
    setUrlAttempt(0);
    setCurrentTime(0);
    setDuration(0);
    setLoading(true);
    setError('');
    setNotice('');

    // Keep original free music source access unchanged: same station pipeline + fallbacks.
    loadStationTracks(source, controller.signal)
      .then((result) => {
        if (cancelled) return;
        setTracks(result.tracks || []);
        if (result.notice) setNotice(result.notice);
      })
      .catch((loadError) => {
        if (cancelled || loadError?.name === 'AbortError') return;
        setError('音乐加载失败，已使用备用曲目');
        setTracks(SAFE_FALLBACK_TRACKS);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [source, musicRequested]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentSrc) return;
    setCurrentTime(0);
    setDuration(0);
    audio.load();
    if (shouldAutoPlayRef.current || playIntentRef.current) {
      shouldAutoPlayRef.current = false;
      const promise = audio.play();
      if (promise && typeof promise.catch === 'function') promise.catch(handlePlaybackError);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSrc]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      if (event.code === 'Space') {
        event.preventDefault();
        togglePlay();
      } else if (event.code === 'ArrowLeft') {
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = Math.max(0, (audio.currentTime || 0) - 5);
      } else if (event.code === 'ArrowRight') {
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = Math.min(audio.duration || 0, (audio.currentTime || 0) + 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function handleAudioFailure() {
    if (!currentSrc || lastFailedSrcRef.current === currentSrc) return;
    lastFailedSrcRef.current = currentSrc;
    const nextAttempt = urlAttempt + 1;
    if (nextAttempt < trackUrls.length) {
      shouldAutoPlayRef.current = playIntentRef.current;
      setUrlAttempt(nextAttempt);
      setNotice('当前线路不可用，正在切换备用线路…');
      return;
    }
    failureStreakRef.current += 1;
    if (failureStreakRef.current > 8 || tracks.length <= 1) {
      playIntentRef.current = false;
      setPlaying(false);
      setError('暂时无法播放，请稍后再试');
      setNotice('');
      return;
    }
    setNotice('当前曲目暂时无法播放，自动切换下一首');
    changeTrack(trackIndex + 1, playIntentRef.current);
  }

  function handlePlaybackError(playError) {
    if (playError?.name === 'NotAllowedError') {
      playIntentRef.current = false;
      setPlaying(false);
      return;
    }
    handleAudioFailure();
  }

  function handlePlaying() {
    playIntentRef.current = true;
    failureStreakRef.current = 0;
    lastFailedSrcRef.current = '';
    setPlaying(true);
    setNotice('');
    setError('');
  }

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !track || !currentSrc) return;
    if (playing) {
      audio.pause();
      playIntentRef.current = false;
      setPlaying(false);
      return;
    }
    playIntentRef.current = true;
    try {
      await audio.play();
      setPlaying(true);
    } catch (playError) {
      handlePlaybackError(playError);
    }
  };

  const changeTrack = (nextIndex, autoplay = playIntentRef.current) => {
    const count = tracks.length;
    if (!count) return;
    const next = ((nextIndex % count) + count) % count;
    playIntentRef.current = autoplay;
    shouldAutoPlayRef.current = autoplay;
    lastFailedSrcRef.current = '';
    setPlaying(autoplay);
    setUrlAttempt(0);
    setTrackIndex(next);
  };

  const selectTrack = (nextIndex) => {
    failureStreakRef.current = 0;
    lastFailedSrcRef.current = '';
    setError('');
    setNotice('');
    changeTrack(nextIndex, true);
  };

  const onSeek = (event) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    setCurrentTime(audio.currentTime);
  };

  const cover = track?.pic || MUSIC_PLAYER_PLACEHOLDER;
  const title = loading ? '正在加载音乐…' : (track?.title || (musicRequested ? '暂无可播放音乐' : '每日推荐音乐'));
  const artist = track?.artist || (error || notice || (musicRequested ? '点击重试或切换音源' : '点击展开播放'));
  const progress = duration ? (currentTime / duration) * 100 : 0;

  return (
    <div
      className={`music-player state-${mode}${playing ? ' playing' : ''}`}
      id="music-player"
      data-theme={themeMode}
      ref={playerRef}
      aria-label="悬浮音乐播放器"
    >
      <audio
        ref={audioRef}
        src={currentSrc || undefined}
        preload="metadata"
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => {
          const value = event.currentTarget.duration;
          setDuration(Number.isFinite(value) ? value : 0);
          failureStreakRef.current = 0;
          lastFailedSrcRef.current = '';
        }}
        onEnded={() => changeTrack(trackIndex + 1, true)}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onPlaying={handlePlaying}
        onError={handleAudioFailure}
      />

      <button type="button" className="music-edge" onClick={() => { setMusicRequested(true); setMode('mini'); }} title="展开播放器" aria-label="展开播放器">
        <img className="music-edge-cover" src={cover} alt="" />
        <span className="music-eq" aria-hidden="true"><i /><i /><i /></span>
      </button>

      <div className="music-head">
        <img className="music-cover" src={cover} alt="" />
        <div className="music-meta">
          <div className="music-title" title={title}>{title}</div>
          <div className="music-artist" title={artist}>{artist}</div>
        </div>
        <button className="music-btn music-mini-only music-play-toggle" onClick={togglePlay} title={playing ? '暂停' : '播放'} aria-label={playing ? '暂停' : '播放'} disabled={!track || loading}>
          <svg className="ico-play" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5.4 3.4 12 8l-6.6 4.6z" /></svg>
          <svg className="ico-pause" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 3.8v8.4M10 3.8v8.4" /></svg>
        </button>
        <div className="music-tools">
          <button className="music-tool music-mini-only music-expand-btn" onClick={() => setMode('panel')} title="展开完整面板" aria-label="展开完整面板">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6.8 8 3.2l5 3.6" /><path d="M3 11.4 8 7.8l5 3.6" /></svg>
          </button>
          <button className="music-tool" onClick={() => setMode(mode === 'panel' ? 'mini' : 'edge')} title={mode === 'panel' ? '收回到迷你卡' : '缩成边缘气泡'} aria-label={mode === 'panel' ? '收回到迷你卡' : '缩成边缘气泡'}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M13 8H3.5" /><path d="m6.8 5.2-3 2.8 3 2.8" /></svg>
          </button>
        </div>
      </div>

      <div className="music-mini-progress"><i style={{ width: `${progress}%` }} /></div>

      <div className="music-body">
        <div className="music-bar" onClick={onSeek} role="progressbar" aria-label="播放进度" aria-valuemin={0} aria-valuemax={duration || 0} aria-valuenow={Math.min(currentTime, duration || 0)}>
          <i style={{ width: `${progress}%` }} />
        </div>
        <div className="music-times">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
        <div className="music-ctrl">
          <button className="music-btn" onClick={() => selectTrack(trackIndex - 1)} title="上一首" aria-label="上一首">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v8L6.4 8z" /><path d="M4 4v8" /></svg>
          </button>
          <button className="music-btn main music-play-toggle" onClick={togglePlay} title={playing ? '暂停' : '播放'} aria-label={playing ? '暂停' : '播放'} disabled={!track || loading}>
            <svg className="ico-play" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M5.4 3.4 12 8l-6.6 4.6z" /></svg>
            <svg className="ico-pause" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><path d="M6 3.8v8.4M10 3.8v8.4" /></svg>
          </button>
          <button className="music-btn" onClick={() => selectTrack(trackIndex + 1)} title="下一首" aria-label="下一首">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4v8l5.6-4z" /><path d="M12 4v8" /></svg>
          </button>
          <button className="music-btn" onClick={() => setListOpen((v) => !v)} title="播放列表" aria-label="播放列表" aria-expanded={listOpen}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 4.5h10M3 8h10M3 11.5h7" /></svg>
          </button>
          <input className="music-vol" type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => setVolume(Number(e.target.value))} title="音量" aria-label="音量" />
        </div>

        <div className={`music-list${listOpen ? '' : ' hide'}`} aria-label="播放列表">
          {tracks.map((item, i) => (
            <button type="button" className={`music-row${i === trackIndex ? ' on' : ''}`} key={`${item.url || item.title}-${i}`} onClick={() => selectTrack(i)}>
              <span className="music-idx">{i + 1}</span>
              <img src={item.pic || MUSIC_PLAYER_PLACEHOLDER} alt="" loading="lazy" />
              <span className="music-row-title" title={item.title}>{item.title}</span>
              <small title={item.artist}>{item.artist}</small>
            </button>
          ))}
        </div>
        {(error || notice) && <p className={`music-source-note${error ? ' is-error' : ''}`}>{error || notice}</p>}
      </div>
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
  const [topbarScrolled, setTopbarScrolled] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const lastScrollY = useRef(0);
  const [featureOpen, setFeatureOpen] = useState(false);
  const [secondaryTabsOpen, setSecondaryTabsOpen] = useState(false);
  const [categoryArrowState, setCategoryArrowState] = useState({ left: false, right: true });
  const featureRef = useRef(null);
  const featureTriggerRef = useRef(null);
  const [bgTone, setBgTone] = useState('light');
  const [submitOpen, setSubmitOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const canFavorite = Boolean(onToggleFavorite) && session.permissions.includes('favorites.manage');
  const canUsePersonalSpace = session.permissions.includes('space.manage') || session.permissions.includes('favorites.manage');
  const displayName = session.user?.displayName || session.user?.username || '账户';
  const accountInitial = displayName.trim().slice(0, 1).toUpperCase() || 'U';
  const accountRoleLabel = session.roles?.includes('admin') ? '管理员' : '注册用户';
  const searchRef = useRef(null);
  const categoryTabsRef = useRef(null);
  const categoryTabRefs = useRef({});
  const accountRef = useRef(null);

  const personalCategories = useMemo(() => space?.categories || [], [space]);

  const personalBookmarkLinks = useMemo(() => {
    const categoryById = new Map(personalCategories.map((category) => [category.id, category]));
    const tagById = new Map(personalCategories.flatMap((category) => (
      (category.tags || []).map((tag) => [tag.id, tag])
    )));
    return (space?.bookmarks || []).map((bookmark) => {
      const category = bookmark.userCategoryId ? categoryById.get(bookmark.userCategoryId) : null;
      const tag = bookmark.userTagId ? tagById.get(bookmark.userTagId) : null;
      return {
        id: `bookmark-${bookmark.id}`,
        categoryId: MY_SPACE_CATEGORY_ID,
        tabId: null,
        name: bookmark.name,
        url: bookmark.url,
        description: bookmark.description || '',
        icon: '',
        isPrivate: false,
        isPersonalBookmark: true,
        personalCategoryId: category?.id || null,
        personalTagId: tag?.id || null,
        personalCategoryName: category?.name || '',
        personalTagName: tag?.name || '',
      };
    });
  }, [personalCategories, space]);

  const personalSpaceCategory = useMemo(() => (
    session.authenticated && (personalCategories.length > 0 || personalBookmarkLinks.length > 0)
      ? { id: MY_SPACE_CATEGORY_ID, name: '我的空间', tabs: [], isPersonalSpace: true }
      : null
  ), [personalBookmarkLinks.length, personalCategories.length, session.authenticated]);

  const allCategories = useMemo(
    () => (personalSpaceCategory ? [personalSpaceCategory, ...content.categories] : content.categories),
    [personalSpaceCategory, content.categories],
  );

  const allLinks = useMemo(
    () => (personalBookmarkLinks.length ? [...personalBookmarkLinks, ...content.links] : content.links),
    [personalBookmarkLinks, content.links],
  );

  const lastPersonalUserRef = useRef(null);
  const lastBookmarkCountRef = useRef(0);
  const lastCategoryCountRef = useRef(0);

  useEffect(() => {
    const userId = session.user?.id || null;
    if (lastPersonalUserRef.current !== userId) {
      lastPersonalUserRef.current = userId;
      lastBookmarkCountRef.current = 0;
      lastCategoryCountRef.current = 0;
    }
    const bookmarkCount = personalBookmarkLinks.length;
    const categoryCount = personalCategories.length;
    if (bookmarkCount > lastBookmarkCountRef.current || categoryCount > lastCategoryCountRef.current) {
      setActiveCategory(MY_SPACE_CATEGORY_ID);
    }
    lastBookmarkCountRef.current = bookmarkCount;
    lastCategoryCountRef.current = categoryCount;
  }, [personalBookmarkLinks.length, personalCategories.length, session.user?.id]);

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
    const onScroll = () => {
      const y = window.scrollY;
      setShowBackTop(y > 520);
      setTopbarScrolled(y > 40);
      // 向下浏览时收起顶栏和分类条，避免它们与卡片标题叠在一起；
      // 向上滚动立即恢复，分类随时可用。只在方向真正变化时更新状态。
      if (y > lastScrollY.current + 2) setHeaderHidden(y > 180);
      else if (y < lastScrollY.current - 2) setHeaderHidden(false);
      lastScrollY.current = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!featureOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setFeatureOpen(false);
    };
    const onPointerDown = (event) => {
      if (featureRef.current?.contains(event.target) || featureTriggerRef.current?.contains(event.target)) return;
      setFeatureOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [featureOpen]);

  useEffect(() => {
    if (!allCategories.some((category) => category.id === activeCategory)) {
      setActiveCategory(allCategories[0]?.id || '');
    }
  }, [allCategories, activeCategory]);

  const visibleLinks = useMemo(
    () => allLinks.filter((link) => showPrivate || !link.isPrivate),
    [allLinks, showPrivate],
  );

  const normalizedQuery = query.trim().toLocaleLowerCase('zh-CN');
  const matchingLinks = useMemo(() => {
    if (!normalizedQuery) return visibleLinks;
    return visibleLinks.filter((link) => {
      const category = allCategories.find((item) => item.id === link.categoryId);
      const tab = category?.tabs.find((item) => item.id === link.tabId);
      return [
        link.name, link.description, link.url, category?.name, tab?.name,
        link.personalCategoryName, link.personalTagName,
      ]
        .filter(Boolean)
        .some((value) => value.toLocaleLowerCase('zh-CN').includes(normalizedQuery));
    });
  }, [allCategories, normalizedQuery, visibleLinks]);

  const scrollToCategory = (id) => {
    setActiveCategory(id);
    setSecondaryTabsOpen(false);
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

  const renderedCategories = allCategories.filter((category) => (
    !normalizedQuery || matchingLinks.some((link) => link.categoryId === category.id)
  ));

  const scrollCategoryTabs = (direction) => {
    const container = categoryTabsRef.current;
    if (!container) return;
    const amount = Math.max(220, container.clientWidth * 0.7);
    container.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  const updateCategoryArrowState = () => {
    const container = categoryTabsRef.current;
    if (!container) return;
    const maxScroll = container.scrollWidth - container.clientWidth;
    setCategoryArrowState({
      left: container.scrollLeft > 4,
      right: container.scrollLeft < maxScroll - 4,
    });
  };

  useEffect(() => {
    updateCategoryArrowState();
    const container = categoryTabsRef.current;
    if (!container) return undefined;
    const onScroll = () => updateCategoryArrowState();
    container.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      container.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [renderedCategories.length]);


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
  const hasRecommendations = Boolean(site.recommendation?.items?.length);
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
      className={`public-site search-first${topbarScrolled ? ' is-scrolled' : ''}${headerHidden ? ' header-hidden' : ''}${featureOpen ? ' feature-open' : ''}${hasTweakcnTheme ? ' tweakcn-theme' : ''}`}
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

      <div className="floating-controls">
        {showBackTop && (
          <button type="button" className="round-control" aria-label={site.labels.backToTop} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <ArrowUp size={18} />
          </button>
        )}
      </div>

      <ThemeControl preference={theme.preference} setPreference={theme.setPreference} labels={site.labels} />

      <div className={`hero-topbar page-width${topbarScrolled ? ' is-scrolled' : ''}`}>
        <a className="brand brand-top" href="#top" aria-label={site.brandName}>
          <MonsterLogo />
          <span className="brand-name"><span className="m">{site.brandName}</span><span className="p">{site.brandSub || 'PANEL'}</span></span>
        </a>
        <nav className="top-navigation" aria-label="顶部导航">
          {site.topLinks.map((link) => (
            <a href={link.url} target="_blank" rel="noopener noreferrer" key={link.id}>{link.label}</a>
          ))}
        </nav>
        <div className="nav-actions">
            {session.authenticated ? (
              <>
                {session.permissions.includes('submissions.create') && (
                  <button type="button" className="nav-cta" aria-label="提交站点" onClick={() => setSubmitOpen(true)}>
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
                      {canUsePersonalSpace && (
                        <button type="button" role="menuitem" className="account-item" onClick={() => { setAccountOpen(false); onOpenSpace(); }}>
                          <FolderHeart size={16} />
                          <span>我的空间</span>
                          {Boolean((space?.favorites?.length || 0) + (space?.bookmarks?.length || 0)) && (
                            <em>{(space?.favorites?.length || 0) + (space?.bookmarks?.length || 0)}</em>
                          )}
                        </button>
                      )}
                      {canOpenAdmin && (
                        <button type="button" role="menuitem" className="account-item" onClick={() => { setAccountOpen(false); onOpenAdmin(); }}>
                          <Settings2 size={16} />
                          <span>{site.labels.manage}</span>
                        </button>
                      )}
                      {(canUsePersonalSpace || canOpenAdmin) && <div className="account-separator" />}
                      <button type="button" role="menuitem" className="account-item danger" onClick={() => { setAccountOpen(false); onLogout(); }}>
                        <LogOut size={16} />
                        <span>退出登录</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <button type="button" className="nav-cta" aria-label="登录 / 注册" onClick={onOpenLogin}>
                <LogIn size={14} />
                <span>登录 / 注册</span>
              </button>
            )}
        </div>
      </div>

      <header className="hero hero-fx page-width" id="top">
        <div className="hero-stars" aria-hidden="true" />
        <div className="hero-spot" aria-hidden="true" />
        <div className="hero-main">
          <div className="hero-copy">
            <div className="hero-status-pill"><span className="status-dot" />已收录 <b>{visibleLinks.length}</b> 款精选站点 · 持续更新中</div>
            <h1 className="fx-title">
              <span className="fx-ln">{(site.hero.accent || '你收藏的').split('').map((ch, i) => (
                <span className="fx-ch" style={{ '--i': i }} key={`a-${i}`}>{ch}</span>
              ))}</span>
              <span className="fx-ln grad-ln">{site.hero.main || '都在这里'}</span>
            </h1>
            <p className="hero-sub">{site.hero.description}</p>
            <div className="hero-search">
              <label className="search-box">
                <Search size={19} strokeWidth={1.8} />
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
                {hasRecommendations && (
                  <button
                    ref={featureTriggerRef}
                    type="button"
                    className={`feature-trigger${featureOpen ? ' active' : ''}`}
                    aria-expanded={featureOpen}
                    aria-label={site.recommendation.title ? `打开${site.recommendation.title}` : '打开精选推荐'}
                    onClick={(event) => {
                      event.preventDefault();
                      setFeatureOpen((open) => !open);
                    }}
                  >
                    <Star size={12} fill="currentColor" />
                    <span>精选</span>
                  </button>
                )}
                <kbd>/</kbd>
              </label>
              {allCategories.length > 1 && (
                <div className="hero-tags">
                  <span className="ht-label">热门搜索</span>
                  {allCategories.slice(0, 7).map((category) => (
                    <button type="button" key={category.id} onClick={() => setQuery(category.name)}>{category.name}</button>
                  ))}
                </div>
              )}
            </div>
            <div className="fx-stats">
              <div className="fx-stat"><b>{visibleLinks.length}<em>款</em></b><span>收录站点</span></div>
              <div className="fx-stat"><b>{allCategories.length}<em>个</em></b><span>站点分类</span></div>
              <div className="fx-stat"><b>{allCategories.reduce((sum, category) => sum + (category.tabs?.length || 0), 0)}<em>个</em></b><span>二级标签</span></div>
            </div>
            <div className="scroll-hint">↓ &nbsp;SCROLL TO EXPLORE</div>
          </div>
        </div>
        <div className="hero-carousel-slot" ref={featureRef}>
          {featureOpen && <RecommendationCarousel recommendation={site.recommendation} />}
        </div>
      </header>

      <main>
        <div className="navigation-layout page-width">
          <div className="navigation-left">
            <aside className="category-sidebar glass-panel" aria-label="网站分类">
            <div className="side-title">CATEGORIES</div>
            <div className="category-tabs-shell">
              <button
                type="button"
                className={`category-arrow left${categoryArrowState.left ? '' : ' disabled'}`}
                aria-label="向左滚动分类"
                aria-disabled={!categoryArrowState.left}
                onClick={() => scrollCategoryTabs('left')}
              >
                <ChevronLeft size={18} />
              </button>
              <nav className="category-tabs" aria-label="网站分类" ref={categoryTabsRef} onScroll={updateCategoryArrowState}>
              {renderedCategories.map((category) => {
                const count = matchingLinks.filter((l) => l.categoryId === category.id).length;
                return (
                  <button
                    type="button"
                    key={category.id}
                    data-category-id={category.id}
                    ref={(node) => {
                      if (node) categoryTabRefs.current[category.id] = node;
                      else delete categoryTabRefs.current[category.id];
                    }}
                    className={`${activeCategory === category.id ? 'active' : ''}${category.isPersonalSpace ? ' personal-space-tab' : ''}`.trim()}
                    onClick={() => {
                      scrollToCategory(category.id);
                      revealCategoryTab(category.id);
                    }}
                  >
                    <span className="cat-name">{category.name}</span>
                    <span className="cat-num">{count}</span>
                  </button>
                );
              })}
              </nav>
              <button
                type="button"
                className={`category-arrow right${categoryArrowState.right ? '' : ' disabled'}`}
                aria-label="向右滚动分类"
                aria-disabled={!categoryArrowState.right}
                onClick={() => scrollCategoryTabs('right')}
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="side-stat">
              <div className="big">{matchingLinks.length}</div>
              <div className="lbl">个收藏站点</div>
            </div>
          </aside>
          </div>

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
                    <h2>{category.name} <span className="section-count">{categoryLinks.length} 个站点</span></h2>
                    {category.isPersonalSpace && onOpenSpace && (
                      <button type="button" className="text-button" onClick={onOpenSpace}>管理我的空间</button>
                    )}
                    {!category.isPersonalSpace && !normalizedQuery && category.tabs.length > 0 && (
                      <button
                        type="button"
                        className="secondary-tabs-toggle"
                        aria-expanded={secondaryTabsOpen}
                        onClick={() => setSecondaryTabsOpen((open) => !open)}
                      >
                        {secondaryTabsOpen ? '收起二级分类' : '展开二级分类'}
                        <ChevronDown size={14} className={secondaryTabsOpen ? 'rotated' : ''} />
                      </button>
                    )}
                    <span className="section-line" />
                  </div>
                  <div
                    className="section-content-transition"
                    key={`${category.id}-${normalizedQuery ? `search:${normalizedQuery}` : selectedTab}`}
                  >
                  {category.isPersonalSpace ? (
                    <PersonalSpaceGrid
                      categories={personalCategories}
                      links={categoryLinks}
                      labels={site.labels}
                      searching={Boolean(normalizedQuery)}
                    />
                  ) : (
                  <>
                  {!normalizedQuery && category.tabs.length > 0 && secondaryTabsOpen && (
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
                              canFavorite={canFavorite && !link.isPersonalBookmark}
                              isFavorite={!link.isPersonalBookmark && favoriteIds.has(link.id)}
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
                          canFavorite={canFavorite && !link.isPersonalBookmark}
                          isFavorite={!link.isPersonalBookmark && favoriteIds.has(link.id)}
                          onToggleFavorite={onToggleFavorite}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="empty-category">{site.labels.emptyCategory}</p>
                  )}
                  </>
                  )}
                  </div>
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
        <div className="footer-brand"><MonsterLogo /><strong>{site.footer.brand}</strong></div>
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
    </div>
  );
}
