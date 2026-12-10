import { RequestHandler } from 'express';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

import { sendSuccess, sendError } from '@/hulibot-webui-backend/src/utils/response';
import { webUiPathWrapper, webUiRuntimePort } from '@/hulibot-webui-backend/index';

/**
 * 一个 Hulibot 实例 = 一个 QQ 进程 = 一个 HULIBOT_WORKDIR。
 * 约定：主实例为 <base>/hulibot，后续实例为 <base>/hulibot-b、<base>/hulibot-c ...
 * 每个实例的 config/webui.json 里存有自己的端口与 token。
 */
interface InstanceInfo {
  name: string;
  workdir: string;
  port: number;
  token: string;
  autoLoginAccount: string;
  autoStart: boolean;
  running: boolean;
  current: boolean;
  isLogin: boolean;
  loginUin: string;
  nickname: string;
}

/**
 * 额外实例的扫码设备序号：主实例显示“生死符”（无序号），
 * 新增实例按已有 device-name.json 的最大序号递增，显示“生死符N”。
 */
function nextInstanceDeviceOrdinal (baseDir: string): number {
  let max = 0;
  let entries: fs.Dirent[] = [];
  try {
    entries = fs.readdirSync(baseDir, { withFileTypes: true });
  } catch {
    return 1;
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^hulibot(-|$)/.test(entry.name)) continue;
    try {
      const data = JSON.parse(
        fs.readFileSync(path.join(baseDir, entry.name, 'device-name.json'), 'utf8')
      ) as { ordinal?: unknown };
      if (typeof data.ordinal === 'number' && data.ordinal > max) {
        max = data.ordinal;
      }
    } catch {
      // 老实例没有这个文件，不参与序号计算
    }
  }
  return max + 1;
}

function readJsonFile<T> (filePath: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

/**
 * 当前 workdir 的兄弟目录中查找实例目录。
 * 只认包含 config/webui.json 的目录，避免把无关目录当成实例。
 */
function scanInstanceDirs (currentWorkdir: string): string[] {
  const base = path.dirname(currentWorkdir);
  const currentName = path.basename(currentWorkdir);
  const result: string[] = [];

  let entries: string[] = [];
  try {
    entries = fs.readdirSync(base);
  } catch {
    return [currentWorkdir];
  }

  for (const entry of entries) {
    // 匹配 hulibot、hulibot-b、hulibot-c ... 这类同族目录。
    // 允许中间出现连字符，否则 hulibot-my-bot 这类名字会被漏掉。
    if (entry !== currentName && !/^hulibot(-[a-z0-9][a-z0-9-]*)?$/.test(entry)) {
      continue;
    }
    const dir = path.join(base, entry);
    if (fs.existsSync(path.join(dir, 'config', 'webui.json'))) {
      result.push(dir);
    }
  }

  if (!result.includes(currentWorkdir)) {
    result.unshift(currentWorkdir);
  }

  return result.sort();
}

/**
 * 从配置目录下的 hulibot_<uin>.json 推断账号，比 autoLoginAccount 更可靠。
 */
function detectAccount (dir: string): string {
  try {
    const files = fs.readdirSync(path.join(dir, 'config'));
    const uins = files
      .map(f => /^hulibot_(\d+)\.json$/.exec(f)?.[1])
      .filter((v): v is string => !!v);
    return uins.sort().at(-1) || '';
  } catch {
    return '';
  }
}

async function isPortAlive (port: number): Promise<boolean> {
  if (!port) return false;
  // 用 TCP 连接探活：面板的所有 HTTP 接口都经过鉴权，
  // 未携带凭证时一律返回 401，用 HTTP 状态码判断会把运行中的实例误判为已停止。
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (alive: boolean) => {
      if (settled) return;
      settled = true;
      try {
        socket.destroy();
      } catch {
        // ignore
      }
      resolve(alive);
    };
    socket.setTimeout(1500);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    try {
      socket.connect(port, '127.0.0.1');
    } catch {
      finish(false);
    }
  });
}

/**
 * 用目标实例自己的 token 读取其 QQ 登录状态。
 * 直接用缓存的凭证，不能每次重新登录：
 * 实例列表每 10 秒轮询一次，每次都登录会撞上 loginRate 限制，
 * 鉴权失败就会被误显示成“未登录”。
 */
/**
 * 实例登录信息缓存。
 * 每次轮询都重新请求 CheckLoginStatus + GetQQLoginInfo，
 * 三个实例就是 6 次 HTTP 调用，一个实例卡住整个列表就卡住。
 * 短 TTL 缓存让轮询即时返回，后台异步刷新。
 */
const loginInfoCache = new Map<string, { data: { isLogin: boolean; uin: string; nickname: string; }; fetchedAt: number; }>();
const LOGIN_INFO_TTL = 15_000;

