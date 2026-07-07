import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { hashPassword } from '../lib/jwt.js';
import { requireAdmin } from '../middleware/auth.js';
import { writeAudit } from '../lib/audit.js';
import { refreshCache } from '../lib/sensitive.js';

const router = Router();

// 所有管理接口仅 ADMIN 可访问
router.use(requireAdmin);

// ===== 用户管理 =====
router.get('/users', async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, username: true, phone: true, email: true, role: true, title: true, deptId: true, externalType: true, expireAt: true, status: true, lastLoginAt: true, createdAt: true, dept: true },
      orderBy: { id: 'asc' }
    });
    res.json({ code: 0, data: users });
  } catch (e) { next(e); }
});

router.post('/users', async (req, res, next) => {
  try {
    const { username, password, name, phone, email, role, title, deptId, externalType, expireDays } = req.body;
    if (!username || !password || !name) return res.status(400).json({ code: 400, message: '账号/密码/姓名必填' });
    const exists = await prisma.user.findUnique({ where: { username } });
    if (exists) return res.status(400).json({ code: 400, message: '账号已存在' });
    const hashed = await hashPassword(password);
    let expireAt = null;
    if (expireDays && Number(expireDays) > 0) {
      expireAt = new Date(Date.now() + Number(expireDays) * 86400000);
    }
    const user = await prisma.user.create({
      data: {
        username, password: hashed, name, phone, email,
        role: role || 'OPERATOR', title, deptId: deptId ? Number(deptId) : null,
        externalType: role === 'EXTERNAL' ? (externalType || 'OUTSOURCE') : null,
        expireAt
      }
    });
    await writeAudit({ userId: req.user.id, action: 'CREATE_USER', target: String(user.id), detail: { username, name, role }, ip: req.ip });
    res.json({ code: 0, data: { id: user.id, username: user.username } });
  } catch (e) { next(e); }
});

router.put('/users/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { name, phone, email, role, title, deptId, status, externalType, expireDays } = req.body;
    const data = { name, phone, email, role, title, status, externalType };
    if (deptId !== undefined) data.deptId = deptId ? Number(deptId) : null;
    if (expireDays !== undefined) {
      data.expireAt = Number(expireDays) > 0 ? new Date(Date.now() + Number(expireDays) * 86400000) : null;
    }
    const user = await prisma.user.update({ where: { id }, data });
    res.json({ code: 0, data: { id: user.id } });
  } catch (e) { next(e); }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) return res.status(400).json({ code: 400, message: '不能删除自己' });
    await prisma.user.update({ where: { id }, data: { status: 'DISABLED' } });
    await writeAudit({ userId: req.user.id, action: 'DISABLE_USER', target: String(id), ip: req.ip });
    res.json({ code: 0, message: '已禁用' });
  } catch (e) { next(e); }
});

// 重置密码
router.post('/users/:id/reset-password', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { password } = req.body;
    if (!password) return res.status(400).json({ code: 400, message: '密码必填' });
    await prisma.user.update({ where: { id }, data: { password: await hashPassword(password) } });
    await writeAudit({ userId: req.user.id, action: 'RESET_PASSWORD', target: String(id), ip: req.ip });
    res.json({ code: 0, message: '密码已重置' });
  } catch (e) { next(e); }
});

// ===== 部门管理 =====
router.post('/departments', async (req, res, next) => {
  try {
    const { name, parentId, sort, code } = req.body;
    if (!name) return res.status(400).json({ code: 400, message: '部门名称必填' });
    const d = await prisma.department.create({
      data: { name, parentId: parentId ? Number(parentId) : null, sort: Number(sort) || 0, code }
    });
    res.json({ code: 0, data: d });
  } catch (e) { next(e); }
});

router.put('/departments/:id', async (req, res, next) => {
  try {
    const d = await prisma.department.update({
      where: { id: Number(req.params.id) },
      data: req.body
    });
    res.json({ code: 0, data: d });
  } catch (e) { next(e); }
});

router.delete('/departments/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const children = await prisma.department.count({ where: { parentId: id } });
    if (children) return res.status(400).json({ code: 400, message: '请先删除子部门' });
    const users = await prisma.user.count({ where: { deptId: id } });
    if (users) return res.status(400).json({ code: 400, message: '部门下还有员工, 不能删除' });
    await prisma.department.delete({ where: { id } });
    res.json({ code: 0, message: '已删除' });
  } catch (e) { next(e); }
});

// ===== 敏感词管理 =====
router.get('/sensitive-words', async (req, res, next) => {
  try {
    const list = await prisma.sensitiveWord.findMany({ orderBy: { id: 'desc' } });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

router.post('/sensitive-words', async (req, res, next) => {
  try {
    const { word, level, category } = req.body;
    if (!word) return res.status(400).json({ code: 400, message: '敏感词必填' });
    const sw = await prisma.sensitiveWord.upsert({
      where: { word },
      create: { word, level: level || 'WARN', category },
      update: { level: level || 'WARN', category }
    });
    refreshCache();
    await writeAudit({ userId: req.user.id, action: 'ADD_SENSITIVE_WORD', target: word, ip: req.ip });
    res.json({ code: 0, data: sw });
  } catch (e) { next(e); }
});

router.delete('/sensitive-words/:id', async (req, res, next) => {
  try {
    await prisma.sensitiveWord.delete({ where: { id: Number(req.params.id) } });
    refreshCache();
    res.json({ code: 0, message: '已删除' });
  } catch (e) { next(e); }
});

// ===== 文件外发审批 =====
router.get('/approvals', async (req, res, next) => {
  try {
    const list = await prisma.fileApproval.findMany({
      include: {
        file: true,
        applicant: { select: { id: true, name: true } },
        reviewer: { select: { id: true, name: true } }
      },
      orderBy: { id: 'desc' }
    });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

router.post('/approvals/:id/review', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status, reviewComment } = req.body;
    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ code: 400, message: '审批状态无效' });
    }
    const ap = await prisma.fileApproval.update({
      where: { id },
      data: { status, reviewComment, reviewerId: req.user.id, reviewedAt: new Date() }
    });
    await writeAudit({ userId: req.user.id, action: 'REVIEW_APPROVAL', target: String(id), detail: { status }, ip: req.ip });
    res.json({ code: 0, data: ap });
  } catch (e) { next(e); }
});

// 系统统计概览
router.get('/overview', async (req, res, next) => {
  try {
    const [userCount, groupCount, messageCount, contactCount, auditCount, sensitiveCount] = await Promise.all([
      prisma.user.count(),
      prisma.group.count(),
      prisma.message.count(),
      prisma.contact.count(),
      prisma.auditLog.count(),
      prisma.sensitiveWord.count()
    ]);
    res.json({ code: 0, data: { userCount, groupCount, messageCount, contactCount, auditCount, sensitiveCount } });
  } catch (e) { next(e); }
});

export default router;
