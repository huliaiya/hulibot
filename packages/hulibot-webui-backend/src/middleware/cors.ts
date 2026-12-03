import type { RequestHandler } from 'express';
import { WebUiConfig } from '@/hulibot-webui-backend/index';

// 标准化 IP 地址（移除 IPv6 前缀，但保留完整的 IPv6 地址）
function normalizeIP (ip: string): string {
  // 移除 IPv4-mapped IPv6 前缀
  if (ip.startsWith('::ffff:')) {
    const ipv4 = ip.substring(7);
    // 检查是否是有效的 IPv4
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ipv4)) {
      return ipv4;
    }
  }
  return ip;
}

// 检查是否是 IPv6 地址
function isIPv6 (ip: string): boolean {
  return ip.includes(':');
}

// 检查 IP 是否匹配规则（支持 IPv4 和 IPv6）
function matchIPRule (ip: string, rule: string): boolean {
  const cleanIP = normalizeIP(ip);
  const cleanRule = normalizeIP(rule);

  // 精确匹配
  if (cleanIP === cleanRule) return true;

  // IPv6 地址不支持通配符，只支持 CIDR
  if (isIPv6(cleanIP) || isIPv6(cleanRule)) {
    if (cleanRule.includes('/')) {
      return matchIPv6CIDR(cleanIP, cleanRule);
    }
    return false;
  }

  // IPv4 通配符匹配 (例如: 192.168.*.* 或 192.168.1.*)
  if (cleanRule.includes('*')) {
    const ruleRegex = new RegExp('^' + cleanRule.replace(/\./g, '\\.').replace(/\*/g, '\\d+') + '$');
    return ruleRegex.test(cleanIP);
  }

  // IPv4 CIDR 匹配 (例如: 192.168.1.0/24)
  if (cleanRule.includes('/')) {
    return matchIPv4CIDR(cleanIP, cleanRule);
  }

  return false;
}

// IPv4 CIDR 匹配
function matchIPv4CIDR (ip: string, cidr: string): boolean {
  const parts = cidr.split('/');
  if (parts.length !== 2) return false;

  const range = parts[0];
  const bits = parts[1];
  if (!range || !bits) return false;

  const prefixLength = parseInt(bits);
  if (isNaN(prefixLength) || prefixLength < 0 || prefixLength > 32) return false;

  const mask = prefixLength === 0 ? 0 : ~(2 ** (32 - prefixLength) - 1);

  const ipNum = ipv4ToNumber(ip);
  const rangeNum = ipv4ToNumber(range);

  if (ipNum === null || rangeNum === null) return false;

  return (ipNum & mask) === (rangeNum & mask);
}

// IPv4 转数字
function ipv4ToNumber (ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;

  const nums = parts.map(p => parseInt(p));
  if (nums.some(n => isNaN(n) || n < 0 || n > 255)) return null;

  return ((nums[0] || 0) << 24) + ((nums[1] || 0) << 16) + ((nums[2] || 0) << 8) + (nums[3] || 0);
}

// IPv6 CIDR 匹配
function matchIPv6CIDR (ip: string, cidr: string): boolean {
  const parts = cidr.split('/');
  if (parts.length !== 2) return false;

  const range = parts[0];
  const bits = parts[1];
  if (!range || !bits) return false;

  const prefixLength = parseInt(bits);
  if (isNaN(prefixLength) || prefixLength < 0 || prefixLength > 128) return false;

  try {
    const ipSegments = expandIPv6(ip);
    const rangeSegments = expandIPv6(range);

    if (!ipSegments || !rangeSegments) return false;

    // 按位比较
    let bitsToCompare = prefixLength;
    for (let i = 0; i < 8; i++) {
      if (bitsToCompare <= 0) break;

      const ipSeg = ipSegments[i] ?? 0;
      const rangeSeg = rangeSegments[i] ?? 0;

      if (bitsToCompare >= 16) {
        // 完整比较这个段
        if (ipSeg !== rangeSeg) return false;
        bitsToCompare -= 16;
      } else {
        // 部分比较这个段
        const mask = (0xFFFF << (16 - bitsToCompare)) & 0xFFFF;
        if ((ipSeg & mask) !== (rangeSeg & mask)) return false;
        break;
      }
    }

    return true;
  } catch (_error) {
    return false;
  }
}

