import { prisma } from './lib/db.js';
import { hashPassword } from './lib/jwt.js';

async function main() {
  console.log('开始种子数据初始化...');

  // 清空旧数据 (开发用)
  await prisma.auditLog.deleteMany();
  await prisma.message.deleteMany();
  await prisma.groupMember.deleteMany();
  await prisma.group.deleteMany();
  await prisma.whitelist.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.externalSession.deleteMany();
  await prisma.smsRecord.deleteMany();
  await prisma.sensitiveWord.deleteMany();
  await prisma.fileApproval.deleteMany();
  await prisma.fileAsset.deleteMany();
  await prisma.meetingParticipant.deleteMany();
  await prisma.meeting.deleteMany();
  await prisma.callRecord.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();

  // ========== 部门 ==========
  const root = await prisma.department.create({ data: { name: '集团总部', sort: 1, code: 'HQ' } });
  const tech = await prisma.department.create({ data: { name: '技术中心', parentId: root.id, sort: 1, code: 'TECH' } });
  const sales = await prisma.department.create({ data: { name: '销售中心', parentId: root.id, sort: 2, code: 'SALES' } });
  const rdk = await prisma.department.create({ data: { name: '研发部', parentId: tech.id, sort: 1, code: 'RDK' } });
  const opsd = await prisma.department.create({ data: { name: '运维部', parentId: tech.id, sort: 2, code: 'OPS' } });
  const sales1 = await prisma.department.create({ data: { name: '销售一部', parentId: sales.id, sort: 1, code: 'S1' } });
  const csd = await prisma.department.create({ data: { name: '客服部', parentId: sales.id, sort: 2, code: 'CS' } });

  // ========== 用户 ==========
  const admin = await prisma.user.create({
    data: { username: 'admin', password: await hashPassword('admin123'), name: '系统管理员', role: 'ADMIN', title: '超级管理员', phone: '13800000000', email: 'admin@enterprise.com', deptId: root.id }
  });
  const auditor = await prisma.user.create({
    data: { username: 'auditor', password: await hashPassword('audit123'), name: '审计员', role: 'AUDITOR', title: '纪检审计员', phone: '13800000001', email: 'audit@enterprise.com', deptId: root.id }
  });
  const zhang = await prisma.user.create({
    data: { username: 'zhangsan', password: await hashPassword('123456'), name: '张三', role: 'OPERATOR', title: '研发工程师', phone: '13900000001', email: 'zhangsan@enterprise.com', deptId: rdk.id }
  });
  const li = await prisma.user.create({
    data: { username: 'lisi', password: await hashPassword('123456'), name: '李四', role: 'OPERATOR', title: '研发工程师', phone: '13900000002', email: 'lisi@enterprise.com', deptId: rdk.id }
  });
  const wang = await prisma.user.create({
    data: { username: 'wangwu', password: await hashPassword('123456'), name: '王五', role: 'OPERATOR', title: '运维工程师', phone: '13900000003', email: 'wangwu@enterprise.com', deptId: opsd.id }
  });
  const zhao = await prisma.user.create({
    data: { username: 'zhaoliu', password: await hashPassword('123456'), name: '赵六', role: 'OPERATOR', title: '销售经理', phone: '13900000004', email: 'zhaoliu@enterprise.com', deptId: sales1.id }
  });
  const sun = await prisma.user.create({
    data: { username: 'sunqi', password: await hashPassword('123456'), name: '孙七', role: 'OPERATOR', title: '客服专员', phone: '13900000005', email: 'sunqi@enterprise.com', deptId: csd.id }
  });
  // 临时外协账号 (30天后过期)
  const ext = await prisma.user.create({
    data: {
      username: 'extworker',
      password: await hashPassword('ext123'),
      name: '外协-陈工',
      role: 'EXTERNAL',
      externalType: 'OUTSOURCE',
      title: '外包工程师',
      phone: '13700000000',
      expireAt: new Date(Date.now() + 30 * 86400000),
      deptId: rdk.id
    }
  });

  // ========== 外部联系人 (客户) ==========
  const c1 = await prisma.contact.create({ data: { name: '王总', phone: '13500000001', company: '甲公司', type: 'CUSTOMER', ownerUserId: zhao.id, remark: '大客户' } });
  const c2 = await prisma.contact.create({ data: { name: '李经理', phone: '13500000002', company: '乙公司', type: 'CUSTOMER', ownerUserId: zhao.id } });
  const c3 = await prisma.contact.create({ data: { name: '供应商老周', phone: '13500000003', company: '丙工厂', type: 'PARTNER', ownerUserId: wang.id, remark: '硬件供应商' } });

  // ========== 白名单 ==========
  await prisma.whitelist.create({ data: { userId: zhao.id, phone: '13500000001', remark: '客户-王总' } });
  await prisma.whitelist.create({ data: { userId: zhao.id, phone: '13500000002', remark: '客户-李经理' } });
  await prisma.whitelist.create({ data: { userId: wang.id, phone: '13500000003', remark: '供应商-老周' } });
  await prisma.whitelist.create({ data: { userId: zhang.id, phone: '13500000001', remark: '客户-王总' } });

  // ========== 群组 ==========
  // 部门群: 研发部
  const g1 = await prisma.group.create({ data: { name: '研发部工作群', type: 'DEPARTMENT', ownerId: zhang.id, announce: '请勿讨论涉密信息', noForward: false } });
  await prisma.groupMember.createMany({ data: [
    { groupId: g1.id, userId: zhang.id, role: 'OWNER' },
    { groupId: g1.id, userId: li.id, role: 'MEMBER' },
    { groupId: g1.id, userId: ext.id, role: 'MEMBER' }
  ]});

  // 项目群: 政企平台项目
  const g2 = await prisma.group.create({ data: { name: '政企平台项目组', type: 'PROJECT', ownerId: zhang.id, noForward: true } });
  await prisma.groupMember.createMany({ data: [
    { groupId: g2.id, userId: zhang.id, role: 'OWNER' },
    { groupId: g2.id, userId: li.id, role: 'ADMIN' },
    { groupId: g2.id, userId: wang.id, role: 'MEMBER' },
    { groupId: g2.id, userId: zhao.id, role: 'MEMBER' }
  ]});

  // 单聊: 张三 - 李四
  const g3 = await prisma.group.create({ data: { name: '张三-李四', type: 'SINGLE', ownerId: zhang.id } });
  await prisma.groupMember.createMany({ data: [
    { groupId: g3.id, userId: zhang.id, role: 'OWNER' },
    { groupId: g3.id, userId: li.id, role: 'MEMBER' }
  ]});

  // 对外会话群: 销售-王总
  const g4 = await prisma.group.create({ data: { name: '王总-赵六(对外)', type: 'EXTERNAL', ownerId: zhao.id, noForward: true } });
  await prisma.groupMember.createMany({ data: [
    { groupId: g4.id, userId: zhao.id, role: 'OWNER' },
    { groupId: g4.id, userId: sun.id, role: 'MEMBER' }
  ]});

  // 更新成员数
  for (const g of [g1, g2, g3, g4]) {
    const cnt = await prisma.groupMember.count({ where: { groupId: g.id } });
    await prisma.group.update({ where: { id: g.id }, data: { memberCount: cnt } });
  }

  // ========== 历史消息 ==========
  const now = Date.now();
  await prisma.message.create({ data: { groupId: g1.id, senderId: zhang.id, type: 'TEXT', content: '@all 早上好, 今天开个站会', createdAt: new Date(now - 3600000) } });
  await prisma.message.create({ data: { groupId: g1.id, senderId: li.id, type: 'TEXT', content: '收到, 9:30会议室见', createdAt: new Date(now - 3500000) } });
  await prisma.message.create({ data: { groupId: g1.id, senderId: ext.id, type: 'TEXT', content: '我也参加', createdAt: new Date(now - 3400000) } });
  await prisma.message.create({ data: { groupId: g2.id, senderId: zhang.id, type: 'TEXT', content: '本周冲刺政企通讯平台MVP', createdAt: new Date(now - 7200000) } });
  await prisma.message.create({ data: { groupId: g2.id, senderId: zhao.id, type: 'TEXT', content: '需求已对齐, 可以开发', createdAt: new Date(now - 7000000) } });
  await prisma.message.create({ data: { groupId: g3.id, senderId: li.id, type: 'TEXT', content: '张哥, 那个接口我搞定了', createdAt: new Date(now - 1800000) } });
  await prisma.message.create({ data: { groupId: g3.id, senderId: zhang.id, type: 'TEXT', content: '好的, 我看下', createdAt: new Date(now - 1700000) } });
  await prisma.message.create({ data: { groupId: g4.id, senderId: zhao.id, type: 'TEXT', content: '王总, 方案已发您邮箱', createdAt: new Date(now - 14400000) } });

  // ========== 敏感词库 ==========
  const words = [
    { word: '机密', level: 'BLOCK', category: 'SECRET' },
    { word: '绝密', level: 'BLOCK', category: 'SECRET' },
    { word: '国家秘密', level: 'BLOCK', category: 'POLITICS' },
    { word: '内部使用', level: 'WARN', category: 'OTHER' },
    { word: '外传', level: 'WARN', category: 'OTHER' },
    { word: '敏感信息', level: 'WARN', category: 'OTHER' }
  ];
  await prisma.sensitiveWord.createMany({ data: words });

  // ========== 外部会话 ==========
  await prisma.externalSession.create({ data: { contactName: '王总', contactPhone: '13500000001', ownerUserId: zhao.id, remark: '甲公司采购负责人' } });
  await prisma.externalSession.create({ data: { contactName: '李经理', contactPhone: '13500000002', ownerUserId: zhao.id, remark: '乙公司项目对接' } });

  // ========== 短信台账示例 ==========
  await prisma.smsRecord.create({ data: { senderId: zhao.id, receiver: '13500000001', content: '王总, 您的方案已发送至邮箱, 请查收', status: 'SENT' } });
  await prisma.smsRecord.create({ data: { senderId: sun.id, receiver: '13500000002', content: '【政企通讯】您的验证码: 8888, 5分钟内有效', status: 'SENT' } });

  // ========== 通话记录示例 ==========
  // 已结束的内线通话 (复用上方历史消息的 now)
  await prisma.callRecord.create({ data: { callerId: zhang.id, calleeId: li.id, type: 'INTERNAL', status: 'ENDED', duration: 185, startedAt: new Date(now - 7200000), answeredAt: new Date(now - 7195000), endedAt: new Date(now - 7010000) } });
  await prisma.callRecord.create({ data: { callerId: zhao.id, calleeId: sun.id, type: 'INTERNAL', status: 'ENDED', duration: 92, startedAt: new Date(now - 3600000), answeredAt: new Date(now - 3595000), endedAt: new Date(now - 3503000) } });
  // 外呼客户
  await prisma.callRecord.create({ data: { callerId: zhao.id, type: 'OUTBOUND', status: 'ENDED', duration: 240, externalPhone: '13500000001', startedAt: new Date(now - 86400000), answeredAt: new Date(now - 86395000), endedAt: new Date(now - 86155000) } });
  await prisma.callRecord.create({ data: { callerId: zhao.id, type: 'OUTBOUND', status: 'ENDED', duration: 65, externalPhone: '13500000002', startedAt: new Date(now - 172800000), answeredAt: new Date(now - 172795000), endedAt: new Date(now - 172730000) } });
  // 来电进线
  await prisma.callRecord.create({ data: { callerId: admin.id, calleeId: sun.id, type: 'INBOUND', status: 'ENDED', duration: 130, externalPhone: '13500000005', agentId: sun.id, startedAt: new Date(now - 10800000), answeredAt: new Date(now - 10795000), endedAt: new Date(now - 10665000) } });
  // 未接来电
  await prisma.callRecord.create({ data: { callerId: zhang.id, calleeId: wang.id, type: 'INTERNAL', status: 'MISSED', startedAt: new Date(now - 5400000), endedAt: new Date(now - 5370000) } });

  // ========== 会议示例 ==========
  const m1 = await prisma.meeting.create({ data: { topic: '政企平台项目周会', meetingNo: '886231', ownerId: zhang.id, scheduledAt: new Date(now + 3600000), duration: 60, recordingEnabled: true, enableVideo: true, allowExternal: false, status: 'SCHEDULED' } });
  await prisma.meetingParticipant.createMany({ data: [
    { meetingId: m1.id, userId: li.id },
    { meetingId: m1.id, userId: wang.id },
    { meetingId: m1.id, userId: zhao.id }
  ]});

  const m2 = await prisma.meeting.create({ data: { topic: '客户方案沟通会', meetingNo: '552778', ownerId: zhao.id, scheduledAt: new Date(now - 1800000), duration: 30, recordingEnabled: true, enableVideo: true, allowExternal: true, password: '1234', status: 'ONGOING', startedAt: new Date(now - 1800000) } });
  await prisma.meetingParticipant.createMany({ data: [
    { meetingId: m2.id, userId: sun.id, joinedAt: new Date(now - 1790000) }
  ]});

  const m3 = await prisma.meeting.create({ data: { topic: '月度复盘会', meetingNo: '334109', ownerId: admin.id, scheduledAt: new Date(now - 86400000 * 2), duration: 90, recordingEnabled: false, enableVideo: true, status: 'ENDED', startedAt: new Date(now - 86400000 * 2), endedAt: new Date(now - 86400000 * 2 + 5400000) } });
  await prisma.meetingParticipant.createMany({ data: [
    { meetingId: m3.id, userId: zhang.id, joinedAt: new Date(now - 86400000 * 2), leftAt: new Date(now - 86400000 * 2 + 5400000) },
    { meetingId: m3.id, userId: li.id, joinedAt: new Date(now - 86400000 * 2), leftAt: new Date(now - 86400000 * 2 + 5400000) }
  ]});

  // ========== 审计日志示例 ==========
  await prisma.auditLog.create({ data: { userId: admin.id, action: 'SYSTEM_INIT', detail: '系统初始化完成' } });

  console.log('\n========================================');
  console.log('  种子数据初始化完成');
  console.log('========================================');
  console.log('  演示账号:');
  console.log('    管理员:   admin / admin123');
  console.log('    审计员:   auditor / audit123');
  console.log('    员工:     zhangsan / 123456');
  console.log('              lisi / 123456');
  console.log('              wangwu / 123456');
  console.log('              zhaoliu / 123456');
  console.log('              sunqi / 123456');
  console.log('    外协:     extworker / ext123 (30天有效期)');
  console.log('========================================\n');
}

main()
  .catch((e) => {
    console.error('种子数据初始化失败:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
