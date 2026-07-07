import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { writeAudit } from '../lib/audit.js';

const router = Router();

// 我的会话列表
router.get('/', async (req, res, next) => {
  try {
    const memberships = await prisma.groupMember.findMany({
      where: { userId: req.user.id },
      include: {
        group: {
          include: {
            members: { include: { user: { select: { id: true, name: true, avatar: true, role: true, externalType: true } } } }
          }
        }
      },
      orderBy: { group: { updatedAt: 'desc' } }
    });
    const groups = memberships.map(m => m.group);
    res.json({ code: 0, data: groups });
  } catch (e) { next(e); }
});

// 群详情
router.get('/:id', async (req, res, next) => {
  try {
    const g = await prisma.group.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        members: { include: { user: { select: { id: true, name: true, avatar: true, role: true, title: true, externalType: true, expireAt: true } } } },
        owner: { select: { id: true, name: true } }
      }
    });
    if (!g) return res.status(404).json({ code: 404, message: '会话不存在' });
    res.json({ code: 0, data: g });
  } catch (e) { next(e); }
});

// 创建群/会话
router.post('/', async (req, res, next) => {
  try {
    const { name, type, memberIds, noForward } = req.body;
    if (!name) return res.status(400).json({ code: 400, message: '群名称必填' });
    const members = Array.isArray(memberIds) ? memberIds : [];
    const g = await prisma.group.create({
      data: {
        name,
        type: type || 'PROJECT',
        ownerId: req.user.id,
        noForward: !!noForward,
        members: {
          create: [
            { userId: req.user.id, role: 'OWNER' },
            ...members.map(uid => ({ userId: Number(uid), role: 'MEMBER' }))
          ]
        }
      },
      include: { members: true }
    });
    await prisma.group.update({ where: { id: g.id }, data: { memberCount: g.members.length } });
    await writeAudit({ userId: req.user.id, action: 'CREATE_GROUP', target: String(g.id), detail: { name, type }, ip: req.ip });
    res.json({ code: 0, data: g });
  } catch (e) { next(e); }
});

// 邀请成员
router.post('/:id/members', async (req, res, next) => {
  try {
    const groupId = Number(req.params.id);
    const { userIds } = req.body;
    if (!Array.isArray(userIds) || !userIds.length) return res.status(400).json({ code: 400, message: '请选择成员' });
    // SQLite 不支持 createMany skipDuplicates, 逐条插入容错
    for (const uid of userIds) {
      try {
        await prisma.groupMember.create({ data: { groupId, userId: Number(uid), role: 'MEMBER' } });
      } catch (e) { /* 已存在则跳过 */ }
    }
    const count = await prisma.groupMember.count({ where: { groupId } });
    await prisma.group.update({ where: { id: groupId }, data: { memberCount: count } });
    res.json({ code: 0, message: '已邀请' });
  } catch (e) { next(e); }
});

// 移除成员 (仅群主/管理员)
router.delete('/:id/members/:userId', async (req, res, next) => {
  try {
    const groupId = Number(req.params.id);
    const targetUid = Number(req.params.userId);
    const member = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: req.user.id } } });
    if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
      return res.status(403).json({ code: 403, message: '仅群主/管理员可移除成员' });
    }
    await prisma.groupMember.delete({ where: { groupId_userId: { groupId, userId: targetUid } } });
    const count = await prisma.groupMember.count({ where: { groupId } });
    await prisma.group.update({ where: { id: groupId }, data: { memberCount: count } });
    await writeAudit({ userId: req.user.id, action: 'KICK_MEMBER', target: `${groupId}/${targetUid}`, ip: req.ip });
    res.json({ code: 0, message: '已移除' });
  } catch (e) { next(e); }
});

// 更新群设置
router.put('/:id', async (req, res, next) => {
  try {
    const groupId = Number(req.params.id);
    const member = await prisma.groupMember.findUnique({ where: { groupId_userId: { groupId, userId: req.user.id } } });
    if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
      return res.status(403).json({ code: 403, message: '权限不足' });
    }
    const { name, announce, noForward } = req.body;
    const g = await prisma.group.update({
      where: { id: groupId },
      data: { name, announce, noForward }
    });
    res.json({ code: 0, data: g });
  } catch (e) { next(e); }
});

export default router;
