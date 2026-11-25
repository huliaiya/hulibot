import { RequestHandler } from 'express';
import { existsSync, readFileSync, readdirSync, writeFileSync, renameSync, lstatSync, realpathSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { loadConfig, OneBotConfig } from '@/hulibot-webui-backend/src/onebot/config';
import { webUiPathWrapper } from '@/hulibot-webui-backend/index';
import { WebUiDataRuntime } from '@/hulibot-webui-backend/src/helper/Data';
import { sendError, sendSuccess } from '@/hulibot-webui-backend/src/utils/response';
import { isEmpty } from '@/hulibot-webui-backend/src/utils/check';
import json5 from 'json5';

/**
 * 未登录时没有当前账号，配置仍存在磁盘上。
 * 优先 onebot11.json，其次取任意一个 onebot11_<uin>.json，都没有则返回空配置。
 */
function resolveConfigPath (uin: string): string | null {
  const uinPath = resolve(webUiPathWrapper.configPath, `./onebot11_${uin}.json`);
  if (uin && existsSync(uinPath)) return uinPath;

  const commonPath = resolve(webUiPathWrapper.configPath, './onebot11.json');
  if (existsSync(commonPath)) return commonPath;

  try {
    const found = readdirSync(webUiPathWrapper.configPath)
      .filter(f => /^onebot11_\d+\.json$/.test(f))
      .sort();
    const first = found[0];
    if (first) return resolve(webUiPathWrapper.configPath, first);
  } catch {
    // 目录不存在时忽略
  }
  return null;
}

/**
 * 原子写入。目标为软链时写到指向文件，
 * 直接 rename 到软链路径会把链接替换成普通文件，破坏多实例共用。
 */
function writeFileAtomic (configPath: string, content: string): void {
  let target = configPath;
  try {
    if (lstatSync(configPath).isSymbolicLink()) {
      target = realpathSync(configPath);
    }
  } catch {
    // 文件不存在时按普通路径处理
  }
  mkdirSync(dirname(target), { recursive: true });
  const tmp = target + '.tmp';
  writeFileSync(tmp, content, 'utf-8');
  renameSync(tmp, target);
}

// 获取OneBot11配置
export const OB11GetConfigHandler: RequestHandler = (_, res) => {
  const isLogin = WebUiDataRuntime.getQQLoginStatus();
  const uin = isLogin ? WebUiDataRuntime.getQQLoginUin() : '';
  const configFilePath = resolveConfigPath(uin);
  try {
    // 磁盘上还没有任何配置文件时返回默认配置，页面仍可正常渲染
    if (!configFilePath) {
      return sendSuccess(res, loadConfig({}) as OneBotConfig);
    }
    const configFileContent = readFileSync(configFilePath).toString();
    const data = loadConfig(json5.parse(configFileContent)) as OneBotConfig;
    return sendSuccess(res, data);
  } catch (_e) {
    return sendError(res, 'Config Get Error');
  }
};

// 写入OneBot11配置
export const OB11SetConfigHandler: RequestHandler = async (req, res) => {
  if (isEmpty(req.body.config)) {
    return sendError(res, 'config is empty');
  }

  const isLogin = WebUiDataRuntime.getQQLoginStatus();
  const uin = isLogin ? WebUiDataRuntime.getQQLoginUin() : '';

  try {
    const config = loadConfig(json5.parse(req.body.config)) as OneBotConfig;

    if (!uin) {
      // 未登录：写回共享配置。
      // 优先 onebot11.json；没有则写已有的 onebot11_<uin>.json（通常是软链）。
      const target = resolveConfigPath('') || resolve(webUiPathWrapper.configPath, './onebot11.json');
      writeFileAtomic(target, JSON.stringify(config, null, 2));
      return sendSuccess(res, null);
    }

    await WebUiDataRuntime.setOB11Config(config);
    return sendSuccess(res, null);
  } catch (e) {
    return sendError(res, 'Error: ' + e);
  }
};
