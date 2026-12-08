import { Router } from 'express';

import {
  CreateInstanceHandler,
  GetInstancesHandler,
  ProxyInstanceHandler,
  RemoveInstanceHandler,
  SetAutoStartHandler,
  StartInstanceHandler,
  StopInstanceHandler,
} from '@/hulibot-webui-backend/src/api/Instances';

const router: Router = Router();

router.post('/GetInstances', GetInstancesHandler);
router.post('/Create', CreateInstanceHandler);
router.post('/Remove', RemoveInstanceHandler);
// 启动/停止/自动启动：前端实例页依赖这三个接口，
// 缺失时点击按钮会直接命中 Express 的 404。
router.post('/Start', StartInstanceHandler);
router.post('/Stop', StopInstanceHandler);
router.post('/SetAutoStart', SetAutoStartHandler);

// 代理其他实例的接口，让一个 WebUI 能管所有账号
router.all('/Proxy/:name/*splat', ProxyInstanceHandler);

export { router as InstancesRouter };
