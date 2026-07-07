import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Typography, List, Tag, Space } from 'antd';
import { UserOutlined, TeamOutlined, MessageOutlined, AuditOutlined, FileProtectOutlined, SafetyOutlined, CheckCircleOutlined } from '@ant-design/icons';
import api from '../api/index.js';
import { useAuthStore } from '../store/auth.js';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

export default function Dashboard() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const [overview, setOverview] = useState({});
  const [auditStats, setAuditStats] = useState(null);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      api.get('/admin/overview').then(r => setOverview(r.data || {}));
    }
    if (user?.role === 'AUDITOR' || user?.role === 'ADMIN') {
      api.get('/audit/stats').then(r => setAuditStats(r.data || null));
    }
  }, [user]);

  const features = [
    { title: t('dashboard.cap1Title'), desc: t('dashboard.cap1Desc'), color: '#1677ff' },
    { title: t('dashboard.cap2Title'), desc: t('dashboard.cap2Desc'), color: '#52c41a' },
    { title: t('dashboard.cap3Title'), desc: t('dashboard.cap3Desc'), color: '#722ed1' },
    { title: t('dashboard.cap4Title'), desc: t('dashboard.cap4Desc'), color: '#fa8c16' }
  ];

  const overviewCards = [
    { title: t('dashboard.totalUsers'), value: overview.userCount || 0, icon: <UserOutlined />, color: '#1677ff' },
    { title: t('dashboard.totalGroups'), value: overview.groupCount || 0, icon: <TeamOutlined />, color: '#52c41a' },
    { title: t('dashboard.totalMessages'), value: overview.messageCount || 0, icon: <MessageOutlined />, color: '#722ed1' },
    { title: t('dashboard.auditLogs'), value: overview.auditCount || 0, icon: <AuditOutlined />, color: '#fa8c16' }
  ];

  const auditCards = auditStats ? [
    { title: t('dashboard.todayOps'), value: auditStats.todayCount, color: '#1677ff' },
    { title: t('dashboard.sensitiveBlock'), value: auditStats.blockCount, color: '#ef4444', icon: <SafetyOutlined /> },
    { title: t('dashboard.sensitiveWarn'), value: auditStats.warnCount, color: '#f59e0b' },
    { title: t('dashboard.recallCount'), value: auditStats.recallCount, color: '#16a34a' }
  ] : [];

  return (
    <div className="dashboard-page">
      <section className="dashboard-hero">
        <div className="dashboard-hero-content">
          <Typography.Title level={2} className="dashboard-hero-title">
            {t('common.welcome')}, {user?.name}
          </Typography.Title>
          <div className="dashboard-hero-desc">
            {t('dashboard.welcomeTip')}
          </div>
          <div className="dashboard-chip-row">
            <span className="dashboard-chip"><SafetyOutlined /> {user?.title || t('role.OPERATOR')}</span>
            <span className="dashboard-chip"><CheckCircleOutlined /> {t(`role.${user?.role}`)}</span>
            <span className="dashboard-chip">{t('dashboard.systemTime')}: {dayjs().format('YYYY-MM-DD HH:mm')}</span>
          </div>
        </div>
      </section>

      {(user?.role === 'ADMIN' || user?.role === 'AUDITOR') && (
        <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
          {overviewCards.map(item => (
            <Col xs={24} sm={12} xl={6} key={item.title}>
              <Card className="metric-card" bordered={false}>
                <span className="metric-icon" style={{ background: `linear-gradient(135deg, ${item.color}, #69b1ff)` }}>{item.icon}</span>
                <Statistic title={item.title} value={item.value} valueStyle={{ fontWeight: 700 }} />
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {auditStats && (
        <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
          {auditCards.map(item => (
            <Col xs={24} sm={12} xl={6} key={item.title}>
              <Card className="metric-card" bordered={false}>
                <span className="metric-icon" style={{ background: `linear-gradient(135deg, ${item.color}, rgba(255,255,255,0.24))` }}>{item.icon || <AuditOutlined />}</span>
                <Statistic title={item.title} value={item.value} valueStyle={{ color: item.color, fontWeight: 700 }} />
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} xl={16}>
          <Card className="dashboard-card" bordered={false} title={<Space><FileProtectOutlined /> {t('dashboard.coreCapabilities')}</Space>}>
            <List
              className="capability-list"
              itemLayout="horizontal"
              dataSource={features}
              renderItem={(item, index) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={<div className="capability-avatar" style={{ background: `linear-gradient(135deg, ${item.color}, rgba(255,255,255,0.18))` }}>{index + 1}</div>}
                    title={<Typography.Text strong>{item.title}</Typography.Text>}
                    description={item.desc}
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card className="dashboard-card compliance-card" bordered={false} title={t('dashboard.compliance')}>
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <Tag color="green">{t('dashboard.privateDeploy')}</Tag>
              <Tag color="blue">{t('dashboard.dengbao')}</Tag>
              <Tag color="purple">{t('dashboard.guomi')}</Tag>
              <Tag color="orange">{t('dashboard.separation')}</Tag>
              <Tag color="cyan">{t('dashboard.localize')}</Tag>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('dashboard.systemTime')}: {dayjs().format('YYYY-MM-DD HH:mm:ss')}
              </Typography.Text>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
