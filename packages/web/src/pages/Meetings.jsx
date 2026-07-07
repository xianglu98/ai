import { useEffect, useState } from 'react';
import { Card, Table, Button, Space, Tag, Modal, Form, Input, InputNumber, Switch, Select, DatePicker, message, Typography, Row, Col, Empty } from 'antd';
import { VideoCameraOutlined, PlusOutlined, CalendarOutlined, TeamOutlined, LoginOutlined } from '@ant-design/icons';
import api from '../api/index.js';
import { useAuthStore } from '../store/auth.js';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

export default function Meetings() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { user } = useAuthStore();
  const [list, setList] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [users, setUsers] = useState([]);
  const [form] = Form.useForm();
  const [joinForm] = Form.useForm();

  const load = async () => { const r = await api.get('/meetings'); setList(r.data || []); };
  const loadUsers = async () => { const r = await api.get('/users'); setUsers((r.data || []).filter(u => u.id !== user.id)); };
  useEffect(() => { load(); }, []);

  const create = async () => {
    const v = await form.validateFields();
    await api.post('/meetings', { ...v, scheduledAt: v.scheduledAt.toISOString(), inviteeIds: v.inviteeIds || [] });
    message.success(t('meeting.scheduled'));
    setCreateOpen(false); form.resetFields(); load();
  };

  const join = async () => {
    const v = await joinForm.validateFields();
    try {
      const r = await api.get(`/meetings/no/${v.meetingNo}`);
      nav(`/meeting/${r.data.id}`);
    } catch (e) { message.error(t('meeting.meetingNoNotExist')); }
  };

  const columns = [
    { title: t('meeting.topic'), dataIndex: 'topic' },
    { title: t('meeting.meetingNo'), dataIndex: 'meetingNo', render: v => <Tag color="blue">{v}</Tag> },
    { title: t('meeting.startTime'), dataIndex: 'scheduledAt', render: v => dayjs(v).format('YYYY-MM-DD HH:mm') },
    { title: t('meeting.duration'), dataIndex: 'duration', render: v => `${v}min` },
    { title: t('admin.applicant'), render: (_, r) => r.owner?.name },
    { title: t('meeting.participantsList'), render: (_, r) => r.participants?.length || 0 },
    { title: t('common.status'), dataIndex: 'status', render: v => ({ SCHEDULED: <Tag>{t('meeting.scheduled')}</Tag>, ONGOING: <Tag color="green">{t('meeting.ongoing')}</Tag>, ENDED: <Tag color="default">{t('meeting.ended')}</Tag> })[v] },
    { title: t('common.operation'), render: (_, r) => (
      <Space>
        {r.status !== 'ENDED' && <Button size="small" type="primary" icon={<LoginOutlined />} onClick={() => nav(`/meeting/${r.id}`)}>{t('meeting.enter')}</Button>}
        {r.ownerId === user.id && r.status !== 'ENDED' && <Button size="small" danger onClick={async () => { await api.post(`/meetings/${r.id}/end`); load(); }}>{t('meeting.end')}</Button>}
      </Space>
    ) }
  ];

  const ongoing = list.filter(m => m.status === 'ONGOING').length;
  const scheduled = list.filter(m => m.status === 'SCHEDULED').length;
  const ended = list.filter(m => m.status === 'ENDED').length;

  return (
    <div style={{ padding: 20 }}>
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={6}><Card><Typography.Text strong>{t('meeting.ongoing')}: </Typography.Text>{ongoing}</Card></Col>
        <Col span={6}><Card><Typography.Text strong>{t('meeting.scheduled')}: </Typography.Text>{scheduled}</Card></Col>
        <Col span={6}><Card><Typography.Text strong>{t('meeting.ended')}: </Typography.Text>{ended}</Card></Col>
        <Col span={6}><Card><Typography.Text strong>{t('meeting.myCreated')}: </Typography.Text>{list.filter(m => m.ownerId === user.id).length}</Card></Col>
      </Row>

      <Card title={t('meeting.videoConference')} extra={
        <Space>
          <Button icon={<LoginOutlined />} onClick={() => setJoinOpen(true)}>{t('meeting.joinMeeting')}</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setCreateOpen(true); loadUsers(); }}>{t('meeting.schedule')}</Button>
        </Space>
      }>
        <Table columns={columns} dataSource={list} rowKey="id" pagination={{ pageSize: 10 }} size="small"
          locale={{ emptyText: <Empty /> }} />
      </Card>

      <Modal title={t('meeting.schedule')} open={createOpen} onOk={create} onCancel={() => setCreateOpen(false)} okText={t('meeting.schedule')} width={560}>
        <Form form={form} layout="vertical" initialValues={{ duration: 60, enableVideo: true, recordingEnabled: false, allowExternal: false, scheduledAt: dayjs().add(1, 'hour') }}>
          <Form.Item name="topic" label={t('meeting.topic')} rules={[{ required: true }]}><Input /></Form.Item>
          <Row gutter={16}>
            <Col span={12}><Form.Item name="scheduledAt" label={t('meeting.startTime')} rules={[{ required: true }]}><DatePicker showTime format="YYYY-MM-DD HH:mm" style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={12}><Form.Item name="duration" label={t('meeting.duration')}><InputNumber min={15} max={480} style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
          <Form.Item name="inviteeIds" label={t('meeting.invitees')}>
            <Select mode="multiple" placeholder={t('chat.selectMembers')} options={users.map(u => ({ value: u.id, label: `${u.name} (${u.title || u.role})` }))} />
          </Form.Item>
          <Form.Item name="password" label={t('meeting.password')}><Input.Password placeholder={t('meeting.passwordPlaceholder')} /></Form.Item>
          <Row gutter={16}>
            <Col span={8}><Form.Item name="enableVideo" label={t('meeting.enableVideo')} valuePropName="checked"><Switch /></Form.Item></Col>
            <Col span={8}><Form.Item name="recordingEnabled" label={t('meeting.recording')} valuePropName="checked"><Switch /></Form.Item></Col>
            <Col span={8}><Form.Item name="allowExternal" label={t('meeting.allowExternal')} valuePropName="checked"><Switch /></Form.Item></Col>
          </Row>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('meeting.scheduleTip')}</Typography.Text>
        </Form>
      </Modal>

      <Modal title={t('meeting.joinTip')} open={joinOpen} onOk={join} onCancel={() => setJoinOpen(false)} okText={t('common.join')} width={400}>
        <Form form={joinForm} layout="vertical">
          <Form.Item name="meetingNo" label={t('meeting.joinNo')} rules={[{ required: true }]}><Input maxLength={6} /></Form.Item>
          <Form.Item name="password" label={t('meeting.password')}><Input.Password /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
