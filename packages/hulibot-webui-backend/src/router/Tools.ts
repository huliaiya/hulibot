import { Router } from 'express';

import {
  GetToolsHandler,
  InstallToolHandler,
  StartToolHandler,
  StopToolHandler,
  UninstallToolHandler,
  GetToolJobHandler,
  GetActiveToolJobHandler,
  CancelToolJobHandler,
  GetGsCoreRegisterCodeHandler,
  GetAstrBotCredentialsHandler,
  GetAstrBotLogHandler,
  GetTrssLogHandler,
  GetGsCoreLogHandler,
  InstallQqProtocolHandler,
  OpenAstrBotHandler,
} from '../api/Tools';

const router: Router = Router();

router.get('/', GetToolsHandler);
router.get('/AstrBot/credentials', GetAstrBotCredentialsHandler);
router.get('/AstrBot/log', GetAstrBotLogHandler);
router.get('/TRSS/log', GetTrssLogHandler);
router.get('/GsCore/log', GetGsCoreLogHandler);
router.post('/qq-protocol/install', InstallQqProtocolHandler);
router.get('/gsuid-core/register-code', GetGsCoreRegisterCodeHandler);
router.post('/AstrBot/open', OpenAstrBotHandler);
// 固定路径必须放在 /job/:jobId 之前，否则 "active" 会被当成 jobId。
router.get('/job/active', GetActiveToolJobHandler);
router.post('/job/:jobId/cancel', CancelToolJobHandler);
router.get('/job/:jobId', GetToolJobHandler);
router.post('/:id/install', InstallToolHandler);
router.post('/:id/start', StartToolHandler);
router.post('/:id/stop', StopToolHandler);
router.post('/:id/uninstall', UninstallToolHandler);

export { router as ToolsRouter };
