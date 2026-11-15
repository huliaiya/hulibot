import { Router } from 'express';

import { HulibotGetConfigHandler, HulibotSetConfigHandler, HulibotGetUinConfigHandler, HulibotSetUinConfigHandler } from '@/hulibot-webui-backend/src/api/HulibotConfig';

const router: Router = Router();

// router:获取 Hulibot 配置（hulibot.json 登录前配置）
router.get('/GetConfig', HulibotGetConfigHandler);
// router:设置 Hulibot 配置（hulibot.json 登录前配置）
router.post('/SetConfig', HulibotSetConfigHandler);
// router:获取 Hulibot per-uin 配置（hulibot_{uin}.json 登录后配置）
router.get('/GetUinConfig', HulibotGetUinConfigHandler);
// router:设置 Hulibot per-uin 配置（hulibot_{uin}.json 登录后配置）
router.post('/SetUinConfig', HulibotSetUinConfigHandler);

export { router as HulibotConfigRouter };
