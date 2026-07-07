import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { writeAudit } from '../lib/audit.js';
import { checkSensitive } from '../lib/sensitive.js';

const router = Router();

// 短信台账
router.get('/', async (req, res, next) => {
  try {
    const { keyword } = req.query;
    const where = {};
    // 普通员工只看自己发的
    if (req.user.role === 'OPERATOR' || req.user.role === 'EXTERNAL') {
      where.senderId = req.user.id;
    }
    if (keyword) {
      where.OR = [
        { receiver: { contains: keyword } },
        { content: { contains: keyword } }
      ];
    }
    const list = await prisma.smsRecord.findMany({
      where,
      include: { sender: { select: { id: true, name: true } } },
      orderBy: { id: 'desc' }
    });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

// 发送短信 (统一签名, 统一台账)
router.post('/send', async (req, res, next) => {
  try {
    const { receiver, content, signName } = req.body;
    if (!receiver || !content) return res.status(400).json({ code: 400, message: '号码和内容必填' });

    // 敏感词检查
    const sens = await checkSensitive(content);
    if (sens.hit && sens.level === 'BLOCK') {
      await writeAudit({ userId: req.user.id, action: 'SMS_SENSITIVE_BLOCK', target: receiver, detail: { content, words: sens.words }, ip: req.ip });
      return res.status(400).json({ code: 400, message: '短信包含敏感词, 已拦截' });
    }

    // 模拟发送 (实际对接运营商API)
    const record = await prisma.smsRecord.create({
      data: {
        senderId: req.user.id,
        receiver,
        content,
        signName: signName || '【政企通讯】',
        status: 'SENT'
      }
    });
    await writeAudit({ userId: req.user.id, action: 'SEND_SMS', target: receiver, detail: { content }, ip: req.ip });
    res.json({ code: 0, data: record, message: '发送成功 (模拟)' });
  } catch (e) { next(e); }
});

export default router;