// 展开 IPv6 地址为 8 个 16 位段
function expandIPv6 (ip: string): number[] | null {
  try {
    // 移除可能的 IPv4 映射部分
    let addr = ip;

    // 处理 IPv4-mapped IPv6 (如 ::ffff:192.168.1.1)
    const ipv4Match = addr.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
    if (ipv4Match && ipv4Match[1]) {
      const ipv4 = ipv4Match[1];
      const ipv4Parts = ipv4.split('.').map(p => parseInt(p));
      if (ipv4Parts.length === 4 && ipv4Parts.every(n => n >= 0 && n <= 255)) {
        // 转换为 IPv6 格式
        const part1 = (ipv4Parts[0] ?? 0) << 8 | (ipv4Parts[1] ?? 0);
        const part2 = (ipv4Parts[2] ?? 0) << 8 | (ipv4Parts[3] ?? 0);
        addr = `::ffff:${part1.toString(16)}:${part2.toString(16)}`;
      }
    }

    // 处理 :: 缩写
    if (addr.includes('::')) {
      const sides = addr.split('::');
      if (sides.length > 2) return null;

      const left = sides[0] ? sides[0].split(':') : [];
      const right = sides[1] ? sides[1].split(':') : [];
      const missing = 8 - left.length - right.length;

      if (missing < 0) return null;

      const segments = [
        ...left,
        ...Array(missing).fill('0'),
        ...right,
      ];

      return segments.map(s => parseInt(s || '0', 16));
    }

    // 标准格式
    const segments = addr.split(':');
    if (segments.length !== 8) return null;

    return segments.map(s => parseInt(s || '0', 16));
  } catch (_error) {
    return null;
  }
}

// 检查是否在 IP 列表中
function isIPInList (ip: string, ipList: string[]): boolean {
  return ipList.some(rule => matchIPRule(ip, rule));
}

/**
 * 根据访问控制配置判断某个客户端 IP 是否允许访问。
 * 供 HTTP 中间件与 WebSocket upgrade 等绕过 Express 的入口复用。
 */
export function isClientIpAllowed (
  clientIP: string,
  config: { accessControlMode?: string; ipWhitelist?: string[]; ipBlacklist?: string[]; }
): boolean {
  if (config.accessControlMode === 'whitelist') {
    return isIPInList(clientIP, config.ipWhitelist || []);
  }
  if (config.accessControlMode === 'blacklist') {
    return !isIPInList(clientIP, config.ipBlacklist || []);
  }
  return true;
}

// CORS 中间件，跨域用
export const cors: RequestHandler = async (req, res, next) => {
  const config = await WebUiConfig.GetWebUIConfig();

  // 根据配置决定如何获取客户端IP
  let clientIP: string;
  if (config.enableXForwardedFor) {
    // 启用 X-Forwarded-For 时，优先从该头部获取真实IP
    const forwardedFor = req.headers['x-forwarded-for'];
    if (typeof forwardedFor === 'string') {
      // X-Forwarded-For 可能包含多个IP，取第一个
      clientIP = forwardedFor.split(',')[0]?.trim() || '';
    } else if (Array.isArray(forwardedFor) && forwardedFor.length > 0) {
      clientIP = forwardedFor[0] || '';
    } else {
      // 如果没有 X-Forwarded-For，回退到 socket IP
      clientIP = req.ip || req.socket.remoteAddress || '';
    }
  } else {
    // 默认使用 socket IP
    clientIP = req.ip || req.socket.remoteAddress || '';
  }

  // 检查访问控制模式
  if (!isClientIpAllowed(clientIP, config)) {
    res.status(403).json({ error: '访问被拒绝：IP不在允许范围内' });
    return;
  }

  // 仅同源时回显 Origin 并允许携带凭证；跨源一律不回显 Origin、不置 Credentials，
  // 避免任意站点跨域读取已认证 API 响应。
  const origin = req.headers.origin;
  if (origin && typeof origin === 'string') {
    let sameOrigin = false;
    try {
      const originHost = new URL(origin).host;
      const reqHost = req.get('host') || '';
      sameOrigin = originHost === reqHost;
    } catch {
      sameOrigin = false;
    }
    if (sameOrigin) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Access-Control-Allow-Credentials', 'true');
    }
  }
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');

  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
};
