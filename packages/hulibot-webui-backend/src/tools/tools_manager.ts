import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, pbkdf2Sync, randomBytes } from 'node:crypto';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, readSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import * as net from 'node:net';
import { dirname, join } from 'node:path';

import json5 from 'json5';

export type ToolId = 'astrbot' | 'trss-yunzai' | 'gsuid-core';
export type JobTool = ToolId | 'qq-protocol';

export interface ToolStatus {
  id: ToolId;
  name: string;
  installed: boolean;
  running: boolean;
  port: number;
  version: string;
  description: string;
}

export interface ToolJob {
  id: string;
  tool: JobTool;
  action: string;
  status: 'running' | 'success' | 'failed';
  log: string;
  startedAt: number;
  finishedAt?: number;
  error?: string;
}

interface StoredState {
  astrbot?: {
    pid?: number;
    username: string;
    password: string;
    desktopSecret?: string;
    installedAt: number;
  };
  'trss-yunzai'?: {
    pid?: number;
    installedAt: number;
  };
  'gsuid-core'?: {
    pid?: number;
    installedAt: number;
  };
}

const ROOT = join(process.env['HULIBOT_WORKDIR'] || '/data', 'tools');
const ASTRBOT_DIR = join(ROOT, 'astrbot');
const TRSS_DIR = join(ROOT, 'trss-yunzai');
const GSCORE_DIR = join(ROOT, 'gsuid-core');
const NODE_DIR = join(ROOT, 'node');
const STATE_FILE = join(ROOT, 'state.json');
const ASTRBOT_PORT = 6185;
const GSCORE_PORT = 8765;
const MAX_LOG = 60000;

const jobs = new Map<string, ToolJob>();
let activeJob: ToolJob | null = null;
let activeChild: ChildProcess | null = null;
/** 被用户主动取消的任务：进程退出后统一归类为“已取消”。 */
const cancelledJobs = new Set<string>();

function ensureRoot () {
  if (!existsSync(ROOT)) {
    mkdirSync(ROOT, { recursive: true });
  }
}

const CHROMIUM_BIN = '/usr/bin/chromium';

/**
 * 让云崽在 arm64 容器里能找到系统 Chromium：
 * 1) 补齐 default_config / config 里的 chromium_path 空值；
 * 2) 启动时再通过 PUPPETEER_EXECUTABLE_PATH 兜底，兼容未生成 config 的首次启动。
 */
function ensureTrssBrowserConfig () {
  if (!existsSync(CHROMIUM_BIN)) return;
  for (const file of [
    join(TRSS_DIR, 'config', 'default_config', 'bot.yaml'),
    join(TRSS_DIR, 'config', 'config', 'bot.yaml'),
  ]) {
    try {
      if (!existsSync(file)) continue;
      const content = readFileSync(file, 'utf8');
      if (!/^chromium_path:\s*$/m.test(content)) continue;
      writeFileSync(file, content.replace(/^chromium_path:\s*$/m, `chromium_path: ${CHROMIUM_BIN}`), 'utf8');
    } catch {
      // 配置不可写时忽略，仍可通过环境变量指定浏览器路径。
    }
  }
}

function loadState (): StoredState {
  ensureRoot();
  try {
    return JSON.parse(readFileSync(STATE_FILE, 'utf8')) as StoredState;
  } catch {
    return {};
  }
}

function saveState (state: StoredState) {
  ensureRoot();
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
}

function appendLog (job: ToolJob, chunk: string) {
  job.log += chunk;
  if (job.log.length > MAX_LOG) {
    job.log = job.log.slice(job.log.length - MAX_LOG);
  }
}

function astrbotBin () {
  const home = process.env['HOME'] || '/root';
  return join(home, '.local', 'bin', 'astrbot');
}

