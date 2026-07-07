import { useEffect, useState } from 'react';
import { Card, Table, Button, Space, Tag, Modal, Form, Input, Select, message, Tooltip, Typography } from 'antd';
import { PhoneOutlined, LoginOutlined, SoundOutlined, SearchOutlined } from '@ant-design/icons';
import api from '../api/index.js';
import { useAuthStore } from '../store/auth.js';
import { callManager } from '../webrtc/callManager.js';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

const typeMap = (t) => ({ INTERNAL: { color: 'blue', label: t('calls.internal') }, OUTBOUND: { color: 'orange', label: t('calls.outbound') }, INBOUND: { color: 'green', label: t('calls.inbound') }, CONFERENCE: { color: 'purple', label: t('calls.conference') } });
const statusMap = (t) => ({ RINGING: { color: 'processing', label: t('calls.ringing') }, ANSWERED: { color: 'blue', label: t('calls.answered') }, MISSED: { color: 'red', label: t('calls.missedStatus') }, REJECTED: { color: 'default', label: t('calls.rejected') }, ENDED: { color: 'green', label: t('calls.ended') }, FAILED: { color: 'red', label: t('calls.failed') } });

export default function Calls() {
  const { t } = useTranslation();
  const { user } = useAuthStore();
  const [list, setList] = useState([]);
  const [callModal, setCallModal] = useState(false);
  const [users, setUsers] = useState([]);
  const [form] = Form.useForm();
  const [filters, setFilters] = useState({});

  const load = async (params) => {
    const query = { ...filters, ...params };
    setFilters(query);
    const r = await api.get('/calls', { params: query });
    setList(r.data || []);
  };

  const loadUsers = async () => {
    const r = await api.get('/users', { params: { keyword: '' } });
    setUsers((r.data || []).filter(u => u.id !== user.id && u.role !== 'EXTERNAL'));
  };

  useEffect(() => { load(); }, []);

  const startInternalCall = async () => {
    const v = await form.validateFields();
    const callee = users.find(u => u.id === v.calleeId);
    if (!callee) return;
    try {
      const r = await api.post('/calls/initiate', { calleeId: v.calleeId, type: 'INTERNAL' });
      await callManager.startCall(r.data.id, v.calleeId, !!v.withVideo);
      message.success(`${t('calls.callInProgress')} ${callee.name}...`);
      setCallModal(false);
      form.resetFields();
    } catch (e) {
      message.error(e.message || '');
    }
  };

  const startOutbound = async (phone) => {
    if (!phone) { message.warning(t('common.phone')); return; }
    try {
      await api.post('/calls/initiate', { type: 'OUTBOUND', externalPhone: phone });
      message.success(`${t('calls.outbound')} ${phone}`);
    } catch (e) {
      message.error(e.message || '');
    }
  };

  const simulateInbound = async () => {
    const phone = '135' + String(Math.floor(Math.random() * 100000000)).padStart(8, '0');
    try {
      const r = await api.post('/calls/inbound', { fromPhone: phone });
      message.success(r.message || t('calls.inbound'));
    } catch (e) {
      message.error(e.message || '');
    }
  };

  const formatDuration = (s) => {
    if (!s) return '-';
    const m = Math.floor(s / 60);
    return m > 0 ? `${m} ${t('calls.seconds').includes('s') ? 'min' : '分'}${s % 60}${t('calls.seconds')}` : `${s}${t('calls.seconds')}`;
  };

  const tm = typeMap(t);
  const sm = statusMap(t);

  const columns = [
    { title: t('common.time'), dataIndex: 'startedAt', width: 160, render: v => dayjs(v).format('YYYY-MM-DD HH:mm:ss') },
    { title: t('common.type'), dataIndex: 'type', width: 80, render: v => <Tag color={tm[v]?.color}>{tm[v]?.label || v}</Tag> },
    { title: t('calls.internal'), render: (_, r) => r.caller?.name || '-' },
    { title: t('calls.inbound'), render: (_, r) => r.callee?.name || r.externalPhone || '-' },
    { title: t('common.status'), dataIndex: 'status', width: 80, render: v => <Tag color={sm[v]?.color}>{sm[v]?.label || v}</Tag> },
    { title: t('common.duration'), dataIndex: 'duration', width: 80, render: v => v ? `${v}${t('calls.seconds')}` : '-' },
    { title: t('calls.recording'), render: (_, r) => r.recordingPath ? <Button size="small" type="link" icon={<SoundOutlined />} onClick={() => window.open(r.recordingPath)}>{t('calls.playback')}</Button> : <Typography.Text type="secondary" style={{fontSize:12}}>-</Typography.Text> },
    { title: t('common.operation'), render: (_, r) => (
      <Space>
        {r.type === 'INTERNAL' && r.calleeId && <Button size="small" type="link" icon={<PhoneOutlined />} onClick={async () => {
          const resp = await api.post('/calls/initiate', { calleeId: r.calleeId, type: 'INTERNAL' });
          await callManager.startCall(resp.data.id, r.calleeId, false);
        }}>{t('calls.redial')}</Button>}
        {r.type === 'OUTBOUND' && r.externalPhone && <Button size="small" type="link" icon={<PhoneOutlined />} onClick={() => startOutbound(r.externalPhone)}>{t('calls.redial')}</Button>}
      </Space>
    ) }
  ];

  const totalCalls = list.length;
  const totalDuration = list.reduce((s, c) => s + (c.duration || 0), 0);
  const answered = list.filter(c => c.status === 'ENDED' || c.status === 'ANSWERED').length;
  const missed = list.filter(c => c.status === 'MISSED').length;

  return (
    <div style={{ padding: 20 }}>
      <Space size={16} style={{ marginBottom: 20 }}>
        <Card><Typography.Text strong>{t('calls.totalCalls')}: </Typography.Text>{totalCalls}</Card>
        <Card><Typography.Text strong>{t('calls.totalDuration')}: </Typography.Text>{totalDuration}{t('calls.seconds')}</Card>
        <Card><Typography.Text strong>{t('calls.answerRate')}: </Typography.Text>{totalCalls ? Math.round(answered / totalCalls * 100) : 0}%</Card>
        <Card><Typography.Text strong>{t('calls.missed')}: </Typography.Text>{missed}</Card>
      </Space>

      <Card title={t('calls.title')} extra={
        <Space>
          <Button type="primary" icon={<PhoneOutlined />} onClick={() => { setCallModal(true); loadUsers(); }}>{t('calls.initiate')}</Button>
          <Button icon={<LoginOutlined />} onClick={simulateInbound}>{t('calls.simulateInbound')}</Button>
        </Space>
      }>
        <Form layout="inline" style={{ marginBottom: 16 }} onFinish={(v) => load(v)}>
          <Form.Item name="type"><Select placeholder={t('common.type')} allowClear style={{ width: 120 }} options={Object.entries(tm).map(([k, v]) => ({ value: k, label: v.label }))} /></Form.Item>
          <Form.Item name="status"><Select placeholder={t('common.status')} allowClear style={{ width: 120 }} options={Object.entries(sm).map(([k, v]) => ({ value: k, label: v.label }))} /></Form.Item>
          <Form.Item><Button type="primary" htmlType="submit" icon={<SearchOutlined />}>{t('common.search')}</Button></Form.Item>
        </Form>
        <Table columns={columns} dataSource={list} rowKey="id" pagination={{ pageSize: 15 }} size="small" />
      </Card>

      <Modal title={t('calls.initiate')} open={callModal} onOk={startInternalCall} onCancel={() => setCallModal(false)} okText={t('calls.initiate')} width={400}>
        <Form form={form} layout="vertical" initialValues={{ withVideo: false }}>
          <Form.Item name="calleeId" label={t('calls.callTarget')} rules={[{ required: true }]}>
            <Select showSearch placeholder={t('contacts.searchEmployee')} optionFilterProp="label" options={users.map(u => ({ value: u.id, label: `${u.name} (${u.title || u.role}) ${u.phone || ''}` }))} />
          </Form.Item>
          <Form.Item name="withVideo" label={t('calls.callType')}>
            <Select options={[{ value: false, label: t('calls.voiceCall') }, { value: true, label: t('calls.videoCall') }]} />
          </Form.Item>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('calls.callTip')}</Typography.Text>
        </Form>
      </Modal>
    </div>
  );
}
