// 主题状态: light / dark / system
// system 模式跟随操作系统的 prefers-color-scheme

let mode = localStorage.getItem('themeMode') || 'system'; // light | dark | system
const listeners = new Set();

function systemPrefersDark() {
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function getEffectiveTheme() {
  if (mode === 'system') return systemPrefersDark() ? 'dark' : 'light';
  return mode;
}

export function getThemeMode() {
  return mode;
}

export function setThemeMode(next) {
  mode = next;
  localStorage.setItem('themeMode', next);
  notify();
}

function notify() {
  const eff = getEffectiveTheme();
  listeners.forEach(fn => fn({ mode, effective: eff }));
  applyCssVars(eff);
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 应用 CSS 变量到 :root, 供内联样式引用
export function applyCssVars(effective) {
  const root = document.documentElement;
  if (effective === 'dark') {
    root.setAttribute('data-theme', 'dark');
    root.style.setProperty('--app-bg', '#07111f');
    root.style.setProperty('--app-card-bg', 'rgba(15, 35, 56, 0.92)');
    root.style.setProperty('--app-border', 'rgba(125, 166, 217, 0.18)');
    root.style.setProperty('--app-text', 'rgba(232, 241, 255, 0.9)');
    root.style.setProperty('--app-text-secondary', 'rgba(173, 196, 224, 0.68)');
    root.style.setProperty('--app-header-bg', 'rgba(12, 30, 49, 0.86)');
    root.style.setProperty('--app-sider-bg', 'rgba(12, 30, 49, 0.92)');
    root.style.setProperty('--app-content-bg', '#07111f');
    root.style.setProperty('--app-bg-glow-left', 'rgba(22, 119, 255, 0.16)');
    root.style.setProperty('--app-bg-glow-right', 'rgba(114, 46, 209, 0.16)');
    root.style.setProperty('--app-card-shadow', 'rgba(0, 0, 0, 0.2)');
    root.style.setProperty('--app-header-shadow', 'rgba(0, 0, 0, 0.18)');
    root.style.setProperty('--app-sider-shadow', 'rgba(0, 0, 0, 0.22)');
    root.style.setProperty('--app-hero-shadow', 'rgba(22, 119, 255, 0.18)');
    root.style.setProperty('--app-menu-selected-bg', 'rgba(22, 119, 255, 0.18)');
    root.style.setProperty('--app-user-bg', 'rgba(15, 35, 56, 0.72)');
    root.style.setProperty('--scrollbar-thumb', '#294a70');
    root.style.setProperty('--scrollbar-thumb-hover', '#3a6390');
  } else {
    root.setAttribute('data-theme', 'light');
    root.style.setProperty('--app-bg', '#f6f8fc');
    root.style.setProperty('--app-card-bg', 'rgba(255, 255, 255, 0.94)');
    root.style.setProperty('--app-border', 'rgba(15, 23, 42, 0.08)');
    root.style.setProperty('--app-text', 'rgba(15, 23, 42, 0.88)');
    root.style.setProperty('--app-text-secondary', 'rgba(71, 85, 105, 0.66)');
    root.style.setProperty('--app-header-bg', 'rgba(255, 255, 255, 0.82)');
    root.style.setProperty('--app-sider-bg', 'rgba(255, 255, 255, 0.92)');
    root.style.setProperty('--app-content-bg', '#f6f8fc');
    root.style.setProperty('--app-bg-glow-left', 'rgba(22, 119, 255, 0.12)');
    root.style.setProperty('--app-bg-glow-right', 'rgba(114, 46, 209, 0.1)');
    root.style.setProperty('--app-card-shadow', 'rgba(15, 23, 42, 0.06)');
    root.style.setProperty('--app-header-shadow', 'rgba(15, 23, 42, 0.04)');
    root.style.setProperty('--app-sider-shadow', 'rgba(15, 23, 42, 0.06)');
    root.style.setProperty('--app-hero-shadow', 'rgba(22, 119, 255, 0.22)');
    root.style.setProperty('--app-menu-selected-bg', 'rgba(22, 119, 255, 0.12)');
    root.style.setProperty('--app-user-bg', 'rgba(255, 255, 255, 0.68)');
    root.style.setProperty('--scrollbar-thumb', '#c5d0df');
    root.style.setProperty('--scrollbar-thumb-hover', '#9fb0c6');
  }
}

// 监听系统主题变化 (仅 system 模式生效)
let mediaListener = null;
export function initThemeWatcher() {
  if (!window.matchMedia) return;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = () => { if (mode === 'system') notify(); };
  if (mediaListener) mq.removeEventListener?.('change', mediaListener);
  mediaListener = handler;
  mq.addEventListener?.('change', handler);
  // 初始化 CSS 变量
  applyCssVars(getEffectiveTheme());
}
