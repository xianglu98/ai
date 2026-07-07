import { useEffect, useState } from 'react';
import { Layout, Menu, Avatar, Dropdown, Badge, Space, Typography, Tag, Modal, message, notification } from 'antd';
import {
  ContactsOutlined,
  MessageOutlined,
  TeamOutlined,
  AuditOutlined,
  SettingOutlined,
  DashboardOutlined,
  LogoutOutlined,
  UserOutlined,
  SafetyCertificateOutlined,
  BellOutlined,
  PhoneOutlined,
  VideoCameraOutlined,
  BarChartOutlined
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/auth.js';
import { connectSocket, disconnectSocket, getSocket } from '../socket/index.js';
import CallWidget from '../components/CallWidget.jsx';
import LangSwitcher from '../components/LangSwitcher.jsx';
import ThemeSwitcher from '../components/ThemeSwitcher.jsx';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

const { Header, Sider, Content } = Layout;

export default function MainLayout() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const [collapsed, setCollapsed] = useState(false);
  const [meetingNotify, setMeetingNotify] = useState(null);

  useEffect(() => {
    if (user) connectSocket(localStorage.getItem('token'));
    return () => disconnectSocket();
  }, [user]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onInvited = (data) => {
      notification.info({
        message: t('meeting.invited'),
        description: `${data.inviter} ${t('meeting.invitedDesc')}「${data.topic}」, ${dayjs(data.scheduledAt).format('MM-DD HH:mm')} ${t('meeting.start')}, ${t('meeting.meetingNo')} ${data.meetingNo}`,
        duration: 10,
        placement: 'bottomRight'
      });
      setMeetingNotify(data);
    };
    socket.on('meeting:invited', onInvited);
    return () => socket.off('meeting:invited', onInvited);
  }, [t]);

  const menus = [
    { key: '/', icon: <DashboardOutlined />, label: t('menu.dashboard') },
    { key: '/contacts', icon: <ContactsOutlined />, label: t('menu.contacts') },
    { key: '/chat', icon: <MessageOutlined />, label: t('menu.chat') },
    { key: '/calls', icon: <PhoneOutlined />, label: t('menu.calls') },
    { key: '/meetings', icon: <VideoCameraOutlined />, label: t('menu.meetings') },
    { key: '/external', icon: <TeamOutlined />, label: t('menu.external') },
    { key: '/stats', icon: <BarChartOutlined />, label: t('menu.stats') },
    { key: '/audit', icon: <AuditOutlined />, label: t('menu.audit'), roles: ['AUDITOR', 'ADMIN'] },
    { key: '/admin', icon: <SettingOutlined />, label: t('menu.admin'), roles: ['ADMIN'] }
  ].filter(m => !m.roles || m.roles.includes(user?.role));

  const current = '/' + location.pathname.split('/')[1];
  const selectedKey = current === '/' ? '/' : (menus.find(m => m.key === current)?.key || '/');

  const dropdownItems = [
    { key: 'profile', icon: <UserOutlined />, label: t('menu.profile') },
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined />, label: t('common.logout'), danger: true }
  ];

  const onMenuClick = ({ key }) => {
    if (key === 'logout') {
      logout();
      nav('/login');
    } else if (key === 'profile') {
      nav('/profile');
    }
  };

  return (
    <Layout className="app-shell">
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} breakpoint="lg" collapsedWidth={72} theme="light" width={232} className="app-sider" style={{ background: 'var(--app-sider-bg)' }}>
        <div className="app-brand">
          <span className="app-brand-mark"><SafetyCertificateOutlined style={{ fontSize: 20 }} /></span>
          {!collapsed && <span className="app-brand-text">{t('common.appName')}</span>}
        </div>
        <Menu className="app-menu" mode="inline" selectedKeys={[selectedKey]} items={menus} onClick={({ key }) => nav(key)} style={{ borderRight: 0, background: 'transparent' }} />
      </Sider>
      <Layout className="app-main" style={{ background: 'transparent' }}>
        <Header className="app-header" style={{ background: 'var(--app-header-bg)' }}>
          <div className="app-title-block">
            <Typography.Text strong className="app-title">{t('common.appFull')}</Typography.Text>
            <span className="app-title-subtitle">Enterprise collaboration security center</span>
          </div>
          <Space size="middle">
            <Tag color="blue" className="app-role-tag">{t(`role.${user?.role}`)}</Tag>
            <LangSwitcher />
            <ThemeSwitcher />
            <Badge count={0} size="small"><BellOutlined style={{ fontSize: 18 }} /></Badge>
            <Dropdown menu={{ items: dropdownItems, onClick: onMenuClick }} placement="bottomRight">
              <Space className="app-user-entry">
                <Avatar src={user?.avatar} icon={<UserOutlined />} />
                <span>{user?.name}</span>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content className="app-content">
          <Outlet />
        </Content>
      </Layout>
      <CallWidget />
    </Layout>
  );
}
