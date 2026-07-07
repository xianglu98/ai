import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, Select, Typography, Table, Tag, Space, Empty, Spin } from 'antd';
import { PhoneOutlined, MessageOutlined, TeamOutlined, MobileOutlined, ClockCircleOutlined, BarChartOutlined } from '@ant-design/icons';
import api from '../api/index.js';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';

export default function Stats() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [range, setRange] = useState('7');
  const [loading, setLoading] = useState(false);

  const load = async (r) => {
    setLoading(true);
    try {
      const res = await api.get('/stats/overview', { params: { range: r } });
      setData(res.data);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(range); }, [range]);

  if (loading && !data) return <div style={{ padding: 40, textAlign: 'center' }}><Spin /></div>;
  if (!data) return null;

  const maxMsg = Math.max(...data.trend.map(t => t.messages), 1);
  const maxCall = Math.max(...data.trend.map(t => t.calls), 1);

  return (
    <div style={{ padding: 20 }}>
      <Card style={{ marginBottom: 20 }}>
        <Space>
          <Typography.Text strong><BarChartOutlined /> {t('stats.title')}</Typography.Text>
          <Select value={range} onChange={setRange} style={{ width: 140 }}
            options={[{ value: '7', label: t('stats.range7') }, { value: '14', label: t('stats.range14') }, { value: '30', label: t('stats.range30') }, { value: '90', label: t('stats.range90') }]} />
        </Space>
      </Card>

      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={4}><Card><Statistic title={t('stats.outbound')} value={data.callStats.outboundCount} prefix={<PhoneOutlined />} valueStyle={{ color: '#fa8c16' }} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('stats.inbound')} value={data.callStats.inboundCount} prefix={<PhoneOutlined />} valueStyle={{ color: '#52c41a' }} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('stats.internal')} value={data.callStats.internalCount} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('stats.totalDuration')} value={data.callStats.totalDuration} suffix={t('stats.seconds')} prefix={<ClockCircleOutlined />} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('stats.avgDuration')} value={data.callStats.avgDuration} suffix={t('stats.seconds')} /></Card></Col>
        <Col span={4}><Card><Statistic title={t('stats.msgTotal')} value={data.messageStats.total} prefix={<MessageOutlined />} /></Card></Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={6}><Card><Statistic title={t('stats.activeUsers')} value={data.messageStats.activeUserCount} prefix={<TeamOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title={t('stats.customerSessions')} value={data.externalStats.externalSessions} prefix={<TeamOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title={t('stats.smsSent')} value={data.externalStats.smsCount} prefix={<MobileOutlined />} /></Card></Col>
        <Col span={6}><Card><Statistic title={t('stats.totalCalls')} value={data.callStats.total} prefix={<PhoneOutlined />} /></Card></Col>
      </Row>

      <Row gutter={16} style={{ marginBottom: 20 }}>
        <Col span={12}>
          <Card title={t('stats.msgTrend')}>
            <div style={{ display: 'flex', alignItems: 'flex-end', height: 200, gap: 2, padding: '0 8px' }}>
              {data.trend.map((t) => (
                <div key={t.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }} title={`${t.date}: ${t.messages}`}>
                  <div style={{ width: '80%', background: 'linear-gradient(180deg, #1677ff, #69b1ff)', height: `${(t.messages / maxMsg) * 100}%`, minHeight: 2, borderRadius: '3px 3px 0 0' }} />
                  <div style={{ fontSize: 9, color: '#999', marginTop: 4, transform: 'rotate(-45deg)', whiteSpace: 'nowrap' }}>{dayjs(t.date).format('MM-DD')}</div>
                </div>
              ))}
            </div>
          </Card>
        </Col>
        <Col span={12}>
          <Card title={t('stats.callTrend')}>
            <div style={{ display: 'flex', alignItems: 'flex-end', height: 200, gap: 2, padding: '0 8px' }}>
              {data.trend.map((t) => (
                <div key={t.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }} title={`${t.date}: ${t.calls}`}>
                  <div style={{ width: '80%', background: 'linear-gradient(180deg, #fa8c16, #ffc069)', height: `${(t.calls / maxCall) * 100}%`, minHeight: 2, borderRadius: '3px 3px 0 0' }} />
                  <div style={{ fontSize: 9, color: '#999', marginTop: 4, transform: 'rotate(-45deg)', whiteSpace: 'nowrap' }}>{dayjs(t.date).format('MM-DD')}</div>
                </div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={16}>
        <Col span={12}>
          <Card title={t('stats.msgRank')}>
            <Table size="small" pagination={false} dataSource={data.activeUsers} rowKey="name"
              locale={{ emptyText: <Empty /> }}
              columns={[
                { title: t('stats.rank'), render: (_, __, i) => <Tag color={i < 3 ? ['gold','silver','orange'][i] : 'default'}>{i + 1}</Tag>, width: 60 },
                { title: t('stats.employee'), dataIndex: 'name' },
                { title: t('stats.msgCount'), dataIndex: 'count', render: v => <Tag color="blue">{v}</Tag> }
              ]} />
          </Card>
        </Col>
        <Col span={12}>
          <Card title={t('stats.callRank')}>
            <Table size="small" pagination={false} dataSource={data.topCallers} rowKey="name"
              locale={{ emptyText: <Empty /> }}
              columns={[
                { title: t('stats.rank'), render: (_, __, i) => <Tag color={i < 3 ? ['gold','silver','orange'][i] : 'default'}>{i + 1}</Tag>, width: 60 },
                { title: t('stats.employee'), dataIndex: 'name' },
                { title: t('stats.callCount'), dataIndex: 'count', render: v => <Tag color="orange">{v}</Tag> }
              ]} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
