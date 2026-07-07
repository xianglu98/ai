import { Server } from 'socket.io';
import { verifyToken } from '../lib/jwt.js';
import { prisma } from '../lib/db.js';
import { checkSensitive } from '../lib/sensitive.js';
import { writeAudit } from '../lib/audit.js';

let io = null;

// 用户ID -> Set<socketId> 在线连接映射
const onlineSockets = new Map();

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
    path: '/socket.io'
  });

  // 认证中间件
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) return next(new Error('未提供令牌'));
    const payload = verifyToken(token);
    if (!payload) return next(new Error('令牌无效'));
    const user = await prisma.user.findUnique({ where: { id: payload.uid } });
    if (!user || user.status !== 'ACTIVE') return next(new Error('账号不可用'));
    socket.user = user;
    next();
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    if (!onlineSockets.has(userId)) onlineSockets.set(userId, new Set());
    onlineSockets.get(userId).add(socket.id);

    // 广播上线状态
    broadcastPresence(userId, true);

    // 加入用户所在的所有群房间
    joinUserGroups(socket);

    socket.on('message:send', async (data, ack) => {
      try {
        const { groupId, type, content, filePath, fileName, fileSize, burnAfterRead, noForward } = data;
        if (!groupId || !content) {
          if (ack) ack({ code: 400, message: 'groupId 和 content 必填' });
          return;
        }
        const member = await prisma.groupMember.findUnique({
          where: { groupId_userId: { groupId: Number(groupId), userId } },
          include: { group: true }
        });
        if (!member) {
          if (ack) ack({ code: 403, message: '不在会话中' });
          return;
        }

        // 敏感词检查
        const sens = await checkSensitive(content);
        if (sens.hit && sens.level === 'BLOCK') {
          await writeAudit({ userId, action: 'SENSITIVE_BLOCK', target: String(groupId), detail: { content, words: sens.words } });
          if (ack) ack({ code: 400, message: '消息包含敏感词, 已拦截: ' + sens.words.map(w => w.word).join(', ') });
          return;
        }

        const msg = await prisma.message.create({
          data: {
            groupId: Number(groupId),
            senderId: userId,
            type: type || 'TEXT',
            content,
            filePath, fileName, fileSize,
            burnAfterRead: !!burnAfterRead,
            noForward: !!noForward || member.group.noForward
          },
          include: { sender: { select: { id: true, name: true, avatar: true, role: true, externalType: true } } }
        });

        if (sens.hit) {
          await writeAudit({ userId, action: 'SENSITIVE_WARN', target: String(msg.id), detail: { content, words: sens.words } });
        }

        await prisma.group.update({ where: { id: groupId }, data: { updatedAt: new Date() } });
        emitToGroup(groupId, 'message:new', msg);
        if (ack) ack({ code: 0, data: msg });
      } catch (e) {
        console.error('[socket] message:send error', e);
        if (ack) ack({ code: 500, message: e.message });
      }
    });

    // 输入中
    socket.on('typing', (data) => {
      if (!data?.groupId) return;
      socket.to('group:' + data.groupId).emit('typing', {
        groupId: data.groupId,
        userId,
        name: socket.user.name,
        isTyping: !!data.isTyping
      });
    });

    // 已读上报
    socket.on('message:read', async (data) => {
      try {
        const msgId = Number(data?.msgId);
        if (!msgId) return;
        const msg = await prisma.message.findUnique({ where: { id: msgId } });
        if (!msg) return;
        let readBy = [];
        try { readBy = JSON.parse(msg.readBy || '[]'); } catch {}
        if (!readBy.includes(userId)) {
          readBy.push(userId);
          await prisma.message.update({ where: { id: msgId }, data: { readBy: JSON.stringify(readBy) } });
          emitToGroup(msg.groupId, 'message:read', { id: msgId, readBy, readCount: readBy.length });
        }
      } catch (e) { /* ignore */ }
    });

    // ============ WebRTC 点对点通话信令 ============
    // 转发 offer/answer/ice-candidate 给指定用户
    socket.on('rtc:signal', (data) => {
      const { toUserId, signal, callId } = data || {};
      if (!toUserId) return;
      emitToUser(Number(toUserId), 'rtc:signal', {
        fromUserId: userId,
        fromName: socket.user.name,
        callId,
        signal
      });
    });

    // 通话取消/忙线
    socket.on('call:cancel', (data) => {
      const { toUserId, callId } = data || {};
      if (toUserId) emitToUser(Number(toUserId), 'call:cancel', { callId, fromUserId: userId });
    });

    // ============ 多人会议信令 (mesh 模型, 适合小规模) ============
    // 加入会议房间
    socket.on('meeting:join', (data) => {
      const room = 'meeting:' + data?.meetingId;
      socket.join(room);
      // 通知房间内其他人: 新成员加入, 需要与之建立连接
      socket.to(room).emit('meeting:user-joined', {
        userId,
        name: socket.user.name,
        avatar: socket.user.avatar,
        peerId: socket.id
      });
      // 给新加入者返回当前房间内的其他成员 (用于发起 mesh 连接)
      const peers = [];
      for (const id of io.sockets.adapter.rooms.get(room) || []) {
        if (id !== socket.id) {
          const s = io.sockets.sockets.get(id);
          if (s) peers.push({ userId: s.user.id, name: s.user.name, avatar: s.user.avatar, peerId: id });
        }
      }
      socket.emit('meeting:peers', { meetingId: data.meetingId, peers });
    });

    // 会议中转发 WebRTC 信令 (基于 peerId)
    socket.on('meeting:signal', (data) => {
      const { toPeerId, signal } = data || {};
      if (!toPeerId) return;
      io.to(toPeerId).emit('meeting:signal', {
        fromPeerId: socket.id,
        fromUserId: userId,
        fromName: socket.user.name,
        signal
      });
    });

    // 会议中离开
    socket.on('meeting:leave', (data) => {
      const room = 'meeting:' + data?.meetingId;
      socket.leave(room);
      socket.to(room).emit('meeting:user-left', { userId, peerId: socket.id });
    });

    // 会议屏幕共享状态
    socket.on('meeting:screen-share', (data) => {
      const room = 'meeting:' + data?.meetingId;
      socket.to(room).emit('meeting:screen-share', { userId, sharing: !!data?.sharing });
    });

    socket.on('disconnect', () => {
      const set = onlineSockets.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineSockets.delete(userId);
          broadcastPresence(userId, false);
        }
      }
    });
  });

  return io;
}

async function joinUserGroups(socket) {
  const groups = await prisma.groupMember.findMany({
    where: { userId: socket.user.id },
    select: { groupId: true }
  });
  for (const g of groups) {
    socket.join('group:' + g.groupId);
  }
}

export function emitToGroup(groupId, event, payload) {
  if (!io) return;
  io.to('group:' + groupId).emit(event, payload);
}

export function emitToUser(userId, event, payload) {
  if (!io) return;
  const set = onlineSockets.get(Number(userId));
  if (!set) return;
  for (const sid of set) io.to(sid).emit(event, payload);
}

function broadcastPresence(userId, online) {
  if (!io) return;
  io.emit('presence:update', { userId, online, lastSeen: new Date().toISOString() });
}

export function getOnlineUserIds() {
  return Array.from(onlineSockets.keys());
}

export function isUserOnline(userId) {
  return onlineSockets.has(Number(userId));
}