async function fetchInstanceLogin (port: number, token: string): Promise<{ isLogin: boolean; uin: string; nickname: string; }> {
  const empty = { isLogin: false, uin: '', nickname: '' };
  const cacheKey = `${port}:${token}`;
  const cached = loginInfoCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < LOGIN_INFO_TTL) {
    return cached.data;
  }
  if (!port || !token) return empty;

  const callWith = (credential: string, apiPath: string): Promise<Response> => fetch(
    `http://127.0.0.1:${port}/api${apiPath}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${credential}` },
      body: '{}',
      signal: AbortSignal.timeout(3000),
    }
  );

  try {
    let credential = await getInstanceCredential(port, token);
    if (!credential) return empty;

    let statusRes = await callWith(credential, '/QQLogin/CheckLoginStatus');
    // 凭证可能已失效，清缓存重试一次
    if (statusRes.status === 401) {
      proxyCredentialCache.delete(`${port}:${token}`);
      const fresh = await getInstanceCredential(port, token);
      if (!fresh) return empty;
      credential = fresh;
      statusRes = await callWith(credential, '/QQLogin/CheckLoginStatus');
    }

    const statusJson = await statusRes.json() as { data?: { isLogin?: boolean; }; };
    const isLogin = !!statusJson?.data?.isLogin;
    if (!isLogin) {
      loginInfoCache.set(cacheKey, { data: empty, fetchedAt: Date.now() });
      return empty;
    }

    // CheckLoginStatus 不带账号信息，再取一次登录信息，
    // 否则实例页只能显示“已登录”，看不出是哪个号。
    try {
      const infoRes = await callWith(credential, '/QQLogin/GetQQLoginInfo');
      const infoJson = await infoRes.json() as { data?: { uin?: string | number; nick?: string; }; };
      const info = infoJson?.data || {};
      const data = {
        isLogin: true,
        uin: String(info.uin || ''),
        nickname: String(info.nick || ''),
      };
      loginInfoCache.set(cacheKey, { data, fetchedAt: Date.now() });
      return data;
    } catch {
      const data = { isLogin: true, uin: '', nickname: '' };
      loginInfoCache.set(cacheKey, { data, fetchedAt: Date.now() });
      return data;
    }
  } catch {
    return empty;
  }
}

export const GetInstancesHandler: RequestHandler = async (_, res) => {
  try {
    const currentWorkdir = webUiPathWrapper.configPath.replace(/[/\\]config$/, '');
    const dirs = scanInstanceDirs(currentWorkdir);

    const instances: InstanceInfo[] = await Promise.all(dirs.map(async (dir) => {
      const cfg = readJsonFile<{ port?: number; token?: string; autoLoginAccount?: string; autoStart?: boolean }>(
        path.join(dir, 'config', 'webui.json')
      );
      // 配置里的端口是期望值，实际可能因占用而顺延，优先用运行时端口
      const runtime = readJsonFile<{ port?: number }>(path.join(dir, 'config', 'webui-runtime.json'));
      const port = Number(runtime?.port) || Number(cfg?.port) || 0;
      const isCurrent = path.resolve(dir) === path.resolve(currentWorkdir);
      const running = isCurrent ? true : await isPortAlive(port);
      const login = running ? await fetchInstanceLogin(port, cfg?.token || '') : { isLogin: false, uin: '', nickname: '' };

      return {
        name: path.basename(dir),
        workdir: dir,
        port,
        // 不向任意已登录用户回传兄弟实例的完整 token，避免横向接管其它实例面板
        token: isCurrent ? (cfg?.token || '') : '',
        autoLoginAccount: cfg?.autoLoginAccount || detectAccount(dir),
        // 自动启动默认开启，存量配置里没有这个字段时按开启处理
        autoStart: cfg?.autoStart !== false,
        running,
        current: isCurrent,
        isLogin: login.isLogin,
        loginUin: login.uin,
        nickname: login.nickname,
      };
    }));

    sendSuccess(res, {
      instances,
      currentPort: webUiRuntimePort,
    });
  } catch (e) {
    sendError(res, `获取实例列表失败: ${(e as Error).message}`);
  }
};

/** 实例名：接受短名（c）或完整目录名（hulibot-c） */
const INSTANCE_NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

/**
 * 把前端传来的实例名规整成目录名。
 * Create 返回的 name 是完整目录名 hulibot-c，而旧前端可能传短名 c，
 * 两种都要能用，否则移除时会因为拼成了 hulibot-hulibot-c 而报“不存在”。
 */
function normalizeInstanceName (raw: string): string | null {
  const name = raw.trim();
  if (!INSTANCE_NAME_RE.test(name)) return null;
  // 主实例目录就叫 hulibot，不能拼成 hulibot-hulibot
  if (name === 'hulibot' || name.startsWith('hulibot-')) return name;
  return `hulibot-${name}`;
}

/** QQ 可执行文件位置，可用环境变量覆盖以适配其他部署 */
function resolveQqBinary (): string {
  return process.env['HULIBOT_QQ_BINARY'] || '/opt/QQ/qq';
}

/** 探测端口是否已被占用 */
function isPortBusy (port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(true));
    srv.once('listening', () => srv.close(() => resolve(false)));
    srv.listen(port, '127.0.0.1');
  });
}

