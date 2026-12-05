import { Router } from 'express';
import {
  LogHandler,
  LogListHandler,
  LogRealTimeHandler,
  ErrorLogInfoHandler,
  ErrorLogExportHandler,
  ErrorLogClearHandler,
  CreateTerminalHandler,
  GetTerminalListHandler,
  CloseTerminalHandler,
} from '../api/Log';

const router: Router = Router();

// 日志相关路由
router.get('/GetLog', LogHandler);
router.get('/GetLogList', LogListHandler);
router.get('/GetLogRealTime', LogRealTimeHandler);
router.get('/GetErrorLogInfo', ErrorLogInfoHandler);
router.get('/ExportErrorLog', ErrorLogExportHandler);
router.post('/ClearErrorLog', ErrorLogClearHandler);

// 终端相关路由
router.get('/terminal/list', GetTerminalListHandler);
router.post('/terminal/create', CreateTerminalHandler);
router.post('/terminal/:id/close', CloseTerminalHandler);

export { router as LogRouter };
