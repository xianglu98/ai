/**
 * 政企一体化内外协同通讯平台 - API 自动化测试
 * 覆盖: 认证/通讯录/IM/对外协同/通话/会议/审计/管理/数据看板/三权分立权限
 *
 * 运行: node tests/api.test.js
 * 前置: 后端服务运行在 localhost:3001, 数据库已 seed
 */
import { performance } from 'node:perf_hooks';

const BASE = process.env.API_BASE || 'http://localhost:3001/api';
const HEALTH = 'http://localhost:3001/api/health';

let passCount = 0, failCount = 0;
const failures = [];

// ============ 工具函数 ============
async function api(method, path, { body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data, ok: res.ok };
}

function assert(cond, msg) { if (!cond) throw new Error(msg || '断言失败'); }
function assertEqual(a, b, msg) { if (a !== b) throw new Error(msg || `期望 ${b}, 实际 ${a}`); }
function assertIncludes(arr, item, msg) { if (!arr?.includes(item)) throw new Error(msg || `期望包含 ${item}`); }

async function test(name, fn) {
  const t0 = performance.now();
  try {
    await fn();
    const dt = (performance.now() - t0).toFixed(0);
    console.log(`  \x1b[32m✅ ${name}\x1b[0m (${dt}ms)`);
    passCount++;
  } catch (e) {
    const dt = (performance.now() - t0).toFixed(0);
    console.log(`  \x1b[31m❌ ${name}\x1b[0m (${dt}ms) — ${e.message}`);
    failCount++;
    failures.push({ name, error: e.message });
  }
}

async function login(username, password) {
  const r = await api('POST', '/auth/login', { body: { username, password } });
  assertEqual(r.status, 200, `登录 ${username} 应返回 200`);
  assert(r.data?.code === 0, `登录 ${username} code 应为 0`);
  return r.data.data;
}