/** 从起始端口向后找一个空闲端口 */
async function pickFreePort (start: number): Promise<number> {
  for (let p = start; p < start + 200; p++) {
    if (!(await isPortBusy(p))) return p;
  }
  throw new Error('找不到可用端口');
}

/**
 * 把主实例的公共配置软链到新实例。
 * 只有端口/令牌（webui.json、webui-runtime.json）、通行密钥（passkey.json）
 * 需要各自独立，其余配置全平台共用一套，改一处全部生效。
 */
const PER_INSTANCE_FILES = new Set(['webui.json', 'webui-runtime.json', 'passkey.json', 'login-roster.json']);
const PER_UIN_RE = /^(hulibot|onebot11|hulibot_protocol)_\d+\.json$/;

function linkSharedConfigs (mainConfigDir: string, targetConfigDir: string): void {
  let entries: string[] = [];
  try {
    entries = fs.readdirSync(mainConfigDir);
  } catch {
    return;
  }
  for (const name of entries) {
    if (PER_INSTANCE_FILES.has(name)) continue;
    // 不要把其他账号的配置带到新实例，否则实例页会误显示成别人的账号
    if (PER_UIN_RE.test(name)) continue;
    if (name === 'plugins' || name === 'plugins.json') continue;
    const src = path.join(mainConfigDir, name);
    const dst = path.join(targetConfigDir, name);
    if (fs.existsSync(dst)) continue;
    try {
      fs.symlinkSync(src, dst);
    } catch {
      // 忽略单个文件的链接失败
    }
  }

  // 权威配置文件必须在本实例目录里也能访问到，
  // 否则未登录读取时找不到 hulibot.json 会回退到空配置。
  for (const { canonical } of SHARED_CANONICALS) {
    const src = path.join(mainConfigDir, canonical);
    const dst = path.join(targetConfigDir, canonical);
    if (!fs.existsSync(src) || fs.existsSync(dst)) continue;
    try {
      fs.symlinkSync(src, dst);
    } catch {
      // 忽略
    }
  }
}

/**
 * 三类配置在主实例 config 目录里各保留一份权威文件，
 * 所有实例、所有账号的 per-uin 文件都软链到这里，
 * 实现「改一处、全部生效」。
 */
const SHARED_CANONICALS: Array<{ canonical: string; pattern: RegExp }> = [
  { canonical: 'hulibot.json', pattern: /^hulibot_\d+\.json$/ },
  { canonical: 'onebot11.json', pattern: /^onebot11_\d+\.json$/ },
  { canonical: 'hulibot_protocol.json', pattern: /^hulibot_protocol_\d+\.json$/ },
];

/**
 * 确保所有实例的配置文件都指向主实例的那一份。
 * 幂等：已经是软链的直接跳过，重复调用无副作用。
 */
function ensureSharedConfigs (mainConfigDir: string, instanceDirs: string[]): void {
  // 插件代码目录也要共享，历史上建立的实例可能漏了这一步，
  // 缺了就会收得到指令但没有任何插件响应。
  const mainPluginCodeDir = path.join(path.dirname(mainConfigDir), 'plugins');
  if (fs.existsSync(mainPluginCodeDir)) {
    for (const dir of instanceDirs) {
      if (path.resolve(dir) === path.resolve(path.dirname(mainConfigDir))) continue;
      const target = path.join(dir, 'plugins');
      if (fs.existsSync(target)) continue;
      try {
        fs.symlinkSync(mainPluginCodeDir, target);
      } catch {
        // 忽略
      }
    }
  }

  for (const { canonical, pattern } of SHARED_CANONICALS) {
    const canonicalPath = path.join(mainConfigDir, canonical);

    // 权威文件不存在时，从任意实例的同类型文件复制一份，避免丢掉已有配置
    if (!fs.existsSync(canonicalPath)) {
      let source: string | null = null;
      for (const dir of instanceDirs) {
        const cfgDir = path.join(dir, 'config');
        let names: string[] = [];
        try {
          names = fs.readdirSync(cfgDir);
        } catch {
          continue;
        }
        for (const n of names) {
          if (!pattern.test(n)) continue;
          const p = path.join(cfgDir, n);
          try {
            if (fs.lstatSync(p).isFile()) {
              source = p;
              break;
            }
          } catch {
            // 忽略单个文件
          }
        }
        if (source) break;
      }
      if (source) {
        try {
          fs.copyFileSync(source, canonicalPath);
        } catch {
          continue;
        }
      } else {
        continue;
      }
    }

    for (const dir of instanceDirs) {
      const cfgDir = path.join(dir, 'config');
      let names: string[] = [];
      try {
        names = fs.readdirSync(cfgDir);
      } catch {
        continue;
      }

      // 权威文件在本实例目录里也要能访问到，否则未登录读取会找不到
      const linkPath = path.join(cfgDir, canonical);
      if (!fs.existsSync(linkPath)) {
        try {
          fs.symlinkSync(canonicalPath, linkPath);
        } catch {
          // 忽略
        }
      }

      for (const name of names) {
        if (!pattern.test(name)) continue;
        const p = path.join(cfgDir, name);
        let st: fs.Stats;
        try {
          st = fs.lstatSync(p);
        } catch {
          continue;
        }
        // 已经是软链就视为用户自己的安排，不再改动
        if (st.isSymbolicLink()) continue;
        try {
          const backupDir = '/tmp/config-link-backup';
          fs.mkdirSync(backupDir, { recursive: true });
          fs.copyFileSync(p, path.join(backupDir, `${path.basename(dir)}-${name}-${Date.now()}`));
          fs.unlinkSync(p);
          fs.symlinkSync(canonicalPath, p);
        } catch {
          // 单个文件处理失败不影响其他文件
        }
      }
    }
  }
}

