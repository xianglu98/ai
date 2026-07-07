import { useState, useEffect } from 'react';
import { Dropdown, Space } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';
import { getAntdLocale, setLang, subscribe } from '../i18n/localeState.js';
import { useTranslation } from 'react-i18next';

const LANGS = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'zh-TW', label: '繁體中文' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'fr', label: 'Français' }
];

export default function LangSwitcher({ light = false }) {
  const { t } = useTranslation();
  const [lang, setLangState] = useState(getAntdLocale());

  useEffect(() => subscribe(() => setLangState(getAntdLocale())), []);

  const current = LANGS.find(l => l.value === lang);

  return (
    <Dropdown
      menu={{
        items: LANGS.map(l => ({ key: l.value, label: l.label })),
        onClick: ({ key }) => setLang(key),
        selectedKeys: [lang]
      }}
      placement="bottomRight"
    >
      <Space style={{ cursor: 'pointer', color: light ? '#fff' : 'inherit' }}>
        <GlobalOutlined />
        <span>{current?.label}</span>
      </Space>
    </Dropdown>
  );
}
