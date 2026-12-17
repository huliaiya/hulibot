import type { RequestHandler } from 'express';

import { sendError, sendSuccess } from '../utils/response';
import { createAstrbotSession } from '../tools/astrbot_proxy';
import {
  cancelJob,
  getActiveJobInfo,
  getAstrBotCredentials,
  getGsCoreRegisterCode,
  getJob,
  getToolsStatus,
  installQqProtocol,
  installTool,
  loginAstrBot,
  readAstrbotLog,
  readGsCoreLog,
  readTrssLog,
  startTool,
  stopTool,
  uninstallTool,
  type ToolId,
} from '../tools/tools_manager';

const TOOL_IDS: ToolId[] = ['astrbot', 'trss-yunzai', 'gsuid-core'];

function parseToolId (value: string): ToolId | null {
  return TOOL_IDS.includes(value as ToolId) ? value as ToolId : null;
}

export const GetToolsHandler: RequestHandler = async (_, res) => {
  try {
    return sendSuccess(res, { tools: await getToolsStatus() });
  } catch (e) {
    return sendError(res, `获取工具状态失败: ${(e as Error).message}`);
  }
};

export const InstallToolHandler: RequestHandler = async (req, res) => {
  const id = parseToolId(req.params['id'] || '');
  if (!id) return sendError(res, '未知工具');
  try {
    const job = await installTool(id);
    return sendSuccess(res, { jobId: job.id, status: job.status });
  } catch (e) {
    return sendError(res, (e as Error).message);
  }
};

export const StartToolHandler: RequestHandler = async (req, res) => {
  const id = parseToolId(req.params['id'] || '');
  if (!id) return sendError(res, '未知工具');
  try {
    return sendSuccess(res, await startTool(id));
  } catch (e) {
    return sendError(res, (e as Error).message);
  }
};

export const StopToolHandler: RequestHandler = async (req, res) => {
  const id = parseToolId(req.params['id'] || '');
  if (!id) return sendError(res, '未知工具');
  try {
    return sendSuccess(res, await stopTool(id));
  } catch (e) {
    return sendError(res, (e as Error).message);
  }
};

export const UninstallToolHandler: RequestHandler = async (req, res) => {
  const id = parseToolId(req.params['id'] || '');
  if (!id) return sendError(res, '未知工具');
  try {
    return sendSuccess(res, await uninstallTool(id));
  } catch (e) {
    return sendError(res, (e as Error).message);
  }
};

export const GetToolJobHandler: RequestHandler = async (req, res) => {
  const job = getJob(req.params['jobId'] || '');
  if (!job) return sendError(res, '任务不存在或已结束');
  return sendSuccess(res, job);
};

export const GetActiveToolJobHandler: RequestHandler = async (_, res) => {
  return sendSuccess(res, { job: getActiveJobInfo() });
};

export const CancelToolJobHandler: RequestHandler = async (req, res) => {
  try {
    return sendSuccess(res, cancelJob(req.params['jobId'] || ''));
  } catch (e) {
    return sendError(res, `取消安装失败: ${(e as Error).message}`);
  }
};

export const GetGsCoreRegisterCodeHandler: RequestHandler = async (_, res) => {
  try {
    return sendSuccess(res, getGsCoreRegisterCode());
  } catch (e) {
    return sendError(res, `读取注册码失败: ${(e as Error).message}`);
  }
};

export const GetAstrBotCredentialsHandler: RequestHandler = async (_, res) => {
  const credentials = getAstrBotCredentials();
  if (!credentials) return sendError(res, '尚未安装或初始化 AstrBot');
  return sendSuccess(res, credentials);
};

export const GetAstrBotLogHandler: RequestHandler = async (req, res) => {
  const raw = Number(req.query['offset']);
  const offset = Number.isFinite(raw) ? raw : 0;
  return sendSuccess(res, readAstrbotLog(offset));
};

export const GetTrssLogHandler: RequestHandler = async (req, res) => {
  const raw = Number(req.query['offset']);
  const offset = Number.isFinite(raw) ? raw : 0;
  return sendSuccess(res, readTrssLog(offset));
};

export const GetGsCoreLogHandler: RequestHandler = async (req, res) => {
  const raw = Number(req.query['offset']);
  const offset = Number.isFinite(raw) ? raw : 0;
  return sendSuccess(res, readGsCoreLog(offset));
};

export const InstallQqProtocolHandler: RequestHandler = async (_, res) => {
  try {
    const job = await installQqProtocol();
    return sendSuccess(res, { jobId: job.id, status: job.status });
  } catch (e) {
    return sendError(res, (e as Error).message);
  }
};

export const OpenAstrBotHandler: RequestHandler = async (_, res) => {
  try {
    const result = await loginAstrBot();
    const session = createAstrbotSession(res);
    return sendSuccess(res, { ...result, session });
  } catch (e) {
    return sendError(res, (e as Error).message);
  }
};