/**
 * 新建实例：建目录、写独立 webui.json、启动 QQ 进程。
 * 每个实例用独立 HOME 隔 QQ 数据，用 HULIBOT_QUICK_ACCOUNT 锁定账号，
 * 否则多个实例会抢同一个号互相踢下线。
 */
export const CreateInstanceHandler: RequestHandler = async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const account = String(req.body?.account || '').trim();

    if (!INSTANCE_NAME_RE.test(rawName)) {
      return sendError(res, '实例名只能包含小写字母、数字和连字符');
    }
    // 允许用户直接输入 hulibot-c，避免拼成 hulibot-hulibot-c
    const shortName = rawName === 'hulibot'
      ? ''
      : rawName.replace(/^hulibot-/, '');
    if (!shortName || shortName === 'hulibot') {
      return sendError(res, '实例名不能与主实例重名');
    }
    if (account && !/^\d{5,12}$/.test(account)) {
      return sendError(res, '账号格式不正确');
    }

    const currentWorkdir = webUiPathWrapper.configPath.replace(/[/\\]config$/, '');
    const baseDir = path.dirname(currentWorkdir);
    const workdir = path.join(baseDir, `hulibot-${shortName}`);

    if (fs.existsSync(workdir)) {
      return sendError(res, `实例 ${shortName} 已存在`);
    }

    const configDir = path.join(workdir, 'config');
    fs.mkdirSync(configDir, { recursive: true });

    const mainCfg = readJsonFile<{ port?: number }>(
      path.join(currentWorkdir, 'config', 'webui.json')
    );
    const port = await pickFreePort((Number(mainCfg?.port) || 1314) + 1);
    // 每个实例使用独立强随机 token；长度需高于后端的弱口令阈值，避免启动时被再轮换一次
    const token = crypto.randomBytes(24).toString('base64url');

    fs.writeFileSync(
      path.join(configDir, 'webui.json'),
      JSON.stringify({ port, host: '127.0.0.1', token, autoLoginAccount: account, autoStart: true }, null, 2),
      'utf8'
    );
    // 同步建一份 hulibot_<uin>.json，让实例页能在未登录时也显示绑定账号。
    // 必须是软链：直接复制一份普通文件会让后面的共享链接逻辑跳过他，
    // 导致这个账号的配置变成独立副本，改一处不生效。
    if (account) {
      const uinCfgPath = path.join(configDir, `hulibot_${account}.json`);
      if (!fs.existsSync(uinCfgPath)) {
        const canonicalPath = path.join(currentWorkdir, 'config', 'hulibot.json');
        try {
          if (fs.existsSync(canonicalPath)) {
            fs.symlinkSync(canonicalPath, uinCfgPath);
          } else {
            fs.writeFileSync(uinCfgPath, JSON.stringify({}, null, 2), 'utf8');
          }
        } catch {
          // 链接失败时退回普通文件，不阻断创建流程
          try {
            fs.writeFileSync(uinCfgPath, JSON.stringify({}, null, 2), 'utf8');
          } catch {
            // 忽略
          }
        }
      }
    }

    // 插件目录与插件列表跟主实例共享，保证所有账号用同一套插件配置
    const mainPluginsDir = path.join(currentWorkdir, 'config', 'plugins');
    const mainPluginsJson = path.join(currentWorkdir, 'config', 'plugins.json');
    if (fs.existsSync(mainPluginsDir)) {
      fs.symlinkSync(mainPluginsDir, path.join(configDir, 'plugins'));
    }
    if (fs.existsSync(mainPluginsJson)) {
      fs.symlinkSync(mainPluginsJson, path.join(configDir, 'plugins.json'));
    }

    // 插件代码目录（<workdir>/plugins）也要共享，
    // 否则新实例里一个插件都没有，指令（如 #hu）不会被响应。
    const mainPluginCodeDir = path.join(currentWorkdir, 'plugins');
    const targetPluginCodeDir = path.join(workdir, 'plugins');
    if (fs.existsSync(mainPluginCodeDir) && !fs.existsSync(targetPluginCodeDir)) {
      try {
        fs.symlinkSync(mainPluginCodeDir, targetPluginCodeDir);
      } catch {
        // 忽略链接失败
      }
    }

    ensureSharedConfigs(path.join(currentWorkdir, 'config'), [currentWorkdir, ...scanInstanceDirs(currentWorkdir)]);
    linkSharedConfigs(path.join(currentWorkdir, 'config'), configDir);

    // 账号级的配置文件直接指向主实例的权威文件，实现所有账号共用一套配置
    if (account) {
      for (const { canonical } of SHARED_CANONICALS) {
        const canonicalPath = path.join(currentWorkdir, 'config', canonical);
        if (!fs.existsSync(canonicalPath)) continue;
        const uinFile = canonical.replace('.json', `_${account}.json`);
        const dst = path.join(configDir, uinFile);
        if (fs.existsSync(dst)) continue;
        try {
          fs.symlinkSync(canonicalPath, dst);
        } catch {
          // 忽略单个文件的链接失败
        }
      }
    }

    // 独立 HOME，隔 QQ 数据目录。
    // 注意要拼在 HOME 下面，dirname('/root') 是 '/'，会建到根目录去。
    const homeDir = path.join(process.env['HOME'] || '/root', `.config-${shortName}`);
    fs.mkdirSync(homeDir, { recursive: true });

    const qqBinary = resolveQqBinary();
    if (!fs.existsSync(qqBinary)) {
      return sendError(res, `未找到 QQ 可执行文件: ${qqBinary}`);
    }

    // 扫码登录时显示的设备名：主实例是“生死符”，额外实例带递增序号。
    const deviceOrdinal = nextInstanceDeviceOrdinal(baseDir);
    const instanceDeviceName = `生死符${deviceOrdinal}`;
    try {
      fs.writeFileSync(
        path.join(workdir, 'device-name.json'),
        JSON.stringify({ ordinal: deviceOrdinal, name: instanceDeviceName }, null, 2),
        'utf8'
      );
    } catch {
      // 写失败也不阻断实例创建，进程仍会用环境变量里的名字
    }

    const env = buildInstanceEnv(workdir, shortName, instanceDeviceName);

    const logDir = path.join(workdir, 'logs');
    fs.mkdirSync(logDir, { recursive: true });
    const logFd = fs.openSync(path.join(logDir, 'instance.log'), 'a');

    const child = spawn(
      qqBinary,
      ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
      { cwd: path.dirname(qqBinary), env, detached: true, stdio: ['ignore', logFd, logFd] }
    );
    child.unref();
    fs.closeSync(logFd);
    const pid = child.pid;

    // 等 WebUI 端口就绪再返回，让前端创建后立刻显示「运行中」
    const started = await waitInstancePort(port);

    sendSuccess(res, { name: `hulibot-${shortName}`, workdir, port, token, started, pid });
  } catch (e) {
    sendError(res, `创建实例失败: ${(e as Error).message}`);
  }
};

