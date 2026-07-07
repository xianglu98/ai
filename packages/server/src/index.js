import http from 'http';
import app from './app.js';
import { initSocket } from './socket/index.js';
import { config } from './config.js';

const server = http.createServer(app);
initSocket(server);

server.listen(config.port, () => {
  console.log('========================================');
  console.log('  政企一体化内外协同通讯平台 - 后端服务');
  console.log('========================================');
  console.log(`  HTTP:    http://localhost:${config.port}`);
  console.log(`  Socket:  ws://localhost:${config.port}/socket.io`);
  console.log(`  上传目录: ${config.uploadDir}`);
  console.log('========================================');
});

server.on('error', (err) => {
  console.error('服务启动失败:', err.message);
  if (err.code === 'EADDRINUSE') {
    console.error(`端口 ${config.port} 被占用, 请修改 PORT 环境变量或释放端口`);
  }
  process.exit(1);
});

process.on('unhandledRejection', (err) => {
  console.error('未处理的 Promise 拒绝:', err);
});
