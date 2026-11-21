import { Router } from 'express';

import {
  CreateInstanceHandler,
  GetInstancesHandler,
  ProxyInstanceHandler,
  RemoveInstanceHandler,
} from '@/hulibot-webui-backend/src/api/Instances';

const router: Router = Router();

router.post('/GetInstances', GetInstancesHandler);
router.post('/Create', CreateInstanceHandler);
router.post('/Remove', RemoveInstanceHandler);

// 代理其他实例的接口，让一个 WebUI 能管所有账号
router.all('/Proxy/:name/*splat', ProxyInstanceHandler);

export { router as InstancesRouter };
