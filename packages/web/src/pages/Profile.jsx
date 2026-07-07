import { useEffect, useState } from 'react';
import { Card, Avatar, Tag, Typography, Space, Form, Input, Button, message, Row, Col, Statistic, Table, Modal } from 'antd';
import { UserOutlined, LockOutlined, PhoneOutlined, MailOutlined, SafetyOutlined, ClockCircleOutlined } from '@ant-design/icons';
import api from '../api/index.js';
import { useAuthStore } from '../store/auth.js';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

export default function Profile() {
  const { t } = useTranslation();
  const { user, refreshMe } = useAuthStore();
  const [stats, setStats] = useState({ msgCount: 0, callCount: 0, callDuration: 0, sessionCount: 0 });
  const [pwdModal, setPwdModal] = useState(false);
  const [pwdForm] = Form.useForm();
  const [recentLogins, setRecentLogins] = useState([]);

  const loadStats = async () => {
    const msg = await api.get('/messages/search?q= ').catch(() => ({ data: [] }));
    const calls = await api.get('/calls');
    const myCalls = (calls.data || []).filter(c => c.callerId === user.id || c.calleeId === user.id);
    const duration = myCalls.reduce((s, c) => s + (c.duration || 0), 0);
    const ext = await api.get('/external/sessions');
    setStats({ msgCount: Array.isArray(msg.data) ? msg.data.length : 0, callCount: myCalls.length, callDuration: duration, sessionCount: (ext.data || []).length });
  };

  const loadLogins = async () => {
    const calls = await api.get('/calls');
    const myActs = (calls.data || []).filter(c => c.callerId === user.id || c.calleeId === user.id).slice(0, 5)
      .map(c => ({ time: c.startedAt, action: c.type === 'OUTBOUND' ? t('calls.outbound') : c.type === 'INBOUND' ? t('calls.inbound') : t('calls.internal'), target: c.callee?.name || c.externalPhone || c.caller?.name, duration: c.duration }));
    setRecentLogins(myActs);
  };

  useEffect(() => { if (user) { loadStats(); loadLogins(); } }, [user, t]);

  const changePassword = async () => {
    const v = await pwdForm.validateFields();
    if (v.newPassword !== v.confirm) { message.error(t('profile.notMatch')); return; }
    try {
      await api.post('/auth/change-password', { oldPassword: v.oldPassword, newPassword: v.newPassword });
      message.success(t('profile.changeSuccess'));
      setPwdModal(false); pwdForm.resetFields();
      setTimeout(() => { localStorage.removeItem('token'); localStorage.removeItem('user'); location.href = '/login'; }, 1500);
    } catch (e) { message.error(e.response?.data?.message || t('profile.oldWrong')); }
  };

  if (!user) return null;

  return (
    <div style={{ padding: 20, maxWidth: 1000, margin: '0 auto' }}>
      <Card style={{ marginBottom: 20 }}>
        <Space size="large" align="start">
          <Avatar size={80} src={user.avatar} icon={<UserOutlined />} style={{ background: '#1677ff' }} />
          <div>
            <Typography.Title level={4} style={{ marginBottom: 4 }}>{user.name}</Typography.Title>
            <Space size={8}>
              <Tag color="blue">{t(`role.${user.role}`)}</Tag>
              <Tag>{user.dept?.name || '-'}</Tag>
              {user.externalType && <Tag color="green">{user.externalType}</Tag>}
              {user.expireAt && <Tag color={dayjs(user.expireAt).isBefore(dayjs().add(7, 'day')) ? 'red' : 'orange'}>{t('profile.validUntil')} {dayjs(user.expireAt).format('YYYY-MM-DD')}</Tag>}
            </Space>
            <div style={{ marginTop: 8, color: '#666' }}>
              <Space direction="vertical" size={2}>
                <span><UserOutlined /> {t('profile.account')}: {user.username}</span>
                <span><PhoneOutlined /> {t('profile.phone')}: {user.phone || t('profile.noExpire')}</span>
                <span><MailOutlined /> {t('profile.email')}: {user.email || t('profile.noExpire')}</span>
                <span><ClockCircleOutlined /> {t('profile.lastLogin')}: {user.lastLoginAt ? dayjs(user.lastLoginAt).format('YYYY-MM-DD HH:mm:ss') : t('profile.never')}</span>
              </Space>
            </div>
          </div>
          <Button type="primary" ghost icon={<LockOutlined />} onClick={() => setPwdModal(true)} style={{ marginLeft: 'auto' }}>{t('profile.changePwd')}</Button>
        </Space>
      </Card>

      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={6}><Card><Statistic title={t('profile.myMessages')} value={stats.msgCount} prefix={<MailOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title={t('profile.myCalls')} value={stats.callCount} prefix={<PhoneOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title={t('profile.callDuration')} value={stats.callDuration} prefix={<ClockCircleOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title={t('profile.mySessions')} value={stats.sessionCount} prefix={<SafetyOutlined />} /></Card></Col>
      </Row>

      <Card title={t('profile.recentActivity')}>
        <Table size="small" pagination={false} dataSource={recentLogins} rowKey={(r, i) => i}
          locale={{ emptyText: t('common.noData') }}
          columns={[
            { title: t('common.time'), dataIndex: 'time', render: v => v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-' },
            { title: t('common.type'), dataIndex: 'action' },
            { title: t('audit.target'), dataIndex: 'target' },
            { title: t('common.duration'), dataIndex: 'duration', render: v => v || '-' }
          ]} />
      </Card>

      <Modal title={t('profile.changePwd')} open={pwdModal} onOk={changePassword} onCancel={() => setPwdModal(false)} okText={t('common.confirm')} width={400}>
        <Form form={pwdForm} layout="vertical">
          <Form.Item name="oldPassword" label={t('profile.oldPassword')} rules={[{ required: true }]}><Input.Password placeholder={t('profile.oldPlaceholder')} /></Form.Item>
          <Form.Item name="newPassword" label={t('profile.newPassword')} rules={[{ required: true }, { min: 6, message: t('profile.newTooShort') }]}><Input.Password placeholder={t('profile.newPlaceholder')} /></Form.Item>
          <Form.Item name="confirm" label={t('profile.confirm')} rules={[{ required: true }]}><Input.Password placeholder={t('profile.confirmPlaceholder')} /></Form.Item>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('profile.changeTip')}</Typography.Text>
        </Form>
      </Modal>
    </div>
  );
}
