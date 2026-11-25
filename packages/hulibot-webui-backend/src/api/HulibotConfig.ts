import { RequestHandler } from 'express';
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, renameSync, lstatSync, realpathSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { webUiPathWrapper } from '@/hulibot-webui-backend/index';
import { WebUiDataRuntime } from '@/hulibot-webui-backend/src/helper/Data';
import { sendError, sendSuccess } from '@/hulibot-webui-backend/src/utils/response';
import json5 from 'json5';

import { Value } from '@sinclair/typebox/value';
import { HulibotConfigSchema } from '@/hulibot-core/helper/config';

// 动态获取 Hulibot 配置默认值
function getDefaultHulibotConfig (): Record<string, unknown> {
  const data = {};
  return Value.Parse(HulibotConfigSchema, data) as Record<string, unknown>;
}

/**
 * 获取 hulibot 配置文件路径。
 * 优先 hulibot.json；没有则取任意 hulibot_<uin>.json，
 * 后者通常是软链，指向主实例的权威配置，这样所有实例读到的是同一份。
 */
function getHulibotConfigPath (): string {
  const common = resolve(webUiPathWrapper.configPath, './hulibot.json');
  if (existsSync(common)) return common;
  try {
    const found = readdirSync(webUiPathWrapper.configPath)
      .filter(f => /^hulibot_\d+\.json$/.test(f))
      .sort();
    const first = found[0];
    if (first) return resolve(webUiPathWrapper.configPath, first);
  } catch {
    // 目录不存在时忽略
  }
  return common;
}

/**
 * 读取 hulibot 配置
 */
function readHulibotConfig (): Record<string, unknown> {
  const configPath = getHulibotConfigPath();
  try {
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf-8');
      return { ...getDefaultHulibotConfig(), ...json5.parse(content) };
    }
  } catch (_e) {
    // 读取失败，使用默认值
  }
  return { ...getDefaultHulibotConfig() };
}

/**
 * 原子写入配置文件。
 * 目标本身是软链时，要写到它的指向文件上，
 * 直接 rename 到软链路径会把软链替换成普通文件，破坏多实例共用。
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
  const tmpPath = target + '.tmp';
  writeFileSync(tmpPath, content, 'utf-8');
  renameSync(tmpPath, target);
}

/**
 * 写入 hulibot 配置。
 */
function writeHulibotConfig (config: Record<string, unknown>): void {
  writeFileAtomic(getHulibotConfigPath(), JSON.stringify(config, null, 2));
}

// 获取 Hulibot 配置
export const HulibotGetConfigHandler: RequestHandler = (_, res) => {
  try {
    const config = readHulibotConfig();
    return sendSuccess(res, config);
  } catch (e) {
    return sendError(res, 'Config Get Error: ' + (e as Error).message);
  }
};

// 设置 Hulibot 配置
export const HulibotSetConfigHandler: RequestHandler = (req, res) => {
  try {
    const newConfig = req.body;
    if (!newConfig || typeof newConfig !== 'object') {
      return sendError(res, 'config is empty or invalid');
    }

    // 读取当前配置并合并
    const currentConfig = readHulibotConfig();
    const mergedConfig = { ...currentConfig, ...newConfig };

    // 验证 bypass 字段
    if (mergedConfig.bypass && typeof mergedConfig.bypass === 'object') {
      const bypass = mergedConfig.bypass as Record<string, unknown>;
      const validKeys = ['hook', 'window', 'module', 'process', 'container', 'js'];
      for (const key of validKeys) {
        if (key in bypass && typeof bypass[key] !== 'boolean') {
          return sendError(res, `bypass.${key} must be boolean`);
        }
      }
    }

    writeHulibotConfig(mergedConfig);
    return sendSuccess(res, null);
  } catch (e) {
    return sendError(res, 'Config Set Error: ' + (e as Error).message);
  }
};

// ============================================================
// Per-UIN 配置（hulibot_{uin}.json）—— 登录后配置
// ============================================================

function readUinConfig (uin: string): Record<string, unknown> {
  const uinPath = resolve(webUiPathWrapper.configPath, `./hulibot_${uin}.json`);
  const fallbackPath = resolve(webUiPathWrapper.configPath, './hulibot.json');
  const configPath = existsSync(uinPath) ? uinPath : fallbackPath;
  try {
    if (existsSync(configPath)) {
      const content = readFileSync(configPath, 'utf-8');
      return { ...getDefaultHulibotConfig(), ...json5.parse(content) };
    }
  } catch (_e) {
    // ignore
  }
  return { ...getDefaultHulibotConfig() };
}

function writeUinConfig (uin: string, config: Record<string, unknown>): void {
  const configPath = resolve(webUiPathWrapper.configPath, `./hulibot_${uin}.json`);
  writeFileAtomic(configPath, JSON.stringify(config, null, 2));
}

// 获取 per-uin Hulibot 配置
export const HulibotGetUinConfigHandler: RequestHandler = (_, res) => {
  try {
    const isLogin = WebUiDataRuntime.getQQLoginStatus();
    // 未登录时没有当前账号，回退到主配置，让页面能正常打开
    const uin = isLogin ? WebUiDataRuntime.getQQLoginUin() : '';
    return sendSuccess(res, uin ? readUinConfig(uin) : readHulibotConfig());
  } catch (e) {
    return sendError(res, 'Config Get Error: ' + (e as Error).message);
  }
};

/**
 * 未登录时把修改同时写到主配置和该实例已绑定的账号配置。
 * 否则未登录时改的设置，登录后会读到 hulibot_<uin>.json 而被覆盖。
 */
function writeAllUinConfigs (config: Record<string, unknown>): void {
  writeHulibotConfig(config);
  let uins: string[] = [];
  try {
    uins = readdirSync(webUiPathWrapper.configPath)
      .map(f => /^hulibot_(\d+)\.json$/.exec(f)?.[1])
      .filter((v): v is string => !!v);
  } catch {
    return;
  }
  for (const uin of uins) {
    writeUinConfig(uin, { ...readUinConfig(uin), ...config });
  }
}

// 设置 per-uin Hulibot 配置
export const HulibotSetUinConfigHandler: RequestHandler = (req, res) => {
  try {
    const isLogin = WebUiDataRuntime.getQQLoginStatus();
    const uin = isLogin ? WebUiDataRuntime.getQQLoginUin() : '';

    const newConfig = req.body;
    if (!newConfig || typeof newConfig !== 'object') {
      return sendError(res, 'config is empty or invalid');
    }
    if (!uin) {
      writeAllUinConfigs(newConfig);
      return sendSuccess(res, null);
    }
    const currentConfig = readUinConfig(uin);
    const mergedConfig = { ...currentConfig, ...newConfig };
    writeUinConfig(uin, mergedConfig);
    return sendSuccess(res, null);
  } catch (e) {
    return sendError(res, 'Config Set Error: ' + (e as Error).message);
  }
};
