const COLOR_TOKENS = [
  'background', 'foreground',
  'card', 'card-foreground',
  'popover', 'popover-foreground',
  'primary', 'primary-foreground',
  'secondary', 'secondary-foreground',
  'muted', 'muted-foreground',
  'accent', 'accent-foreground',
  'destructive', 'destructive-foreground',
  'border', 'input', 'ring',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5',
  'sidebar', 'sidebar-foreground',
  'sidebar-primary', 'sidebar-primary-foreground',
  'sidebar-accent', 'sidebar-accent-foreground',
  'sidebar-border', 'sidebar-ring',
];

const THEME_TOKENS = ['radius', 'font-sans', 'font-serif', 'font-mono'];

export const TWEAKCN_TOKENS = new Set([...COLOR_TOKENS, ...THEME_TOKENS]);

const MAX_VALUE_LENGTH = 400;
const MAX_TOKENS_PER_MODE = 64;
const MAX_NAME_LENGTH = 120;
const MAX_SOURCE_LENGTH = 300;

// 只允许可安全写入 CSS 自定义属性的值，禁止任何可以闭合声明或注入样式结构的内容。
const UNSAFE_VALUE = /[;{}<>\\]|\/\*|\*\/|[\u0000-\u001f\u007f]/;
const UNSAFE_FUNCTION = /(?:url|expression|image-set|src|element)\s*\(|@import|javascript\s*:/i;
const BARE_HSL = /^-?\d*\.?\d+(?:\s*,\s*|\s+)-?\d*\.?\d+%(?:\s*,\s*|\s+)-?\d*\.?\d+%(?:\s*\/\s*-?\d*\.?\d+%?)?\s*$/;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeTweakcnValue(raw, token = '') {
  if (typeof raw !== 'string') return null;
  let value = raw.trim();
  if (!value || value.length > MAX_VALUE_LENGTH) return null;
  if (UNSAFE_VALUE.test(value) || UNSAFE_FUNCTION.test(value)) return null;

  // Tailwind v3 / shadcn v3 会把颜色导出成裸 HSL 通道：0 0% 100%。
  if (BARE_HSL.test(value)) value = `hsl(${value.replace(/,/g, ' ')})`;

  value = value.replace(/var\(\s*--([a-zA-Z0-9-]+)/gi, (match, name) => (
    TWEAKCN_TOKENS.has(name) ? `var(--twc-${name}` : match
  ));

  if (token) {
    const selfReference = new RegExp(`var\\(\\s*--(?:twc-)?${escapeRegExp(token)}\\b`, 'i');
    if (selfReference.test(value)) return null;
  }
  return value;
}

function normalizeName(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
}

function tokenName(key) {
  if (typeof key !== 'string') return null;
  const name = key.trim().replace(/^--/, '');
  return TWEAKCN_TOKENS.has(name) ? name : null;
}

function tokenMap(source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {};
  const tokens = {};
  for (const [key, raw] of Object.entries(source)) {
    const name = tokenName(key);
    if (!name || Object.keys(tokens).length >= MAX_TOKENS_PER_MODE) continue;
    const value = normalizeTweakcnValue(raw, name);
    if (value) tokens[name] = value;
  }
  return tokens;
}

function cssVarsToTheme(cssVars) {
  if (!cssVars || typeof cssVars !== 'object' || Array.isArray(cssVars)) return null;
  const hasModes = cssVars.light || cssVars.dark || cssVars.theme;
  if (!hasModes) {
    const flat = tokenMap(cssVars);
    return { light: flat, dark: flat };
  }
  const base = cssVars.theme && typeof cssVars.theme === 'object' ? cssVars.theme : {};
  // tweakcn 的规则：light 中定义、dark 中省略的变量会同时用于两种模式。
  const light = tokenMap({
    ...base,
    ...(cssVars.light && typeof cssVars.light === 'object' ? cssVars.light : {}),
  });
  const dark = tokenMap({
    ...base,
    ...(cssVars.light && typeof cssVars.light === 'object' ? cssVars.light : {}),
    ...(cssVars.dark && typeof cssVars.dark === 'object' ? cssVars.dark : {}),
  });
  return { light, dark };
}

function extractDeclarations(body) {
  const tokens = {};
  const declaration = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+)/g;
  let match;
  while ((match = declaration.exec(body))) {
    const name = tokenName(match[1]);
    if (!name) continue;
    const value = normalizeTweakcnValue(match[2], name);
    if (value) tokens[name] = value;
  }
  return tokens;
}

function isDarkSelector(selector) {
  if (selector.includes('.dark')) return true;
  return /data-theme\s*=\s*["']?[^"'\]]*dark/i.test(selector);
}

function cssToTheme(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const light = {};
  const dark = {};
  const block = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = block.exec(text))) {
    const selector = match[1].trim();
    if (!selector || selector.startsWith('@')) continue;
    const tokens = extractDeclarations(match[2]);
    if (!Object.keys(tokens).length) continue;
    Object.assign(isDarkSelector(selector) ? dark : light, tokens);
  }
  return { light, dark: { ...light, ...dark } };
}

