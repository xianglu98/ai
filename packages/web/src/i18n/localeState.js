// 全局语言状态: 让 ConfigProvider 和各组件能响应语言切换
import i18n from './index.js';

let current = i18n.language || 'zh-CN';
const listeners = new Set();

export function getAntdLocale() {
  return current;
}

export function setLang(lang) {
  if (lang === current) return;
  current = lang;
  i18n.changeLanguage(lang);
  localStorage.setItem('lang', lang);
  listeners.forEach(fn => fn(lang));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 用 React 的 useSyncExternalStore 更规范, 这里简化用 useState + useEffect
export { i18n };
