import { useState, useEffect } from 'react';
import { Dropdown, Space, Tooltip } from 'antd';
import { SunOutlined, MoonOutlined, DesktopOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { getThemeMode, setThemeMode, subscribe, getEffectiveTheme } from '../theme/themeState.js';
import { playThemeTransition } from '../theme/transition.js';

const MODES = [
  { value: 'light', icon: <SunOutlined />, key: 'theme.light' },
  { value: 'dark', icon: <MoonOutlined />, key: 'theme.dark' },
  { value: 'system', icon: <DesktopOutlined />, key: 'theme.system' }
];

export default function ThemeSwitcher({ light = false }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState(getThemeMode());

  useEffect(() => subscribe(() => setMode(getThemeMode())), []);

  const current = MODES.find(m => m.value === mode);

  const onMenuClick = ({ key, domEvent }) => {
    // 计算目标有效主题 (system 模式取决于系统当前主题)
    const targetEff = key === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : key;
    // 若目标有效主题与当前一致, 无视觉变化, 直接切换 mode 即可
    if (getEffectiveTheme() === targetEff) {
      setThemeMode(key);
      return;
    }
    // 从点击位置触发圆形扩散转场
    const x = domEvent?.clientX ?? window.innerWidth - 40;
    const y = domEvent?.clientY ?? 60;
    playThemeTransition(x, y, targetEff, () => setThemeMode(key));
  };

  return (
    <Tooltip title={t('theme.label')}>
      <Dropdown
        menu={{
          items: MODES.map(m => ({
            key: m.value,
            icon: m.icon,
            label: t(m.key),
            ...(m.value === mode ? { danger: false } : {})
          })),
          onClick: onMenuClick,
          selectedKeys: [mode]
        }}
        placement="bottomRight"
      >
        <Space style={{ cursor: 'pointer', color: light ? '#fff' : 'inherit' }}>
          {current?.icon}
          <span>{t(current?.key)}</span>
        </Space>
      </Dropdown>
    </Tooltip>
  );
}
