const TRANSITION_CLASS = 'theme-transition';
const TRANSITION_DURATION = 420;

let removeTimer = null;

/**
 * 在明暗模式或 tweakcn 主题切换时，短暂开启全局颜色过渡。
 * 只对颜色相关属性生效，避免布局或交互出现卡顿。
 */
export function startThemeTransition() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  root.classList.add(TRANSITION_CLASS);
  // 先让浏览器应用过渡规则，再让新的颜色变量生效。
  void root.offsetWidth;
  window.clearTimeout(removeTimer);
  removeTimer = window.setTimeout(() => {
    root.classList.remove(TRANSITION_CLASS);
  }, TRANSITION_DURATION);
}