/**
 * 构造实例进程的环境变量。
 * 每个实例用独立 HOME 隔 QQ 数据，用 HULIBOT_WORKDIR 区分工作目录，
 * 否则多个实例会抢同一个号互相踢下线。
 */
function buildInstanceEnv (workdir: string, shortName: string, deviceName: string): NodeJS.ProcessEnv {
  const homeDir = path.join(process.env['HOME'] || '/root', `.config-${shortName}`);
  fs.mkdirSync(homeDir, { recursive: true });
  // 账号绑定由 webui.json 的 autoLoginAccount 决定。
  // 不在此处写 HULIBOT_QUICK_ACCOUNT 环境变量，否则它会覆盖配置，
  // 导致登录界面切换账号后重启又回到旧号。
  return {
    ...process.env,
    HOME: homeDir,
    HULIBOT_WORKDIR: workdir,
    HULIBOT_DEVICE_NAME: deviceName,
    DISPLAY: process.env['DISPLAY'] || ':99',
    TZ: process.env['TZ'] || 'Asia/Shanghai',
  };
}

/** 等待实例的 WebUI 端口起来，最多 60 秒 */
async function waitInstancePort (port: number): Promise<boolean> {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (await isPortAlive(port)) return true;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

/**
 * 结束某个实例目录下的所有相关进程。
 * 只按 HULIBOT_WORKDIR 精确匹配，避免误杀其它实例。
 */
function killInstanceProcesses (workdir: string, signal: NodeJS.Signals = 'SIGTERM'): number {
  const needle = `HULIBOT_WORKDIR=${workdir}`;
  let killed = 0;
  let pids: string[] = [];
  try {
    pids = fs.readdirSync('/proc').filter((d) => /^\d+$/.test(d));
  } catch {
    return 0;
  }
  for (const p of pids) {
    if (Number(p) === process.pid) continue;
    try {
      const env = fs.readFileSync(`/proc/${p}/environ`, 'utf-8');
      if (!env.includes(needle)) continue;
      process.kill(Number(p), signal);
      killed++;
    } catch {
      // 进程可能已经退出，忽略
    }
  }
  return killed;
}

/** 等待实例进程退出，超时后强制结束 */
async function waitInstanceStopped (workdir: string, port: number, timeout = 8000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (!(await isPortAlive(port))) return true;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  // 超时后强制结束，避免实例卡在半死状态
  killInstanceProcesses(workdir, 'SIGKILL');
  await new Promise((resolve) => setTimeout(resolve, 500));
  return !(await isPortAlive(port));
}

/** 读取实例目录名对应的实际目录 */
function resolveInstanceDir (dirName: string): string | null {
  const currentWorkdir = webUiPathWrapper.configPath.replace(/[/\\]config$/, '');
  const workdir = path.join(path.dirname(currentWorkdir), dirName);
  if (!fs.existsSync(workdir)) return null;
  return workdir;
}

/**
 * 启动已停止的实例。
 * 复用 Create 的进程启动逻辑：独立 HOME、独立工作目录、独立设备名。
 */
export const StartInstanceHandler: RequestHandler = async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const dirName = normalizeInstanceName(rawName);
    if (!dirName) {
      return sendError(res, '实例名不合法');
    }

    const workdir = resolveInstanceDir(dirName);
    if (!workdir) {
      return sendError(res, `实例 ${dirName} 不存在`);
    }

    const cfg = readJsonFile<{ port?: number; token?: string }>(
      path.join(workdir, 'config', 'webui.json')
    );
    const runtime = readJsonFile<{ port?: number }>(path.join(workdir, 'config', 'webui-runtime.json'));
    let port = Number(runtime?.port) || Number(cfg?.port) || 0;
    if (!port) {
      return sendError(res, `实例 ${dirName} 缺少端口配置`);
    }

    // 已经在运行就直接返回，避免重复拉起两个 QQ 抢同一个号
    if (await isPortAlive(port)) {
      return sendSuccess(res, { running: true, port, alreadyRunning: true });
    }

    // 端口被别的进程占用了，换一个空闲端口，避免起来之后连不上
    if (await isPortBusy(port)) {
      port = await pickFreePort(port + 1);
      try {
        fs.writeFileSync(
          path.join(workdir, 'config', 'webui.json'),
          JSON.stringify({ ...(cfg || {}), port }, null, 2),
          'utf8'
        );
      } catch {
        // 写失败不阻断启动
      }
    }

    const qqBinary = resolveQqBinary();
    if (!fs.existsSync(qqBinary)) {
      return sendError(res, `未找到 QQ 可执行文件: ${qqBinary}`);
    }

    const shortName = dirName === 'hulibot' ? 'main' : dirName.replace(/^hulibot-/, '');
    const deviceInfo = readJsonFile<{ name?: string }>(path.join(workdir, 'device-name.json'));
    const deviceName = deviceInfo?.name || `生死符${nextInstanceDeviceOrdinal(path.dirname(workdir))}`;

    const env = buildInstanceEnv(workdir, shortName, deviceName);

    const logDir = path.join(workdir, 'logs');
    fs.mkdirSync(logDir, { recursive: true });
    const logFd = fs.openSync(path.join(logDir, 'instance.log'), 'a');

    const child = spawn(
      qqBinary,
      ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
      { cwd: path.dirname(qqBinary), env, detached: true, stdio: ['ignore', logFd, logFd] }
    );
    child.unref();
    fs.closeSync(logFd);

    const running = await waitInstancePort(port);
    if (running) {
      try {
        fs.writeFileSync(
          path.join(workdir, 'config', 'webui-runtime.json'),
          JSON.stringify({ port, pid: child.pid }, null, 2),
          'utf8'
        );
      } catch {
        // 写失败不影响进程运行
      }
    }

    // 清掉登录信息缓存，避免下次轮询还拿到停止前的旧状态
    loginInfoCache.delete(`${port}:${cfg?.token || ''}`);

    sendSuccess(res, { running, port, pid: child.pid });
  } catch (e) {
    sendError(res, `启动实例失败: ${(e as Error).message}`);
  }
};

