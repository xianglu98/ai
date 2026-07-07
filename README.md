# 政企一体化内外协同通讯平台

> 企业级 IM + 办公通讯中台 · 私有化部署 · 全行为审计 · 三权分立 · 国产化适配

一套面向中大型集团、政务单位、制造业、金融机构的**私有化、可审计、内外隔离、IM + 电话 + 会议一体化**的企业通讯中台，替代微信、私人手机号、传统 PBX 交换机，保障信息安全，降低通讯资费，沉淀全部业务沟通数据。

本仓库为 **MVP 可运行原型**, 已实现核心三大模块: 统一通讯录、内部安全即时通讯、对外客户协同。

---

## 一、技术栈

| 层 | 技术 |
|---|---|
| 后端 | Node.js + Express + Socket.IO + Prisma + JWT |
| 前端 | React 18 + Vite + Ant Design 5 + Zustand + React Router |
| 数据库 | SQLite (本地零依赖, 生产可平滑切换 MySQL/PostgreSQL) |
| 实时通讯 | WebSocket (Socket.IO) |
| 文件存储 | 本地文件系统 (含水印元数据) |

---

## 二、快速启动

### 环境要求
- Node.js ≥ 18
- npm ≥ 9

### 一键启动
```bash
# 1. 安装依赖 (根目录执行, 自动安装前后端 workspace)
npm install

# 2. 初始化数据库 + 写入种子数据
npm run db:setup
npm run seed

# 3. 启动前后端 (并发)
npm run dev
```

启动后:
- 前端: http://localhost:5173
- 后端: http://localhost:3001
- 健康检查: http://localhost:3001/api/health

### 演示账号

| 角色 | 账号 | 密码 | 权限说明 |
|---|---|---|---|
| 系统管理员 | `admin` | `admin123` | 用户/部门/敏感词/文件审批管理, 不可审计 |
| 审计员 | `auditor` | `audit123` | 全量审计日志查询, 不可改业务数据 |
| 业务操作员 | `zhangsan` | `123456` | 通讯录/IM/对外协同 |
| 业务操作员 | `lisi` | `123456` | 同上 |
| 业务操作员 | `wangwu` | `123456` | 同上 |
| 业务操作员 | `zhaoliu` | `123456` | 同上 (销售) |
| 业务操作员 | `sunqi` | `123456` | 同上 (客服) |
| 外协人员 | `extworker` | `ext123` | 临时账号, 30 天有效期, 到期自动禁用 |

登录页提供"点击快速填充"演示账号标签。

---

## 三、功能模块

### 模块1: 统一通讯录 (基础底座)
- **组织架构同步**: 多级部门树 (集团总部 → 技术中心 → 研发部), 模拟 OA/HR 同步
- **多类型联系人**: 内部员工 / 外包临时账号 / 外部客户 / 上下游合作商, 分级隔离
- **号码白名单**: 限制员工只能联系备案号码, 禁止私加外部陌生人
- **一键发起会话**: 通讯录内直接发起 IM 会话

### 模块2: 内部安全即时通讯 (对内协同, 涉密合规)
- **单聊/群聊**: 部门群、项目群、单聊、对外会话群, 支持文字/文件/图片
- **消息归档不可删**: 服务端全量留存, 前端无删除入口, 仅可"撤回"(2分钟内, 归档仍保留)
- **全文检索**: 按关键字检索历史消息 (审计员可全量检索)
- **阅后即焚**: 标记后消息阅读后自动清除 (归档保留)
- **禁止转发**: 群级和消息级双重控制, 前端禁用转发
- **敏感词拦截**: 涉政/涉密关键词命中即拦截 (BLOCK) 或告警 (WARN)
- **消息撤回**: 发送者2分钟内可撤回, 群主/管理员随时撤回
- **已读回执**: 实时上报已读状态
- **在线状态**: WebSocket 实时上下线广播
- **大群支持**: 千人项目群, 群主可移除成员、设置禁言、清理外部人员

### 模块4: 对外客户协同 (打通内外网)
- **外部联系人管理**: 客户/合作商/供应商, 绑定负责人
- **客户会话归档**: 销售与客户的沟通全部绑定客户档案
- **离职一键移交**: 客户会话可移交给其他员工, 防止客户流失
- **临时外协账号**: 限时账号, 到期自动失效
- **短信联动**: 统一签名、统一台账, 敏感词同样拦截

