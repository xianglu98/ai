import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

// 审计日志查询 (审计员/管理员)
router.get('/logs', requireRole('AUDITOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { action, userId, startDate, endDate, keyword, page = 1, pageSize = 50 } = req.query;
    const where = {};
    if (action) where.action = action;
    if (userId) where.userId = Number(userId);
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) where.createdAt.lte = new Date(endDate);
    }
    if (keyword) {
      where.OR = [
        { detail: { contains: keyword } },
        { target: { contains: keyword } }
      ];
    }
    const total = await prisma.auditLog.count({ where });
    const list = await prisma.auditLog.findMany({
      where,
      include: { user: { select: { id: true, name: true, username: true } } },
      orderBy: { id: 'desc' },
      skip: (Number(page) - 1) * Number(pageSize),
      take: Number(pageSize)
    });
    res.json({ code: 0, data: { list, total, page: Number(page), pageSize: Number(pageSize) } });
  } catch (e) { next(e); }
});

// 审计统计
router.get('/stats', requireRole('AUDITOR', 'ADMIN'), async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayCount = await prisma.auditLog.count({ where: { createdAt: { gte: today } } });
    const totalCount = await prisma.auditLog.count();
    const blockCount = await prisma.auditLog.count({ where: { action: { in: ['SENSITIVE_BLOCK', 'SMS_SENSITIVE_BLOCK'] } } });
    const warnCount = await prisma.auditLog.count({ where: { action: { in: ['SENSITIVE_WARN'] } } });
    const loginCount = await prisma.auditLog.count({ where: { action: 'LOGIN' } });
    const recallCount = await prisma.auditLog.count({ where: { action: 'RECALL_MSG' } });

    // 按操作类型分组统计
    const byAction = await prisma.auditLog.groupBy({
      by: ['action'],
      _count: { action: true },
      orderBy: { _count: { action: 'desc' } }
    });

    res.json({
      code: 0,
      data: {
        todayCount, totalCount, blockCount, warnCount, loginCount, recallCount,
        byAction: byAction.map(b => ({ action: b.action, count: b._count.action }))
      }
    });
  } catch (e) { next(e); }
});

export default router;
