import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { writeAudit } from '../lib/audit.js';
import { emitToUser, isUserOnline } from '../socket/index.js';

const router = Router();

// 发起呼叫 (内线/外呼)
router.post('/initiate', async (req, res, next) => {
  try {
    const { calleeId, type, externalPhone } = req.body;
    // type: INTERNAL(内线) / OUTBOUND(外呼)
    const callType = type || 'INTERNAL';
    if (callType === 'INTERNAL' && !calleeId) {
      return res.status(400).json({ code: 400, message: '内线呼叫需指定被叫用户' });
    }
    if (callType === 'OUTBOUND' && !externalPhone) {
      return res.status(400).json({ code: 400, message: '外呼需指定号码' });
    }

    // 号码白名单校验 (外呼)
    if (callType === 'OUTBOUND') {
      const wl = await prisma.whitelist.findUnique({
        where: { userId_phone: { userId: req.user.id, phone: externalPhone } }
      });
      if (!wl) {
        await writeAudit({ userId: req.user.id, action: 'CALL_BLOCK_NONWHITELIST', target: externalPhone, ip: req.ip });
        return res.status(403).json({ code: 403, message: '号码不在白名单内, 禁止外呼' });
      }
    }

    const record = await prisma.callRecord.create({
      data: {
        callerId: req.user.id,
        calleeId: callType === 'INTERNAL' ? Number(calleeId) : null,
        type: callType,
        status: 'RINGING',
        externalPhone: callType === 'OUTBOUND' ? externalPhone : null
      },
      include: {
        caller: { select: { id: true, name: true, avatar: true, phone: true } },
        callee: { select: { id: true, name: true, avatar: true, phone: true } }
      }
    });

    await writeAudit({ userId: req.user.id, action: 'CALL_INITIATE', target: String(record.id), detail: { type: callType, calleeId, externalPhone }, ip: req.ip });

    // 内线呼叫: 通过 Socket 推送给被叫
    if (callType === 'INTERNAL' && calleeId) {
      emitToUser(calleeId, 'call:incoming', {
        callId: record.id,
        caller: record.caller,
        type: 'INTERNAL'
      });
    }

    res.json({ code: 0, data: record });
  } catch (e) { next(e); }
});

// 接听
router.post('/:id/answer', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const rec = await prisma.callRecord.findUnique({ where: { id } });
    if (!rec) return res.status(404).json({ code: 404, message: '通话不存在' });
    // 被叫才能接听
    if (rec.calleeId !== req.user.id) {
      return res.status(403).json({ code: 403, message: '非被叫用户' });
    }
    const updated = await prisma.callRecord.update({
      where: { id },
      data: { status: 'ANSWERED', answeredAt: new Date() }
    });
    // 通知主叫: 被叫已接听
    emitToUser(rec.callerId, 'call:answered', { callId: id });
    await writeAudit({ userId: req.user.id, action: 'CALL_ANSWER', target: String(id), ip: req.ip });
    res.json({ code: 0, data: updated });
  } catch (e) { next(e); }
});

// 拒接
router.post('/:id/reject', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const rec = await prisma.callRecord.findUnique({ where: { id } });
    if (!rec) return res.status(404).json({ code: 404, message: '通话不存在' });
    if (rec.calleeId !== req.user.id) return res.status(403).json({ code: 403, message: '非被叫' });
    const updated = await prisma.callRecord.update({
      where: { id },
      data: { status: 'REJECTED', endedAt: new Date() }
    });
    emitToUser(rec.callerId, 'call:rejected', { callId: id });
    res.json({ code: 0, data: updated });
  } catch (e) { next(e); }
});

// 挂断 (任一方)
router.post('/:id/hangup', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const rec = await prisma.callRecord.findUnique({ where: { id } });
    if (!rec) return res.status(404).json({ code: 404, message: '通话不存在' });
    if (rec.callerId !== req.user.id && rec.calleeId !== req.user.id) {
      return res.status(403).json({ code: 403, message: '非通话方' });
    }
    let duration = rec.duration;
    if (rec.answeredAt) {
      duration = Math.floor((Date.now() - new Date(rec.answeredAt).getTime()) / 1000);
    }
    const updated = await prisma.callRecord.update({
      where: { id },
      data: { status: 'ENDED', endedAt: new Date(), duration }
    });
    // 通知对方挂断
    const other = rec.callerId === req.user.id ? rec.calleeId : rec.callerId;
    if (other) emitToUser(other, 'call:hangup', { callId: id });
    await writeAudit({ userId: req.user.id, action: 'CALL_HANGUP', target: String(id), detail: { duration }, ip: req.ip });
    res.json({ code: 0, data: updated });
  } catch (e) { next(e); }
});