function portOpen (port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port });
    let settled = false;
    const done = (value: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(800);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function generateDesktopSecret () {
  return randomBytes(24).toString('hex');
}

/** 读取或补全 AstrBot 桌面会话密钥（AstrBot 要求至少 32 字符）。 */
function ensureDesktopSecret (state: StoredState) {
  const current = state.astrbot?.desktopSecret;
  if (typeof current === 'string' && current.length >= 32) {
    return current;
  }
  if (!state.astrbot) {
    state.astrbot = { username: 'astrbot', password: '', installedAt: Date.now() };
  }
  state.astrbot.desktopSecret = generateDesktopSecret();
  saveState(state);
  return state.astrbot.desktopSecret;
}

function generatePassword () {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const all = upper + lower + digits;
  const pick = (chars: string) => chars.charAt(randomBytes(1).readUInt8(0) % chars.length);
  let value = pick(upper) + pick(lower) + pick(digits);
  while (value.length < 28) {
    value += pick(all);
  }
  return value;
}

async function runJob (
  tool: JobTool,
  action: string,
  script: string,
  options: { env?: Record<string, string>; after?: () => Promise<void> } = {}
) {
  if (activeJob && activeJob.status === 'running') {
    const alive = activeChild && activeChild.exitCode === null && activeChild.signalCode === null;
    if (alive) {
      throw new Error(`已有安装任务正在运行（${activeJob.tool} ${activeJob.action}），请等待完成或取消`);
    }
    // 记录还在但子进程已不存在：清理失效任务，避免永远卡在“安装中”。
    activeJob.status = 'failed';
    activeJob.error = '任务进程已失效';
    activeJob.finishedAt = Date.now();
    activeJob = null;
    activeChild = null;
  }
  ensureRoot();
  const job: ToolJob = {
    id: `${tool}-${action}-${Date.now()}`,
    tool,
    action,
    status: 'running',
    log: '',
    startedAt: Date.now(),
  };
  jobs.set(job.id, job);
  activeJob = job;

  const home = process.env['HOME'] || '/root';
  const env = {
    ...process.env,
    ...options.env,
    HOME: home,
    PATH: `${join(home, '.local', 'bin')}:${join(NODE_DIR, 'bin')}:${process.env['PATH'] || ''}`,
    DEBIAN_FRONTEND: 'noninteractive',
    PUPPETEER_SKIP_DOWNLOAD: '1',
  };

  const child = spawn('bash', ['-lc', script], {
    cwd: ROOT,
    env,
    // 独立进程组：取消安装时可以把 curl/apt 等子进程一并终止。
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  activeChild = child;
  const onData = (data: Buffer) => appendLog(job, data.toString());
  child.stdout?.on('data', onData);
  child.stderr?.on('data', onData);

  // 安装可能持续数分钟，立即把 job 返回给调用方，由前端轮询日志与状态。
  (async () => {
    try {
      const code: number = await new Promise((resolve, reject) => {
        child.once('error', reject);
        child.once('close', (value) => resolve(value ?? 1));
      });
      if (cancelledJobs.has(job.id)) {
        throw new Error('已取消');
      }
      if (code !== 0) {
        throw new Error(`命令退出码 ${code}`);
      }
      if (options.after) {
        await options.after();
      }
      job.status = 'success';
      job.finishedAt = Date.now();
      appendLog(job, `\n[tools] ${job.action} 完成\n`);
    } catch (e) {
      job.status = 'failed';
      job.error = (e as Error).message;
      job.finishedAt = Date.now();
      appendLog(job, `\n[tools] 失败：${job.error}\n`);
    } finally {
      cancelledJobs.delete(job.id);
      if (activeChild === child) activeChild = null;
      if (activeJob === job) activeJob = null;
    }
  })().catch((e: unknown) => {
    job.status = 'failed';
    job.error = (e as Error).message;
    job.finishedAt = Date.now();
    appendLog(job, `\n[tools] 失败：${job.error}\n`);
    cancelledJobs.delete(job.id);
    if (activeChild === child) activeChild = null;
    if (activeJob === job) activeJob = null;
  });

  return job;
}

/** 当前正在运行的安装任务（供前端在“已有任务运行”时附着显示日志）。 */
export function getActiveJobInfo () {
  if (!activeJob) return null;
  return {
    id: activeJob.id,
    tool: activeJob.tool,
    action: activeJob.action,
    status: activeJob.status,
    log: activeJob.log,
    startedAt: activeJob.startedAt,
  };
}

/** 取消安装任务：终止整个进程组，子进程退出后任务状态置为 failed(已取消)。 */
export function cancelJob (jobId: string) {
  const job = jobs.get(jobId);
  if (!job) {
    return { cancelled: false, message: '任务不存在或已结束' };
  }
  if (job.status !== 'running') {
    return { cancelled: false, message: '任务已结束' };
  }
  cancelledJobs.add(jobId);
  const child = activeJob === job ? activeChild : null;
  if (child && child.pid) {
    const pid = child.pid;
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      try {
        child.kill('SIGTERM');
      } catch {
        // 进程已经退出
      }
    }
    const force = setTimeout(() => {
      if (activeJob === job && job.status === 'running') {
        try {
          process.kill(-pid, 'SIGKILL');
        } catch {
          try {
            child.kill('SIGKILL');
          } catch {
            // 进程已经退出
          }
        }
      }
    }, 4000);
    force.unref?.();
    appendLog(job, '\n[tools] 收到取消请求，正在终止安装进程…\n');
    return { cancelled: true, message: '已请求取消安装' };
  }
  job.status = 'failed';
  job.error = '任务进程已失效';
  job.finishedAt = Date.now();
  if (activeJob === job) {
    activeJob = null;
    activeChild = null;
  }
  return { cancelled: true, message: '已终止失效的安装任务' };
}

interface AstrbotDashboardConfig {
  username?: string;
  host?: string;
  port?: number;
  enable?: boolean;
  password?: string;
  pbkdf2_password?: string;
  password_storage_upgraded?: boolean;
  password_change_required?: boolean;
  onboarding_pending?: boolean;
}

interface AstrbotConfigFile {
  dashboard?: AstrbotDashboardConfig;
  [key: string]: unknown;
}

function patchAstrbotConfig (username: string, password?: string) {
  const configPath = join(ASTRBOT_DIR, 'data', 'cmd_config.json');
  if (!existsSync(configPath)) {
    throw new Error('AstrBot 初始化后未生成 data/cmd_config.json');
  }
  // AstrBot 用 utf-8-sig 写文件，内容带 BOM；JSON.parse 会因 BOM 报错。
  // 同时兼容可能出现的注释/尾逗号，统一转成标准 JSON 后再写回。
  const raw = readFileSync(configPath, 'utf8').replace(/^\uFEFF/, '');
  let config: AstrbotConfigFile;
  try {
    config = JSON.parse(raw) as AstrbotConfigFile;
  } catch {
    config = json5.parse(raw) as AstrbotConfigFile;
  }
  const dashboard: AstrbotDashboardConfig =
    config.dashboard && typeof config.dashboard === 'object'
      ? config.dashboard
      : {};
  dashboard.username = username;
  if (password) {
    // 用 AstrBot 4.30 的 PBKDF2 格式持久化密码，保证安装后自动登录一定匹配；
    // 旧字段 md5 同步写入，兼容仍读取 password 的版本。
    const salt = randomBytes(16).toString('hex');
    const digest = pbkdf2Sync(password, Buffer.from(salt, 'hex'), 600000, 32, 'sha256')
      .toString('hex');
    dashboard.pbkdf2_password = `pbkdf2_sha256$600000$${salt}$${digest}`;
    dashboard.password = createHash('md5').update(password).digest('hex');
    dashboard.password_storage_upgraded = true;
  }
  dashboard.host = '127.0.0.1';
  dashboard.port = ASTRBOT_PORT;
  dashboard.enable = true;
  // 初始化时用固定密码生成哈希后，关闭“必须改密”拦截，确保自动登录可用。
  dashboard.password_change_required = false;
  dashboard.onboarding_pending = false;
  config.dashboard = dashboard;
  writeFileSync(configPath, JSON.stringify(config, null, 2), { mode: 0o600 });
}

export function getAstrBotCredentials () {
  const state = loadState();
  return state.astrbot
    ? { username: state.astrbot.username, password: state.astrbot.password }
    : null;
}

export interface AstrbotLogChunk {
  text: string;
  next: number;
  size: number;
  path: string;
}

// 回退末尾不完整的 UTF-8 多字节序列，避免按字节增量切割把汉字切成乱码。
function trimIncompleteUtf8 (buf: Buffer): number {
  const len = buf.length;
  if (len === 0) return 0;
  let i = len - 1;
  let continuation = 0;
  while (i >= 0 && continuation < 3 && (buf[i]! & 0xc0) === 0x80) {
    i--;
    continuation++;
  }
  if (i < 0) return len;
  const lead = buf[i]!;
  let need = 0;
  if ((lead & 0x80) === 0) need = 1;
  else if ((lead & 0xe0) === 0xc0) need = 2;
  else if ((lead & 0xf0) === 0xe0) need = 3;
  else if ((lead & 0xf8) === 0xf0) need = 4;
  else return len;
  return len - i < need ? i : len;
}

function readLogChunk (logPath: string, offset: number, maxBytes: number): AstrbotLogChunk {
  try {
    const size = statSync(logPath).size;
    let start = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
    if (start > size) start = 0;
    const length = Math.min(maxBytes, size - start);
    if (length <= 0) return { text: '', next: size, size, path: logPath };
    const fd = openSync(logPath, 'r');
    try {
      const buffer = Buffer.alloc(length);
      const read = readSync(fd, buffer, 0, length, start);
      const raw = buffer.subarray(0, read);
      const valid = trimIncompleteUtf8(raw);
      return {
        text: raw.subarray(0, valid).toString('utf8'),
        next: start + valid,
        size,
        path: logPath,
      };
    } finally {
      closeSync(fd);
    }
  } catch {
    return { text: '', next: 0, size: 0, path: logPath };
  }
}

// 读取 AstrBot 运行日志增量，供 App 终端窗口轮询展示。
// offset 为上次读取到的字节位置；文件被截断或轮转时自动回到开头。
export function readAstrbotLog (offset: number, maxBytes = 32000): AstrbotLogChunk {
  return readLogChunk(join(ASTRBOT_DIR, 'logs', 'astrbot.log'), offset, maxBytes);
}

// 读取 TRSS-Yunzai 运行日志增量，供 App 终端"云崽"标签轮询展示。
// 日志尚未生成（未安装或未启动）时返回空 chunk，不抛错。
export function readTrssLog (offset: number, maxBytes = 32000): AstrbotLogChunk {
  return readLogChunk(join(TRSS_DIR, 'logs', 'trss.log'), offset, maxBytes);
}

// 读取早柚核心运行日志增量（启动时 stdout/stderr 重定向到该文件）。
export function readGsCoreLog (offset: number, maxBytes = 32000): AstrbotLogChunk {
  return readLogChunk(join(GSCORE_DIR, 'data', 'logs', 'service.log'), offset, maxBytes);
}

interface AstrbotLoginPayload {
  status?: string;
  message?: string;
  data?: { token?: string; username?: string };
}

async function postAstrbotLogin (
  path: string,
  body: string
): Promise<{ status: number; text: string }> {
  const response = await fetch(`http://127.0.0.1:${ASTRBOT_PORT}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    signal: AbortSignal.timeout(15000),
  });
  return { status: response.status, text: await response.text() };
}

function parseAstrbotLogin (status: number, text: string): AstrbotLoginPayload {
  try {
    return JSON.parse(text) as AstrbotLoginPayload;
  } catch {
    const snippet = text.replace(/\s+/g, ' ').slice(0, 160);
    throw new Error(`AstrBot 登录接口返回非 JSON (HTTP ${status})${snippet ? `: ${snippet}` : ''}`);
  }
}

class AstrbotAuthError extends Error {
  constructor (message: string) {
    super(message);
    this.name = 'AstrbotAuthError';
  }
}

// AstrBot 4.30 使用 /api/v1/auth/login，旧版本只有 /api/auth/login。
// 冷启动时 AstrBot 可能还没完全就绪，因此对超时/5xx 再重试一轮。
async function attemptAstrbotLogin (
  credentials: { username: string; password: string }
): Promise<{ token: string; username: string; password: string }> {
  const body = JSON.stringify({
    username: credentials.username,
    password: credentials.password,
    trust_device_flag: true,
  });
  let lastError: Error | null = null;
  for (let round = 0; round < 2; round += 1) {
    if (round > 0) {
      await new Promise(resolve => setTimeout(resolve, 1200));
    }
    for (const path of ['/api/v1/auth/login', '/api/auth/login']) {
      try {
        const { status, text } = await postAstrbotLogin(path, body);
        if (status === 404 || status === 405) {
          lastError = new Error(`AstrBot 登录接口不可用 (HTTP ${status})`);
          continue;
        }
        const payload = parseAstrbotLogin(status, text);
        if (status >= 500) {
          lastError = new Error(payload.message || `AstrBot 登录失败 (HTTP ${status})`);
          break;
        }
        if (status === 429) {
          throw new Error('AstrBot 登录尝试过于频繁，请稍后重试');
        }
        if (status === 400 || status === 401) {
          throw new AstrbotAuthError(
            payload.message || `AstrBot 登录鉴权失败 (HTTP ${status})`
          );
        }
        const token = payload.data?.token;
        if (!token || payload.status === 'error') {
          throw new AstrbotAuthError(
            payload.message || `AstrBot 登录失败 (HTTP ${status})`
          );
        }
        return {
          token,
          username: payload.data?.username || credentials.username,
          password: credentials.password,
        };
      } catch (e) {
        if (e instanceof AstrbotAuthError) {
          throw e;
        }
        const message = (e as Error).message;
        if ((e as Error).name === 'TimeoutError' || (e as Error).name === 'AbortError') {
          lastError = new Error('AstrBot 登录超时，可能仍在启动中');
          break;
        }
        lastError = e as Error;
        if (!/非 JSON|HTTP 5\d\d|超时/.test(message)) {
          throw e;
        }
      }
    }
  }
  throw lastError || new Error('AstrBot 登录失败');
}

// AstrBot 内置桌面会话鉴权：本机（loopback）持密钥即可换取 JWT，无需密码。
// 返回 null 表示当前进程没有启用桌面模式或密钥不匹配，调用方回退到密码登录。
async function attemptAstrbotDesktopSession (
  credentials: { username: string; password: string }
): Promise<{ token: string; username: string; password: string } | null> {
  const secret = loadState().astrbot?.desktopSecret;
  if (!secret) {
    return null;
  }
  try {
    const response = await fetch(`http://127.0.0.1:${ASTRBOT_PORT}/api/v1/auth/desktop-session`, {
      method: 'POST',
      headers: { 'X-AstrBot-Desktop-Session': secret },
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404 || response.status === 401) {
      return null;
    }
    const text = await response.text();
    if (!response.ok) {
      return null;
    }
    const payload = JSON.parse(text) as AstrbotLoginPayload;
    const token = payload.data?.token;
    if (!token) {
      return null;
    }
    return {
      token,
      username: payload.data?.username || credentials.username,
      password: credentials.password,
    };
  } catch {
    return null;
  }
}

async function waitAstrbotPort (open: boolean, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if ((await portOpen(ASTRBOT_PORT)) === open) {
      return true;
    }
    await new Promise(resolve => setTimeout(resolve, 400));
  }
  return false;
}