function jsonToTheme(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (data.cssVars) return cssVarsToTheme(data.cssVars);
  if (data.styles) {
    const styles = data.styles;
    if (styles.light || styles.dark) return cssVarsToTheme(styles);
    const flat = tokenMap(styles);
    return { light: flat, dark: flat };
  }
  if (data.light || data.dark || data.theme) return cssVarsToTheme(data);
  if (typeof data.css === 'string') return cssToTheme(data.css);
  if (typeof data.content === 'string') return cssToTheme(data.content);
  if (Array.isArray(data.files)) {
    const css = data.files
      .map((file) => (typeof file?.content === 'string' ? file.content : ''))
      .join('\n');
    if (css.trim()) return cssToTheme(css);
  }
  const flat = tokenMap(data);
  return { light: flat, dark: flat };
}

/**
 * 把 tweakcn 分享链接转换成可跨域读取的 registry 地址。
 * 注意：registry 路由不能带 `.json` 后缀，自定义主题带后缀会返回 500。
 */
export function resolveTweakcnThemeUrl(value) {
  if (typeof value !== 'string') throw new Error('主题链接格式不正确');
  let text = value.trim();
  if (!text) throw new Error('主题链接格式不正确');
  if (!/^https?:\/\//i.test(text)) {
    if (!/^(www\.)?tweakcn\.com\//i.test(text)) return '';
    text = `https://${text}`;
  }
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error('主题链接格式不正确');
  }
  if (!['tweakcn.com', 'www.tweakcn.com'].includes(url.hostname.toLowerCase())) {
    throw new Error('只支持 tweakcn.com 的主题链接，其他网站链接不会被加载');
  }

  const match = url.pathname.match(/^\/(?:r\/)?themes\/([^/]+?)(?:\.json)?\/?$/);
  if (!match) {
    throw new Error('请使用 tweakcn.com/themes/... 分享链接，或直接粘贴导出的 CSS / JSON');
  }
  let id;
  try {
    id = decodeURIComponent(match[1]);
  } catch {
    throw new Error('主题链接格式不正确');
  }
  if (!id || id.includes('/')) throw new Error('主题链接格式不正确');
  return `https://tweakcn.com/r/themes/${encodeURIComponent(id)}`;
}

/**
 * 解析 tweakcn 导出的 CSS、shadcn registry JSON，或包含 cssVars 的主题 JSON。
 * 返回可直接保存到内容中的精简主题对象。
 */