// 上传统话录音 (浏览器 MediaRecorder 录制后上传)
router.post('/:id/recording', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const rec = await prisma.callRecord.findUnique({ where: { id } });
    if (!rec) return res.status(404).json({ code: 404, message: '通话不存在' });
    // 录音以 base64 形式上传 (MVP简化)
    const { audioBase64, duration } = req.body;
    if (!audioBase64) return res.status(400).json({ code: 400, message: '录音数据缺失' });
    const fs = await import('fs');
    const path = await import('path');
    const { fileURLToPath } = await import('url');
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const uploadsDir = path.resolve(__dirname, '../uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    const filename = `call-${id}-${Date.now()}.webm`;
    const filePath = path.join(uploadsDir, filename);
    const buf = Buffer.from(audioBase64.split(',').pop(), 'base64');
    fs.writeFileSync(filePath, buf);
    const updated = await prisma.callRecord.update({
      where: { id },
      data: {
        recordingPath: '/uploads/' + filename,
        recordingName: `通话录音-${id}`,
        duration: duration || rec.duration
      }
    });
    await writeAudit({ userId: req.user.id, action: 'CALL_RECORDING_UPLOAD', target: String(id), detail: { file: filename, size: buf.length }, ip: req.ip });
    res.json({ code: 0, data: updated, message: '录音已归档' });
  } catch (e) { next(e); }
});

// 通话记录列表
router.get('/', async (req, res, next) => {
  try {
    const { type, status, keyword, startDate, endDate } = req.query;
    const where = {};
    // 普通员工只看自己参与的通话
    if (req.user.role === 'OPERATOR' || req.user.role === 'EXTERNAL') {
      where.OR = [{ callerId: req.user.id }, { calleeId: req.user.id }];
    }
    if (type) where.type = type;
    if (status) where.status = status;
    if (startDate || endDate) {
      where.startedAt = {};
      if (startDate) where.startedAt.gte = new Date(startDate);
      if (endDate) where.startedAt.lte = new Date(endDate);
    }
    if (keyword) {
      where.OR = [
        ...(where.OR || []),
        { externalPhone: { contains: keyword } }
      ];
    }
    const list = await prisma.callRecord.findMany({
      where,
      include: {
        caller: { select: { id: true, name: true, avatar: true, phone: true } },
        callee: { select: { id: true, name: true, avatar: true, phone: true } }
      },
      orderBy: { id: 'desc' },
      take: 200
    });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

// 通话详情
router.get('/:id', async (req, res, next) => {
  try {
    const rec = await prisma.callRecord.findUnique({
      where: { id: Number(req.params.id) },
      include: {
        caller: { select: { id: true, name: true, phone: true } },
        callee: { select: { id: true, name: true, phone: true } }
      }
    });
    if (!rec) return res.status(404).json({ code: 404, message: '通话不存在' });
    res.json({ code: 0, data: rec });
  } catch (e) { next(e); }
});

// 来电统一进线: 模拟外部来电分配坐席
router.post('/inbound', async (req, res, next) => {
  try {
    const { fromPhone } = req.body;
    if (!fromPhone) return res.status(400).json({ code: 400, message: '来电号码必填' });
    // 查找白名单中该号码对应的负责员工, 作为分配坐席
    const wl = await prisma.whitelist.findFirst({
      where: { phone: fromPhone },
      include: { user: { select: { id: true, name: true, avatar: true, phone: true } } }
    });
    const agent = wl?.user;
    const record = await prisma.callRecord.create({
      data: {
        callerId: req.user.id, // 系统入口
        calleeId: agent?.id || null,
        type: 'INBOUND',
        status: 'RINGING',
        externalPhone: fromPhone,
        agentId: agent?.id || null
      },
      include: {
        callee: { select: { id: true, name: true, avatar: true } }
      }
    });
    if (agent) {
      emitToUser(agent.id, 'call:incoming', {
        callId: record.id,
        caller: { id: 0, name: '外部来电 ' + fromPhone, phone: fromPhone },
        type: 'INBOUND'
      });
    }
    await writeAudit({ userId: req.user.id, action: 'CALL_INBOUND', target: String(record.id), detail: { fromPhone, agentId: agent?.id }, ip: req.ip });
    res.json({ code: 0, data: record, message: agent ? `来电已分配给坐席 ${agent.name}` : '无可用坐席, 转语音留言' });
  } catch (e) { next(e); }
});

export default router;
