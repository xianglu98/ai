import { Router } from 'express';
import { prisma } from '../lib/db.js';
import dayjs from 'dayjs';

const router = Router();

// 通讯数据看板: 外呼量/通话时长/消息活跃度/客户沟通频次
router.get('/overview', async (req, res, next) => {
  try {
    const range = req.query.range || '7'; // 默认最近7天
    const days = Math.min(Number(range), 90);
    const since = dayjs().subtract(days, 'day').toDate();

    // 通话统计
    const calls = await prisma.callRecord.findMany({
      where: { startedAt: { gte: since } }
    });
    const outboundCount = calls.filter(c => c.type === 'OUTBOUND').length;
    const inboundCount = calls.filter(c => c.type === 'INBOUND').length;
    const internalCount = calls.filter(c => c.type === 'INTERNAL').length;
    const totalDuration = calls.reduce((s, c) => s + (c.duration || 0), 0);
    const avgDuration = calls.length ? Math.floor(totalDuration / calls.length) : 0;

    // 消息活跃度 (按天)
    const messages = await prisma.message.findMany({
      where: { createdAt: { gte: since } },
      select: { createdAt: true, senderId: true }
    });
    const byDay = {};
    for (let i = days - 1; i >= 0; i--) {
      const d = dayjs().subtract(i, 'day').format('YYYY-MM-DD');
      byDay[d] = { date: d, messages: 0, calls: 0 };
    }
    messages.forEach(m => {
      const d = dayjs(m.createdAt).format('YYYY-MM-DD');
      if (byDay[d]) byDay[d].messages++;
    });
    calls.forEach(c => {
      const d = dayjs(c.startedAt).format('YYYY-MM-DD');
      if (byDay[d]) byDay[d].calls++;
    });
    const trend = Object.values(byDay);

    // 活跃员工 (发消息数 Top 10)
    const bySender = {};
    messages.forEach(m => { bySender[m.senderId] = (bySender[m.senderId] || 0) + 1; });
    const senderIds = Object.keys(bySender).map(Number);
    const users = senderIds.length ? await prisma.user.findMany({
      where: { id: { in: senderIds } },
      select: { id: true, name: true }
    }) : [];
    const activeUsers = users.map(u => ({ name: u.name, count: bySender[u.id] }))
      .sort((a, b) => b.count - a.count).slice(0, 10);

    // 客户沟通频次 (外部会话数 + 短信数)
    const externalSessions = await prisma.externalSession.count({
      where: { createdAt: { gte: since } }
    });
    const smsCount = await prisma.smsRecord.count({
      where: { createdAt: { gte: since } }
    });

    // 外呼 Top 员工
    const byCaller = {};
    calls.filter(c => c.type === 'OUTBOUND').forEach(c => {
      byCaller[c.callerId] = (byCaller[c.callerId] || 0) + 1;
    });
    const callerIds = Object.keys(byCaller).map(Number);
    const callers = callerIds.length ? await prisma.user.findMany({
      where: { id: { in: callerIds } },
      select: { id: true, name: true }
    }) : [];
    const topCallers = callers.map(u => ({ name: u.name, count: byCaller[u.id] }))
      .sort((a, b) => b.count - a.count).slice(0, 10);

    res.json({
      code: 0,
      data: {
        callStats: { outboundCount, inboundCount, internalCount, total: calls.length, totalDuration, avgDuration },
        messageStats: { total: messages.length, activeUserCount: senderIds.length },
        externalStats: { externalSessions, smsCount },
        trend,
        activeUsers,
        topCallers
      }
    });
  } catch (e) { next(e); }
});

export default router;