// 旧版本安装时 AstrBot 可能生成了随机密码，导致状态里的密码与配置不一致。
// 这里按状态密码重写哈希并重启一次 AstrBot，让自动登录自愈。
async function repairAstrbotCredentials (
  credentials: { username: string; password: string }
): Promise<void> {
  if (!credentials.password) {
    throw new Error('AstrBot 密码缺失，请重新安装 AstrBot');
  }
  await stopTool('astrbot');
  await waitAstrbotPort(false, 10000);
  patchAstrbotConfig(credentials.username, credentials.password);
  await startTool('astrbot');
  if (!await waitAstrbotPort(true, 45000)) {
    throw new Error('AstrBot 重启超时，请稍后重试');
  }
  await new Promise(resolve => setTimeout(resolve, 1500));
}

export async function loginAstrBot (): Promise<{ token: string; username: string; password: string }> {
  const credentials = getAstrBotCredentials();
  if (!credentials) {
    throw new Error('尚未安装或初始化 AstrBot');
  }
  const desktop = await attemptAstrbotDesktopSession(credentials);
  if (desktop) {
    return desktop;
  }
  try {
    return await attemptAstrbotLogin(credentials);
  } catch (e) {
    if (!(e instanceof AstrbotAuthError)) {
      throw e;
    }
    console.warn(`[astrbot] 自动登录鉴权失败，重置面板密码并重启: ${(e as Error).message}`);
    await repairAstrbotCredentials(credentials);
    return await attemptAstrbotLogin(credentials);
  }
}

