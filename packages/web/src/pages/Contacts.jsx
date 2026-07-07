import { useEffect, useState } from 'react';
import { Card, Row, Col, Tree, Input, List, Avatar, Tag, Button, Space, Table, Modal, Form, Select, message, Tabs, Typography } from 'antd';
import { PhoneOutlined, MailOutlined, UserOutlined, SearchOutlined, TeamOutlined, PlusOutlined, DeleteOutlined, SafetyOutlined } from '@ant-design/icons';
import api from '../api/index.js';
import { useAuthStore } from '../store/auth.js';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { callManager } from '../webrtc/callManager.js';

export default function Contacts() {
  const { t } = useTranslation();
  const [tree, setTree] = useState([]);
  const [treeLoading, setTreeLoading] = useState(false);
  const [selectedDept, setSelectedDept] = useState(null);
  const [deptUsers, setDeptUsers] = useState([]);
  const [keyword, setKeyword] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [externalList, setExternalList] = useState([]);
  const [whitelist, setWhitelist] = useState([]);
  const [extModalOpen, setExtModalOpen] = useState(false);
  const [wlModalOpen, setWlModalOpen] = useState(false);
  const { user } = useAuthStore();
  const nav = useNavigate();
  const [extForm] = Form.useForm();
  const [wlForm] = Form.useForm();

  const loadTree = async () => {
    setTreeLoading(true);
    try {
      const r = await api.get('/departments/tree');
      setTree(r.data || []);
      if (r.data?.length && !selectedDept) setSelectedDept(r.data[0].id);
    } finally { setTreeLoading(false); }
  };

  const loadDeptUsers = async (deptId) => {
    const r = await api.get(`/departments/${deptId}/users`);
    setDeptUsers(r.data || []);
  };

  const loadExternal = async () => {
    const r = await api.get('/contacts');
    setExternalList(r.data || []);
  };

  const loadWhitelist = async () => {
    const r = await api.get('/contacts/whitelist/list');
    setWhitelist(r.data || []);
  };

  useEffect(() => { loadTree(); loadExternal(); loadWhitelist(); }, []);
  useEffect(() => { if (selectedDept) loadDeptUsers(selectedDept); }, [selectedDept]);

  const onSearch = async (v) => {
    setKeyword(v);
    if (!v) { setSearchResults(null); return; }
    const r = await api.get('/users', { params: { keyword: v } });
    setSearchResults(r.data || []);
  };

  const startChat = async (userId) => {
    const r = await api.post('/groups', { name: t('chat.single'), type: 'SINGLE', memberIds: [userId] }).catch(() => null);
    if (r && r.data?.id) nav(`/chat/${r.data.id}`);
    else nav('/chat');
  };

  const startCall = async (userId, withVideo = false) => {
    try {
      const r = await api.post('/calls/initiate', { calleeId: userId, type: 'INTERNAL' });
      callManager.callId = r.data.id;
      await callManager.startCall(r.data.id, userId, withVideo);
    } catch (e) {
      message.error(e.message || '');
    }
  };

  const renderDeptTree = (data) => data.map(d => ({
    key: d.id,
    title: <Space><TeamOutlined /> {d.name} <Typography.Text type="secondary" style={{fontSize:12}}>({d.children?.length || 0})</Typography.Text></Space>,
    children: d.children?.length ? renderDeptTree(d.children) : undefined
  }));

  const roleColor = { ADMIN: 'red', AUDITOR: 'orange', OPERATOR: 'blue', EXTERNAL: 'green' };

  const columns = [
    { title: t('common.name'), dataIndex: 'name', render: (v, r) => <Space><Avatar src={r.avatar} icon={<UserOutlined />} size="small" /> <a onClick={() => startChat(r.id)}>{v}</a> {r.externalType && <Tag color="green">{t('login.outsource')}</Tag>}</Space> },
    { title: t('common.title'), dataIndex: 'title' },
    { title: t('common.role'), dataIndex: 'role', render: v => <Tag color={roleColor[v]}>{t(`role.${v}`)}</Tag> },
    { title: t('common.phone'), dataIndex: 'phone', render: v => v ? <Space><PhoneOutlined /> {v}</Space> : '-' },
    { title: t('common.email'), dataIndex: 'email', render: v => v ? <Space><MailOutlined /> {v}</Space> : '-' },
    { title: t('common.operation'), render: (_, r) => (
      <Space size={0}>
        <Button size="small" type="link" icon={<PhoneOutlined />} onClick={() => startCall(r.id, false)}>{t('contacts.dial')}</Button>
        <Button size="small" type="link" onClick={() => startChat(r.id)}>{t('contacts.startChat')}</Button>
      </Space>
    ) }
  ];

  const extColumns = [
    { title: t('common.name'), dataIndex: 'name' },
    { title: t('common.phone'), dataIndex: 'phone' },
    { title: t('common.company'), dataIndex: 'company' },
    { title: t('common.type'), dataIndex: 'type', render: v => ({ CUSTOMER: <Tag color="blue">{t('contacts.customer')}</Tag>, PARTNER: <Tag color="purple">{t('contacts.partner')}</Tag>, OTHER: <Tag>{t('contacts.other')}</Tag> })[v] || <Tag>{t('contacts.other')}</Tag> },
    { title: t('contacts.owner'), render: (_, r) => r.owner?.name || '-' },
    { title: t('common.remark'), dataIndex: 'remark' },
    { title: t('common.operation'), render: (_, r) => <Button size="small" type="link" onClick={() => startChat(r.id)}>{t('external.communicate')}</Button> }
  ];

  const addExternal = async () => {
    const v = await extForm.validateFields();
    await api.post('/contacts', v);
    message.success(t('contacts.added'));
    setExtModalOpen(false);
    extForm.resetFields();
    loadExternal();
  };

  const addWhitelist = async () => {
    const v = await wlForm.validateFields();
    await api.post('/contacts/whitelist', v);
    message.success(t('contacts.added'));
    setWlModalOpen(false);
    wlForm.resetFields();
    loadWhitelist();
  };

  return (
    <div style={{ padding: 20 }}>
      <Tabs defaultActiveKey="org" items={[
        {
          key: 'org',
          label: <Space><TeamOutlined /> {t('contacts.org')}</Space>,
          children: (
            <Row gutter={16}>
              <Col span={8}>
                <Card title={t('contacts.department')} size="small" loading={treeLoading} extra={<Input prefix={<SearchOutlined />} placeholder={t('contacts.searchEmployee')} value={keyword} onChange={e => onSearch(e.target.value)} allowClear />}>
                  <Tree treeData={renderDeptTree(tree)} selectedKeys={selectedDept ? [selectedDept] : []} onSelect={keys => keys[0] && setSelectedDept(keys[0])} defaultExpandAll />
                </Card>
              </Col>
              <Col span={16}>
                <Card title={searchResults ? `${t('common.search')} (${searchResults.length})` : t('contacts.employees')} size="small">
                  <Table columns={columns} dataSource={searchResults || deptUsers} rowKey="id" pagination={{ pageSize: 15 }} size="small" />
                </Card>
              </Col>
            </Row>
          )
        },
        {
          key: 'external',
          label: <Space><UserOutlined /> {t('contacts.externalContacts')}</Space>,
          children: (
            <Card title={t('contacts.externalContactsDesc')} extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setExtModalOpen(true)}>{t('contacts.newExternal')}</Button>}>
              <Table columns={extColumns} dataSource={externalList} rowKey="id" pagination={{ pageSize: 15 }} size="small" />
            </Card>
          )
        },
        {
          key: 'whitelist',
          label: <Space><SafetyOutlined /> {t('contacts.whitelist')}</Space>,
          children: (
            <Card title={t('contacts.whitelistDesc')} extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setWlModalOpen(true)}>{t('contacts.addWhitelist')}</Button>}>
              <Table
                columns={[
                  { title: t('common.phone'), dataIndex: 'phone' },
                  { title: t('common.remark'), dataIndex: 'remark' },
                  { title: t('common.time'), dataIndex: 'createdAt', render: v => new Date(v).toLocaleString() },
                  { title: t('common.operation'), render: (_, r) => <Button size="small" danger type="link" icon={<DeleteOutlined />} onClick={async () => { await api.delete(`/contacts/whitelist/${r.id}`); loadWhitelist(); }}>{t('contacts.removed')}</Button> }
                ]}
                dataSource={whitelist} rowKey="id" pagination={false} size="small"
              />
            </Card>
          )
        }
      ]} />

      <Modal title={t('contacts.newExternal')} open={extModalOpen} onOk={addExternal} onCancel={() => setExtModalOpen(false)} okText={t('common.save')}>
        <Form form={extForm} layout="vertical">
          <Form.Item name="name" label={t('common.name')} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="phone" label={t('common.phone')} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="company" label={t('common.company')}><Input /></Form.Item>
          <Form.Item name="type" label={t('common.type')} initialValue="CUSTOMER">
            <Select options={[{ value: 'CUSTOMER', label: t('contacts.customer') }, { value: 'PARTNER', label: t('contacts.partner') }, { value: 'OTHER', label: t('contacts.other') }]} />
          </Form.Item>
          <Form.Item name="remark" label={t('common.remark')}><Input.TextArea /></Form.Item>
        </Form>
      </Modal>

      <Modal title={t('contacts.addWhitelist')} open={wlModalOpen} onOk={addWhitelist} onCancel={() => setWlModalOpen(false)} okText={t('common.save')}>
        <Form form={wlForm} layout="vertical">
          <Form.Item name="phone" label={t('common.phone')} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="remark" label={t('common.remark')}><Input /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
