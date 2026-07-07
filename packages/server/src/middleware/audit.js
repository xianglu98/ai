import { writeAudit } from '../lib/audit.js';

function getClientIp(req) {
  return req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
}

// 通用审计中间件: 记录所有非GET请求
export function auditMiddleware(action) {
  return async (req, res, next) => {
    const end = res.end;
    res.end = async function (...args) {
      try {
        if (res.statusCode < 400) {
          await writeAudit({
            userId: req.user?.id,
            action: action || `${req.method} ${req.path}`,
            target: req.params.id || req.params.groupId || req.path,
            detail: { method: req.method, path: req.path, body: sanitize(req.body) },
            ip: getClientIp(req)
          });
        }
      } catch (e) { /* ignore */ }
      end.apply(res, args);
    };
    next();
  };
}

function sanitize(body) {
  if (!body) return null;
  const { password, ...rest } = body;
  return rest;
}