function gsCoreInstalled () {
  return existsSync(join(GSCORE_DIR, 'pyproject.toml')) &&
    (existsSync(join(GSCORE_DIR, '.venv', 'bin', 'python')) ||
      existsSync(join(GSCORE_DIR, '.venv', 'bin', 'python3')));
}

const TOOL_NAMES: Record<ToolId, string> = {
  astrbot: 'AstrBot',
  'trss-yunzai': 'TRSS-Yunzai',
  'gsuid-core': '早柚核心',
};

function sleep (ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function pidAlive (pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** 在当前进程可见的 /proc 中查找工作目录位于指定工具目录下的进程。 */
function findProcessIdsUnder (dirs: string[], extraMatch?: (cmdline: string) => boolean): number[] {
  const result: number[] = [];
  let entries: string[] = [];
  try {
    entries = readdirSync('/proc');
  } catch {
    return result;
  }
  const self = process.pid;
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    const pid = Number(entry);
    if (pid === self) continue;
    let matched = false;
    try {
      const cwd = readlinkSync(`/proc/${pid}/cwd`);
      for (const dir of dirs) {
        if (cwd === dir || cwd.startsWith(dir + '/')) {
          matched = true;
          break;
        }
      }
    } catch {
      // 进程可能已经退出，继续尝试 cmdline 匹配。
    }
    if (!matched && extraMatch) {
      try {
        const cmdline = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
        matched = extraMatch(cmdline);
      } catch {
        // 忽略权限或已退出进程。
      }
    }
    if (matched) result.push(pid);
  }
  return result;
}

async function terminatePids (pids: number[]) {
  if (pids.length === 0) return;
  for (const pid of pids) {
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        // 进程已经退出。
      }
    }
  }
  const deadline = Date.now() + 1500;
  while (Date.now() < deadline) {
    if (!pids.some(pidAlive)) return;
    await sleep(100);
  }
  for (const pid of pids) {
    if (!pidAlive(pid)) continue;
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // 进程已经退出。
      }
    }
  }
  await sleep(120);
}

async function stopToolProcesses (id: ToolId, dirs: string[], extraMatch?: (cmdline: string) => boolean) {
  const state = loadState();
  const pids = new Set<number>();
  const stored = state[id]?.pid;
  if (typeof stored === 'number' && stored > 0) {
    pids.add(stored);
  }
  for (const pid of findProcessIdsUnder(dirs, extraMatch)) {
    pids.add(pid);
  }
  if (state[id]?.pid !== undefined) {
    state[id]!.pid = undefined;
    saveState(state);
  }
  await terminatePids([...pids]);
  return pids.size;
}

/**
 * 早柚核心在 Android/proot 下的两个兼容性修正：
 * 1. 目录检查与创建之间若发生并发或异常，旧的 mkdir(parents=True) 会抛 FileExistsError；
 * 2. 部分 proot/Android 环境无法创建 POSIX 信号量，模块级 ProcessPoolExecutor 会直接
 *    让整个核心在导入阶段崩溃。这里改为失败时回退到线程池。
 */
