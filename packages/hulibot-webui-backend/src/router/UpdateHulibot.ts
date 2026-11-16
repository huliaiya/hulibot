/**
 * @file UpdateHulibot路由
 */

import { Router } from 'express';
import { UpdateHulibotHandler, RequestDockerUpdateHandler, GetDockerUpdateStatusHandler } from '@/hulibot-webui-backend/src/api/UpdateHulibot';

const router: Router = Router();

// POST /api/UpdateHulibot/update - 更新Hulibot
router.post('/update', UpdateHulibotHandler);

// Docker 部署：请求宿主机 update.sh 执行更新
router.post('/request', RequestDockerUpdateHandler);
router.get('/status', GetDockerUpdateStatusHandler);

export { router as UpdateHulibotRouter };