export function parseTweakcnTheme(input, options = {}) {
  if (typeof input !== 'string' || !input.trim()) {
    throw new Error('请粘贴 tweakcn 主题代码或链接');
  }
  const text = input.replace(/^\uFEFF/, '').trim();
  let name = '';
  let parsed;

  if (text.startsWith('{') || text.startsWith('[')) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('主题 JSON 格式不正确，请检查是否复制完整');
    }
    name = typeof data?.name === 'string' ? data.name : (typeof data?.title === 'string' ? data.title : '');
    parsed = jsonToTheme(data);
  } else {
    parsed = cssToTheme(text);
    const comment = text.match(/\/\*\s*([^*\n]{1,80})\s*\*\//);
    if (comment) name = comment[1];
  }

  if (!parsed) throw new Error('没有识别到 tweakcn 主题变量');
  const light = parsed.light || {};
  const dark = parsed.dark || {};
  if (!Object.keys(light).length && !Object.keys(dark).length) {
    throw new Error('没有识别到可用的主题变量，请粘贴 tweakcn 的 CSS 或 JSON 导出内容');
  }

  const theme = {
    name: normalizeName(name) || 'tweakcn 主题',
    source: typeof options.source === 'string' ? options.source.slice(0, MAX_SOURCE_LENGTH) : '',
    light: Object.keys(light).length ? light : dark,
    dark: Object.keys(dark).length ? dark : light,
  };
  const error = validateTweakcnTheme(theme);
  if (error) throw new Error(error);
  return theme;
}

export function validateTweakcnTheme(theme) {
  if (theme === undefined || theme === null) return '';
  if (typeof theme !== 'object' || Array.isArray(theme)) return 'tweakcn 主题格式不正确';
  if (theme.name !== undefined && (typeof theme.name !== 'string' || theme.name.length > MAX_NAME_LENGTH)) {
    return 'tweakcn 主题名称无效';
  }
  if (theme.source !== undefined) {
    if (typeof theme.source !== 'string' || theme.source.length > MAX_SOURCE_LENGTH) {
      return 'tweakcn 主题来源无效';
    }
    if (theme.source && theme.source !== 'paste' && !/^https:\/\/(www\.)?tweakcn\.com\//i.test(theme.source)) {
      return 'tweakcn 主题来源无效';
    }
  }

  let total = 0;
  for (const mode of ['light', 'dark']) {
    const vars = theme[mode];
    if (!vars || typeof vars !== 'object' || Array.isArray(vars)) {
      return `tweakcn 主题缺少 ${mode} 模式变量`;
    }
    const entries = Object.entries(vars);
    if (entries.length > MAX_TOKENS_PER_MODE) return 'tweakcn 主题变量过多';
    total += entries.length;
    for (const [key, value] of entries) {
      if (!TWEAKCN_TOKENS.has(key)) return `tweakcn 主题包含不支持的变量 --${key}`;
      if (normalizeTweakcnValue(value, key) !== value) return `tweakcn 主题变量 --${key} 的值无效`;
    }
  }

  if (!total) return 'tweakcn 主题没有可用的颜色变量';
  const hasCoreColor = ['light', 'dark'].some((mode) => (
    theme[mode].background || theme[mode].foreground || theme[mode].primary
  ));
  if (!hasCoreColor) return 'tweakcn 主题缺少背景、文字或主色变量';
  return '';
}

export function tweakcnToCss(theme) {
  if (!theme || typeof theme !== 'object' || Array.isArray(theme)) return '';
  const light = theme.light && typeof theme.light === 'object' ? theme.light : {};
  const dark = theme.dark && typeof theme.dark === 'object' ? theme.dark : {};
  if (!Object.keys(light).length && !Object.keys(dark).length) return '';
  const darkVars = Object.keys(dark).length ? dark : light;
  const declarations = (vars) => Object.entries(vars)
    .map(([key, value]) => `  --twc-${key}: ${value};`)
    .join('\n');
  return [
    '.public-site.tweakcn-theme {',
    declarations(light),
    '}',
    ":root[data-theme='dark'] .public-site.tweakcn-theme {",
    declarations(darkVars),
    '}',
  ].join('\n');
}