function ensureGsCoreCompatibility () {
  const dataStoreFile = join(GSCORE_DIR, 'gsuid_core', 'data_store.py');
  try {
    if (existsSync(dataStoreFile)) {
      const source = readFileSync(dataStoreFile, 'utf8');
      const patched = source.replace(
        'if not path.exists():\n        path.mkdir(parents=True)',
        'if not path.exists():\n        path.mkdir(parents=True, exist_ok=True)'
      );
      if (patched !== source) {
        writeFileSync(dataStoreFile, patched, 'utf8');
      }
    }
  } catch {
    // 源码不可写时忽略，继续尝试启动。
  }

  const poolFile = join(GSCORE_DIR, 'gsuid_core', 'pool.py');
  try {
    if (!existsSync(poolFile)) return;
    let source = readFileSync(poolFile, 'utf8');
    const canonical = [
      '_executor = ThreadPoolExecutor(max_workers=10)',
      'try:',
      '    _process_executor = ProcessPoolExecutor(initializer=_process_pool_initializer)',
      'except Exception:',
      '    # hulibot: Android/proot 下 /dev/shm 不可用时回退到线程池，避免启动崩溃',
      '    _process_executor = None',
      '',
      '',
    ].join('\n');
    // 整段替换为固定实现：重复执行补丁不会破坏缩进，也能修复旧版重复补丁写坏的 pool.py。
    const section = /_executor = ThreadPoolExecutor\(max_workers=10\)[\s\S]*?(?=\ndef shutdown_pools\(\) -> None:)/;
    if (section.test(source)) {
      source = source.replace(section, canonical);
    }
    source = source.replace(
      /return await loop\.run_in_executor\(\n\s*_process_executor(?: or _executor)?,/,
      'return await loop.run_in_executor(\n            _process_executor or _executor,'
    );
    writeFileSync(poolFile, source, 'utf8');
  } catch {
    // 源码不可写时忽略，继续尝试启动。
  }
}

export async function getToolsStatus (): Promise<ToolStatus[]> {
  const state = loadState();
  const astrbotInstalled = existsSync(join(ASTRBOT_DIR, 'data', 'cmd_config.json')) && existsSync(astrbotBin());
  const trssInstalled = existsSync(join(TRSS_DIR, 'package.json')) && existsSync(join(NODE_DIR, 'bin', 'node'));
  const [astrbotRunning, trssRunning, gsuidRunning] = await Promise.all([
    portOpen(ASTRBOT_PORT),
    portOpen(2536),
    portOpen(GSCORE_PORT),
  ]);
  return [
    {
      id: 'astrbot',
      name: 'AstrBot',
      installed: astrbotInstalled,
      running: astrbotRunning,
      port: ASTRBOT_PORT,
      version: state.astrbot ? '已初始化' : '',
      description: '大模型聊天机器人控制台，可直接在 WebUI 内打开并自动登录',
    },
    {
      id: 'trss-yunzai',
      name: 'TRSS-Yunzai',
      installed: trssInstalled,
      running: trssRunning,
      port: 2536,
      version: state['trss-yunzai'] ? '已安装' : '',
      description: 'Yunzai 机器人框架，内置便携 Node.js，安装依赖后即可启动',
    },
    {
      id: 'gsuid-core',
      name: '早柚核心',
      installed: gsCoreInstalled(),
      running: gsuidRunning,
      port: GSCORE_PORT,
      version: state['gsuid-core'] ? '已安装' : '',
      description: '早柚核心（GsCore）跨平台机器人服务框架，内置 Web 控制台与插件生态',
    },
  ];
}

export async function installTool (id: ToolId) {
  if (id === 'astrbot') {
    const password = generatePassword();
    const username = 'astrbot';
    // 避免密码出现在命令行参数里，通过环境变量传给 astrbot init。
    return runJob(id, 'install', [
      'set -e',
      `mkdir -p "${ASTRBOT_DIR}"`,
      'export PATH="$HOME/.local/bin:$PATH"',
      // 官方脚本的大陆 uv 镜像（USTC LatestRelease）会 403，GitHub 直连易超时；
      // 先通过 GitHub 加速镜像装好 uv，官方脚本检测到 uv 后就会跳过下载。
      'if ! command -v uv >/dev/null 2>&1; then',
      '  echo "[tools] 安装 uv（GitHub 加速镜像）..."',
      '  mkdir -p "$HOME/.local/bin" /tmp/hulibot-uv',
      '  for mirror in https://gh-proxy.com https://ghfast.top; do',
      '    echo "[tools] 尝试 uv 镜像: $mirror"',
      '    if curl -fL --connect-timeout 15 --max-time 180 "$mirror/https://github.com/astral-sh/uv/releases/latest/download/uv-aarch64-unknown-linux-musl.tar.gz" -o /tmp/hulibot-uv.tar.gz; then',
      '      if curl -fsSL --connect-timeout 15 --max-time 60 "$mirror/https://github.com/astral-sh/uv/releases/latest/download/uv-aarch64-unknown-linux-musl.tar.gz.sha256" -o /tmp/hulibot-uv.sha256; then',
      '        expected=$(cut -d" " -f1 /tmp/hulibot-uv.sha256)',
      '        actual=$(sha256sum /tmp/hulibot-uv.tar.gz | cut -d" " -f1)',
      '        if [ "$expected" != "$actual" ]; then echo "[tools] uv 校验失败"; continue; fi',
      '      fi',
      '      if tar -xzf /tmp/hulibot-uv.tar.gz -C /tmp/hulibot-uv --strip-components=1; then',
      '        cp /tmp/hulibot-uv/uv /tmp/hulibot-uv/uvx "$HOME/.local/bin/" && chmod +x "$HOME/.local/bin/uv" "$HOME/.local/bin/uvx" && break',
      '      fi',
      '    fi',
      '  done',
      'fi',
      'if ! command -v uv >/dev/null 2>&1; then',
      '  echo "[tools] uv 安装失败，无法继续" >&2',
      '  exit 1',
      'fi',
      'uv --version',
      'if [ ! -x "$HOME/.local/bin/astrbot" ]; then',
      '  echo "[tools] 下载并运行 AstrBot 官方安装脚本..."',
      '  curl -fsSL --retry 3 --retry-delay 2 https://docs.astrbot.app/install.sh -o /tmp/astrbot-install.sh',
      '  bash /tmp/astrbot-install.sh --non-interactive --language zh-CN --download-source china',
      'fi',
      'test -x "$HOME/.local/bin/astrbot"',
      `cd "${ASTRBOT_DIR}"`,
      'echo "[tools] 初始化 AstrBot 数据目录..."',
      '"$HOME/.local/bin/astrbot" init -y',
    ].join('\n'), {
      env: {
        ASTRBOT_DASHBOARD_INITIAL_PASSWORD: password,
        // 重装或上次中途失败时，强制把面板密码重置为本次生成的密码，避免状态与配置不一致。
        ASTRBOT_RESET_DASHBOARD_PASSWORD: '1',
      },
      after: async () => {
        patchAstrbotConfig(username, password);
        const state = loadState();
        state.astrbot = {
          username,
          password,
          desktopSecret: generateDesktopSecret(),
          installedAt: Date.now(),
        };
        saveState(state);
      },
    });
  }

  if (id === 'trss-yunzai') {
    return runJob(id, 'install', [
      'set -e',
      `mkdir -p "${NODE_DIR}" "${TRSS_DIR}"`,
      `if [ ! -x "${NODE_DIR}/bin/node" ]; then`,
      '  echo "[tools] 下载便携 Node.js (linux-arm64)..."',
      '  for mirror in https://registry.npmmirror.com/-/binary/node https://nodejs.org/dist; do',
      '    echo "[tools] 尝试 Node 镜像: $mirror"',
      '    if curl -fL --retry 2 --connect-timeout 15 --max-time 300 "$mirror/v23.11.1/node-v23.11.1-linux-arm64.tar.xz" -o /tmp/node.tar.xz; then',
      `      if tar -xJf /tmp/node.tar.xz -C "${NODE_DIR}" --strip-components=1; then break; fi`,
      '    fi',
      '  done',
      'fi',
      `if [ ! -x "${NODE_DIR}/bin/node" ]; then echo "[tools] Node.js 下载失败" >&2; exit 1; fi`,
      `export PATH="${NODE_DIR}/bin:$PATH"`,
      'node --version',
      `if [ ! -f "${TRSS_DIR}/package.json" ]; then`,
      '  echo "[tools] 下载 TRSS-Yunzai 源码..."',
      '  for url in https://git.trss.me/TimeRainStarSky/Yunzai/archive/main.tar.gz https://codeload.github.com/TimeRainStarSky/Yunzai/tar.gz/refs/heads/main https://gitee.com/TimeRainStarSky/Yunzai/repository/archive/main.tar.gz; do',
      '    echo "[tools] 尝试源码镜像: $url"',
      '    if curl -fL --retry 2 --connect-timeout 15 --max-time 240 "$url" -o /tmp/yunzai.tar.gz; then',
      `      if tar -xzf /tmp/yunzai.tar.gz -C "${TRSS_DIR}" --strip-components=1; then break; fi`,
      '    fi',
      '  done',
      'fi',
      `if [ ! -f "${TRSS_DIR}/package.json" ]; then echo "[tools] 云崽源码下载失败" >&2; exit 1; fi`,
      `cd "${TRSS_DIR}"`,
      'echo "[tools] 安装 pnpm..."',
      'npm i -g pnpm --registry=https://registry.npmmirror.com',
      'echo "dangerously-allow-all-builds=true" > .npmrc',
      'echo "[tools] 安装 Yunzai 依赖（跳过 Chromium 下载）..."',
      'PUPPETEER_SKIP_DOWNLOAD=1 pnpm i --registry=https://registry.npmmirror.com',
    ].join('\n'), {
      after: async () => {
        const state = loadState();
        state['trss-yunzai'] = { installedAt: Date.now() };
        saveState(state);
      },
    });
  }

  if (id === 'gsuid-core') {
    return runJob(id, 'install', [
      'set -e',
      `mkdir -p "${GSCORE_DIR}"`,
      'export PATH="$HOME/.local/bin:$PATH"',
      'if ! command -v uv >/dev/null 2>&1; then',
      '  echo "[tools] 安装 uv（GitHub 加速镜像）..."',
      '  mkdir -p "$HOME/.local/bin" /tmp/hulibot-uv',
      '  for mirror in https://gh-proxy.com https://ghfast.top; do',
      '    echo "[tools] 尝试 uv 镜像: $mirror"',
      '    if curl -fL --connect-timeout 15 --max-time 180 "$mirror/https://github.com/astral-sh/uv/releases/latest/download/uv-aarch64-unknown-linux-musl.tar.gz" -o /tmp/hulibot-uv.tar.gz; then',
      '      if curl -fsSL --connect-timeout 15 --max-time 60 "$mirror/https://github.com/astral-sh/uv/releases/latest/download/uv-aarch64-unknown-linux-musl.tar.gz.sha256" -o /tmp/hulibot-uv.sha256; then',
      '        expected=$(cut -d" " -f1 /tmp/hulibot-uv.sha256)',
      '        actual=$(sha256sum /tmp/hulibot-uv.tar.gz | cut -d" " -f1)',
      '        if [ "$expected" != "$actual" ]; then echo "[tools] uv 校验失败"; continue; fi',
      '      fi',
      '      if tar -xzf /tmp/hulibot-uv.tar.gz -C /tmp/hulibot-uv --strip-components=1; then',
      '        cp /tmp/hulibot-uv/uv /tmp/hulibot-uv/uvx "$HOME/.local/bin/" && chmod +x "$HOME/.local/bin/uv" "$HOME/.local/bin/uvx" && break',
      '      fi',
      '    fi',
      '  done',
      'fi',
      'if ! command -v uv >/dev/null 2>&1; then',
      '  echo "[tools] uv 安装失败，无法继续" >&2',
      '  exit 1',
      'fi',
      'uv --version',
      `if [ ! -f "${GSCORE_DIR}/pyproject.toml" ]; then`,
      '  echo "[tools] 下载早柚核心源码..."',
      '  for url in \\',
      '    https://codeload.github.com/Genshin-bots/gsuid_core/tar.gz/refs/heads/master \\',
      '    https://gh-proxy.com/https://github.com/Genshin-bots/gsuid_core/archive/refs/heads/master.tar.gz \\',
      '    https://ghfast.top/https://github.com/Genshin-bots/gsuid_core/archive/refs/heads/master.tar.gz; do',
      '    echo "[tools] 尝试源码镜像: $url"',
      '    if curl -fL --retry 2 --connect-timeout 15 --max-time 300 "$url" -o /tmp/gsuid-core.tar.gz; then',
      `      if tar -xzf /tmp/gsuid-core.tar.gz -C "${GSCORE_DIR}" --strip-components=1; then break; fi`,
      '    fi',
      '  done',
      'fi',
      `if [ ! -f "${GSCORE_DIR}/pyproject.toml" ]; then echo "[tools] 早柚核心源码下载失败" >&2; exit 1; fi`,
      `cd "${GSCORE_DIR}"`,
      'export UV_LINK_MODE=copy',
      'export UV_PYTHON_INSTALL_DIR="$HOME/.local/share/uv/python"',
      'echo "[tools] 准备 Python 3.13..."',
      'if ! uv python install 3.13; then',
      '  for mirror in \\',
      '    https://gh-proxy.com/https://github.com/astral-sh/python-build-standalone/releases/download \\',
      '    https://ghfast.top/https://github.com/astral-sh/python-build-standalone/releases/download; do',
      '    echo "[tools] 尝试 Python 镜像: $mirror"',
      '    if UV_PYTHON_INSTALL_MIRROR="$mirror" uv python install 3.13; then break; fi',
      '  done',
      'fi',
      'echo "[tools] 同步早柚核心依赖（uv sync，首次较慢）..."',
      'synced=0',
      'if uv sync --python 3.13; then synced=1; fi',
      'if [ "$synced" != 1 ]; then',
      '  for index in \\',
      '    https://mirrors.aliyun.com/pypi/simple \\',
      '    https://pypi.tuna.tsinghua.edu.cn/simple \\',
      '    https://mirrors.cernet.edu.cn/pypi/web/simple; do',
      '    echo "[tools] 尝试 PyPI 镜像: $index"',
      '    if UV_DEFAULT_INDEX="$index" UV_INDEX_URL="$index" uv sync --python 3.13; then synced=1; break; fi',
      '  done',
      'fi',
      'if [ "$synced" != 1 ]; then echo "[tools] 早柚核心依赖安装失败" >&2; exit 1; fi',
      'if [ ! -x .venv/bin/python ] && [ ! -x .venv/bin/python3 ]; then echo "[tools] 未生成 Python 虚拟环境" >&2; exit 1; fi',
      'PY=.venv/bin/python; [ -x "$PY" ] || PY=.venv/bin/python3; "$PY" -c "from gsuid_core.config import CoreConfig; CoreConfig()" || echo "[tools] 配置文件将在首次启动时生成"',
      'echo "[tools] 早柚核心安装完成"',
    ].join('\n'), {
      after: async () => {
        ensureGsCoreCompatibility();
        const state = loadState();
        state['gsuid-core'] = { installedAt: Date.now() };
        saveState(state);
      },
    });
  }

  throw new Error('未知工具');
}

async function spawnDetached (
  script: string,
  pidFile: string,
  extraEnv: Record<string, string> = {}
) {
  ensureRoot();
  const home = process.env['HOME'] || '/root';
  // 让子 shell 把真实守护进程的 PID 写入文件；直接返回 bash 的 PID 在
  // shell 退出后会变成无效值，导致停止工具时杀不到真正运行的服务。
  const child = spawn('bash', ['-lc', `${script}\necho $! > "${pidFile}"`], {
    cwd: ROOT,
    detached: true,
    stdio: 'ignore',
    env: {
      ...process.env,
      HOME: home,
      PATH: `${join(home, '.local', 'bin')}:${join(NODE_DIR, 'bin')}:${process.env['PATH'] || ''}`,
      ...extraEnv,
    },
  });
  child.unref();
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    try {
      const value = Number(readFileSync(pidFile, 'utf8').trim());
      if (Number.isInteger(value) && value > 0) return value;
    } catch {
      // 文件尚未写入，短暂等待后重试。
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  return child.pid ?? 0;
}

const startingTools = new Map<ToolId, ReturnType<typeof startToolOnce>>();

export async function startTool (id: ToolId) {
  const pending = startingTools.get(id);
  if (pending) {
    return pending;
  }
  const task = startToolOnce(id);
  startingTools.set(id, task);
  try {
    return await task;
  } finally {
    if (startingTools.get(id) === task) {
      startingTools.delete(id);
    }
  }
}

async function startToolOnce (id: ToolId) {
  const state = loadState();
  if (id === 'astrbot') {
    if (!existsSync(astrbotBin())) {
      throw new Error('AstrBot 尚未安装');
    }
    if (await portOpen(ASTRBOT_PORT)) {
      return { pid: state.astrbot?.pid, message: 'AstrBot 已在运行' };
    }
    ensureRoot();
    const logsDir = join(ASTRBOT_DIR, 'logs');
    if (!existsSync(logsDir)) mkdirSync(logsDir, { recursive: true });
    const desktopSecret = ensureDesktopSecret(state);
    const pid = await spawnDetached([
      `cd "${ASTRBOT_DIR}"`,
      `ASTRBOT_ROOT="${ASTRBOT_DIR}" nohup "$HOME/.local/bin/astrbot" run -p ${ASTRBOT_PORT} > logs/astrbot.log 2>&1 &`,
    ].join('\n'), join(ROOT, 'astrbot.pid'), {
      ASTRBOT_DESKTOP_MANAGED: '1',
      ASTRBOT_DESKTOP_SESSION_SECRET: desktopSecret,
    });
    state.astrbot = state.astrbot || { username: 'astrbot', password: '', installedAt: Date.now() };
    state.astrbot.pid = pid;
    saveState(state);
    return { pid, message: 'AstrBot 启动中' };
  }

  if (id === 'trss-yunzai') {
    if (!existsSync(join(TRSS_DIR, 'package.json'))) {
      throw new Error('TRSS-Yunzai 尚未安装');
    }
    if (await portOpen(2536)) {
      return { pid: state['trss-yunzai']?.pid, message: 'TRSS-Yunzai 已在运行' };
    }
    ensureTrssBrowserConfig();
    const pid = await spawnDetached([
      `cd "${TRSS_DIR}"`,
      'mkdir -p logs',
      'nohup node . > logs/trss.log 2>&1 &',
    ].join('\n'), join(ROOT, 'trss.pid'), existsSync(CHROMIUM_BIN)
      ? { PUPPETEER_EXECUTABLE_PATH: CHROMIUM_BIN }
      : {});
    state['trss-yunzai'] = state['trss-yunzai'] || { installedAt: Date.now() };
    state['trss-yunzai'].pid = pid;
    saveState(state);
    return { pid, message: 'TRSS-Yunzai 启动中' };
  }

  if (id === 'gsuid-core') {
    if (!gsCoreInstalled()) {
      throw new Error('早柚核心尚未安装');
    }
    if (await portOpen(GSCORE_PORT)) {
      return { pid: state['gsuid-core']?.pid, message: '早柚核心已在运行' };
    }
    // 清理上次残留的早柚核心进程，避免两个实例并发初始化数据目录。
    await stopToolProcesses('gsuid-core', [],
      cmdline => cmdline.includes('gsuid_core.core'));
    ensureGsCoreCompatibility();
    const pid = await spawnDetached([
      `cd "${GSCORE_DIR}"`,
      'mkdir -p data/logs data/GsCore data/GsCore/global data/IMAGE_TEMP data/DATA_CACHE_PATH data/data_cache/core_status data/GsCore_BACKUP_PATH data/logs/error_reports data/configs data/plugins_configs data/themes data/logs/configs',
      'if [ -e data/GsCore/global ] && [ ! -d data/GsCore/global ]; then rm -f data/GsCore/global; mkdir -p data/GsCore/global; fi',
      'chmod 1777 /dev/shm 2>/dev/null || true',
      'PY=.venv/bin/python; [ -x "$PY" ] || PY=.venv/bin/python3; PYTHONUNBUFFERED=1 nohup setsid "$PY" -m gsuid_core.core > data/logs/service.log 2>&1 < /dev/null &',
    ].join('\n'), join(ROOT, 'gsuid-core.pid'));
    const latest = loadState();
    latest['gsuid-core'] = latest['gsuid-core'] || { installedAt: Date.now() };
    latest['gsuid-core']!.pid = pid;
    saveState(latest);
    return { pid, message: '早柚核心启动中' };
  }

  throw new Error('未知工具');
}

function toolDirs (id: ToolId): string[] {
  if (id === 'astrbot') return [ASTRBOT_DIR];
  if (id === 'trss-yunzai') return [TRSS_DIR, NODE_DIR];
  return [GSCORE_DIR];
}

function toolProcessMatcher (id: ToolId): ((cmdline: string) => boolean) | undefined {
  if (id === 'gsuid-core') {
    return cmdline => cmdline.includes('gsuid_core.core');
  }
  if (id === 'astrbot') {
    return cmdline => cmdline.includes('astrbot') && !cmdline.includes('hulibot');
  }
  return cmdline => !cmdline.includes('hulibot.mjs') && (cmdline.includes('node') || cmdline.includes('trss-yunzai'));
}

export async function stopTool (id: ToolId) {
  await stopToolProcesses(id, [], toolProcessMatcher(id));
  if (id === 'trss-yunzai' && existsSync(join(TRSS_DIR, 'package.json'))) {
    const child = spawn('bash', ['-lc', `cd "${TRSS_DIR}" && timeout 15 node . stop || true`], {
      env: {
        ...process.env,
        PATH: `${join(NODE_DIR, 'bin')}:${process.env['PATH'] || ''}`,
      },
      stdio: 'ignore',
      detached: true,
    });
    child.unref();
  }
  return { message: '已发送停止信号' };
}

export async function uninstallTool (id: ToolId) {
  if (activeJob && activeJob.status === 'running' && activeJob.tool === id) {
    throw new Error('该框架正在安装，请先取消或等待安装完成');
  }
  const dirs = toolDirs(id);
  await stopToolProcesses(id, dirs, toolProcessMatcher(id));
  const home = process.env['HOME'] || '/root';
  const targets = [...dirs];
  if (id === 'astrbot') {
    targets.push(
      join(home, '.local', 'bin', 'astrbot'),
      join(home, '.local', 'share', 'uv', 'tools', 'astrbot')
    );
  }
  for (const target of targets) {
    try {
      lstatSync(target);
    } catch {
      continue;
    }
    try {
      rmSync(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    } catch (e) {
      throw new Error(`删除 ${target} 失败：${(e as Error).message}`);
    }
  }
  const state = loadState();
  delete state[id];
  saveState(state);
  return { message: `${TOOL_NAMES[id]} 已卸载` };
}

/** 读取早柚核心配置里的 Web 控制台注册码（首次启动时生成）。 */
export function getGsCoreRegisterCode () {
  const configPath = join(GSCORE_DIR, 'data', 'config.json');
  let code = '';
  try {
    const parsed = JSON.parse(readFileSync(configPath, 'utf8')) as Record<string, unknown>;
    if (typeof parsed['REGISTER_CODE'] === 'string') {
      code = parsed['REGISTER_CODE'];
    }
  } catch {
    // 尚未初始化配置文件时返回空注册码。
  }
  return {
    installed: gsCoreInstalled(),
    initialized: existsSync(configPath),
    path: configPath,
    code,
  };
}

// LinuxQQ 协议端安装：调用 rootfs 内置的 provision-qq 下载并注入 Shell，
// 成功后在 hulibot.json 写 qqInstalled=true，供 start.sh 判断是否启动 QQ。
export async function installQqProtocol () {
  return runJob('qq-protocol', 'install', [
    'set -e',
    'if [ ! -x /usr/local/bin/provision-qq ]; then',
    '  echo "[qq] 未找到 provision-qq，当前环境不支持安装 LinuxQQ 协议端" >&2',
    '  exit 1',
    'fi',
    '/usr/local/bin/provision-qq',
    'echo "[qq] LinuxQQ 协议端安装完成"',
  ].join('\n'), {
    after: async () => {
      // 与 HulibotConfig.getHulibotConfigPath 保持一致：hulibot.json 不存在时
      // 回退到第一份 hulibot_<uin>.json，避免新建 sparse 文件遮蔽已有配置。
      let target = join(process.env['HULIBOT_WORKDIR'] || '/data', 'config', 'hulibot.json');
      if (!existsSync(target)) {
        try {
          const alt = readdirSync(dirname(target))
            .filter((f) => /^hulibot_\d+\.json$/.test(f))
            .sort()[0];
          if (alt) target = join(dirname(target), alt);
        } catch {
          // 目录不存在时忽略
        }
      }
      let config: Record<string, unknown> = {};
      try {
        config = json5.parse(readFileSync(target, 'utf8')) as Record<string, unknown>;
      } catch {
        config = {};
      }
      config['qqInstalled'] = true;
      // 软链写到真实目标，保持多实例共用；临时文件 + rename 原子替换。
      try {
        if (lstatSync(target).isSymbolicLink()) {
          target = realpathSync(target);
        }
      } catch {
        // 文件不存在时按普通路径处理
      }
      mkdirSync(dirname(target), { recursive: true });
      const tmp = target + '.tmp';
      writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8');
      renameSync(tmp, target);
    },
  });
}

export function getJob (jobId: string) {
  return jobs.get(jobId) || null;
}

export function hashProxySession (value: string) {
  return createHash('sha256').update(value).digest('hex');
}