### 模块3: 融合语音通讯 (IM + 固话 + 外线呼叫)
- **内线免费互通**: 全国分支机构员工间网络内线互打零话费, 替代传统 PBX 交换机 (基于 WebRTC, 浏览器真实可用)
- **外呼能力**: 平台统一外呼客户手机号/座机, 外呼前校验号码白名单
- **来电统一进线**: 对外公布一个总机号码, 来电自动分流到对应销售/客服坐席 (基于白名单匹配负责人)
- **通话全程录音**: 所有呼入呼出通话自动录音, 音频文件归档, 可按记录回放 (浏览器 MediaRecorder 录制本端+对端混合流, 通话结束自动上传服务端)
- **语音会议**: 支持多方语音会议 (会议模块支持)
- **通话记录台账**: 呼入/呼出/未接/拒接全量记录, 支持按类型/状态/时间筛选

### 模块5: 会议与远程协作 (替代第三方软件)
- **高清视频会议**: 基于 WebRTC, 浏览器真实多方视频 (mesh 模型, 适合小规模)
- **屏幕共享**: 一键共享桌面, 远程协作, 自动替换视频轨道
- **会议预约**: 设置主题/时间/参会人/密码, 自动推送邀请到受邀人 IM 与通知
- **会议权限管控**: 密码入会、禁止外部人员闯入涉密会议、录制开关
- **会议中聊天**: 参会人列表 + 实时文字沟通
- **加入会议**: 输入会议号 + 密码即可加入, 离开/结束会议自动清理连接

### 扩展: 数据看板
- **通讯统计**: 外呼量、来电量、内线通话、总通话时长、平均时长
- **消息活跃度**: 消息总量、活跃员工数、按天趋势柱状图
- **客户沟通**: 客户会话数、短信发送量
- **排行榜**: 消息活跃度 Top 10、外呼量 Top 10
- **时间范围**: 支持最近 7/14/30/90 天切换

### 安全合规 (政企刚需)
- **三权分立**: 系统管理员 (ADMIN) / 审计员 (AUDITOR) / 业务操作员 (OPERATOR) 账号隔离, 管理员不能审计, 审计员不能改业务
- **全行为审计**: 登录/登出/发消息/撤回/下载文件/发短信/敏感词命中/创建群/移除成员 等全量记录, 支持时间/动作/用户/关键字多维检索
- **私有化部署**: 全部数据本地存储, 不经过第三方云
- **文件水印**: 上传文件自动记录水印元数据 (用户名+时间+IP), 下载二次审计
- **文件外发审批**: 文件外发需管理员审批, 防泄密
- **敏感关键词**: 涉政/涉密关键词自动拦截或告警审计员

---

## 四、项目结构

```
ai/
├── package.json              # 根 workspace 配置
├── README.md
├── packages/
│   ├── server/               # 后端服务 (端口 3001)
│   │   ├── package.json
│   │   ├── .env              # 数据库/JWT 配置
│   │   ├── prisma/
│   │   │   └── schema.prisma # 数据库模型
│   │   ├── uploads/          # 文件存储
│   │   └── src/
│   │       ├── index.js      # HTTP + Socket.IO 入口
│   │       ├── app.js        # Express 应用
│   │       ├── config.js     # 配置
│   │       ├── lib/          # 工具库
│   │       │   ├── db.js         # Prisma 客户端
│   │       │   ├── jwt.js        # JWT + bcrypt
│   │       │   ├── audit.js      # 审计日志写入
│   │       │   ├── sensitive.js  # 敏感词检查
│   │       │   └── file.js       # 文件上传+水印
│   │       ├── middleware/   # 中间件
│   │       │   ├── auth.js       # JWT 认证 + RBAC
│   │       │   └── audit.js      # 请求审计
│   │       ├── routes/       # REST API
│   │       │   ├── auth.js       # 登录/登出/me
│   │       │   ├── departments.js # 部门树
│   │       │   ├── users.js      # 员工
│   │       │   ├── contacts.js   # 外部联系人+白名单
│   │       │   ├── groups.js     # 会话/群管理
│   │       │   ├── messages.js   # 消息发送/检索/撤回
│   │       │   ├── external.js   # 外部会话+临时账号
│   │       │   ├── sms.js        # 短信台账
│   │       │   ├── audit.js      # 审计日志查询
│   │       │   ├── admin.js      # 系统管理
│   │       │   └── files.js      # 文件上传/下载/审批
│   │       ├── socket/
│   │       │   └── index.js  # Socket.IO 实时通讯
│   │       └── seed.js       # 种子数据
│   └── web/                  # 前端 (端口 5173)
│       ├── package.json
│       ├── vite.config.js    # Vite + 代理 /api → 3001
│       ├── index.html
│       └── src/
│           ├── main.jsx
│           ├── App.jsx       # 路由
│           ├── api/          # axios 客户端
│           ├── socket/       # Socket.IO 客户端
│           ├── store/        # Zustand 状态
│           ├── layouts/
│           │   └── MainLayout.jsx
│           └── pages/
│               ├── Login.jsx
│               ├── Dashboard.jsx
│               ├── Contacts.jsx     # 通讯录
│               ├── Chat.jsx         # IM
│               ├── External.jsx     # 对外协同
│               ├── AuditLogs.jsx    # 审计日志
│               └── Admin.jsx        # 系统管理
```

