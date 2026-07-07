import { prisma } from './db.js';

// 异步记录审计日志, 不阻塞主流程
export async function writeAudit({ userId, action, target, detail, ip }) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: userId || null,
        action,
        target: target || null,
        detail: detail ? (typeof detail === 'string' ? detail : JSON.stringify(detail)) : null,
        ip: ip || null
      }
    });
  } catch (e) {
    console.error('[audit] write failed:', e.message);
  }
}
