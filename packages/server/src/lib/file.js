import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { config } from '../config.js';

if (!fs.existsSync(config.uploadDir)) {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, name);
  }
});

export const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB
});

// 生成水印文本: 用户名 + 时间 + IP 摘要
export function buildWatermark(user, ip) {
  const t = new Date().toISOString().slice(0, 16).replace('T', ' ');
  return `${user.name} ${t} ${ip || ''}`;
}
