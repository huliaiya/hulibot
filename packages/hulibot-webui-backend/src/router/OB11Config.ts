import { Router } from 'express';
import multer from 'multer';

import { OB11GetConfigHandler, OB11SetConfigHandler } from '@/hulibot-webui-backend/src/api/OB11Config';
import { BackupExportConfigHandler, BackupImportConfigHandler } from '@/hulibot-webui-backend/src/api/BackupConfig';

const router: Router = Router();

// 使用内存存储，配合流式处理；限制大小防止 zip 炸弹耗尽内存
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
    fieldSize: 1024 * 1024,
    fields: 10,
  },
});

// router:读取配置
router.post('/GetConfig', OB11GetConfigHandler);
// router:写入配置
router.post('/SetConfig', OB11SetConfigHandler);
// router:导出配置
router.get('/ExportConfig', BackupExportConfigHandler);
// router:导入配置
router.post('/ImportConfig', upload.single('configFile'), BackupImportConfigHandler);

export { router as OB11ConfigRouter };
