import { useEffect, useState } from 'react';
import { Card, Tabs, Table, Button, Space, Tag, Modal, Form, Input, Select, message, Popconfirm, Tree, Typography, Statistic, Row, Col, Badge } from 'antd';
import { UserAddOutlined, EditOutlined, DeleteOutlined, KeyOutlined, PlusOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import api from '../api/index.js';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

export default function Admin() {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [depts, setDepts] = useState([]);
  const [words, setWords] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [overview, setOverview] = useState({});
  const [userModal, setUserModal] = useState(null);
  const [wordModal, setWordModal] = useState(false);
  const [deptModal, setDeptModal] = useState(null);
  const [userForm] = Form.useForm();
  const [wordForm] = Form.useForm();
  const [deptForm] = Form.useForm();

  const loadUsers = async () => { const r = await api.get('/admin/users'); setUsers(r.data || []); };
  const loadDepts = async () => { const r = await api.get('/departments/tree'); setDepts(r.data || []); };
  const loadWords = async () => { const r = await api.get('/admin/sensitive-words'); setWords(r.data || []); };
  const loadApprovals = async () => { const r = await api.get('/admin/approvals'); setApprovals(r.data || []); };
  const loadOverview = async () => { const r = await api.get('/admin/overview'); setOverview(r.data || {}); };
  useEffect(() => { loadUsers(); loadDepts(); loadWords(); loadApprovals(); loadOverview(); }, []);

  const saveUser = async () => {
    const v = await userForm.validateFields();
    if (userModal.data?.id) { await api.put(`/admin/users/${userModal.data.id}`, v); message.success(t('common.success')); }
    else { await api.post('/admin/users', v); message.success(t('common.success')); }
    setUserModal(null); userForm.resetFields(); loadUsers(); loadOverview();
  };
  const saveWord = async () => {
    const v = await wordForm.validateFields();
    await api.post('/admin/sensitive-words', v);
    message.success(t('common.success')); setWordModal(false); wordForm.resetFields(); loadWords();
  };
  const saveDept = async () => {
    const v = await deptForm.validateFields();
    await api.post('/admin/departments', v);
    message.success(t('common.success')); setDeptModal(null); deptForm.resetFields(); loadDepts();
  };
  const reviewApproval = async (id, status) => {
    await api.post(`/admin/approvals/${id}/review`, { status });
    message.success(status === 'APPROVED' ? t('admin.approved') : t('admin.rejected'));
    loadApprovals();
  };

  const userColumns = [
    { title: t('admin.name'), dataIndex: 'name' },
    { title: t('admin.account'), dataIndex: 'username' },
    { title: t('admin.role'), dataIndex: 'role', render: v => ({ ADMIN: <Tag color="red">{t('role.ADMIN')}</Tag>, AUDITOR: <Tag color="orange">{t('role.AUDITOR')}</Tag>, OPERATOR: <Tag color="blue">{t('role.OPERATOR')}</Tag>, EXTERNAL: <Tag color="green">{t('role.EXTERNAL')}</Tag> })[v] },
    { title: t('admin.dept'), render: (_, r) => r.dept?.name || '-' },
    { title: t('admin.title'), dataIndex: 'title' },
    { title: t('admin.phone'), dataIndex: 'phone' },
    { title: t('admin.expire'), dataIndex: 'expireAt', render: v => v ? <Tag color={dayjs(v).isBefore(dayjs().add(7, 'day')) ? 'red' : 'blue'}>{dayjs(v).format('YYYY-MM-DD')}</Tag> : '-' },
    { title: t('common.status'), dataIndex: 'status', render: v => v === 'ACTIVE' ? <Tag color="green">{t('admin.normal')}</Tag> : <Tag color="red">{t('admin.disabled')}</Tag> },
    { title: t('admin.lastLogin'), dataIndex: 'lastLoginAt', render: v => v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-' },
    { title: t('common.operation'), render: (_, r) => (
      <Space>
        <Button size="small" type="link" icon={<EditOutlined />} onClick={() => { setUserModal({ open: true, data: r }); userForm.setFieldsValue(r); }}>{t('common.edit')}</Button>
        <Button size="small" type="link" icon={<KeyOutlined />} onClick={() => {
          let pwd = ''; Modal.confirm({
            title: `${t('admin.resetPwd')} - ${r.name}`, content: <Input.Password onChange={e => pwd = e.target.value} />,
            okText: t('common.confirm'), cancelText: t('common.cancel'),
            onOk: async () => { if (!pwd) { message.warning(t('admin.password')); return Promise.reject(); } await api.post(`/admin/users/${r.id}/reset-password`, { password: pwd }); message.success(t('admin.pwdReset')); }
          });
        }}>{t('admin.resetPwd')}</Button>
        {r.status === 'ACTIVE' && <Popconfirm title={t('admin.confirmDisable')} onConfirm={async () => { await api.delete(`/admin/users/${r.id}`); message.success(t('common.success')); loadUsers(); }}><Button size="small" danger type="link" icon={<DeleteOutlined />}>{t('admin.disable')}</Button></Popconfirm>}
      </Space>
    ) }
  ];

  const wordColumns = [
    { title: t('admin.word'), dataIndex: 'word' },
    { title: t('admin.level'), dataIndex: 'level', render: v => v === 'BLOCK' ? <Tag color="red">{t('admin.block')}</Tag> : <Tag color="orange">{t('admin.warn')}</Tag> },
    { title: t('admin.category'), dataIndex: 'category', render: v => ({ POLITICS: t('admin.politics'), SECRET: t('admin.secret'), OTHER: t('admin.other') })[v] || '-' },
    { title: t('common.operation'), render: (_, r) => <Popconfirm title={t('common.delete')} onConfirm={async () => { await api.delete(`/admin/sensitive-words/${r.id}`); loadWords(); }}><Button size="small" danger type="link">{t('common.delete')}</Button></Popconfirm> }
  ];

  const approvalColumns = [
    { title: t('admin.fileName'), render: (_, r) => r.file?.fileName },
    { title: t('admin.applicant'), render: (_, r) => r.applicant?.name },
    { title: t('admin.reason'), dataIndex: 'reason', ellipsis: true },
    { title: t('common.status'), dataIndex: 'status', render: v => ({ PENDING: <Tag color="orange">{t('admin.pending')}</Tag>, APPROVED: <Tag color="green">{t('admin.approved')}</Tag>, REJECTED: <Tag color="red">{t('admin.rejected')}</Tag> })[v] },
    { title: t('admin.reviewer'), render: (_, r) => r.reviewer?.name || '-' },
    { title: t('admin.applyTime'), dataIndex: 'createdAt', render: v => dayjs(v).format('YYYY-MM-DD HH:mm') },
    { title: t('common.operation'), render: (_, r) => r.status === 'PENDING' ? (
      <Space>
        <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => reviewApproval(r.id, 'APPROVED')}>{t('admin.approve')}</Button>
        <Button size="small" danger icon={<CloseOutlined />} onClick={() => reviewApproval(r.id, 'REJECTED')}>{t('admin.reject')}</Button>
      </Space>
    ) : '-' }
  ];

  const renderDeptTree = (data) => data.map(d => ({
    key: d.id,
    title: <Space>{d.name} <Typography.Text type="secondary" style={{fontSize:12}}>{d.code}</Typography.Text></Space>,
    children: d.children?.length ? renderDeptTree(d.children) : undefined
  }));

  return (
    <div style={{ padding: 20 }}>
      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={4}><Card><Statistic title={t('admin.userCount')} value={overview.userCount} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('admin.groupCount')} value={overview.groupCount} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('admin.messageCount')} value={overview.messageCount} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('admin.contactCount')} value={overview.contactCount} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('admin.auditCount')} value={overview.auditCount} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('admin.sensitiveCount')} value={overview.sensitiveCount} /></Card></Col>
      </Row>

      <Tabs defaultActiveKey="user" items={[
        {
          key: 'user', label: t('admin.userManage'),
          children: <Card title={t('admin.userList')} extra={<Button type="primary" icon={<UserAddOutlined />} onClick={() => { setUserModal({ open: true, data: null }); userForm.resetFields(); }}>{t('admin.newUser')}</Button>}>
            <Table columns={userColumns} dataSource={users} rowKey="id" pagination={{ pageSize: 15 }} size="small" />
          </Card>
        },
        {
          key: 'dept', label: t('admin.deptManage'),
          children: <Card title={t('admin.orgStructure')} extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setDeptModal({ open: true })}>{t('admin.newDept')}</Button>}>
            <Tree treeData={renderDeptTree(depts)} defaultExpandAll showLine />
          </Card>
        },
        {
          key: 'word', label: t('admin.sensitiveWords'),
          children: <Card title={t('admin.sensitiveTitle')} extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setWordModal(true)}>{t('admin.addWord')}</Button>}>
            <Table columns={wordColumns} dataSource={words} rowKey="id" pagination={false} size="small" />
          </Card>
        },
        {
          key: 'approval', label: <Badge count={approvals.filter(a => a.status === 'PENDING').length} offset={[10, 0]}>{t('admin.fileApproval')}</Badge>,
          children: <Card title={t('admin.fileApprovalTitle')}><Table columns={approvalColumns} dataSource={approvals} rowKey="id" pagination={{ pageSize: 10 }} size="small" /></Card>
        }
      ]} />

      <Modal title={userModal?.data?.id ? t('admin.editUser') : t('admin.newUserTitle')} open={userModal?.open} onOk={saveUser} onCancel={() => setUserModal(null)} okText={t('common.save')} width={600}>
        <Form form={userForm} layout="vertical">
          <Form.Item name="username" label={t('admin.account')} rules={[{ required: true }]}><Input disabled={userModal?.data?.id} /></Form.Item>
          {!userModal?.data?.id && <Form.Item name="password" label={t('admin.password')} rules={[{ required: true }]}><Input.Password /></Form.Item>}
          <Form.Item name="name" label={t('admin.name')} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="role" label={t('admin.role')} rules={[{ required: true }]} initialValue="OPERATOR">
            <Select options={[{ value: 'ADMIN', label: t('role.ADMIN') }, { value: 'AUDITOR', label: t('role.AUDITOR') }, { value: 'OPERATOR', label: t('role.OPERATOR') }, { value: 'EXTERNAL', label: t('role.EXTERNAL') }]} />
          </Form.Item>
          <Form.Item name="deptId" label={t('admin.dept')}>
            <Select options={flattenDepts(depts)} placeholder={t('admin.dept')} allowClear />
          </Form.Item>
          <Form.Item name="title" label={t('admin.title')}><Input /></Form.Item>
          <Form.Item name="phone" label={t('admin.phone')}><Input /></Form.Item>
          <Form.Item name="email" label={t('common.email')}><Input /></Form.Item>
          <Form.Item name="externalType" label={t('admin.externalType')} hidden={userForm.getFieldValue('role') !== 'EXTERNAL'}>
            <Select options={[{ value: 'OUTSOURCE', label: t('admin.outsource') }, { value: 'CUSTOMER', label: t('admin.customer') }, { value: 'PARTNER', label: t('admin.partner') }]} />
          </Form.Item>
          <Form.Item name="expireDays" label={t('admin.expireDays')} tooltip={t('admin.expireTip')}><Input type="number" /></Form.Item>
        </Form>
      </Modal>

      <Modal title={t('admin.addWordTitle')} open={wordModal} onOk={saveWord} onCancel={() => setWordModal(false)} okText={t('admin.addWord')}>
        <Form form={wordForm} layout="vertical">
          <Form.Item name="word" label={t('admin.word')} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="level" label={t('admin.level')} initialValue="WARN">
            <Select options={[{ value: 'BLOCK', label: t('admin.blockLevel') }, { value: 'WARN', label: t('admin.warnLevel') }]} />
          </Form.Item>
          <Form.Item name="category" label={t('admin.category')}>
            <Select options={[{ value: 'POLITICS', label: t('admin.politics') }, { value: 'SECRET', label: t('admin.secret') }, { value: 'OTHER', label: t('admin.other') }]} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title={t('admin.newDeptTitle')} open={deptModal?.open} onOk={saveDept} onCancel={() => setDeptModal(null)} okText={t('common.create')}>
        <Form form={deptForm} layout="vertical">
          <Form.Item name="name" label={t('admin.deptName')} rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="parentId" label={t('admin.parentDept')}><Select options={flattenDepts(depts)} allowClear /></Form.Item>
          <Form.Item name="code" label={t('admin.deptCode')}><Input /></Form.Item>
          <Form.Item name="sort" label={t('admin.sort')} initialValue={0}><Input type="number" /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function flattenDepts(tree, prefix = '', out = []) {
  for (const d of tree) {
    const label = prefix ? `${prefix} / ${d.name}` : d.name;
    out.push({ value: d.id, label });
    if (d.children?.length) flattenDepts(d.children, label, out);
  }
  return out;
}
