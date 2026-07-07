import { verifyToken } from '../lib/jwt.js';
import { prisma } from '../lib/db.js';

// JWT 认证中间件
export async function authRequired(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) {
    return res.status(401).json({ code: 401, message: '未登录或令牌缺失' });
  }
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ code: 401, message: '令牌无效或已过期' });
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.uid },
    include: { dept: true }
  });
  if (!user || user.status !== 'ACTIVE') {
    return res.status(403).json({ code: 403, message: '账号不可用' });
  }
  // 临时账号到期检查
  if (user.expireAt && new Date(user.expireAt) < new Date()) {
    await prisma.user.update({ where: { id: user.id }, data: { status: 'DISABLED' } });
    return res.status(403).json({ code: 403, message: '临时账号已过期' });
  }
  req.user = user;
  req.token = token;
  next();
}

// 角色校验: roles = ['ADMIN', 'AUDITOR']
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ code: 401, message: '未登录' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ code: 403, message: '权限不足, 需要 ' + roles.join('/') + ' 角色' });
    }
    next();
  };
}

// 三权分立: 系统管理员(ADMIN) 不能访问审计功能, 审计员(AUDITOR) 不能修改业务
export function requireAdmin(req, res, next) {
  return requireRole('ADMIN')(req, res, next);
}

export function requireAuditor(req, res, next) {
  return requireRole('AUDITOR')(req, res, next);
}
