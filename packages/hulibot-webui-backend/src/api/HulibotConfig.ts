import { RequestHandler } from 'express';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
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
 * 获取 hulibot 配置文件路径
 */
function getHulibotConfigPath (): string {
  return resolve(webUiPathWrapper.configPath, './hulibot.json');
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
 * 写入 hulibot 配置
 */
function writeHulibotConfig (config: Record<string, unknown>): void {
  const configPath = resolve(webUiPathWrapper.configPath, './hulibot.json');
  mkdirSync(webUiPathWrapper.configPath, { recursive: true });
  writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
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
  mkdirSync(webUiPathWrapper.configPath, { recursive: true });
  writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

// 获取 per-uin Hulibot 配置
export const HulibotGetUinConfigHandler: RequestHandler = (_, res) => {
  try {
    const isLogin = WebUiDataRuntime.getQQLoginStatus();
    if (!isLogin) return sendError(res, 'Not Login');
    const uin = WebUiDataRuntime.getQQLoginUin();
    return sendSuccess(res, readUinConfig(uin));
  } catch (e) {
    return sendError(res, 'Config Get Error: ' + (e as Error).message);
  }
};

// 设置 per-uin Hulibot 配置
export const HulibotSetUinConfigHandler: RequestHandler = (req, res) => {
  try {
    const isLogin = WebUiDataRuntime.getQQLoginStatus();
    if (!isLogin) return sendError(res, 'Not Login');
    const uin = WebUiDataRuntime.getQQLoginUin();

    const newConfig = req.body;
    if (!newConfig || typeof newConfig !== 'object') {
      return sendError(res, 'config is empty or invalid');
    }
    const currentConfig = readUinConfig(uin);
    const mergedConfig = { ...currentConfig, ...newConfig };
    writeUinConfig(uin, mergedConfig);
    return sendSuccess(res, null);
  } catch (e) {
    return sendError(res, 'Config Set Error: ' + (e as Error).message);
  }
};
