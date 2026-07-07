import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider, theme as antdTheme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import zhTW from 'antd/locale/zh_TW';
import enUS from 'antd/locale/en_US';
import jaJP from 'antd/locale/ja_JP';
import frFR from 'antd/locale/fr_FR';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import 'dayjs/locale/zh-tw';
import 'dayjs/locale/en';
import 'dayjs/locale/ja';
import 'dayjs/locale/fr';
import App from './App.jsx';
import 'antd/dist/reset.css';
import './global.css';
import './i18n/index.js';
import { getAntdLocale } from './i18n/localeState.js';
import { getEffectiveTheme, subscribe, initThemeWatcher } from './theme/themeState.js';

const antdLocales = { 'zh-CN': zhCN, 'zh-TW': zhTW, 'en': enUS, 'ja': jaJP, 'fr': frFR };
const dayjsLocales = { 'zh-CN': 'zh-cn', 'zh-TW': 'zh-tw', 'en': 'en', 'ja': 'ja', 'fr': 'fr' };

// 全局暗色底色样式 (覆盖 body)
function applyBodyTheme(eff) {
  document.body.style.background = eff === 'dark' ? '#07111f' : '#f6f8fc';
  document.body.style.color = eff === 'dark' ? 'rgba(232,241,255,0.9)' : 'rgba(15,23,42,0.88)';
}

function Root() {
  const [, force] = React.useReducer(x => x + 1, 0);
  const lang = getAntdLocale();
  const eff = getEffectiveTheme();

  React.useEffect(() => {
    initThemeWatcher();
    applyBodyTheme(getEffectiveTheme());
    const unsub1 = subscribe(() => {
      applyBodyTheme(getEffectiveTheme());
      force();
    });
    const unsub2 = (() => {
      const fn = () => force();
      // 语言变化也重渲染
      return () => {};
    })();
    return () => { unsub1(); unsub2(); };
  }, []);

  React.useEffect(() => {
    dayjs.locale(dayjsLocales[lang] || 'zh-cn');
  }, [lang]);

  return (
    <React.StrictMode>
      <ConfigProvider
        locale={antdLocales[lang] || zhCN}
        theme={{
          algorithm: eff === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
          token: {
            colorPrimary: '#1677ff',
            colorInfo: '#1677ff',
            colorSuccess: '#16a34a',
            colorWarning: '#f59e0b',
            colorError: '#ef4444',
            borderRadius: 12,
            borderRadiusLG: 18,
            borderRadiusSM: 8,
            boxShadow: '0 18px 42px rgba(15, 23, 42, 0.08)',
            boxShadowSecondary: '0 12px 30px rgba(15, 23, 42, 0.06)',
            controlHeight: 36,
            controlHeightLG: 44,
            fontFamily: 'Inter, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
            ...(eff === 'dark' ? {
              colorBgBase: '#07111f',
              colorBgContainer: '#0f2338',
              colorBgElevated: '#102a43',
              colorBgLayout: '#07111f',
              colorBorder: 'rgba(125, 166, 217, 0.18)',
              colorBorderSecondary: 'rgba(125, 166, 217, 0.12)',
              colorText: 'rgba(232,241,255,0.9)',
              colorTextSecondary: 'rgba(173,196,224,0.68)'
            } : {
              colorBgLayout: '#f6f8fc',
              colorBorder: 'rgba(15, 23, 42, 0.08)',
              colorBorderSecondary: 'rgba(15, 23, 42, 0.06)',
              colorText: 'rgba(15,23,42,0.88)',
              colorTextSecondary: 'rgba(71,85,105,0.66)'
            })
          },
          components: {
            Card: {
              borderRadiusLG: 22,
              paddingLG: 24
            },
            Button: {
              borderRadius: 12,
              controlHeightLG: 44
            },
            Input: {
              borderRadius: 12,
              controlHeightLG: 44
            },
            Menu: {
              itemBorderRadius: 12
            }
          }
        }}
      >
        <App />
      </ConfigProvider>
    </React.StrictMode>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root />);