---

## 五、核心 API 速览

### 鉴权
- `POST /api/auth/login` 登录
- `POST /api/auth/logout` 登出
- `GET /api/auth/me` 当前用户

### 通讯录
- `GET /api/departments/tree` 部门树
- `GET /api/departments/:id/users` 部门员工
- `GET /api/users?keyword=` 员工搜索
- `GET /api/contacts` 外部联系人
- `POST /api/contacts` 新建联系人 (自动加白名单)
- `GET /api/contacts/whitelist/list` 白名单
- `POST /api/contacts/whitelist` 加白名单

### 即时通讯
- `GET /api/groups` 我的会话列表
- `POST /api/groups` 创建会话/群
- `GET /api/groups/:id` 群详情
- `POST /api/groups/:id/members` 邀请成员
- `DELETE /api/groups/:id/members/:userId` 移除成员
- `GET /api/messages?groupId=&cursor=&limit=` 历史消息
- `POST /api/messages` 发送消息 (HTTP, 与 Socket 等价)
- `POST /api/messages/:id/recall` 撤回
- `GET /api/messages/search?q=` 全文检索

### 对外协同
- `GET /api/external/sessions` 外部会话
- `POST /api/external/sessions` 新建 (绑定客户档案)
- `POST /api/external/sessions/:id/transfer` 离职移交
- `GET /api/external/temp-accounts` 临时外协账号

### 短信
- `GET /api/sms` 短信台账
- `POST /api/sms/send` 发送短信 (敏感词同样拦截)

### 审计 (仅审计员)
- `GET /api/audit/logs?action=&userId=&startDate=&endDate=&keyword=&page=` 日志查询
- `GET /api/audit/stats` 审计统计

### 系统管理 (仅管理员)
- `GET /api/admin/users` 用户列表
- `POST /api/admin/users` 新建用户
- `PUT /api/admin/users/:id` 编辑
- `DELETE /api/admin/users/:id` 禁用
- `POST /api/admin/users/:id/reset-password` 重置密码
- `POST /api/admin/departments` 新建部门
- `GET /api/admin/sensitive-words` 敏感词库
- `POST /api/admin/sensitive-words` 添加敏感词
- `GET /api/admin/approvals` 文件外发审批
- `POST /api/admin/approvals/:id/review` 审批
- `GET /api/admin/overview` 概览统计

### 文件
- `POST /api/files/upload` 上传 (自动水印)
- `GET /api/files` 文件列表
- `GET /api/files/:id/download` 下载 (审计)
- `POST /api/files/:id/apply-export` 申请外发

### 通话 (模块3)
- `POST /api/calls/initiate` 发起呼叫 (内线/外呼, 外呼校验白名单)
- `POST /api/calls/:id/answer` 接听
- `POST /api/calls/:id/reject` 拒接
- `POST /api/calls/:id/hangup` 挂断 (自动计算时长)
- `POST /api/calls/:id/recording` 上传通话录音 (base64, 归档)
- `GET /api/calls` 通话记录列表 (类型/状态/时间筛选)
- `GET /api/calls/:id` 通话详情
- `POST /api/calls/inbound` 模拟来电进线 (按白名单分配坐席)

### 会议 (模块5)
- `GET /api/meetings` 会议列表
- `GET /api/meetings/:id` 会议详情
- `GET /api/meetings/no/:meetingNo` 按会议号查询 (加入用)
- `POST /api/meetings` 预约会议 (自动推送邀请)
- `POST /api/meetings/:id/join` 加入会议 (密码/外部人员校验)
- `POST /api/meetings/:id/leave` 离开会议
- `POST /api/meetings/:id/end` 结束会议 (仅创建者)
- `POST /api/meetings/:id/invite` 会议中邀请

