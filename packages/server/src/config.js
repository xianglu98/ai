import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 显式加载 server 目录下的 .env
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const config = {
  port: process.env.PORT || 3001,
  jwtSecret: process.env.JWT_SECRET || 'wiscode-enterprise-comm-secret-2026',
  jwtExpiresIn: '7d',
  // 上传目录: packages/server/uploads
  uploadDir: path.resolve(__dirname, '../uploads'),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  defaultAdmin: {
    username: 'admin',
    password: 'admin123'
  }
};