// ============ 主流程 ============
async function main() {
  console.log('\n========================================');
  console.log('  政企通讯平台 - API 自动化测试');
  console.log('========================================\n');

  // 健康检查
  const h = await fetch(HEALTH).then(r => r.json()).catch(() => null);
  if (!h) {
    console.log('\x1b[31m❌ 后端服务未启动, 请先运行 npm run dev\x1b[0m');
    process.exit(1);
  }
  console.log(`\x1b[32m✅ 后端服务正常\x1b[0m (${h.data.time})\n`);

  // ===== 登录各角色 =====
  const admin = await login('admin', 'admin123');
  const auditor = await login('auditor', 'audit123');
  const zhang = await login('zhangsan', '123456');
  const li = await login('lisi', '123456');
  const zhao = await login('zhaoliu', '123456');
  const sun = await login('sunqi', '123456');
  const ext = await login('extworker', 'ext123');

  // ==================== 模块1: 认证 ====================
  console.log('\n【模块1: 认证】');
  await test('错误密码登录被拒', async () => {
    const r = await api('POST', '/auth/login', { body: { username: 'admin', password: 'wrong' } });
    assertEqual(r.status, 401);
  });
  await test('空账号登录校验', async () => {
    const r = await api('POST', '/auth/login', { body: { username: '', password: '' } });
    assertEqual(r.status, 400);
  });
  await test('无效token访问被拒', async () => {
    const r = await api('GET', '/auth/me', { token: 'invalid.token.here' });
    assertEqual(r.status, 401);
  });
  await test('获取当前用户信息', async () => {
    const r = await api('GET', '/auth/me', { token: admin.token });
    assertEqual(r.data.data.username, 'admin');
    assertEqual(r.data.data.role, 'ADMIN');
  });
  await test('外协账号角色正确', async () => {
    assertEqual(ext.user.role, 'EXTERNAL');
    assert(ext.user.expireAt, '外协账号应有到期时间');
  });

  // ==================== 模块2: 统一通讯录 ====================
  console.log('\n【模块2: 统一通讯录】');
  await test('部门树返回多级结构', async () => {
    const r = await api('GET', '/departments/tree', { token: zhang.token });
    assertEqual(r.data.code, 0);
    assert(r.data.data.length > 0, '部门树非空');
    assert(r.data.data[0].children?.length > 0, '存在子部门');
  });
  await test('部门下员工列表', async () => {
    const r = await api('GET', '/users', { token: zhang.token });
    assertEqual(r.data.code, 0);
    assert(r.data.data.length >= 7, '员工数 >= 7');
  });
  await test('按关键字搜索员工', async () => {
    const r = await api('GET', '/users?keyword=张', { token: zhang.token });
    assert(r.data.data.some(u => u.name.includes('张')), '能搜到张三');
  });
  let newContactId;
  await test('新建外部联系人', async () => {
    const r = await api('POST', '/contacts', { token: zhao.token, body: { name: '测试客户', phone: '13611112222', company: '测试公司', type: 'CUSTOMER' } });
    assertEqual(r.data.code, 0);
    newContactId = r.data.data.id;
  });
  await test('外部联系人列表', async () => {
    const r = await api('GET', '/contacts', { token: zhao.token });
    assert(r.data.data.some(c => c.name === '测试客户'), '列表含新联系人');
  });
  await test('号码白名单列表', async () => {
    const r = await api('GET', '/contacts/whitelist/list', { token: zhao.token });
    assertEqual(r.data.code, 0);
    assert(r.data.data.length > 0, '白名单非空(seed数据)');
  });
  await test('添加白名单号码', async () => {
    const r = await api('POST', '/contacts/whitelist', { token: zhang.token, body: { phone: '13700001111', remark: '测试白名单' } });
    assertEqual(r.data.code, 0);
  });
  await test('删除外部联系人', async () => {
    const r = await api('DELETE', '/contacts/' + newContactId, { token: zhao.token });
    assertEqual(r.data.code, 0);
  });

  // ==================== 模块3: 内部安全IM ====================
  console.log('\n【模块3: 内部安全即时通讯】');
  let testGroupId;
  await test('创建项目群', async () => {
    const r = await api('POST', '/groups', { token: zhang.token, body: { name: '自动化测试群', type: 'PROJECT', memberIds: [li.user.id, zhao.user.id], noForward: true } });
    assertEqual(r.data.code, 0);
    testGroupId = r.data.data.id;
    assertEqual(r.data.data.noForward, true);
  });
  await test('我的会话列表含新群', async () => {
    const r = await api('GET', '/groups', { token: zhang.token });
    assert(r.data.data.some(g => g.id === testGroupId), '列表含测试群');
  });
  await test('群详情含成员', async () => {
    const r = await api('GET', '/groups/' + testGroupId, { token: zhang.token });
    assert(r.data.data.members.length >= 3, '成员数 >= 3');
  });
  await test('发送文字消息', async () => {
    const r = await api('POST', '/messages', { token: zhang.token, body: { groupId: testGroupId, type: 'TEXT', content: '自动化测试消息' } });
    assertEqual(r.data.code, 0);
    assertEqual(r.data.data.content, '自动化测试消息');
  });
  await test('历史消息可查', async () => {
    const r = await api('GET', '/messages?groupId=' + testGroupId, { token: zhang.token });
    assert(r.data.data.some(m => m.content === '自动化测试消息'), '历史含测试消息');
  });
  let msgToRecall;
  await test('发送可撤回消息', async () => {
    const r = await api('POST', '/messages', { token: zhang.token, body: { groupId: testGroupId, type: 'TEXT', content: '待撤回消息' } });
    msgToRecall = r.data.data.id;
  });
  await test('撤回消息', async () => {
    const r = await api('POST', `/messages/${msgToRecall}/recall`, { token: zhang.token });
    assertEqual(r.data.code, 0);
  });
  await test('敏感词BLOCK拦截', async () => {
    const r = await api('POST', '/messages', { token: zhang.token, body: { groupId: testGroupId, type: 'TEXT', content: '这是机密内容' } });
    assert(r.status === 400, '含"机密"应被拦截');
  });
  await test('敏感词WARN放行但告警', async () => {
    const r = await api('POST', '/messages', { token: zhang.token, body: { groupId: testGroupId, type: 'TEXT', content: '内部使用请注意' } });
    assertEqual(r.data.code, 0, 'WARN级敏感词应放行');
  });
  await test('全文检索消息', async () => {
    const r = await api('GET', '/messages/search?q=自动化测试', { token: zhang.token });
    assert(r.data.data.length > 0, '检索到测试消息');
  });
  await test('非群成员不能发消息', async () => {
    const r = await api('POST', '/messages', { token: sun.token, body: { groupId: testGroupId, type: 'TEXT', content: '闯入' } });
    assertEqual(r.status, 403);
  });

  // ==================== 模块4: 对外客户协同 ====================
  console.log('\n【模块4: 对外客户协同】');
  let sessionId;
  await test('新建外部会话(绑定客户档案)', async () => {
    const r = await api('POST', '/external/sessions', { token: zhao.token, body: { contactName: '测试客户A', contactPhone: '13800001111', remark: '自动化测试' } });
    assertEqual(r.data.code, 0);
    sessionId = r.data.data.id;
  });
  await test('外部会话列表', async () => {
    const r = await api('GET', '/external/sessions', { token: zhao.token });
    assert(r.data.data.some(s => s.id === sessionId), '列表含新会话');
  });
  await test('移交客户会话(离职一键移交)', async () => {
    const r = await api('POST', `/external/sessions/${sessionId}/transfer`, { token: zhao.token, body: { toUserId: sun.user.id } });
    assertEqual(r.data.code, 0);
    assertEqual(r.data.data.status, 'TRANSFERRED');
  });
  await test('临时外协账号列表', async () => {
    const r = await api('GET', '/external/temp-accounts', { token: zhao.token });
    assert(r.data.data.some(u => u.username === 'extworker' && u.externalType === 'OUTSOURCE'), '含外协账号');
  });
  await test('发送短信(统一台账)', async () => {
    const r = await api('POST', '/sms/send', { token: zhao.token, body: { receiver: '13800001111', content: '自动化测试短信' } });
    assertEqual(r.data.code, 0);
    assertEqual(r.data.data.status, 'SENT');
  });
  await test('短信敏感词拦截', async () => {
    const r = await api('POST', '/sms/send', { token: zhao.token, body: { receiver: '13800001111', content: '这是绝密短信' } });
    assert(r.status === 400, '含"绝密"应被拦截');
  });
  await test('短信台账可查', async () => {
    const r = await api('GET', '/sms', { token: zhao.token });
    assert(r.data.data.some(s => s.content === '自动化测试短信'), '台账含测试短信');
  });

  // ==================== 模块5: 融合语音通讯 ====================
  console.log('\n【模块5: 融合语音通讯】');
  let callId;
  await test('发起内线呼叫', async () => {
    const r = await api('POST', '/calls/initiate', { token: zhang.token, body: { calleeId: li.user.id, type: 'INTERNAL' } });
    assertEqual(r.data.code, 0);
    callId = r.data.data.id;
    assertEqual(r.data.data.type, 'INTERNAL');
  });
  await test('接听通话', async () => {
    const r = await api('POST', `/calls/${callId}/answer`, { token: li.token });
    assertEqual(r.data.code, 0);
    assertEqual(r.data.data.status, 'ANSWERED');
  });
  await test('挂断通话(自动计算时长)', async () => {
    const r = await api('POST', `/calls/${callId}/hangup`, { token: zhang.token });
    assertEqual(r.data.code, 0);
    assertEqual(r.data.data.status, 'ENDED');
  });
  await test('外呼非白名单号码被拒', async () => {
    const r = await api('POST', '/calls/initiate', { token: zhang.token, body: { type: 'OUTBOUND', externalPhone: '19999999999' } });
    assertEqual(r.status, 403, '非白名单应 403');
  });
  await test('外呼白名单号码成功', async () => {
    const r = await api('POST', '/calls/initiate', { token: zhao.token, body: { type: 'OUTBOUND', externalPhone: '13500000001' } });
    assertEqual(r.data.code, 0);
  });
  await test('通话记录列表', async () => {
    const r = await api('GET', '/calls', { token: zhang.token });
    assert(r.data.data.length > 0, '通话记录非空');
  });
  await test('上传通话录音(base64归档)', async () => {
    const audioB64 = 'data:audio/webm;base64,' + Buffer.from('fake-audio-data').toString('base64');
    const r = await api('POST', `/calls/${callId}/recording`, { token: zhang.token, body: { audioBase64: audioB64, duration: 5 } });
    assertEqual(r.data.code, 0);
    assert(r.data.data.recordingPath, '录音路径已生成');
  });
  await test('来电统一进线分配坐席', async () => {
    const r = await api('POST', '/calls/inbound', { token: admin.token, body: { fromPhone: '13500000001' } });
    assertEqual(r.data.code, 0);
  });

  // ==================== 模块6: 视频会议 ====================
  console.log('\n【模块6: 视频会议】');
  let meetingId, meetingNo;
  await test('预约会议', async () => {
    const r = await api('POST', '/meetings', { token: zhang.token, body: { topic: '自动化测试会议', scheduledAt: new Date(Date.now() + 3600000).toISOString(), duration: 30, inviteeIds: [li.user.id], recordingEnabled: true } });
    assertEqual(r.data.code, 0);
    meetingId = r.data.data.id;
    meetingNo = r.data.data.meetingNo;
    assert(meetingNo.length === 6, '会议号6位');
  });
  await test('会议列表', async () => {
    const r = await api('GET', '/meetings', { token: zhang.token });
    assert(r.data.data.some(m => m.id === meetingId), '列表含测试会议');
  });
  await test('按会议号查询', async () => {
    const r = await api('GET', `/meetings/no/${meetingNo}`, { token: li.token });
    assertEqual(r.data.data.topic, '自动化测试会议');
  });
  await test('加入会议', async () => {
    const r = await api('POST', `/meetings/${meetingId}/join`, { token: zhang.token });
    assertEqual(r.data.code, 0);
  });
  await test('密码会议-错误密码被拒', async () => {
    const r1 = await api('POST', '/meetings', { token: zhao.token, body: { topic: '加密会议', scheduledAt: new Date().toISOString(), password: '9999' } });
    const pwdMeetingId = r1.data.data.id;
    const r2 = await api('POST', `/meetings/${pwdMeetingId}/join`, { token: sun.token, body: { password: '0000' } });
    assertEqual(r2.status, 403);
    await api('POST', `/meetings/${pwdMeetingId}/end`, { token: zhao.token });
  });
  await test('结束会议(仅创建者)', async () => {
    const r = await api('POST', `/meetings/${meetingId}/end`, { token: zhang.token });
    assertEqual(r.data.code, 0);
    assertEqual(r.data.data.status, 'ENDED');
  });
  await test('非创建者不能结束会议', async () => {
    const r1 = await api('POST', '/meetings', { token: zhang.token, body: { topic: '权限测试', scheduledAt: new Date().toISOString() } });
    const r2 = await api('POST', `/meetings/${r1.data.data.id}/end`, { token: li.token });
    assertEqual(r2.status, 403);
  });

  // ==================== 模块7: 审计日志 ====================
  console.log('\n【模块7: 审计日志(三权分立)】');
  await test('审计员查询日志', async () => {
    const r = await api('GET', '/audit/logs?pageSize=5', { token: auditor.token });
    assertEqual(r.data.code, 0);
    assert(r.data.data.total > 0, '审计日志非空');
  });
  await test('审计统计', async () => {
    const r = await api('GET', '/audit/stats', { token: auditor.token });
    assertEqual(r.data.code, 0);
    assert(typeof r.data.data.totalCount === 'number');
  });
  await test('审计日志按动作筛选', async () => {
    const r = await api('GET', '/audit/logs?action=LOGIN', { token: auditor.token });
    assert(r.data.data.list.every(l => l.action === 'LOGIN'), '全部为LOGIN');
  });
  await test('普通员工不能访问审计日志', async () => {
    const r = await api('GET', '/audit/logs', { token: zhang.token });
    assertEqual(r.status, 403);
  });

  // ==================== 模块8: 系统管理 ====================
  console.log('\n【模块8: 系统管理(管理员)】');
  await test('管理员获取用户列表', async () => {
    const r = await api('GET', '/admin/users', { token: admin.token });
    assertEqual(r.data.code, 0);
    assert(r.data.data.length >= 7, '用户数 >= 7');
  });
  await test('系统概览统计', async () => {
    const r = await api('GET', '/admin/overview', { token: admin.token });
    assertEqual(r.data.code, 0);
    assert(r.data.data.userCount >= 7);
  });
  let newUserId;
  await test('创建新用户', async () => {
    const r = await api('POST', '/admin/users', { token: admin.token, body: { username: 'testuser_' + Date.now(), password: 'Test1234', name: '测试用户', role: 'OPERATOR' } });
    assertEqual(r.data.code, 0);
    newUserId = r.data.data.id;
  });
  await test('重置用户密码', async () => {
    const r = await api('POST', `/admin/users/${newUserId}/reset-password`, { token: admin.token, body: { password: 'NewPass123' } });
    assertEqual(r.data.code, 0);
  });
  await test('禁用用户', async () => {
    const r = await api('DELETE', `/admin/users/${newUserId}`, { token: admin.token });
    assertEqual(r.data.code, 0);
  });
  let sensitiveWordId;
  await test('添加敏感词', async () => {
    const r = await api('POST', '/admin/sensitive-words', { token: admin.token, body: { word: '自动化测试敏感词', level: 'BLOCK', category: 'OTHER' } });
    assertEqual(r.data.code, 0);
    sensitiveWordId = r.data.data.id;
  });
  await test('敏感词生效拦截', async () => {
    const r = await api('POST', '/messages', { token: zhang.token, body: { groupId: testGroupId, type: 'TEXT', content: '包含自动化测试敏感词' } });
    assert(r.status === 400, '新敏感词应拦截');
  });
  await test('删除敏感词', async () => {
    const r = await api('DELETE', `/admin/sensitive-words/${sensitiveWordId}`, { token: admin.token });
    assertEqual(r.data.code, 0);
  });
  await test('新建部门', async () => {
    const r = await api('POST', '/admin/departments', { token: admin.token, body: { name: '测试部门', sort: 99 } });
    assertEqual(r.data.code, 0);
  });
  await test('普通员工不能访问管理接口', async () => {
    const r = await api('GET', '/admin/users', { token: zhang.token });
    assertEqual(r.status, 403);
  });

  // ==================== 模块9: 数据看板 ====================
  console.log('\n【模块9: 数据看板】');
  await test('通讯数据看板-默认7天', async () => {
    const r = await api('GET', '/stats/overview', { token: admin.token });
    assertEqual(r.data.code, 0);
    assert(typeof r.data.data.callStats.total === 'number');
    assert(r.data.data.trend.length === 7, '趋势7天');
  });
  await test('数据看板-30天范围', async () => {
    const r = await api('GET', '/stats/overview?range=30', { token: admin.token });
    assertEqual(r.data.data.trend.length, 30);
  });
  await test('看板含活跃用户排行', async () => {
    const r = await api('GET', '/stats/overview', { token: admin.token });
    assert(Array.isArray(r.data.data.activeUsers), 'activeUsers 是数组');
    assert(Array.isArray(r.data.data.topCallers), 'topCallers 是数组');
  });

  // ==================== 模块10: 三权分立边界 ====================
  console.log('\n【模块10: 三权分立权限边界】');
  await test('管理员不能删除自己', async () => {
    const r = await api('DELETE', `/admin/users/${admin.user.id}`, { token: admin.token });
    assertEqual(r.status, 400);
  });
  await test('审计员不能改业务数据(admin接口)', async () => {
    const r = await api('GET', '/admin/users', { token: auditor.token });
    assertEqual(r.status, 403, '审计员不能访问admin');
  });
  await test('非创建者不能改群设置', async () => {
    const r = await api('PUT', '/groups/' + testGroupId, { token: sun.token, body: { name: '篡改' } });
    assertEqual(r.status, 403);
  });
  await test('外协账号到期时间已设', async () => {
    assert(new Date(ext.user.expireAt) > new Date(), '外协未过期');
  });

  // ==================== 报告 ====================
  console.log('\n========================================');
  const total = passCount + failCount;
  console.log(`  测试用例总数: ${total}`);
  console.log(`  \x1b[32m通过: ${passCount}\x1b[0m  \x1b[31m失败: ${failCount}\x1b[0m`);
  const passRate = total ? ((passCount / total) * 100).toFixed(1) : 0;
  console.log(`  通过率: ${passRate}%`);
  console.log('========================================');
  if (failures.length) {
    console.log('\n\x1b[31m失败用例明细:\x1b[0m');
    failures.forEach((f, i) => console.log(`  ${i + 1}. ${f.name} — ${f.error}`));
  }
  console.log('');
  process.exit(failCount > 0 ? 1 : 0);
}

main().catch(e => {
  console.error('\x1b[31m测试执行异常:\x1b[0m', e);
  process.exit(1);
});