### 数据看板
- `GET /api/stats/overview?range=7` 通讯数据看板 (通话/消息/客户/排行榜/趋势)

### Socket.IO 事件
- 客户端→服务端: `message:send`, `typing`, `message:read`, `rtc:signal`, `call:cancel`, `meeting:join`, `meeting:signal`, `meeting:leave`, `meeting:screen-share`
- 服务端→客户端: `message:new`, `message:recall`, `message:read`, `typing`, `presence:update`, `call:incoming`, `call:answered`, `call:rejected`, `call:hangup`, `call:cancel`, `rtc:signal`, `meeting:invited`, `meeting:peers`, `meeting:user-joined`, `meeting:user-left`, `meeting:signal`, `meeting:screen-share`


---

## 六、安全特性实现要点

### 消息归档不可删除
- `Message` 表为唯一真相源, 无 delete 接口
- 前端不提供删除按钮, 仅"撤回" (软删除: `recalled=true`, 内容改为"此消息已被撤回", 记录仍在)
- 撤回动作写入 `AuditLog`

### 阅后即焚
- 消息 `burnAfterRead=true` 时, 客户端读取后本地清除显示
- 服务端归档保留, 审计员可查

### 禁止转发
- 群级 `Group.noForward` 或消息级 `Message.noForward`
- 前端检测到该标志时禁用转发/复制按钮

### 敏感词拦截
- `SensitiveWord` 表, 级别 `BLOCK` (拦截) / `WARN` (放行但告警)
- 发送前 `checkSensitive(content)` 检查
- `BLOCK` 直接拒绝, 写 `SENSITIVE_BLOCK` 审计
- `WARN` 放行但写 `SENSITIVE_WARN` 审计, 审计员可查
- 内存缓存 60 秒, 添加新词后自动刷新

### 三权分立 (RBAC)
- `User.role`: `ADMIN` / `AUDITOR` / `OPERATOR` / `EXTERNAL`
- 中间件 `requireAdmin` / `requireAuditor` / `requireRole(...)` 校验
- 管理员不能访问 `/api/audit/*` (审计员专属)
- 审计员不能访问 `/api/admin/*` (管理员专属)

### 文件水印
- 上传时记录 `watermarkText` = `用户名 + 时间 + IP`
- 下载时写 `DOWNLOAD_FILE` 审计
- 外发需走 `FileApproval` 审批流程

---

## 七、演示流程建议

1. **登录管理员** (`admin/admin123`) → 系统管理 → 查看用户/部门/敏感词 → 添加一个敏感词如 "机密"
2. **登录员工** (`zhangsan/123456`) → 安全即时通讯 → 进入"政企平台项目组" → 发送包含"机密"的消息 → 看到拦截提示
3. 切换到普通消息 → 测试撤回、已读、输入中状态
4. 切到 **通讯录** → 浏览组织架构 → 搜索员工 → 发起单聊
5. 切到 **对外客户协同** → 查看客户会话 → 模拟离职移交 → 发送短信
6. **登录审计员** (`auditor/audit123`) → 审计日志 → 查看刚才所有操作 → 切换统计看板
7. **登录外协** (`extworker/ext123`) → 体验受限权限

---

## 八、扩展路径 (二期)

- 模块3 融合语音: 对接 SIP/WebRTC, 内线免费互打, 外呼统一总机
- 模块5 视频会议: WebRTC + SFU, 屏幕共享 + 远程控制
- OA/ERP 工单打通, 业务消息推送工作台
- 在线客服 (网页/小程序进线)
- 移动座机 (员工手机虚拟分机)
- 数据看板 (外呼量/活跃度/客户沟通频次)
- 国产化: 适配银河麒麟/统信UOS/龙芯, 国密 SM2/SM4 加密
- K8s 生产部署, MySQL/PostgreSQL 切换

---

## 九、常见问题

**Q: 端口被占用?**
A: 修改 `packages/server/.env` 的 `PORT` 和 `packages/web/vite.config.js` 的端口。

**Q: 数据库在哪?**
A: `packages/server/prisma/dev.db` (SQLite), 删除后重新 `db:setup + seed` 即可重置。

**Q: 怎么切换到 MySQL?**
A: 修改 `prisma/schema.prisma` 的 `provider = "mysql"`, 修改 `.env` 的 `DATABASE_URL`, 重新 `db:push`。

**Q: Socket.IO 连不上?**
A: 检查浏览器控制台, 确认 `/api/health` 可访问, token 未过期。
