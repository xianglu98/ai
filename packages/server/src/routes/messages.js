import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { checkSensitive } from '../lib/sensitive.js';
import { writeAudit } from '../lib/audit.js';
import { emitToGroup } from '../socket/index.js';

const router = Router();

// 历史消息 (分页, 服务端全量归档, 不可删除)
router.get('/', async (req, res, next) => {
  try {
    const groupId = Number(req.query.groupId);
    const cursor = req.query.cursor ? Number(req.query.cursor) : null;
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    if (!groupId) return res.status(400).json({ code: 400, message: 'groupId 必填' });

    // 权限检查: 必须是群成员
    const member = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: req.user.id } }
    });
    if (!member) return res.status(403).json({ code: 403, message: '不在会话中' });

    const messages = await prisma.message.findMany({
      where: { groupId, ...(cursor ? { id: { lt: cursor } } : {}) },
      include: { sender: { select: { id: true, name: true, avatar: true, role: true, externalType: true } } },
      orderBy: { id: 'desc' },
      take: limit
    });
    res.json({ code: 0, data: messages.reverse() });
  } catch (e) { next(e); }
});

// 全文检索 (审计员/管理员可查所有, 普通用户只能查自己所在群)
router.get('/search', async (req, res, next) => {
  try {
    const q = req.query.q;
    if (!q) return res.json({ code: 0, data: [] });
    const where = { content: { contains: q }, recalled: false };

    if (req.user.role === 'AUDITOR' || req.user.role === 'ADMIN') {
      // 全量检索
    } else {
      const myGroups = await prisma.groupMember.findMany({
        where: { userId: req.user.id },
        select: { groupId: true }
      });
      where.groupId = { in: myGroups.map(m => m.groupId) };
    }

    const messages = await prisma.message.findMany({
      where,
      include: {
        sender: { select: { id: true, name: true } },
        group: { select: { id: true, name: true } }
      },
      orderBy: { id: 'desc' },
      take: 100
    });
    res.json({ code: 0, data: messages });
  } catch (e) { next(e); }
});

// 发送消息 (统一入口, Socket 也复用此逻辑)
router.post('/', async (req, res, next) => {
  try {
    const { groupId, type, content, filePath, fileName, fileSize, burnAfterRead, noForward } = req.body;
    if (!groupId || !content) return res.status(400).json({ code: 400, message: 'groupId 和 content 必填' });

    // 权限检查
    const member = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: Number(groupId), userId: req.user.id } },
      include: { group: true }
    });
    if (!member) return res.status(403).json({ code: 403, message: '不在会话中' });

    // 敏感词检查
    const sens = await checkSensitive(content);
    if (sens.hit && sens.level === 'BLOCK') {
      await writeAudit({
        userId: req.user.id,
        action: 'SENSITIVE_BLOCK',
        target: String(groupId),
        detail: { content, words: sens.words },
        ip: req.ip
      });
      return res.status(400).json({ code: 400, message: '消息包含敏感词, 已拦截: ' + sens.words.map(w => w.word).join(', ') });
    }

    const msg = await prisma.message.create({
      data: {
        groupId: Number(groupId),
        senderId: req.user.id,
        type: type || 'TEXT',
        content,
        filePath,
        fileName,
        fileSize,
        burnAfterRead: !!burnAfterRead,
        noForward: !!noForward || member.group.noForward
      },
      include: { sender: { select: { id: true, name: true, avatar: true, role: true, externalType: true } } }
    });

    // 命中敏感词 WARN 级别: 仍发送但告警审计员
    if (sens.hit) {
      await writeAudit({
        userId: req.user.id,
        action: 'SENSITIVE_WARN',
        target: String(msg.id),
        detail: { content, words: sens.words },
        ip: req.ip
      });
    }

    // 更新群 updatedAt
    await prisma.group.update({ where: { id: groupId }, data: { updatedAt: new Date() } });

    // WebSocket 推送
    emitToGroup(groupId, 'message:new', msg);

    res.json({ code: 0, data: msg });
  } catch (e) { next(e); }
});

// 撤回消息 (仅发送者本人/群主/管理员, 2分钟内)
router.post('/:id/recall', async (req, res, next) => {
  try {
    const msgId = Number(req.params.id);
    const msg = await prisma.message.findUnique({
      where: { id: msgId },
      include: { group: { include: { members: true } } }
    });
    if (!msg) return res.status(404).json({ code: 404, message: '消息不存在' });

    const myMembership = msg.group.members.find(m => m.userId === req.user.id);
    const canRecall =
      msg.senderId === req.user.id ||
      (myMembership && (myMembership.role === 'OWNER' || myMembership.role === 'ADMIN'));

    if (!canRecall) return res.status(403).json({ code: 403, message: '无权撤回' });

    const diff = Date.now() - new Date(msg.createdAt).getTime();
    if (diff > 2 * 60 * 1000 && msg.senderId === req.user.id) {
      return res.status(400).json({ code: 400, message: '超过2分钟, 不能撤回' });
    }

    await prisma.message.update({ where: { id: msgId }, data: { recalled: true, content: '此消息已被撤回' } });
    emitToGroup(msg.groupId, 'message:recall', { id: msgId, groupId: msg.groupId });
    await writeAudit({ userId: req.user.id, action: 'RECALL_MSG', target: String(msgId), ip: req.ip });
    res.json({ code: 0, message: '已撤回' });
  } catch (e) { next(e); }
});

// 标记已读
router.post('/:id/read', async (req, res, next) => {
  try {
    const msgId = Number(req.params.id);
    const msg = await prisma.message.findUnique({ where: { id: msgId } });
    if (!msg) return res.status(404).json({ code: 404, message: '消息不存在' });
    let readBy = [];
    try { readBy = JSON.parse(msg.readBy || '[]'); } catch {}
    if (!readBy.includes(req.user.id)) {
      readBy.push(req.user.id);
      await prisma.message.update({ where: { id: msgId }, data: { readBy: JSON.stringify(readBy) } });
    }
    res.json({ code: 0 });
  } catch (e) { next(e); }
});

export default router;
