import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import store from 'hulibot-common/src/store';
import type { WebUiCredentialJson, WebUiCredentialInnerJson } from '@/hulibot-webui-backend/src/types';

// 签名密钥持久化到工作目录，避免重启后所有已保存的凭证失效
function resolveSecretFile (): string {
  const workdir = process.env['HULIBOT_WORKDIR'] || path.join(os.homedir(), '.hulibot');
  return path.join(workdir, 'config', 'webui-secret.json');
}

function loadOrCreateSecret (): string {
  const fromEnv = process.env['HULIBOT_WEBUI_JWT_SECRET_KEY'];
  if (fromEnv) return fromEnv;
  const file = resolveSecretFile();
  try {
    if (fs.existsSync(file)) {
      const data = JSON.parse(fs.readFileSync(file, 'utf-8'));
      if (data && typeof data.secret === 'string' && data.secret.length >= 16) return data.secret;
    }
  } catch (_e) {}
  const secret = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ secret }), { mode: 0o600 });
  } catch (_e) {}
  return secret;
}

export class AuthHelper {
  private static cachedSecret: string | null = null;
  private static revokedCache: Record<string, number> | null = null;
  private static readonly MAX_CREDENTIAL_VALID_SECONDS = 30 * 24 * 3600;

  private static resolveRevokedFile (): string {
    const workdir = process.env['HULIBOT_WORKDIR'] || path.join(os.homedir(), '.hulibot');
    return path.join(workdir, 'config', 'webui-revoked.json');
  }

  private static loadRevoked (): Record<string, number> {
    if (AuthHelper.revokedCache) return AuthHelper.revokedCache;
    const result: Record<string, number> = {};
    const now = Math.floor(Date.now() / 1000);
    try {
      const raw = JSON.parse(fs.readFileSync(AuthHelper.resolveRevokedFile(), 'utf-8')) as Record<string, unknown>;
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        for (const [hmac, expireAt] of Object.entries(raw)) {
          if (typeof expireAt !== 'number' || expireAt <= now) continue;
          result[hmac] = expireAt;
          store.set(`revoked:${hmac}`, true, expireAt - now);
        }
      }
    } catch (_e) {}
    AuthHelper.revokedCache = result;
    return result;
  }

  private static persistRevoked (revoked: Record<string, number>): void {
    const file = AuthHelper.resolveRevokedFile();
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(revoked), { mode: 0o600 });
    } catch (_e) {}
  }

  public static getSecretKey (): string {
    if (!AuthHelper.cachedSecret) AuthHelper.cachedSecret = loadOrCreateSecret();
    return AuthHelper.cachedSecret;
  }

  /**
     * 签名凭证方法。
     * @param hash 待签名的凭证字符串。
     * @returns 签名后的凭证对象。
     */
  public static signCredential (hash: string): WebUiCredentialJson {
    const innerJson: WebUiCredentialInnerJson = {
      // 统一使用秒级时间戳，避免与校验逻辑出现单位不一致
      CreatedTime: Math.floor(Date.now() / 1000),
      HashEncoded: hash,
    };
    const jsonString = JSON.stringify(innerJson);
    const hmac = crypto.createHmac('sha256', AuthHelper.getSecretKey()).update(jsonString, 'utf8').digest('hex');
    return { Data: innerJson, Hmac: hmac };
  }

  /**
     * 检查凭证是否被篡改的方法。
     * @param credentialJson 凭证的JSON对象。
     * @returns 布尔值，表示凭证是否有效。
     */
  public static checkCredential (credentialJson: WebUiCredentialJson): boolean {
    try {
      const jsonString = JSON.stringify(credentialJson.Data);
      const calculatedHmac = crypto
        .createHmac('sha256', AuthHelper.getSecretKey())
        .update(jsonString, 'utf8')
        .digest('hex');
      return calculatedHmac === credentialJson.Hmac;
    } catch (_error) {
      return false;
    }
  }

  /**
     * 验证凭证在有效期内且token与原始token相同。
     * @param token 待验证的原始token。
     * @param credentialJson 已签名的凭证JSON对象。
     * @returns 布尔值，表示凭证是否有效且token匹配。
     */
  public static validateCredentialWithinOneHour (token: string, credentialJson: WebUiCredentialJson): boolean {
    // 首先检查凭证是否被篡改
    const isValid = AuthHelper.checkCredential(credentialJson);
    if (!isValid) {
      return false;
    }

    // 检查凭证是否在黑名单中
    if (AuthHelper.isCredentialRevoked(credentialJson)) {
      return false;
    }

    const currentTimeSeconds = Math.floor(Date.now() / 1000);
    const createdTimeSeconds = Math.floor(Number(credentialJson.Data.CreatedTime));
    const timeDifferenceSeconds = currentTimeSeconds - createdTimeSeconds;
    const isWithinOneHour = timeDifferenceSeconds >= 0 && timeDifferenceSeconds <= AuthHelper.MAX_CREDENTIAL_VALID_SECONDS;
    return isWithinOneHour && credentialJson.Data.HashEncoded === AuthHelper.generatePasswordHash(token);
  }

  /**
     * 注销指定的Token凭证
     * @param credentialJson 凭证JSON对象
     * @returns void
     */
  public static revokeCredential (credentialJson: WebUiCredentialJson): void {
    const jsonString = JSON.stringify(credentialJson.Data);
    const hmac = crypto.createHmac('sha256', AuthHelper.getSecretKey()).update(jsonString, 'utf8').digest('hex');

    // 黑名单有效期与凭证有效期一致，避免注销后凭证复活
    store.set(`revoked:${hmac}`, true, AuthHelper.MAX_CREDENTIAL_VALID_SECONDS);

    const now = Math.floor(Date.now() / 1000);
    const revoked = AuthHelper.loadRevoked();
    for (const [key, expireAt] of Object.entries(revoked)) {
      if (expireAt <= now) delete revoked[key];
    }
    revoked[hmac] = now + AuthHelper.MAX_CREDENTIAL_VALID_SECONDS;
    AuthHelper.persistRevoked(revoked);
  }

  /**
     * 检查凭证是否已被注销
     * @param credentialJson 凭证JSON对象
     * @returns 布尔值，表示凭证是否已被注销
     */
  public static isCredentialRevoked (credentialJson: WebUiCredentialJson): boolean {
    const jsonString = JSON.stringify(credentialJson.Data);
    const hmac = crypto.createHmac('sha256', AuthHelper.getSecretKey()).update(jsonString, 'utf8').digest('hex');

    AuthHelper.loadRevoked();
    return store.exists(`revoked:${hmac}`) > 0;
  }

  /**
     * 生成密码Hash
     * @param password 密码
     * @returns 生成的Hash值
     */
  public static generatePasswordHash (password: string): string {
    return crypto.createHash('sha256').update(password + '.hulibot').digest().toString('hex');
  }

  /**
     * 对比密码和Hash值
     * @param password 密码
     * @param hash Hash值
     * @returns 布尔值，表示密码是否匹配Hash值
     */
  public static comparePasswordHash (password: string, hash: string): boolean {
    const a = this.generatePasswordHash(password);
    const b = hash;
    // 常量时间比较，避免时序侧信道
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
  }
}
