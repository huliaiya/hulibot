/**
 * @file UpdateHulibot路由
 */

import { Router } from 'express';
import { UpdateHulibotHandler, RequestDockerUpdateHandler, GetDockerUpdateStatusHandler } from '@/hulibot-webui-backend/src/api/UpdateHulibot';
import { GetUpdateAuthHandler, SetUpdateAuthHandler, ClearUpdateAuthHandler } from '@/hulibot-webui-backend/src/api/UpdateAuth';

const router: Router = Router();

// POST /api/UpdateHulibot/update - 更新Hulibot
router.post('/update', UpdateHulibotHandler);

// 私有仓库授权（设备授权码）
router.get('/auth', GetUpdateAuthHandler);
router.post('/auth', SetUpdateAuthHandler);
router.delete('/auth', ClearUpdateAuthHandler);

// Docker 部署：请求宿主机 update.sh 执行更新
router.post('/request', RequestDockerUpdateHandler);
router.get('/status', GetDockerUpdateStatusHandler);

export { router as UpdateHulibotRouter };
