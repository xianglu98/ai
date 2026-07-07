import { Router } from 'express';
import { prisma } from '../lib/db.js';
import { upload, buildWatermark } from '../lib/file.js';
import { writeAudit } from '../lib/audit.js';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

// 上传文件 (自动添加水印信息)
router.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ code: 400, message: '请选择文件' });
    const watermarkText = buildWatermark(req.user, req.ip);
    const asset = await prisma.fileAsset.create({
      data: {
        fileName: req.file.originalname,
        filePath: '/uploads/' + req.file.filename,
        fileSize: req.file.size,
        fileType: req.file.mimetype,
        uploaderId: req.user.id,
        watermark: true,
        watermarkText
      }
    });
    await writeAudit({ userId: req.user.id, action: 'UPLOAD_FILE', target: String(asset.id), detail: { name: req.file.originalname, size: req.file.size }, ip: req.ip });
    res.json({ code: 0, data: asset });
  } catch (e) { next(e); }
});

// 文件列表
router.get('/', async (req, res, next) => {
  try {
    const list = await prisma.fileAsset.findMany({
      where: { uploaderId: req.user.id },
      include: { approvals: true },
      orderBy: { id: 'desc' }
    });
    res.json({ code: 0, data: list });
  } catch (e) { next(e); }
});

// 下载文件 (记录审计, 返回带水印信息的元数据; 实际水印叠加可在网关层做)
router.get('/:id/download', async (req, res, next) => {
  try {
    const asset = await prisma.fileAsset.findUnique({ where: { id: Number(req.params.id) } });
    if (!asset) return res.status(404).json({ code: 404, message: '文件不存在' });
    await writeAudit({ userId: req.user.id, action: 'DOWNLOAD_FILE', target: String(asset.id), detail: { name: asset.fileName }, ip: req.ip });
    // 实际生产中应在返回流中叠加水印, 这里直接返回原文件
    const path = await import('path');
    const { fileURLToPath } = await import('url');
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    // uploads 目录在 packages/server/uploads, 而 files.js 在 packages/server/src/routes
    const abs = path.resolve(__dirname, '../../uploads', path.basename(asset.filePath));
    res.download(abs, asset.fileName);
  } catch (e) { next(e); }
});

// 申请文件外发
router.post('/:id/apply-export', async (req, res, next) => {
  try {
    const fileId = Number(req.params.id);
    const { reason } = req.body;
    const asset = await prisma.fileAsset.findUnique({ where: { id: fileId } });
    if (!asset) return res.status(404).json({ code: 404, message: '文件不存在' });
    const ap = await prisma.fileApproval.create({
      data: { fileId, applicantId: req.user.id, reason }
    });
    await writeAudit({ userId: req.user.id, action: 'APPLY_EXPORT', target: String(fileId), detail: { reason }, ip: req.ip });
    res.json({ code: 0, data: ap, message: '已提交审批, 等待管理员审核' });
  } catch (e) { next(e); }
});

export default router;
