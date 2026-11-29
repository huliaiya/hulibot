// SSRF 防护：阻止以服务进程发起的内网/回环/链路本地/元数据地址请求。
// 用于回显代理、镜像校验等接受外部 URL 的接口。

import dns from 'node:dns';
import net from 'node:net';

function isPrivateAddress (ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const a = parts[0]!;
  const b = parts[1]!;
  return a === 0 || a === 10 || a === 127 || a >= 224
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 198 && (b === 18 || b === 19));
}

async function resolveHost (host: string): Promise<string[]> {
  try {
    const results = await dns.promises.lookup(host, { all: true });
    return results.map((r) => r.address);
  } catch {
    return [];
  }
}

/**
 * 校验 URL 是否安全：必须 http/https；主机名不能是回环/内网/链路本地/元数据地址，
 * 且解析出的所有 IP 也都不是私有地址。不通过则抛错。
 */
export async function assertPublicUrl (raw: string): Promise<void> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('url 格式不正确');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    throw new Error('只允许 http/https 协议');
  }
  const host = String(u.hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) throw new Error('url 缺少主机名');
  if (host === 'localhost' || host.endsWith('.local') || host === '::1') {
    throw new Error('不允许内网地址');
  }
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new Error('不允许内网地址');
    return;
  }
  const addresses = await resolveHost(host);
  if (!addresses.length || addresses.some((a) => isPrivateAddress(a))) {
    throw new Error('不允许内网地址');
  }
}

export function isPrivateAddressSafe (ip: string): boolean {
  return isPrivateAddress(ip);
}