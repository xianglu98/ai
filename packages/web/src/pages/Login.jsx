import { Card, Form, Input, Button, Typography, Divider, Alert, Space, Tag } from 'antd';
import { SafetyCertificateOutlined, UserOutlined, LockOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.js';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import LangSwitcher from '../components/LangSwitcher.jsx';
import ThemeSwitcher from '../components/ThemeSwitcher.jsx';

export default function Login() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { login, token, loading } = useAuthStore();
  const [error, setError] = useState('');

  useEffect(() => { if (token) nav('/'); }, [token]);

  const onFinish = async (values) => {
    setError('');
    try {
      const user = await login(values.username, values.password);
      if (user.role === 'AUDITOR') nav('/audit');
      else if (user.role === 'ADMIN') nav('/admin');
      else nav('/');
    } catch (e) {
      setError(e.message || t('login.errorWrong'));
    }
  };

  const quickFill = (u, p) => {
    const form = document.querySelector('form');
    if (!form) return;
    const inputs = form.querySelectorAll('input');
    const setNativeValue = (el, value) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    if (inputs[0]) setNativeValue(inputs[0], u);
    if (inputs[1]) setNativeValue(inputs[1], p);
  };

  return (
    <div className="login-page">
      <div className="login-toolbar">
        <LangSwitcher light />
        <ThemeSwitcher light />
      </div>
      <div className="login-shell">
        <section className="login-hero-copy">
          <span className="login-eyebrow"><SafetyCertificateOutlined /> Zero Trust Workspace</span>
          <h1 className="login-hero-title">Secure collaboration, beautifully controlled.</h1>
          <p className="login-hero-desc">
            {t('login.subtitle')}。统一承载通讯录、即时消息、会议、审计与权限治理，让企业协同更安全、更清晰。
          </p>
          <div className="login-metrics">
            <div className="login-metric-card">
              <span className="login-metric-value">24/7</span>
              <span className="login-metric-label">安全审计</span>
            </div>
            <div className="login-metric-card">
              <span className="login-metric-value">4A</span>
              <span className="login-metric-label">账号权限</span>
            </div>
            <div className="login-metric-card">
              <span className="login-metric-value">IM</span>
              <span className="login-metric-label">可信协作</span>
            </div>
          </div>
        </section>

        <Card className="login-card" bordered={false}>
          <div style={{ textAlign: 'center', marginBottom: 26 }}>
            <div className="login-logo">
              <SafetyCertificateOutlined style={{ fontSize: 34 }} />
            </div>
            <Typography.Title level={3} style={{ marginTop: 12, marginBottom: 4 }}>{t('login.title')}</Typography.Title>
            <Typography.Text type="secondary">{t('login.subtitle')}</Typography.Text>
          </div>

          {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}

          <Form layout="vertical" onFinish={onFinish} size="large" initialValues={{ username: 'zhangsan', password: '123456' }}>
            <Form.Item name="username" rules={[{ required: true, message: t('login.usernamePlaceholder') }]}>
              <Input prefix={<UserOutlined />} placeholder={t('login.usernamePlaceholder')} autoComplete="username" />
            </Form.Item>
            <Form.Item name="password" rules={[{ required: true, message: t('login.passwordPlaceholder') }]}>
              <Input.Password prefix={<LockOutlined />} placeholder={t('login.passwordPlaceholder')} autoComplete="current-password" />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={loading} size="large">{t('login.submit')}</Button>
          </Form>

          <Divider style={{ margin: '18px 0' }} />
          <div style={{ fontSize: 12 }}>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('login.demoAccounts')}</Typography.Text>
            <div className="demo-account-tags" style={{ marginTop: 10 }}>
              <Space wrap size={[6, 6]}>
                <Tag color="red" style={{ cursor: 'pointer' }} onClick={() => quickFill('admin', 'admin123')}>{t('login.admin')} admin/admin123</Tag>
                <Tag color="orange" style={{ cursor: 'pointer' }} onClick={() => quickFill('auditor', 'audit123')}>{t('login.auditor')} auditor/audit123</Tag>
                <Tag color="blue" style={{ cursor: 'pointer' }} onClick={() => quickFill('zhangsan', '123456')}>{t('login.employee')} zhangsan/123456</Tag>
                <Tag color="green" style={{ cursor: 'pointer' }} onClick={() => quickFill('extworker', 'ext123')}>{t('login.outsource')} extworker/ext123</Tag>
              </Space>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
