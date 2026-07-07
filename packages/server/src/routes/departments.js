import { Router } from 'express';
import { prisma } from '../lib/db.js';

const router = Router();

// 部门树
router.get('/tree', async (req, res, next) => {
  try {
    const depts = await prisma.department.findMany({ orderBy: { sort: 'asc' } });
    const map = {};
    depts.forEach(d => { map[d.id] = { ...d, children: [] }; });
    const tree = [];
    depts.forEach(d => {
      if (d.parentId && map[d.parentId]) {
        map[d.parentId].children.push(map[d.id]);
      } else {
        tree.push(map[d.id]);
      }
    });
    res.json({ code: 0, data: tree });
  } catch (e) { next(e); }
});

// 部门下员工
router.get('/:id/users', async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { deptId: Number(req.params.id), status: 'ACTIVE' },
      select: { id: true, name: true, username: true, phone: true, email: true, title: true, avatar: true, role: true, externalType: true }
    });
    res.json({ code: 0, data: users });
  } catch (e) { next(e); }
});

export default router;
