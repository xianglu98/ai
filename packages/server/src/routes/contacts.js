import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { writeAudit } from '../lib/audit.js';

const router = Router();

// 外部联系人列表 (客户/合作商/供应商)
router.get('/', async (req, res, next) => {
  try {
    const { type, keyword } = req.query;
    const where = {};
    if (type) where.type = type;
    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { company: { contains: keyword } },
        { phone: { contains: keyword } }
      ];
    }
    const list = await prisma.contact.findMany({
      where,
      include: { owner: { select: { id: true, name: true } } },
      orderBy: { id: 'desc' }
    });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

// 新建外部联系人
router.post('/', async (req, res, next) => {
  try {
    const { name, phone, email, company, type, remark } = req.body;
    if (!name || !phone) return res.status(400).json({ code: 400, message: '姓名和电话必填' });
    const contact = await prisma.contact.create({
      data: { name, phone, email, company, type: type || 'CUSTOMER', remark, ownerUserId: req.user.id }
    });
    // 自动加入该用户白名单
    await prisma.whitelist.upsert({
      where: { userId_phone: { userId: req.user.id, phone } },
      create: { userId: req.user.id, phone, remark: `客户-${name}` },
      update: {}
    });
    await writeAudit({ userId: req.user.id, action: 'CREATE_CONTACT', target: String(contact.id), detail: { name, phone }, ip: req.ip });
    res.json({ code: 0, data: contact });
  } catch (e) { next(e); }
});

// 更新
router.put('/:id', async (req, res, next) => {
  try {
    const c = await prisma.contact.update({
      where: { id: Number(req.params.id) },
      data: req.body
    });
    res.json({ code: 0, data: c });
  } catch (e) { next(e); }
});

// 删除
router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.contact.delete({ where: { id: Number(req.params.id) } });
    await writeAudit({ userId: req.user.id, action: 'DELETE_CONTACT', target: req.params.id, ip: req.ip });
    res.json({ code: 0, message: '已删除' });
  } catch (e) { next(e); }
});

// 号码白名单
router.get('/whitelist/list', async (req, res, next) => {
  try {
    const list = await prisma.whitelist.findMany({
      where: { userId: req.user.id },
      orderBy: { id: 'desc' }
    });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

router.post('/whitelist', async (req, res, next) => {
  try {
    const { phone, remark } = req.body;
    if (!phone) return res.status(400).json({ code: 400, message: '号码必填' });
    const wl = await prisma.whitelist.upsert({
      where: { userId_phone: { userId: req.user.id, phone } },
      create: { userId: req.user.id, phone, remark },
      update: { remark }
    });
    res.json({ code: 0, data: wl });
  } catch (e) { next(e); }
});

router.delete('/whitelist/:id', async (req, res, next) => {
  try {
    await prisma.whitelist.delete({ where: { id: Number(req.params.id) } });
    res.json({ code: 0, message: '已移除' });
  } catch (e) { next(e); }
});

export default router;
