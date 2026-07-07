import { Router } from 'express';
import { prisma } from '../lib/db.js';

const router = Router();

// 用户列表 (按部门/姓名搜索)
router.get('/', async (req, res, next) => {
  try {
    const { keyword, deptId } = req.query;
    const where = { status: 'ACTIVE' };
    if (keyword) {
      where.OR = [
        { name: { contains: keyword } },
        { username: { contains: keyword } },
        { phone: { contains: keyword } }
      ];
    }
    if (deptId) where.deptId = Number(deptId);
    const users = await prisma.user.findMany({
      where,
      select: { id: true, name: true, username: true, phone: true, email: true, title: true, avatar: true, role: true, deptId: true, externalType: true, expireAt: true, status: true, dept: true },
      orderBy: { id: 'asc' }
    });
    res.json({ code: 0, data: users });
  } catch (e) { next(e); }
});

// 用户详情
router.get('/:id', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: Number(req.params.id) },
      include: { dept: true, whitelist: true }
    });
    if (!user) return res.status(404).json({ code: 404, message: '用户不存在' });
    const { password, ...safe } = user;
    res.json({ code: 0, data: safe });
  } catch (e) { next(e); }
});

export default router;
