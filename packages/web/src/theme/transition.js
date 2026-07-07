// 主题切换扩散转场 (无空白版)
// 立即切换主题, 同时从点击位置扩散一道半透明光波扫过, 不遮挡已切换的界面

let isPlaying = false;

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * 播放主题切换转场
 * @param {number} x 点击位置 x
 * @param {number} y 点击位置 y
 * @param {string} targetEff 目标有效主题 'dark' | 'light' (用于光波颜色)
 * @param {Function} applyTheme 真正切换主题的回调
 */
export function playThemeTransition(x, y, targetEff, applyTheme) {
  if (prefersReducedMotion()) {
    applyTheme();
    return;
  }
  if (isPlaying) {
    applyTheme();
    return;
  }
  isPlaying = true;

  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  // 光波颜色: 暗色用青蓝, 亮色用主蓝
  const waveColor = targetEff === 'dark' ? '22, 119, 255' : '22, 119, 255';

  // 创建扩散光波 overlay (半透明, 不遮挡界面)
  const overlay = document.createElement('div');
  overlay.setAttribute('data-theme-transition', '');
  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    z-index: 9999;
    pointer-events: none;
    background: radial-gradient(circle at ${x}px ${y}px,
      rgba(${waveColor}, 0.35) 0%,
      rgba(${waveColor}, 0.18) 30%,
      rgba(${waveColor}, 0) 60%);
    clip-path: circle(0px at ${x}px ${y}px);
    -webkit-clip-path: circle(0px at ${x}px ${y}px);
    transition: clip-path 650ms cubic-bezier(0.4, 0, 0.2, 1),
                -webkit-clip-path 650ms cubic-bezier(0.4, 0, 0.2, 1);
  `;
  document.body.appendChild(overlay);

  // 圆心脉冲点
  const pulse = document.createElement('div');
  pulse.style.cssText = `
    position: fixed;
    left: ${x}px;
    top: ${y}px;
    width: 14px;
    height: 14px;
    margin: -7px 0 0 -7px;
    border-radius: 50%;
    background: #1677ff;
    box-shadow: 0 0 20px 6px rgba(22, 119, 255, 0.7);
    z-index: 10000;
    pointer-events: none;
    animation: theme-pulse 350ms ease-out forwards;
  `;
  document.body.appendChild(pulse);

  // 注入脉冲动画 (仅一次)
  if (!document.getElementById('theme-transition-style')) {
    const style = document.createElement('style');
    style.id = 'theme-transition-style';
    style.textContent = `
      @keyframes theme-pulse {
        0% { transform: scale(1); opacity: 1; }
        100% { transform: scale(5); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  // 立即切换主题 (界面直接变成新主题, 无空白)
  try { applyTheme(); } catch (e) { console.error('theme apply failed', e); }

  // 扩散光波扫过 (双 rAF 确保初始 clip-path 生效)
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      overlay.style.clipPath = `circle(${maxRadius}px at ${x}px ${y}px)`;
      overlay.style.webkitClipPath = `circle(${maxRadius}px at ${x}px ${y}px)`;
    });
  });

  // 清理
  const cleanup = () => {
    overlay.remove();
    pulse.remove();
    isPlaying = false;
  };
  overlay.addEventListener('transitionend', cleanup, { once: true });
  setTimeout(cleanup, 800);
}