/**
 * 停止实例进程，保留目录与配置。
 * 当前实例（面板自身）不能停，停掉后前端拿不到响应。
 */
export const StopInstanceHandler: RequestHandler = async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const dirName = normalizeInstanceName(rawName);
    if (!dirName) {
      return sendError(res, '实例名不合法');
    }

    const currentWorkdir = webUiPathWrapper.configPath.replace(/[/\\]config$/, '');
    const workdir = resolveInstanceDir(dirName);
    if (!workdir) {
      return sendError(res, `实例 ${dirName} 不存在`);
    }
    if (path.resolve(workdir) === path.resolve(currentWorkdir)) {
      return sendError(res, '当前实例就是面板自身，无法停止');
    }
    const cfg = readJsonFile<{ port?: number; token?: string }>(
      path.join(workdir, 'config', 'webui.json')
    );
    const runtime = readJsonFile<{ port?: number; pid?: number }>(
      path.join(workdir, 'config', 'webui-runtime.json')
    );
    const port = Number(runtime?.port) || Number(cfg?.port) || 0;

    // 先按运行时 pid 停主进程，再按工作目录清理残留子进程
    if (runtime?.pid) {
      try {
        process.kill(runtime.pid, 'SIGTERM');
      } catch {
        // 进程已退出，忽略
      }
    }
    killInstanceProcesses(workdir, 'SIGTERM');

    const stopped = port ? await waitInstanceStopped(workdir, port) : true;

    // 清掉运行时记录，避免列表里还显示成运行中
    try {
      fs.writeFileSync(path.join(workdir, 'config', 'webui-runtime.json'), '{}', 'utf8');
    } catch {
      // 忽略
    }
    loginInfoCache.delete(`${port}:${cfg?.token || ''}`);

    sendSuccess(res, { stopped, port });
  } catch (e) {
    sendError(res, `停止实例失败: ${(e as Error).message}`);
  }
};

