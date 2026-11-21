import { RequestHandler } from 'express';
import { sendSuccess, sendError } from '@/hulibot-webui-backend/src/utils/response';
import {
  readUpdateAuth,
  writeUpdateAuth,
  clearUpdateAuth,
  maskToken,
} from '@/hulibot-webui-backend/src/helper/UpdateAuth';
import { RequestUtil } from 'hulibot-common/src/request';

const GITHUB_REPO_API = 'https://api.github.com/repos/huliaiya/hulibot';

/** 读取当前授权状态（token 脱敏） */
export const GetUpdateAuthHandler: RequestHandler = (_req, res) => {
  const auth = readUpdateAuth();
  sendSuccess(res, {
    authorized: !!auth.token,
    tokenMasked: maskToken(auth.token),
    authorizedAt: auth.authorizedAt || '',
    repo: auth.repo || 'huliaiya/hulibot',
  });
};

/**
 * 保存设备授权码，并立即校验其能否访问仓库
 * 校验通过才落盘，避免存下无效 token
 */
export const SetUpdateAuthHandler: RequestHandler = async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (!token) {
    sendError(res, '授权码不能为空');
    return;
  }

  try {
    const info = await RequestUtil.HttpGetJson<{ full_name?: string; private?: boolean; }>(
      GITHUB_REPO_API,
      'GET',
      undefined,
      {
        'User-Agent': 'Hulibot-WebUI',
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
      }
    );

    writeUpdateAuth({
      token,
      authorizedAt: new Date().toISOString(),
      repo: info.full_name || 'huliaiya/hulibot',
    });

    sendSuccess(res, {
      authorized: true,
      repo: info.full_name || 'huliaiya/hulibot',
      private: !!info.private,
    });
  } catch (e) {
    sendError(res, '授权码校验失败: ' + (e instanceof Error ? e.message : String(e)));
  }
};

/** 清除授权 */
export const ClearUpdateAuthHandler: RequestHandler = (_req, res) => {
  clearUpdateAuth();
  sendSuccess(res, { authorized: false });
};
