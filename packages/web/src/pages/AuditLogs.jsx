import { useEffect, useState } from 'react';
import { Card, Table, Form, Input, Select, DatePicker, Button, Space, Tag, Row, Col, Statistic, Typography, Alert } from 'antd';
import { SearchOutlined, ReloadOutlined, WarningOutlined, BlockOutlined, AuditOutlined } from '@ant-design/icons';
import api from '../api/index.js';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

export default function AuditLogs() {
  const { t } = useTranslation();
  const [data, setData] = useState({ list: [], total: 0 });
  const [stats, setStats] = useState(null);
  const [filters, setFilters] = useState({ page: 1, pageSize: 20 });
  const [loading, setLoading] = useState(false);

  const load = async (params = {}) => {
    setLoading(true);
    try {
      const query = { ...filters, ...params };
      setFilters(query);
      const r = await api.get('/audit/logs', { params: query });
      setData(r.data);
    } finally { setLoading(false); }
  };

  const loadStats = async () => { const r = await api.get('/audit/stats'); setStats(r.data); };
  useEffect(() => { load(); loadStats(); }, []);

  const levelColor = (action) => {
    if (action.includes('BLOCK')) return 'red';
    if (action.includes('WARN')) return 'orange';
    if (['LOGIN', 'LOGOUT'].includes(action)) return 'blue';
    if (['RECALL_MSG', 'DELETE_CONTACT', 'DISABLE_USER', 'KICK_MEMBER', 'RESET_PASSWORD'].includes(action)) return 'gold';
    return 'default';
  };

  const columns = [
    { title: t('common.time'), dataIndex: 'createdAt', width: 160, render: v => dayjs(v).format('YYYY-MM-DD HH:mm:ss') },
    { title: t('audit.operator'), render: (_, r) => r.user?.name || 'System' },
    { title: t('audit.action'), dataIndex: 'action', render: v => <Tag color={levelColor(v)}>{t(`audit.actions.${v}`) || v}</Tag> },
    { title: t('audit.target'), dataIndex: 'target', render: v => v || '-' },
    { title: t('audit.detail'), dataIndex: 'detail', ellipsis: true, render: v => { try { return JSON.stringify(JSON.parse(v)).slice(0, 100); } catch { return v; } } },
    { title: 'IP', dataIndex: 'ip', render: v => v || '-' }
  ];

  return (
    <div style={{ padding: 20 }}>
      <Alert type="warning" showIcon icon={<AuditOutlined />} message={t('audit.title')} style={{ marginBottom: 16 }} />

      {stats && (
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={4}><Card><Statistic title={t('audit.todayOps')} value={stats.todayCount} /></Card></Col>
          <Col span={4}><Card><Statistic title={t('audit.totalOps')} value={stats.totalCount} /></Card></Col>
          <Col span={4}><Card><Statistic title={t('audit.blockCount')} value={stats.blockCount} valueStyle={{ color: '#cf1322' }} prefix={<BlockOutlined />} /></Card></Col>
          <Col span={4}><Card><Statistic title={t('audit.warnCount')} value={stats.warnCount} valueStyle={{ color: '#fa8c16' }} prefix={<WarningOutlined />} /></Card></Col>
          <Col span={4}><Card><Statistic title={t('audit.loginCount')} value={stats.loginCount} /></Card></Col>
          <Col span={4}><Card><Statistic title={t('audit.recallCount')} value={stats.recallCount} /></Card></Col>
        </Row>
      )}

      <Card>
        <Form layout="inline" style={{ marginBottom: 16 }} onFinish={(v) => load({ ...v, page: 1 })}>
          <Form.Item name="keyword"><Input placeholder={t('audit.keyword')} allowClear /></Form.Item>
          <Form.Item name="action">
            <Select placeholder={t('audit.actionType')} allowClear style={{ width: 160 }}
              options={Object.keys(stats?.byAction?.reduce((a, b) => ({ ...a, [b.action]: 1 }), {}) || {}).map(k => ({ value: k, label: t(`audit.actions.${k}`) || k }))} />
          </Form.Item>
          <Form.Item name="dateRange"><RangePicker showTime /></Form.Item>
          <Form.Item><Button type="primary" htmlType="submit" icon={<SearchOutlined />}>{t('audit.query')}</Button></Form.Item>
          <Form.Item><Button icon={<ReloadOutlined />} onClick={() => { load({ page: 1, pageSize: 20, keyword: undefined, action: undefined, dateRange: undefined }); loadStats(); }}>{t('audit.reload')}</Button></Form.Item>
        </Form>

        <Table
          columns={columns}
          dataSource={data.list}
          rowKey="id"
          loading={loading}
          size="small"
          pagination={{
            current: data.page, pageSize: data.pageSize, total: data.total,
            onChange: (page, pageSize) => load({ page, pageSize }),
            showTotal: (tt) => `${t('audit.total')} ${tt} ${t('audit.records')}`
          }}
        />
      </Card>
    </div>
  );
}
