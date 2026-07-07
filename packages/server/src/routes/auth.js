import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { signToken, comparePassword, hashPassword } from '../lib/jwt.js';
import { authRequired } from '../middleware/auth.js';
import { writeAudit } from '../lib/audit.js';

const router = Router();

// 登录
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ code: 400, message: '账号密码不能为空' });
    }
    const user = await prisma.user.findUnique({
      where: { username },
      include: { dept: true }
    });
    if (!user) {
      return res.status(401).json({ code: 401, message: '账号不存在' });
    }
    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ code: 403, message: '账号已被禁用' });
    }
    const ok = await comparePassword(password, user.password);
    if (!ok) {
      return res.status(401).json({ code: 401, message: '密码错误' });
    }
    // 临时账号过期检查
    if (user.expireAt && new Date(user.expireAt) < new Date()) {
      await prisma.user.update({ where: { id: user.id }, data: { status: 'DISABLED' } });
      return res.status(403).json({ code: 403, message: '临时账号已过期, 联系管理员续期' });
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const token = signToken({ uid: user.id, role: user.role, username: user.username });
    await writeAudit({ userId: user.id, action: 'LOGIN', detail: { username }, ip: req.ip });

    const { password: _, ...safeUser } = user;
    res.json({
      code: 0,
      data: { token, user: safeUser }
    });
  } catch (e) { next(e); }
});

// 登出
router.post('/logout', authRequired, async (req, res, next) => {
  try {
    await writeAudit({ userId: req.user.id, action: 'LOGOUT', ip: req.ip });
    res.json({ code: 0, message: '已登出' });
  } catch (e) { next(e); }
});

// 当前用户信息
router.get('/me', authRequired, async (req, res) => {
  const { password, ...safe } = req.user;
  res.json({ code: 0, data: safe });
});

// 修改自己的密码
router.post('/change-password', authRequired, async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) return res.status(400).json({ code: 400, message: '原密码和新密码必填' });
    if (newPassword.length < 6) return res.status(400).json({ code: 400, message: '新密码至少6位' });
    const ok = await comparePassword(oldPassword, req.user.password);
    if (!ok) return res.status(400).json({ code: 400, message: '原密码错误' });
    const hashed = await hashPassword(newPassword);
    await prisma.user.update({ where: { id: req.user.id }, data: { password: hashed } });
    await writeAudit({ userId: req.user.id, action: 'CHANGE_PASSWORD', target: String(req.user.id), ip: req.ip });
    res.json({ code: 0, message: '密码修改成功' });
  } catch (e) { next(e); }
});

export default router;
