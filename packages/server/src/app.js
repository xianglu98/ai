import express from 'express';
import cors from 'cors';
import path from 'path';
import { config } from './config.js';
import { authRequired } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import deptRoutes from './routes/departments.js';
import userRoutes from './routes/users.js';
import contactRoutes from './routes/contacts.js';
import groupRoutes from './routes/groups.js';
import messageRoutes from './routes/messages.js';
import externalRoutes from './routes/external.js';
import smsRoutes from './routes/sms.js';
import auditRoutes from './routes/audit.js';
import adminRoutes from './routes/admin.js';
import fileRoutes from './routes/files.js';
import callRoutes from './routes/calls.js';
import meetingRoutes from './routes/meetings.js';
import statsRoutes from './routes/stats.js';

const app = express();

app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// 静态文件访问 (上传的文件)
app.use('/uploads', express.static(config.uploadDir));

// 健康检查
app.get('/api/health', (req, res) => res.json({ code: 0, data: { status: 'ok', time: new Date().toISOString() } }));

// 路由挂载
app.use('/api/auth', authRoutes);
app.use('/api/departments', authRequired, deptRoutes);
app.use('/api/users', authRequired, userRoutes);
app.use('/api/contacts', authRequired, contactRoutes);
app.use('/api/groups', authRequired, groupRoutes);
app.use('/api/messages', authRequired, messageRoutes);
app.use('/api/external', authRequired, externalRoutes);
app.use('/api/sms', authRequired, smsRoutes);
app.use('/api/audit', authRequired, auditRoutes);
app.use('/api/admin', authRequired, adminRoutes);
app.use('/api/files', authRequired, fileRoutes);
app.use('/api/calls', authRequired, callRoutes);
app.use('/api/meetings', authRequired, meetingRoutes);
app.use('/api/stats', authRequired, statsRoutes);

// 统一错误处理
app.use((err, req, res, next) => {
  console.error('[error]', err.message);
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ code: 400, message: '请求体格式错误' });
  }
  res.status(err.status || 500).json({ code: err.status || 500, message: err.message || '服务器内部错误' });
});

// 404
app.use((req, res) => res.status(404).json({ code: 404, message: '接口不存在: ' + req.path }));

export default app;
