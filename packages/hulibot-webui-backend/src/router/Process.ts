import { Router } from 'express';
import { RestartAppHandler, RestartProcessHandler } from '../api/Process';

const router: Router = Router();

// POST /api/Process/Restart - 重启进程
router.post('/Restart', RestartProcessHandler);
// POST /api/Process/RestartApp - 完整重启应用（更新后加载新代码）
router.post('/RestartApp', RestartAppHandler);

export { router as ProcessRouter };
