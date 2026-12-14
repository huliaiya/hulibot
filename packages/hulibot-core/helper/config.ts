import { ConfigBase } from '@/hulibot-core/helper/config-base';
import { HulibotCore } from '@/hulibot-core/index';
import { Type, Static, TSchema } from '@sinclair/typebox';

import { Value } from '@sinclair/typebox/value';

import path from 'node:path';
import fs from 'node:fs';
import json5 from 'json5';

export const BypassOptionsSchema = Type.Object({
  hook: Type.Boolean({ default: true }),
  window: Type.Boolean({ default: true }),
  module: Type.Boolean({ default: true }),
  process: Type.Boolean({ default: true }),
  container: Type.Boolean({ default: true }),
  js: Type.Boolean({ default: true }),
});

export const HulibotConfigSchema = Type.Object({
  fileLog: Type.Boolean({ default: false }),
  consoleLog: Type.Boolean({ default: true }),
  fileLogLevel: Type.String({ default: 'debug' }),
  consoleLogLevel: Type.String({ default: 'info' }),
  errorLog: Type.Boolean({ default: true }),
  errorLogRetentionDays: Type.Number({ default: 7, minimum: 1, maximum: 365 }),
  packetBackend: Type.String({ default: 'auto' }),
  packetServer: Type.String({ default: '' }),
  o3HookMode: Type.Number({ default: 0 }),
  autoTimeSync: Type.Boolean({ default: true }),
  // LinuxQQ 协议端开关与安装标志：由 rootfs start.sh 在启动时读取（读原始文件，
  // 不走本 schema）。qqEnabled 控制已安装协议端是否启动；qqInstalled 标记协议端
  // 是否已安装，首次进入为 false、只启动运行环境，需通过设置页安装按钮触发安装。
  qqEnabled: Type.Boolean({ default: true }),
  qqInstalled: Type.Boolean({ default: false }),
  bypass: Type.Optional(BypassOptionsSchema),
});

export type HulibotConfig = Static<typeof HulibotConfigSchema>;

/**
 * 从指定配置目录读取 hulibot.json，按 HulibotConfigSchema 校验并填充默认值
 * 用于登录前（无 HulibotCore 实例时）的早期配置读取
 */
export function loadHulibotConfig (configPath: string): HulibotConfig {
  let data: Record<string, unknown> = {};
  try {
    const configFile = path.join(configPath, 'hulibot.json');
    if (fs.existsSync(configFile)) {
      data = json5.parse(fs.readFileSync(configFile, 'utf-8'));
    }
  } catch {
    // 读取失败时使用 schema 默认值
  }
  data = Value.Parse(HulibotConfigSchema, data) as Record<string, unknown>;
  return data as HulibotConfig;
}

export class HulibotConfigLoader extends ConfigBase<HulibotConfig> {
  constructor (core: HulibotCore, configPath: string, schema: TSchema) {
    super('hulibot', core, configPath, schema);
  }
}
