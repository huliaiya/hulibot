import type { IncomingMessage } from 'node:http';
import * as http from 'node:http';
import * as net from 'node:net';
import type { Duplex } from 'node:stream';
import { randomBytes } from 'node:crypto';
import type { RequestHandler, Response } from 'express';

const ASTRBOT_HOST = '127.0.0.1';
const ASTRBOT_PORT = 6185;
const PREFIX = '/astrbot';
const COOKIE_NAME = 'hb_astrbot';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const sessions = new Map<string, number>();

export function createAstrbotSession (res: Response) {
  const token = randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: PREFIX,
    maxAge: SESSION_TTL_MS,
  });
  return token;
}

export function clearAstrbotSessions () {
  sessions.clear();
}

function parseCookies (header: string | undefined) {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) result[key] = decodeURIComponent(value);
  }
  return result;
}

function hasSession (req: IncomingMessage) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  if (!token) return false;
  const expires = sessions.get(token);
  if (!expires || expires < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function rewritePath (value: string) {
  return value
    .replace(/(^|[^a-zA-Z0-9_-])\/api\//g, '$1/astrbot/api/')
    .replace(/(^|[^a-zA-Z0-9_-])\/assets\//g, '$1/astrbot/assets/')
    .replace(/(^|[^a-zA-Z0-9_-])\/fonts\//g, '$1/astrbot/fonts/')
    .replace(/(^|[^a-zA-Z0-9_-])\/t2i\//g, '$1/astrbot/t2i/')
    .replace(/(^|[^a-zA-Z0-9_-])\/favicon\.ico/g, '$1/astrbot/favicon.ico')
    .replace(/(^|[^a-zA-Z0-9_-])\/logo\.png/g, '$1/astrbot/logo.png');
}

function rewriteText (body: string, contentType: string) {
  // AstrBot 前端把登录令牌存在 localStorage 的 token 键里，与 hulibot 同名。
  // 代理到独立键名，避免两个面板共用 origin 时互相覆盖登录态。
  let text = body.replace(
    /(localStorage|sessionStorage)\.(getItem|setItem|removeItem)\(\s*(['"])token\3/g,
    '$1.$2($3astrbot_token$3'
  );
  text = rewritePath(text);
  if (contentType.includes('text/css')) {
    text = text.replace(/url\(\s*(['"]?)\//g, 'url($1/astrbot/');
    text = text.replace(/\/astrbot\/astrbot\//g, '/astrbot/');
  }
  return text;
}

function isTextual (contentType: string) {
  // JSON 不参与改写：接口响应里可能包含聊天内容等用户数据，
  // 全局替换 "/api/" 会破坏原始数据。前端请求路径已在 JS 资源中改写。
  return contentType.includes('text/html') ||
    contentType.includes('javascript') ||
    contentType.includes('text/css') ||
    contentType.includes('text/plain');
}

export const handleAstrbotProxy: RequestHandler = (req, res) => {
  if (!hasSession(req)) {
    res.status(401).type('text/plain').send('AstrBot session expired');
    return;
  }
  const incoming = req.originalUrl || req.url;
  const upstreamPath = incoming.startsWith(PREFIX)
    ? incoming.slice(PREFIX.length) || '/'
    : incoming;
  const headers: http.OutgoingHttpHeaders = { ...req.headers };
  headers.host = `${ASTRBOT_HOST}:${ASTRBOT_PORT}`;
  delete headers['accept-encoding'];

  const upstream = http.request({
    host: ASTRBOT_HOST,
    port: ASTRBOT_PORT,
    method: req.method,
    path: upstreamPath,
    headers,
  }, (upstreamRes) => {
    const contentType = String(upstreamRes.headers['content-type'] || '');
    const status = upstreamRes.statusCode || 502;
    if (!isTextual(contentType)) {
      res.status(status);
      for (const [key, value] of Object.entries(upstreamRes.headers)) {
        if (value !== undefined) res.setHeader(key, value);
      }
      upstreamRes.pipe(res);
      return;
    }

    const chunks: Buffer[] = [];
    upstreamRes.on('data', (chunk: Buffer) => chunks.push(chunk));
    upstreamRes.on('end', () => {
      const original = Buffer.concat(chunks).toString('utf8');
      let text = rewriteText(original, contentType);
      if (contentType.includes('text/html')) {
        // 保证以 /astrbot/ 为基准的页面也能拿到相对资源。
        if (!/<base\s/i.test(text)) {
          text = text.replace(/<head([^>]*)>/i, '<head$1><base href="/astrbot/">');
        }
      }
      const body = Buffer.from(text, 'utf8');
      res.status(status);
      for (const [key, value] of Object.entries(upstreamRes.headers)) {
        if (value === undefined) continue;
        if (key.toLowerCase() === 'content-length') continue;
        res.setHeader(key, value);
      }
      res.setHeader('content-length', body.length);
      res.end(body);
    });
  });

  upstream.on('error', (error) => {
    if (!res.headersSent) {
      res.status(502).type('text/plain').send(`AstrBot 未运行: ${error.message}`);
    } else {
      res.end();
    }
  });
  req.pipe(upstream);
};

export function handleAstrbotUpgrade (req: IncomingMessage, socket: Duplex, head: Buffer) {
  if (!hasSession(req)) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }
  const rawUrl = req.url || '/';
  const queryIndex = rawUrl.indexOf('?');
  const pathname = queryIndex >= 0 ? rawUrl.slice(0, queryIndex) : rawUrl;
  const query = queryIndex >= 0 ? rawUrl.slice(queryIndex) : '';
  const upstreamPath = (pathname.startsWith(PREFIX) ? pathname.slice(PREFIX.length) || '/' : pathname) + query;

  const upstream = net.connect(ASTRBOT_PORT, ASTRBOT_HOST, () => {
    const headers: string[] = [];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const key = req.rawHeaders[i];
      if (!key || key.toLowerCase() === 'host') continue;
      headers.push(`${key}: ${req.rawHeaders[i + 1]}`);
    }
    headers.push(`Host: ${ASTRBOT_HOST}:${ASTRBOT_PORT}`);
    upstream.write(`${req.method} ${upstreamPath} HTTP/1.1\r\n${headers.join('\r\n')}\r\n\r\n`);
    if (head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
}
