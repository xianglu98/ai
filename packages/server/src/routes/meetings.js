import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { writeAudit } from '../lib/audit.js';
import { emitToUser } from '../socket/index.js';

const router = Router();

// 生成会议号 (6位数字)
function genMeetingNo() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// 会议列表
router.get('/', async (req, res, next) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status) where.status = status;
    // 普通员工: 自己创建的 + 自己参与的
    if (req.user.role === 'OPERATOR' || req.user.role === 'EXTERNAL') {
      where.OR = [
        { ownerId: req.user.id },
        { participants: { some: { userId: req.user.id } } }
      ];
      if (status) where.AND = [{ status }];
    }
    const list = await prisma.meeting.findMany({
      where,
      include: {
        owner: { select: { id: true, name: true, avatar: true } },
        participants: { include: { user: { select: { id: true, name: true, avatar: true } } } }
      },
      orderBy: { scheduledAt: 'desc' },
      take: 100
    });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

// 会议详情
router.get('/:id', async (req, res, next) => {
  try {
    const m = await prisma.meeting.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        owner: { select: { id: true, name: true, avatar: true } },
        participants: { include: { user: { select: { id: true, name: true, avatar: true } } } }
      }
    });
    if (!m) return res.status(404).json({ code: 404, message: '会议不存在' });
    res.json({ code: 0, data: m });
  } catch (e) { next(e); }
});

// 按会议号查询 (用于加入)
router.get('/no/:meetingNo', async (req, res, next) => {
  try {
    const m = await prisma.meeting.findUnique({
      where: { meetingNo: req.params.meetingNo },
      include: {
        owner: { select: { id: true, name: true } },
        participants: { include: { user: { select: { id: true, name: true, avatar: true } } } }
      }
    });
    if (!m) return res.status(404).json({ code: 404, message: '会议号不存在' });
    res.json({ code: 0, data: m });
  } catch (e) { next(e); }
});

// 预约会议
router.post('/', async (req, res, next) => {
  try {
    const { topic, scheduledAt, duration, password, recordingEnabled, allowExternal, enableVideo, inviteeIds } = req.body;
    if (!topic || !scheduledAt) return res.status(400).json({ code: 400, message: '主题和时间必填' });
    let meetingNo = genMeetingNo();
    // 确保唯一
    while (await prisma.meeting.findUnique({ where: { meetingNo } })) {
      meetingNo = genMeetingNo();
    }
    const m = await prisma.meeting.create({
      data: {
        topic,
        meetingNo,
        password,
        ownerId: req.user.id,
        scheduledAt: new Date(scheduledAt),
        duration: duration || 60,
        recordingEnabled: !!recordingEnabled,
        allowExternal: !!allowExternal,
        enableVideo: enableVideo !== false
      }
    });
    // 添加参会人 (SQLite 不支持 createMany skipDuplicates, 逐条插入容错)
    if (Array.isArray(inviteeIds) && inviteeIds.length) {
      for (const uid of inviteeIds) {
        try {
          await prisma.meetingParticipant.create({ data: { meetingId: m.id, userId: Number(uid) } });
        } catch (e) { /* 已存在则跳过 */ }
      }
      // 通知被邀请人
      for (const uid of inviteeIds) {
        emitToUser(Number(uid), 'meeting:invited', {
          meetingId: m.id, meetingNo: m.meetingNo, topic: m.topic, scheduledAt: m.scheduledAt, inviter: req.user.name
        });
      }
    }
    await writeAudit({ userId: req.user.id, action: 'MEETING_CREATE', target: String(m.id), detail: { topic, meetingNo }, ip: req.ip });
    res.json({ code: 0, data: m, message: '会议已预约, 已推送邀请通知' });
  } catch (e) {
    console.error('[meetings:create] error:', e.message);
    next(e);
  }
});

// 加入会议
router.post('/:id/join', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const m = await prisma.meeting.findUnique({ where: { id } });
    if (!m) return res.status(404).json({ code: 404, message: '会议不存在' });
    if (m.status === 'ENDED') return res.status(400).json({ code: 400, message: '会议已结束' });
    // 密码校验 (会议创建者免密)
    if (m.password && m.ownerId !== req.user.id) {
      if (req.body.password !== m.password) {
        return res.status(403).json({ code: 403, message: '会议密码错误' });
      }
    }
    // 外部人员校验
    if (req.user.role === 'EXTERNAL' && !m.allowExternal) {
      return res.status(403).json({ code: 403, message: '该会议不允许外部人员加入' });
    }
    // 加入参会人
    await prisma.meetingParticipant.upsert({
      where: { meetingId_userId: { meetingId: id, userId: req.user.id } },
      create: { meetingId: id, userId: req.user.id },
      update: { leftAt: null, joinedAt: new Date() }
    });
    // 若是首个加入者且会议未开始, 标记为进行中
    if (m.status === 'SCHEDULED') {
      await prisma.meeting.update({ where: { id }, data: { status: 'ONGOING', startedAt: new Date(), roomCreated: true } });
    }
    await writeAudit({ userId: req.user.id, action: 'MEETING_JOIN', target: String(id), ip: req.ip });
    res.json({ code: 0, data: { meetingId: id, meetingNo: m.meetingNo, topic: m.topic }, message: '已加入会议' });
  } catch (e) { next(e); }
});

// 离开会议
router.post('/:id/leave', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    await prisma.meetingParticipant.updateMany({
      where: { meetingId: id, userId: req.user.id },
      data: { leftAt: new Date() }
    });
    res.json({ code: 0, message: '已离开会议' });
  } catch (e) { next(e); }
});

// 结束会议 (仅创建者)
router.post('/:id/end', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const m = await prisma.meeting.findUnique({ where: { id } });
    if (!m) return res.status(404).json({ code: 404, message: '会议不存在' });
    if (m.ownerId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ code: 403, message: '仅创建者可结束会议' });
    }
    const updated = await prisma.meeting.update({
      where: { id },
      data: { status: 'ENDED', endedAt: new Date() }
    });
    await writeAudit({ userId: req.user.id, action: 'MEETING_END', target: String(id), ip: req.ip });
    res.json({ code: 0, data: updated, message: '会议已结束' });
  } catch (e) { next(e); }
});

// 邀请加入 (会议中邀请)
router.post('/:id/invite', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { userIds } = req.body;
    if (!Array.isArray(userIds) || !userIds.length) return res.status(400).json({ code: 400, message: '请选择邀请对象' });
    for (const uid of userIds) {
      try {
        await prisma.meetingParticipant.create({ data: { meetingId: id, userId: Number(uid) } });
      } catch (e) { /* 已存在则跳过 */ }
    }
    const m = await prisma.meeting.findUnique({ where: { id } });
    for (const uid of userIds) {
      emitToUser(Number(uid), 'meeting:invited', {
        meetingId: id, meetingNo: m.meetingNo, topic: m.topic, scheduledAt: m.scheduledAt, inviter: req.user.name
      });
    }
    res.json({ code: 0, message: '邀请已发送' });
  } catch (e) { next(e); }
});

export default router;