/**
 * 设置实例是否随面板自动启动。
 * 状态写在实例自己的 webui.json 里，面板启动时读取并拉起。
 */
export const SetAutoStartHandler: RequestHandler = async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const dirName = normalizeInstanceName(rawName);
    if (!dirName) {
      return sendError(res, '实例名不合法');
    }
    const workdir = resolveInstanceDir(dirName);
    if (!workdir) {
      return sendError(res, `实例 ${dirName} 不存在`);
    }

    const autoStart = req.body?.autoStart !== false;
    const cfgPath = path.join(workdir, 'config', 'webui.json');
    const cfg = readJsonFile<Record<string, unknown>>(cfgPath) || {};
    cfg['autoStart'] = autoStart;
    try {
      fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2), 'utf8');
    } catch (e) {
      return sendError(res, `保存自动启动设置失败: ${(e as Error).message}`);
    }

    sendSuccess(res, { autoStart });
  } catch (e) {
    sendError(res, `设置自动启动失败: ${(e as Error).message}`);
  }
};

/**
 * 面板启动后自动拉起开启了自动启动的副实例。
 * 只处理兄弟实例，当前实例就是面板自身，不能重复拉起。
 * 失败不影响面板，只记录日志。
 */
export async function autoStartInstances (): Promise<void> {
  try {
    const currentWorkdir = webUiPathWrapper.configPath.replace(/[/\\]config$/, '');
    const dirs = scanInstanceDirs(currentWorkdir);
    for (const dir of dirs) {
      if (path.resolve(dir) === path.resolve(currentWorkdir)) continue;
      const dirName = path.basename(dir);
      const cfg = readJsonFile<{ port?: number; token?: string; autoStart?: boolean }>(
        path.join(dir, 'config', 'webui.json')
      );
      if (cfg?.autoStart === false) continue;
      const runtime = readJsonFile<{ port?: number }>(path.join(dir, 'config', 'webui-runtime.json'));
      const port = Number(runtime?.port) || Number(cfg?.port) || 0;
      if (port && await isPortAlive(port)) continue;

      const qqBinary = resolveQqBinary();
      if (!fs.existsSync(qqBinary)) {
        console.log('[hulibot] [Instances] 未找到 QQ 可执行文件，跳过自动启动');
        return;
      }

      const shortName = dirName === 'hulibot' ? 'main' : dirName.replace(/^hulibot-/, '');
      const deviceInfo = readJsonFile<{ name?: string }>(path.join(dir, 'device-name.json'));
      const deviceName = deviceInfo?.name || '生死符';
      const env = buildInstanceEnv(dir, shortName, deviceName);

      const logDir = path.join(dir, 'logs');
      fs.mkdirSync(logDir, { recursive: true });
      const logFd = fs.openSync(path.join(logDir, 'instance.log'), 'a');
      const child = spawn(
        qqBinary,
        ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
        { cwd: path.dirname(qqBinary), env, detached: true, stdio: ['ignore', logFd, logFd] }
      );
      child.unref();
      fs.closeSync(logFd);
      console.log(`[hulibot] [Instances] 已自动启动实例 ${dirName} (pid ${child.pid})`);
    }
  } catch (e) {
    console.log(`[hulibot] [Instances] 自动启动实例失败: ${(e as Error).message}`);
  }
}

/**
 * 停止并移除实例。
 * 先根据 webui-runtime.json 里的 pid 停进程，再把目录整体移到 /tmp 保留，
 * 不直接删除，避免误操作丢数据。
 */
export const RemoveInstanceHandler: RequestHandler = async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const dirName = normalizeInstanceName(rawName);
    if (!dirName) {
      return sendError(res, '实例名不合法');
    }

    const currentWorkdir = webUiPathWrapper.configPath.replace(/[/\\]config$/, '');
    const workdir = path.join(path.dirname(currentWorkdir), dirName);

    if (!fs.existsSync(workdir)) {
      return sendError(res, `实例 ${dirName} 不存在`);
    }

    const runtime = readJsonFile<{ pid?: number }>(
      path.join(workdir, 'config', 'webui-runtime.json')
    );
    if (runtime?.pid) {
      try {
        process.kill(runtime.pid, 'SIGTERM');
      } catch {
        // 进程已不存在，忽略
      }
    }

    // 移除当前实例会连自己的进程一起停掉，响应先发出再移目录，
    // 否则前端拿不到结果。
    const isCurrent = path.resolve(workdir) === path.resolve(currentWorkdir);
    if (isCurrent) {
      sendSuccess(res, { message: '已移除当前实例，WebUI 即将停止' });
      setTimeout(() => {
        try {
          const removedRoot = '/tmp/hulibot-removed';
          fs.mkdirSync(removedRoot, { recursive: true });
          fs.renameSync(workdir, path.join(removedRoot, `${path.basename(workdir)}-${Date.now()}`));
        } catch {
          // 目录移动失败不影响进程已停止
        }
      }, 300);
      return;
    }

    const removedRoot = '/tmp/hulibot-removed';
    fs.mkdirSync(removedRoot, { recursive: true });
    const target = path.join(removedRoot, `${path.basename(workdir)}-${Date.now()}`);
    fs.renameSync(workdir, target);

    sendSuccess(res, { message: `已移除，原目录移至 ${target}` });
  } catch (e) {
    sendError(res, `移除实例失败: ${(e as Error).message}`);
  }
};

