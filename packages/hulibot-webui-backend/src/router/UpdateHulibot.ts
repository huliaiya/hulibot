/**
 * @file UpdateHulibot路由
 */

import { Router } from 'express';
import { UpdateHulibotHandler } from '@/hulibot-webui-backend/src/api/UpdateHulibot';

const router: Router = Router();

// POST /api/UpdateHulibot/update - 更新Hulibot
router.post('/update', UpdateHulibotHandler);

export { router as UpdateHulibotRouter };
