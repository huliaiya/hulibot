import { Router } from 'express';

import {
  GetToolsHandler,
  InstallToolHandler,
  StartToolHandler,
  StopToolHandler,
  GetToolJobHandler,
  GetAstrBotCredentialsHandler,
  GetAstrBotLogHandler,
  OpenAstrBotHandler,
} from '../api/Tools';

const router: Router = Router();

router.get('/', GetToolsHandler);
router.get('/AstrBot/credentials', GetAstrBotCredentialsHandler);
router.get('/AstrBot/log', GetAstrBotLogHandler);
router.post('/AstrBot/open', OpenAstrBotHandler);
router.get('/job/:jobId', GetToolJobHandler);
router.post('/:id/install', InstallToolHandler);
router.post('/:id/start', StartToolHandler);
router.post('/:id/stop', StopToolHandler);

export { router as ToolsRouter };