/**
 * 代理凭证缓存。
 * 每次代理都重新登录会触发目标实例的登录频率限制，
 * 因此缓存凭证并在失效时重试一次。
 */
const proxyCredentialCache = new Map<string, string>();

async function fetchInstanceCredential (port: number, token: string): Promise<string | null> {
  const hash = crypto.createHash('sha256').update(`${token}.hulibot`).digest('hex');
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hash }),
      signal: AbortSignal.timeout(8000),
    });
    const json = await res.json() as { data?: { Credential?: string } };
    return json?.data?.Credential || null;
  } catch {
    return null;
  }
}

async function getInstanceCredential (port: number, token: string): Promise<string | null> {
  const key = `${port}:${token}`;
  const cached = proxyCredentialCache.get(key);
  if (cached) return cached;
  const credential = await fetchInstanceCredential(port, token);
  if (credential) proxyCredentialCache.set(key, credential);
  return credential;
}

/**
 * 实例 API 代理。
 * 让一个 WebUI 能代为调用其他实例的接口，从而在同一页面内完成多账号登录，
 * 不需要跳到对方的端口。
 *
 * 路径：/api/Instances/Proxy/<实例名>/<原接口路径>
 * 代理用自己的 token 向目标实例换取凭证，不暴露给对方前端。
 */
export const ProxyInstanceHandler: RequestHandler = async (req, res) => {
  try {
    const rawName = String(req.params?.['name'] || '').trim();
    const dirName = normalizeInstanceName(rawName);
    if (!dirName) {
      return sendError(res, '实例名不合法');
    }

    const currentWorkdir = webUiPathWrapper.configPath.replace(/[/\\]config$/, '');
    const workdir = path.join(path.dirname(currentWorkdir), dirName);
    if (!fs.existsSync(workdir)) {
      return sendError(res, `实例 ${dirName} 不存在`);
    }

    const cfg = readJsonFile<{ port?: number; token?: string }>(
      path.join(workdir, 'config', 'webui.json')
    );
    const runtime = readJsonFile<{ port?: number }>(
      path.join(workdir, 'config', 'webui-runtime.json')
    );
    const port = Number(runtime?.port) || Number(cfg?.port) || 0;
    const token = cfg?.token || '';
    if (!port || !token) {
      return sendError(res, `实例 ${dirName} 未就绪`);
    }
    // 不能用自己代理自己，否则会无限递归
    if (port === webUiRuntimePort) {
      return sendError(res, '不能代理当前实例自身');
    }

    // 用目标实例自己的 token 换凭证（带缓存，避免触发登录频率限制）
    let credential = await getInstanceCredential(port, token);
    if (!credential) {
      return sendError(res, `实例 ${dirName} 鉴权失败`);
    }

    // Express 5 的 *splat 会把剩余路径放进 params.splat（数组或字符串）
    const splat = req.params?.['splat'] as string | string[] | undefined;
    const subPath = Array.isArray(splat)
      ? '/' + splat.join('/')
      : '/' + String(splat || '');
    const targetUrl = `http://127.0.0.1:${port}/api${subPath}`;

    const buildInit = (cred: string): RequestInit => {
      const init: RequestInit = {
        method: req.method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cred}`,
        },
        signal: AbortSignal.timeout(30000),
      };
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        init.body = JSON.stringify(req.body ?? {});
      }
      return init;
    };

    let upstream = await fetch(targetUrl, buildInit(credential));
    // 凭证可能已过期，清缓存后重试一次
    if (upstream.status === 401) {
      proxyCredentialCache.delete(`${port}:${token}`);
      const fresh = await fetchInstanceCredential(port, token);
      if (fresh) {
        credential = fresh;
        proxyCredentialCache.set(`${port}:${token}`, fresh);
        upstream = await fetch(targetUrl, buildInit(fresh));
      }
    }

    const text = await upstream.text();
    const contentType = upstream.headers.get('content-type') || 'application/json';
    res.status(upstream.status);
    res.setHeader('Content-Type', contentType);
    return res.send(text);
  } catch (e) {
    return sendError(res, `代理请求失败: ${(e as Error).message}`);
  }
};
