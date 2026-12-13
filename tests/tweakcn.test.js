import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultContent, validateContent } from '../shared/default-content.js';
import {
  normalizeTweakcnValue, parseTweakcnTheme, resolveTweakcnThemeUrl, tweakcnToCss, validateTweakcnTheme,
} from '../shared/tweakcn.js';

test('把 tweakcn 分享链接转换为不带 .json 的 registry 地址', () => {
  const id = 'cmlk6zefr000004lbe9jygsqc';
  assert.equal(
    resolveTweakcnThemeUrl(`https://tweakcn.com/themes/${id}`),
    `https://tweakcn.com/r/themes/${id}`,
  );
  assert.equal(
    resolveTweakcnThemeUrl(`https://www.tweakcn.com/r/themes/${id}.json`),
    `https://tweakcn.com/r/themes/${id}`,
  );
  assert.equal(
    resolveTweakcnThemeUrl(`tweakcn.com/themes/${id}?from=share`),
    `https://tweakcn.com/r/themes/${id}`,
  );
  assert.equal(resolveTweakcnThemeUrl(':root{--background:#fff;}'), '');
  assert.throws(() => resolveTweakcnThemeUrl('https://example.com/themes/demo'), /只支持 tweakcn\.com/);
  assert.throws(() => resolveTweakcnThemeUrl('https://tweakcn.com/editor/theme'), /tweakcn\.com\/themes/);
});

test('解析 tweakcn CSS 导出（@layer + :root + .dark）', () => {
  const theme = parseTweakcnTheme(`
    /* Demo Theme */
    @layer base {
      :root {
        --background: oklch(0.98 0 0);
        --foreground: #222222;
        --primary: oklch(0.55 0.2 260);
        --radius: 0.5rem;
      }
      .dark {
        --background: oklch(0.2 0 0);
        --foreground: oklch(0.95 0 0);
      }
    }
    @theme inline {
      --color-background: var(--background);
    }
  `);

  assert.equal(theme.name, 'Demo Theme');
  assert.equal(theme.light.background, 'oklch(0.98 0 0)');
  assert.equal(theme.light.foreground, '#222222');
  assert.equal(theme.dark.background, 'oklch(0.2 0 0)');
  assert.equal(theme.dark.foreground, 'oklch(0.95 0 0)');
  // light 中定义、dark 中省略的变量会同时用于两种模式。
  assert.equal(theme.dark.primary, theme.light.primary);
  assert.equal(theme.dark.radius, '0.5rem');
});

test('解析 shadcn registry / tweakcn JSON', () => {
  const theme = parseTweakcnTheme(JSON.stringify({
    name: 'JSON Theme',
    type: 'registry:style',
    cssVars: {
      theme: { radius: '1rem', 'font-sans': 'Inter, sans-serif' },
      light: {
        background: '#ffffff',
        foreground: '#111111',
        primary: 'oklch(0.6 0.2 280)',
        ring: 'var(--primary)',
      },
      dark: {
        background: '#09090b',
        foreground: '#fafafa',
      },
    },
  }));

  assert.equal(theme.name, 'JSON Theme');
  assert.equal(theme.light.ring, 'var(--twc-primary)');
  assert.equal(theme.light.radius, '1rem');
  assert.equal(theme.light['font-sans'], 'Inter, sans-serif');
  assert.equal(theme.dark.background, '#09090b');
  assert.equal(theme.dark.primary, theme.light.primary);
  assert.equal(theme.dark.radius, '1rem');
});

test('支持 Tailwind v3 裸 HSL 通道并生成安全的覆盖样式', () => {
  const theme = parseTweakcnTheme(':root{--background:0 0% 100%;--foreground:220 10% 10%;--primary:260 80% 55%;}');

  assert.equal(theme.light.background, 'hsl(0 0% 100%)');
  assert.equal(theme.light.foreground, 'hsl(220 10% 10%)');
  assert.equal(theme.light.primary, 'hsl(260 80% 55%)');
  assert.equal(theme.dark.primary, theme.light.primary);

  const css = tweakcnToCss(theme);
  assert.match(css, /\.public-site\.tweakcn-theme/);
  assert.match(css, /--twc-background: hsl\(0 0% 100%\)/);
  assert.match(css, /:root\[data-theme='dark'\] \.public-site\.tweakcn-theme/);
});

test('拒绝可能注入样式的值，并允许省略暗色模式变量', () => {
  assert.equal(normalizeTweakcnValue('red; } body { display: none }'), null);
  assert.equal(normalizeTweakcnValue('url(https://evil.example/a.png)'), null);
  assert.throws(() => parseTweakcnTheme(JSON.stringify({
    cssVars: { light: { background: 'red; } body { display: none }' } },
  })), /没有识别到可用的主题变量/);

  const theme = parseTweakcnTheme(JSON.stringify({
    cssVars: { light: { background: '#fff', foreground: '#111', primary: '#345' } },
  }));
  assert.deepEqual(theme.light, { background: '#fff', foreground: '#111', primary: '#345' });
  assert.deepEqual(theme.dark, theme.light);
  assert.equal(validateTweakcnTheme(theme), '');
});

test('内容校验接受 tweakcn 主题并拦截非法变量', () => {
  const content = createDefaultContent();
  const theme = parseTweakcnTheme(JSON.stringify({
    name: 'Checked',
    cssVars: {
      light: { background: '#fff', foreground: '#111', primary: '#345' },
      dark: { background: '#000', foreground: '#eee' },
    },
  }));
  content.appearance.tweakcn = theme;
  assert.deepEqual(validateContent(content), []);

  content.appearance.tweakcn.light.background = 'red; }';
  assert.ok(validateContent(content).some((error) => error.includes('tweakcn')));
  assert.ok(validateContent({ ...content, appearance: { ...content.appearance, tweakcn: { light: {}, dark: {} } } })
    .some((error) => error.includes('tweakcn')));
});
