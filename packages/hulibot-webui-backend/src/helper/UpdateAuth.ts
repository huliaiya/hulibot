import fs from 'fs';
import path from 'path';

import { webUiPathWrapper } from '@/hulibot-webui-backend/index';

/**
 * 更新授权存储
 *
 * 私有仓库无法匿名拉取 release，需要在更新管理里填入设备授权码。
 * 授权码原样保存在 config/update-auth.json，仅本地读取。
 */

export interface UpdateAuthConfig {
  /** GitHub 访问令牌（设备授权码） */
  token?: string;
  /** 授权时间 */
  authorizedAt?: string;
  /** 授权时校验到的仓库名 */
  repo?: string;
}

const getAuthPath = (): string => path.join(webUiPathWrapper.configPath, 'update-auth.json');

export function readUpdateAuth (): UpdateAuthConfig {
  try {
    const p = getAuthPath();
    if (!fs.existsSync(p)) return {};
    const raw = JSON.parse(fs.readFileSync(p, 'utf-8')) as UpdateAuthConfig;
    return {
      token: typeof raw.token === 'string' ? raw.token : undefined,
      authorizedAt: raw.authorizedAt,
      repo: raw.repo,
    };
  } catch {
    return {};
  }
}

export function writeUpdateAuth (config: UpdateAuthConfig): void {
  const p = getAuthPath();
  const dir = path.dirname(p);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  // 授权码为敏感凭据，写盘后收紧为仅属主可读写
  fs.writeFileSync(p, JSON.stringify(config, null, 2), { encoding: 'utf-8', mode: 0o600 });
  try { fs.chmodSync(p, 0o600); } catch { /* 忽略 */ }
}

export function clearUpdateAuth (): void {
  const p = getAuthPath();
  if (fs.existsSync(p)) fs.unlinkSync(p);
}

/** 返回可直接用于请求头的 Authorization 值；未授权时返回 undefined */
export function getUpdateAuthHeader (): string | undefined {
  const { token } = readUpdateAuth();
  if (!token) return undefined;
  return `Bearer ${token}`;
}

/** 脱敏展示，避免把完整 token 回传给前端 */
export function maskToken (token?: string): string {
  if (!token) return '';
  if (token.length <= 8) return '*'.repeat(token.length);
  return token.slice(0, 4) + '*'.repeat(Math.max(4, token.length - 8)) + token.slice(-4);
}
