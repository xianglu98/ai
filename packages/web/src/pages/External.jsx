import { useEffect, useState } from 'react';
import { Card, Tabs, Table, Button, Space, Tag, Modal, Form, Input, Select, message, Typography, Statistic, Row, Col } from 'antd';
import { TeamOutlined, MessageOutlined, MobileOutlined, SwapOutlined, UserAddOutlined, ClockCircleOutlined } from '@ant-design/icons';
import api from '../api/index.js';
import { useAuthStore } from '../store/auth.js';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

export default function External() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const nav = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [tempAccounts, setTempAccounts] = useState([]);
  const [smsList, setSmsList] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState(null);
  const [transferUser, setTransferUser] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [form] = Form.useForm();
  const [smsForm] = Form.useForm();

  const loadSessions = async () => { const r = await api.get('/external/sessions'); setSessions(r.data || []); };
  const loadTemp = async () => { const r = await api.get('/external/temp-accounts'); setTempAccounts(r.data || []); };
  const loadSms = async () => { const r = await api.get('/sms'); setSmsList(r.data || []); };
  const loadUsers = async () => { const r = await api.get('/users'); setAllUsers((r.data || []).filter(u => u.role === 'OPERATOR')); };
  useEffect(() => { loadSessions(); loadTemp(); loadSms(); }, []);

  const createSession = async () => {
    const v = await form.validateFields();
    await api.post('/external/sessions', v);
    message.success(t('common.success'));
    setCreateOpen(false); form.resetFields(); loadSessions();
  };

  const sendSms = async () => {
    const v = await smsForm.validateFields();
    await api.post('/sms/send', v);
    message.success(t('external.sent'));
    setSmsOpen(false); smsForm.resetFields(); loadSms();
  };

  const transferSession = async () => {
    if (!transferTarget || !transferUser) { message.warning(t('external.selectTarget')); return; }
    await api.post(`/external/sessions/${transferTarget}/transfer`, { toUserId: transferUser });
    message.success(t('common.success'));
    setTransferTarget(null); setTransferUser(null); loadSessions();
  };

  const sessionColumns = [
    { title: t('external.contactName'), dataIndex: 'contactName' },
    { title: t('external.contactPhone'), dataIndex: 'contactPhone' },
    { title: t('external.owner'), render: (_, r) => r.owner?.name || '-' },
    { title: t('external.originalOwner'), render: (_, r) => r.fromUser?.name || '-' },
    { title: t('common.status'), dataIndex: 'status', render: v => ({ ACTIVE: <Tag color="green">{t('external.active')}</Tag>, TRANSFERRED: <Tag color="orange">{t('external.transferred')}</Tag>, CLOSED: <Tag>{t('external.closed')}</Tag> })[v] },
    { title: t('common.remark'), dataIndex: 'remark' },
    { title: t('common.time'), dataIndex: 'updatedAt', render: v => dayjs(v).format('YYYY-MM-DD HH:mm') },
    { title: t('common.operation'), render: (_, r) => (
      <Space>
        <Button size="small" type="link" icon={<MessageOutlined />} onClick={() => nav('/chat')}>{t('external.communicate')}</Button>
        {(r.ownerUserId === user.id || user.role === 'ADMIN') && r.status === 'ACTIVE' && (
          <Button size="small" type="link" icon={<SwapOutlined />} onClick={() => { setTransferTarget(r.id); loadUsers(); }}>{t('external.transfer')}</Button>
        )}
      </Space>
    ) }
  ];

  const tempColumns = [
    { title: t('common.name'), dataIndex: 'name' },
    { title: t('admin.account'), dataIndex: 'username' },
    { title: t('common.phone'), dataIndex: 'phone' },
    { title: t('common.type'), dataIndex: 'externalType', render: v => <Tag color="green">{v || 'OUTSOURCE'}</Tag> },
    { title: t('admin.dept'), render: (_, r) => r.dept?.name || '-' },
    { title: t('admin.expire'), dataIndex: 'expireAt', render: v => v ? <Tag color={dayjs(v).isBefore(dayjs().add(7, 'day')) ? 'red' : 'blue'}><ClockCircleOutlined /> {dayjs(v).format('YYYY-MM-DD')}</Tag> : '-' },
    { title: t('common.status'), dataIndex: 'status', render: v => v === 'ACTIVE' ? <Tag color="green">{t('admin.normal')}</Tag> : <Tag color="red">{t('admin.disabled')}</Tag> }
  ];

  const smsColumns = [
    { title: t('external.receiver'), dataIndex: 'receiver' },
    { title: t('external.content'), dataIndex: 'content', ellipsis: true },
    { title: t('external.signName'), dataIndex: 'signName' },
    { title: t('admin.applicant'), render: (_, r) => r.sender?.name || '-' },
    { title: t('common.status'), dataIndex: 'status', render: v => v === 'SENT' ? <Tag color="green">{t('common.success')}</Tag> : <Tag color="red">{t('common.failed')}</Tag> },
    { title: t('common.time'), dataIndex: 'createdAt', render: v => dayjs(v).format('YYYY-MM-DD HH:mm:ss') }
  ];

  return (
    <div style={{ padding: 20 }}>
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={6}><Card><Statistic title={t('external.sessions')} value={sessions.length} prefix={<TeamOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title={t('external.tempCount')} value={tempAccounts.length} prefix={<UserAddOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title={t('external.smsCount')} value={smsList.length} prefix={<MobileOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title={t('external.pendingTransfer')} value={sessions.filter(s => s.status === 'ACTIVE').length} prefix={<SwapOutlined />} /></Card></Col>
      </Row>

      <Tabs defaultActiveKey="session" items={[
        {
          key: 'session', label: <Space><TeamOutlined /> {t('external.sessions')}</Space>,
          children: <Card title={t('external.sessionsTitle')} extra={<Button type="primary" icon={<UserAddOutlined />} onClick={() => setCreateOpen(true)}>{t('external.newSession')}</Button>}>
            <Table columns={sessionColumns} dataSource={sessions} rowKey="id" pagination={{ pageSize: 10 }} size="small" />
          </Card>
        },
        {
          key: 'temp', label: <Space><ClockCircleOutlined /> {t('external.tempAccounts')}</Space>,
          children: <Card title={t('external.tempAccountsTitle')} extra={<Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('external.tempTip')}</Typography.Text>}>
            <Table columns={tempColumns} dataSource={tempAccounts} rowKey="id" pagination={{ pageSize: 10 }} size="small" />
          </Card>
        },
        {
          key: 'sms', label: <Space><MobileOutlined /> {t('external.sms')}</Space>,
          children: <Card title={t('external.smsTitle')} extra={<Button type="primary" icon={<MobileOutlined />} onClick={() => setSmsOpen(true)}>{t('external.sendSms')}</Button>}>
            <Table columns={smsColumns} dataSource={smsList} rowKey="id" pagination={{ pageSize: 10 }} size="small" />
          </Card>
        }
      ]} />

      <Modal title={t('external.newSessionTip')} open={createOpen} onOk={createSession} onCancel={() => setCreateOpen(false)} okText={t('common.create')}>
        <Form form={form} layout="vertical">
          <Form.Item name="contactName" label={t('external.contactName')} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="contactPhone" label={t('external.contactPhone')} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="remark" label={t('common.remark')}><Input.TextArea /></Form.Item>
        </Form>
      </Modal>

      <Modal title={t('external.sendSmsTitle')} open={smsOpen} onOk={sendSms} onCancel={() => setSmsOpen(false)} okText={t('common.send')}>
        <Form form={smsForm} layout="vertical" initialValues={{ signName: '【政企通讯】' }}>
          <Form.Item name="receiver" label={t('external.receiver')} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="signName" label={t('external.signName')}><Input disabled /></Form.Item>
          <Form.Item name="content" label={t('external.content')} rules={[{ required: true }]}><Input.TextArea maxLength={500} showCount /></Form.Item>
        </Form>
      </Modal>

      <Modal title={t('external.transferTitle')} open={!!transferTarget} onOk={transferSession} onCancel={() => setTransferTarget(null)} okText={t('common.confirm')}>
        <Typography.Paragraph>{t('external.transferTip')}</Typography.Paragraph>
        <Select placeholder={t('external.selectTarget')} style={{ width: '100%' }} value={transferUser} onChange={setTransferUser}
          options={allUsers.map(u => ({ value: u.id, label: `${u.name} (${u.title || ''})` }))} />
      </Modal>
    </div>
  );
}
