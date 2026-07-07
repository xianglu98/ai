import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { writeAudit } from '../lib/audit.js';

const router = Router();

// 外部会话列表 (客户沟通归档)
router.get('/sessions', async (req, res, next) => {
  try {
    const { status, keyword } = req.query;
    const where = {};
    // 普通员工只看自己的, 管理员看所有
    if (req.user.role === 'OPERATOR' || req.user.role === 'EXTERNAL') {
      where.ownerUserId = req.user.id;
    }
    if (status) where.status = status;
    if (keyword) {
      where.OR = [
        { contactName: { contains: keyword } },
        { contactPhone: { contains: keyword } }
      ];
    }
    const list = await prisma.externalSession.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true } },
        fromUser: { select: { id: true, name: true } }
      },
      orderBy: { updatedAt: 'desc' }
    });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

// 新建外部会话 (绑定客户档案)
router.post('/sessions', async (req, res, next) => {
  try {
    const { contactName, contactPhone, remark } = req.body;
    if (!contactName || !contactPhone) return res.status(400).json({ code: 400, message: '客户姓名和电话必填' });
    const session = await prisma.externalSession.create({
      data: { contactName, contactPhone, ownerUserId: req.user.id, remark }
    });
    await writeAudit({ userId: req.user.id, action: 'CREATE_EXTERNAL_SESSION', target: String(session.id), detail: { contactName, contactPhone }, ip: req.ip });
    res.json({ code: 0, data: session });
  } catch (e) { next(e); }
});

// 移交客户会话 (离职一键移交)
router.post('/sessions/:id/transfer', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { toUserId } = req.body;
    if (!toUserId) return res.status(400).json({ code: 400, message: '请选择移交目标员工' });
    const session = await prisma.externalSession.findUnique({ where: { id } });
    if (!session) return res.status(404).json({ code: 404, message: '会话不存在' });
    // 仅会话所有者或管理员可移交
    if (session.ownerUserId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ code: 403, message: '无权移交' });
    }
    const updated = await prisma.externalSession.update({
      where: { id },
      data: {
        fromUserId: session.ownerUserId,
        toUserId: Number(toUserId),
        ownerUserId: Number(toUserId),
        status: 'TRANSFERRED'
      }
    });
    await writeAudit({ userId: req.user.id, action: 'TRANSFER_SESSION', target: String(id), detail: { from: session.ownerUserId, to: toUserId }, ip: req.ip });
    res.json({ code: 0, data: updated });
  } catch (e) { next(e); }
});

// 临时外协账号管理 (仅管理员)
router.get('/temp-accounts', async (req, res, next) => {
  try {
    const list = await prisma.user.findMany({
      where: { role: 'EXTERNAL' },
      select: { id: true, name: true, username: true, phone: true, externalType: true, expireAt: true, status: true, dept: true }
    });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

export default router;
