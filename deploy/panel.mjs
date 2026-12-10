import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import os from 'node:os';
import crypto from 'node:crypto';

const PORT = Number(process.env.PANEL_PORT || 1314);
const ROOT = '/opt';
const WEBUI_STATIC = '/opt/QQ/resources/app/app_launcher/hulibot/static';
const INSTANCE_ROOT = process.env.PANEL_INSTANCE_ROOT || ROOT;
const AUTOSTART_ENABLED = process.env.PANEL_AUTOSTART !== '0';
const INSTANCE_START_TIMEOUT = Number(process.env.PANEL_INSTANCE_START_TIMEOUT || 45000);

// 历史公开弱口令的 SHA-256 摘要（明文曾随仓库与镜像公开，属于已知泄露值）。
// 这里只保留摘要用于识别并轮换，避免弱口令明文再次出现在代码里。
const WEAK_TOKEN_DIGESTS = new Set([
  'b446ab10adfd233b307bb3088f59c735c1268613991981f803656412c5390078',
  '5096ca0c4e66f13d9585ade27a7712ce0ee80d704759d4c0053fc697f5243f74'
]);
const MIN_INSTANCE_TOKEN_LENGTH = 16;

// 监听地址属于「默认回环、显式放开」：实例只对本机面板提供服务，
// 需要对外监听时由部署方显式设置 PANEL_INSTANCE_ALLOW_PUBLIC_HOST=1。
const PUBLIC_HOSTS = new Set(['', '::', '0.0.0.0', '[::]', '*']);
const ALLOW_PUBLIC_INSTANCE_HOST = process.env.PANEL_INSTANCE_ALLOW_PUBLIC_HOST === '1';

function tokenDigest (token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function isWeakInstanceToken (token) {
  const value = String(token || '');
  if (value.length < MIN_INSTANCE_TOKEN_LENGTH) return true;
  return WEAK_TOKEN_DIGESTS.has(tokenDigest(value));
}

function generateInstanceToken () {
  return crypto.randomBytes(24).toString('base64url');
}

// 把通配监听收敛到回环地址；已显式配置为具体地址时保持原样。
function resolveInstanceHost (host) {
  const value = String(host || '').trim();
  if (!PUBLIC_HOSTS.has(value)) return value;
  return ALLOW_PUBLIC_INSTANCE_HOST ? (value || '::') : '127.0.0.1';
}

function serveStatic(urlPath, res) {
  let rel = urlPath.replace(/^\/webui\/?/, '');
  if (!rel || rel === '') rel = 'index.html';
  const file = path.normalize(path.join(WEBUI_STATIC, rel));
  if (!file.startsWith(WEBUI_STATIC)) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }
  const types = {
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf'
  };
  const send = (buf, ext) => {
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    res.end(buf);
  };
  fs.readFile(file, (err, buf) => {
    if (!err) {
      send(buf, path.extname(file));
      return;
    }
    // 只有无扩展名的路径才回落到 index.html（SPA 路由），资源缺失直接 404
    const ext = path.extname(file);
    if (ext && ext !== '.html') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    fs.readFile(path.join(WEBUI_STATIC, 'index.html'), (e2, idx) => {
      if (e2) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('not found');
        return;
      }
      send(idx, '.html');
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function instanceNames() {
  try {
    return fs.readdirSync(INSTANCE_ROOT)
      .filter((n) => n === 'hulibot' || /^hulibot-[a-z0-9][a-z0-9-]*$/.test(n))
      .sort((a, b) => (a === 'hulibot' ? -1 : b === 'hulibot' ? 1 : a.localeCompare(b)));
  } catch (e) {
    return [];
  }
}

function instanceDir(name) {
  return path.join(INSTANCE_ROOT, name);
}

// 所有实例都挂载插件：插件代码软链到共享目录，设置(config.json)软链到同一份共享文件，
// 每个实例保留自己的插件数据目录（抢包统计、今日已做标记等状态文件按实例隔离）。
function enableInstancePlugins(name) {
  linkSharedInstanceConfigs(name);
  ensureInstancePlugins(name);
}

// 共享设置文件：面板与所有实例读写同一份，改一处全部生效。
function sharedPluginConfigPath(id) {
  return path.join(PANEL_PLUGIN_CONFIG_DIR, id, 'config.json');
}

// 确保实例具备插件运行条件：代码目录 + 每实例状态目录 + config.json 指向共享设置。
function ensureInstancePlugins(name) {
  const dir = instanceDir(name);
  const cfgDir = path.join(dir, 'config');

  // 恢复历史上被「默认实例方案」移走的目录，避免升级后插件不再加载
  for (const [src, dst] of [
    [path.join(dir, 'plugins.disabled'), path.join(dir, 'plugins')],
    [path.join(cfgDir, 'plugins.disabled'), path.join(cfgDir, 'plugins')],
    [path.join(cfgDir, 'plugins.json.disabled'), path.join(cfgDir, 'plugins.json')]
  ]) {
    if (fs.existsSync(src) && !fs.existsSync(dst)) {
      try { fs.renameSync(src, dst); } catch (e) {}
    }
  }

  // 1) 插件代码：软链到共享代码目录
  const mainPluginsCode = path.join(INSTANCE_ROOT, 'hulibot', 'plugins');
  const codeSrc = fs.existsSync(mainPluginsCode)
    ? mainPluginsCode
    : (PANEL_PLUGIN_DIR && fs.existsSync(PANEL_PLUGIN_DIR) ? PANEL_PLUGIN_DIR : '');
  const dstPlugins = path.join(dir, 'plugins');
  if (codeSrc && !fs.existsSync(dstPlugins)) {
    try { fs.symlinkSync(codeSrc, dstPlugins); } catch (e) {}
  }

  // 2) 每个实例独立的插件数据目录，只把 config.json 指向共享设置
  const pluginDataDir = path.join(cfgDir, 'plugins', 'hulibot-plugin-builtin');
  try { fs.mkdirSync(pluginDataDir, { recursive: true }); } catch (e) {}
  const sharedCfg = sharedPluginConfigPath('hulibot-plugin-builtin');
  try { fs.mkdirSync(path.dirname(sharedCfg), { recursive: true }); } catch (e) {}
  const dstCfg = path.join(pluginDataDir, 'config.json');
  const dstStat = (() => { try { return fs.lstatSync(dstCfg); } catch (e) { return null; } })();
  if (!dstStat) {
    if (!fs.existsSync(sharedCfg)) {
      try { fs.writeFileSync(sharedCfg, '{}\n'); } catch (e) {}
    }
    try { fs.symlinkSync(sharedCfg, dstCfg); } catch (e) {}
  } else if (!dstStat.isSymbolicLink() && dstStat.isFile()) {
    // 旧版本是实例私有配置：合并进共享设置后，改名备份并换成软链（不删除原文件）
    try {
      if (!fs.existsSync(sharedCfg)) {
        fs.copyFileSync(dstCfg, sharedCfg);
      } else {
        const shared = readJsonFile(sharedCfg, {}) || {};
        const local = readJsonFile(dstCfg, {}) || {};
        writeJsonFile(sharedCfg, { ...shared, ...local });
      }
      fs.renameSync(dstCfg, dstCfg + '.pre-share-' + Date.now());
      fs.symlinkSync(sharedCfg, dstCfg);
    } catch (e) {}
  }

  // 3) 实例插件启用状态：内置插件默认启用（实例侧 plugins.json 为 {id:true} 格式）
  const statusFile = path.join(cfgDir, 'plugins.json');
  const status = readJsonFile(statusFile, {}) || {};
  if (status['hulibot-plugin-builtin'] !== true) {
    status['hulibot-plugin-builtin'] = true;
    try { writeJsonFile(statusFile, status); } catch (e) {}
  }
}

function readInstanceConfig(name) {
  try {
    return JSON.parse(fs.readFileSync(path.join(instanceDir(name), 'config/webui.json'), 'utf-8')) || {};
  } catch (e) {
    return {};
  }
}

function writeInstanceConfig(name, cfg) {
  const file = path.join(instanceDir(name), 'config/webui.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
}

function readInstanceRuntime(name) {
  try {
    return JSON.parse(fs.readFileSync(path.join(instanceDir(name), 'config/webui-runtime.json'), 'utf-8')) || {};
  } catch (e) {
    return {};
  }
}

function pidAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch (e) {
    return false;
  }
}

function instanceState(name) {
  const cfg = readInstanceConfig(name);
  const rt = readInstanceRuntime(name);
  const pid = Number(rt.pid) || 0;
  const running = pidAlive(pid);
  // 运行时端口可能因占用顺延，停止后回到配置里的端口，避免显示过期信息
  const port = running
    ? (Number(rt.port) || Number(cfg.port) || 0)
    : (Number(cfg.port) || Number(rt.port) || 0);
  return { cfg, rt, port, pid, running };
}

const instanceCredentialCache = new Map();
const instanceLoginCache = new Map();

async function fetchInstanceJson(port, reqPath, body, headers, timeout = 3000) {
  try {
    const init = {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(headers || {}) },
      signal: AbortSignal.timeout(timeout)
    };
    if (body !== undefined) init.body = JSON.stringify(body);
    const r = await fetch('http://127.0.0.1:' + port + reqPath, init);
    return await r.json();
  } catch (e) {
    return null;
  }
}

async function instanceCredential(port, token) {
  if (!port || !token) return '';
  const key = port + ':' + token;
  if (instanceCredentialCache.has(key)) return instanceCredentialCache.get(key);
  const hash = crypto.createHash('sha256').update(token + '.hulibot').digest('hex');
  const j = await fetchInstanceJson(port, '/api/auth/login', { hash }, undefined, 8000);
  const cred = (j && j.data && j.data.Credential) || '';
  if (cred) instanceCredentialCache.set(key, cred);
  return cred;
}

async function instanceLoginInfo(port, token) {
  const key = port + ':' + token;
  const cached = instanceLoginCache.get(key);
  if (cached && Date.now() - cached.at < 10000) return cached.data;
  const empty = { isLogin: false, loginUin: '', nickname: '' };
  if (!port || !token) return empty;
  let cred = await instanceCredential(port, token);
  if (!cred) return empty;
  const callStatus = (c) => fetchInstanceJson(port, '/api/QQLogin/CheckLoginStatus', {}, { Authorization: 'Bearer ' + c });
  let status = await callStatus(cred);
  if (!status || status.code !== 0) {
    // 实例重启后凭证会失效，清缓存重新登录一次
    instanceCredentialCache.delete(key);
    cred = await instanceCredential(port, token);
    status = cred ? await callStatus(cred) : null;
  }
  if (!status || !status.data || !status.data.isLogin) {
    instanceLoginCache.set(key, { at: Date.now(), data: empty });
    return empty;
  }
  const info = await fetchInstanceJson(port, '/api/QQLogin/GetQQLoginInfo', {}, { Authorization: 'Bearer ' + cred });
  const data = {
    isLogin: true,
    loginUin: String((info && info.data && info.data.uin) || ''),
    nickname: String((info && info.data && info.data.nick) || '')
  };
  instanceLoginCache.set(key, { at: Date.now(), data });
  return data;
}

async function listInstances() {
  return Promise.all(instanceNames().map(async (name) => {
    const st = instanceState(name);
    const login = st.running
      ? await instanceLoginInfo(st.port, st.cfg.token || '')
      : { isLogin: false, loginUin: '', nickname: '' };
    return {
      name,
      workdir: instanceDir(name),
      port: st.port,
      // 不下发实例 WebUI token：面板已能代实例签发凭证，外泄 token 会绕过实例鉴权
      autoLoginAccount: st.cfg.autoLoginAccount || '',
      autoStart: st.cfg.autoStart !== false,
      running: st.running,
      current: false,
      isLogin: login.isLogin,
      loginUin: login.loginUin,
      nickname: login.nickname
    };
  }));
}

function qqPid() {
  try {
    const out = execSync("ps -eo pid,args | grep '[.]/qq --no-sandbox' | grep -v 'type=' | grep -v proot | awk '{print $1}'", {
      encoding: 'utf-8'
    });
    const p = out.trim().split('\n').filter(Boolean)[0];
    return p ? Number(p) : 0;
  } catch (e) {
    return 0;
  }
}

function instancePort() {
  for (const name of instanceNames()) {
    const st = instanceState(name);
    if (st.port && st.running) return st.port;
  }
  return 0;
}

function proxyToInstance(req, res, port) {
  const headers = { ...req.headers, host: '127.0.0.1:' + port };
  delete headers.cookie;
  const p = http.request(
    { host: '127.0.0.1', port, path: req.url, method: req.method, headers },
    (pr) => {
      if (!res.headersSent) res.writeHead(pr.statusCode || 502, pr.headers);
      pr.pipe(res);
      pr.on('error', () => {
        try {
          res.end();
        } catch (e) {}
      });
    }
  );
  p.on('error', () => {
    if (res.headersSent) {
      try {
        res.end();
      } catch (e) {}
      return;
    }
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: -1, message: 'instance not reachable' }));
  });
  req.pipe(p);
}

function sh(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf-8' }).trim();
  } catch (e) {
    return '';
  }
}

function supervisorPid() {
  const p = sh("pgrep -f '^bash /opt/QQ/supervise_one.sh'").split('\n').filter(Boolean)[0];
  return p ? Number(p) : 0;
}

function stopSupervisor() {
  const pid = supervisorPid();
  if (pid) {
    try {
      process.kill(pid, 'SIGTERM');
    } catch (e) {}
  }
  return pid;
}

function startSupervisor() {
  if (supervisorPid()) return false;
  const child = spawn('bash', ['/opt/QQ/supervise_one.sh'], { detached: true, stdio: 'ignore' });
  child.unref();
  return true;
}

function runtimePid(name) {
  return instanceState(name).pid;
}

function killInstance(name) {
  const workdir = instanceDir(name);
  const needle = 'HULIBOT_WORKDIR=' + workdir;
  let killed = 0;
  let pids = [];
  try {
    pids = fs.readdirSync('/proc').filter((d) => /^\d+$/.test(d));
  } catch (e) {
    return 0;
  }
  for (const p of pids) {
    if (Number(p) === process.pid) continue;
    try {
      const env = fs.readFileSync('/proc/' + p + '/environ', 'utf-8');
      if (env.includes(needle)) {
        process.kill(Number(p), 'SIGTERM');
        killed++;
      }
    } catch (e) {}
  }
  return killed;
}

function instanceAlive(name) {
  return instanceState(name).running;
}

function stopInstance(name) {
  const st = instanceState(name);
  let supervisorStopped = 0;
  if (name === 'hulibot') supervisorStopped = stopSupervisor();
  // 只杀这个工作目录的进程，避免误伤其他实例
  killInstance(name);
  if (st.pid) {
    try {
      process.kill(st.pid, 'SIGTERM');
    } catch (e) {}
  }
  return { supervisorStopped, pid: st.pid };
}

function killInstanceForce(name) {
  const needle = 'HULIBOT_WORKDIR=' + instanceDir(name);
  let pids = [];
  try {
    pids = fs.readdirSync('/proc').filter((d) => /^\d+$/.test(d));
  } catch (e) {
    return;
  }
  for (const p of pids) {
    if (Number(p) === process.pid) continue;
    try {
      const env = fs.readFileSync('/proc/' + p + '/environ', 'utf-8');
      if (env.includes(needle)) process.kill(Number(p), 'SIGKILL');
    } catch (e) {}
  }
}

async function waitInstanceStopped(name, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const st = instanceState(name);
    if (!st.running) return true;
    if (Date.now() - start > timeout - 2000) {
      try {
        process.kill(st.pid, 'SIGKILL');
      } catch (e) {}
      killInstanceForce(name);
    }
    await sleep(300);
  }
  return !instanceState(name).running;
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, '127.0.0.1');
  });
}

async function pickInstancePort() {
  for (let i = 0; i < 40; i++) {
    const port = 20000 + Math.floor(Math.random() * 10000);
    if (await isPortFree(port)) return port;
  }
  throw new Error('找不到可用端口');
}

const PER_INSTANCE_FILES = new Set(['webui.json', 'webui-runtime.json', 'passkey.json', 'login-roster.json']);
const PER_UIN_RE = /^(hulibot|onebot11|hulibot_protocol)_\d+\.json$/;

function linkSharedInstanceConfigs(name) {
  const target = path.join(instanceDir(name), 'config');
  const mainConfigDir = path.join(INSTANCE_ROOT, 'hulibot', 'config');
  let entries = [];
  try {
    entries = fs.readdirSync(mainConfigDir);
  } catch (e) {
    // 主实例目录可能已被移除，此时仍然要为用户实例挂上面板自带的插件
    entries = [];
  }
  for (const entry of entries) {
    if (PER_INSTANCE_FILES.has(entry) || PER_UIN_RE.test(entry)) continue;
    if (entry === 'plugins' || entry === 'plugins.json') continue;
    const src = path.join(mainConfigDir, entry);
    const dst = path.join(target, entry);
    if (fs.existsSync(dst)) continue;
    try {
      fs.symlinkSync(src, dst);
    } catch (e) {}
  }
  for (const entry of ['hulibot.json', 'onebot11.json', 'hulibot_protocol.json']) {
    const src = path.join(mainConfigDir, entry);
    const dst = path.join(target, entry);
    if (!fs.existsSync(src) || fs.existsSync(dst)) continue;
    try {
      fs.symlinkSync(src, dst);
    } catch (e) {}
  }
}

function seedInstanceConfigs(name, account) {
  const configDir = path.join(instanceDir(name), 'config');
  const defaults = {
    'hulibot.json': defaultHulibotConfig(),
    'onebot11.json': defaultOB11Config(),
    'hulibot_protocol.json': {}
  };
  for (const entry of Object.keys(defaults)) {
    const file = path.join(configDir, entry);
    if (fs.existsSync(file)) continue;
    const instanceConfigDir = process.env.PANEL_INSTANCE_CONFIG_DIR || '/opt/hulibot/config';
    const mirror = path.join(instanceConfigDir, entry);
    if (fs.existsSync(mirror)) {
      // 指向面板维护的权威配置，保证「改一处全部生效」
      try {
        fs.symlinkSync(mirror, file);
        continue;
      } catch (e) {}
    }
    try {
      fs.writeFileSync(file, JSON.stringify(defaults[entry], null, 2));
    } catch (e) {}
  }
  if (account) {
    const uinFile = path.join(configDir, 'hulibot_' + account + '.json');
    if (!fs.existsSync(uinFile)) {
      try {
        fs.symlinkSync(path.join(configDir, 'hulibot.json'), uinFile);
      } catch (e) {
        try {
          fs.writeFileSync(uinFile, JSON.stringify(defaults['hulibot.json'], null, 2));
        } catch (e2) {}
      }
    }
  }
}

async function waitInstanceRunning(name, timeout) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (instanceState(name).running) return true;
    await sleep(500);
  }
  return instanceState(name).running;
}

// 从已在运行的 QQ 进程反推可执行文件路径，安装目录不在 /opt/QQ 时也能用
function runningQqBinary() {
  let pids = [];
  try {
    pids = fs.readdirSync('/proc').filter((d) => /^\d+$/.test(d));
  } catch (e) {
    return '';
  }
  for (const p of pids) {
    try {
      const argv = fs.readFileSync('/proc/' + p + '/cmdline', 'utf-8').split('\0').filter(Boolean);
      if (!argv.includes('--no-sandbox')) continue;
      let cwd = '/';
      try {
        cwd = fs.readlinkSync('/proc/' + p + '/cwd');
      } catch (e) {}
      const found = [];
      try {
        const exe = fs.readlinkSync('/proc/' + p + '/exe');
        if (exe.endsWith('/qq')) found.push(exe);
      } catch (e) {}
      // 通过脚本包装启动时 exe 是解释器，退回到 argv 里的 ./qq 路径
      for (const arg of argv) {
        if (arg === 'qq' || arg.endsWith('/qq')) {
          found.push(path.resolve(cwd, arg));
          break;
        }
      }
      for (const candidate of found) {
        if (fs.existsSync(candidate)) return candidate;
      }
    } catch (e) {}
  }
  return '';
}

function qqBinaryCandidates() {
  const list = [
    process.env.PANEL_QQ_BINARY,
    process.env.HULIBOT_QQ_BINARY,
    runningQqBinary(),
    '/opt/QQ/qq'
  ].filter(Boolean);
  return [...new Set(list)];
}

function resolveQqBinary() {
  for (const candidate of qqBinaryCandidates()) {
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch (e) {}
  }
  return '';
}

// 面板拉起的副实例需要一个可用的 X display。
// 主实例可能由 xvfb-run 托管（带 -auth），此时不能再让副实例连 :99，
// 否则会报 "Missing X server or $DISPLAY"。优先复用无鉴权的 :99，
// 否则单独起一个 :98 供副实例使用。
let instanceDisplayCache = '';
function xvfbWithoutAuth(display) {
  // 直接读 /proc，避免 pgrep 把包装它的 shell 命令行也匹配进来
  try {
    for (const pid of fs.readdirSync('/proc')) {
      if (!/^\d+$/.test(pid)) continue;
      let cmd = '';
      try {
        cmd = fs.readFileSync('/proc/' + pid + '/cmdline', 'utf-8').replace(/\0/g, ' ').trim();
      } catch (e) {
        continue;
      }
      if (cmd.includes('Xvfb ' + display + ' ') && !cmd.includes(' -auth ')) return true;
    }
  } catch (e) {}
  return false;
}

async function ensureInstanceDisplay() {
  if (instanceDisplayCache) return instanceDisplayCache;
  for (const display of [':99', ':98']) {
    if (xvfbWithoutAuth(display)) {
      instanceDisplayCache = display;
      return display;
    }
  }
  const display = process.env.PANEL_INSTANCE_DISPLAY || ':98';
  const socket = '/tmp/.X11-unix/X' + display.replace(':', '');
  try {
    const child = spawn(process.env.XVFB_BIN || 'Xvfb', [display, '-screen', '0', '1280x800x24', '-nolisten', 'tcp'], {
      detached: true,
      stdio: 'ignore'
    });
    child.on('error', () => {});
    child.unref();
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline && !fs.existsSync(socket)) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } catch (e) {}
  instanceDisplayCache = fs.existsSync(socket) ? display : (process.env.DISPLAY || display);
  return instanceDisplayCache;
}

// 同名实例正在启动时复用同一个 Promise，避免并发点击拉起两份进程
const startingInstances = new Map();

function spawnInstance(name) {
  const dir = instanceDir(name);
  if (!fs.existsSync(dir)) return Promise.resolve({ error: '实例 ' + name + ' 不存在' });
  const st = instanceState(name);
  if (st.running) {
    return Promise.resolve({ alreadyRunning: true, running: true, port: st.port, pid: st.pid });
  }
  const inflight = startingInstances.get(name);
  if (inflight) return inflight;
  const qqBinary = resolveQqBinary();
  if (!qqBinary) {
    const tried = qqBinaryCandidates().join(', ') || '/opt/QQ/qq';
    return Promise.resolve({
      error: '未找到可执行的 QQ（已检查: ' + tried + '）。当前环境没有安装 QQ 时无法启动实例，预览环境只能查看界面。'
    });
  }
  const task = doSpawnInstance(name, qqBinary).finally(() => startingInstances.delete(name));
  startingInstances.set(name, task);
  return task;
}

async function doSpawnInstance(name, qqBinary) {
  const dir = instanceDir(name);
  const st = instanceState(name);
  const cfg = st.cfg;
  // 缺失、长度不足或命中历史公开弱口令时轮换为每实例独立强随机 token，并落盘。
  // 轮换后旧凭证与旧链接立即失效，攻击者无法再用公开口令接管实例。
  if (isWeakInstanceToken(cfg.token)) {
    cfg.token = generateInstanceToken();
    console.warn('[panel] 实例 ' + name + ' 的 WebUI token 缺失或为已知弱口令，已轮换为随机 token');
  }
  if (!cfg.port || !(await isPortFree(cfg.port))) cfg.port = await pickInstancePort();
  if (cfg.autoStart === undefined) cfg.autoStart = true;
  // 面板与实例之间全部走 127.0.0.1；通配监听统一收敛到回环，
  // 需要对外暴露时由部署方显式设置 PANEL_INSTANCE_ALLOW_PUBLIC_HOST=1。
  cfg.host = resolveInstanceHost(cfg.host);
  writeInstanceConfig(name, cfg);
  // 所有实例都加载插件：代码共享、设置共享，状态按实例隔离
  enableInstancePlugins(name);
  fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
  // 清掉上一次的运行时记录，避免旧的 pid 让「运行中」判断失真
  fs.writeFileSync(path.join(dir, 'config/webui-runtime.json'), '{}');
  const short = name === 'hulibot' ? 'main' : name.replace(/^hulibot-/, '');
  const homeRoot = process.env.PANEL_INSTANCE_HOME_ROOT || os.homedir();
  const home = path.join(homeRoot, '.config-' + short);
  fs.mkdirSync(home, { recursive: true });
  const display = await ensureInstanceDisplay();
  console.log('[panel] spawn ' + name + ' DISPLAY=' + display);
  const logFd = fs.openSync(path.join(dir, 'logs/instance.log'), 'a');
  const child = spawn(qqBinary, ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'], {
    cwd: path.dirname(qqBinary),
    env: {
      ...process.env,
      HOME: home,
      HULIBOT_WORKDIR: dir,
      DISPLAY: display,
      TZ: process.env.TZ || 'Asia/Shanghai'
    },
    detached: true,
    stdio: ['ignore', logFd, logFd]
  });
  child.on('error', (e) => {
    console.log('[panel] spawn ' + name + ' error: ' + ((e && e.message) || e));
  });
  child.unref();
  fs.closeSync(logFd);
  const ready = await waitInstanceRunning(name, INSTANCE_START_TIMEOUT);
  return {
    started: ready,
    running: ready,
    pid: child.pid,
    port: readInstanceConfig(name).port
  };
}

function normalizeInstanceName(raw) {
  const name = String(raw || '').trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return '';
  if (name === 'hulibot' || name.startsWith('hulibot-')) return name;
  return 'hulibot-' + name;
}

async function createInstance(rawName, account) {
  const name = String(rawName || '').trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return { error: '实例名只能包含小写字母、数字和连字符' };
  const short = name === 'hulibot' ? '' : name.replace(/^hulibot-/, '');
  if (!short) return { error: '实例名不能与主实例重名' };
  if (account && !/^\d{5,12}$/.test(account)) return { error: '账号格式不正确' };
  const dirName = 'hulibot-' + short;
  const dir = instanceDir(dirName);
  if (fs.existsSync(dir)) return { error: '实例 ' + short + ' 已存在' };
  fs.mkdirSync(path.join(dir, 'config'), { recursive: true });
  const port = await pickInstancePort();
  // 每个实例使用独立强随机 token，互不通用
  const token = generateInstanceToken();
  writeInstanceConfig(dirName, {
    port,
    host: '127.0.0.1',
    token,
    autoLoginAccount: account || '',
    autoStart: true
  });
  seedInstanceConfigs(dirName, account);
  enableInstancePlugins(dirName);
  const started = await spawnInstance(dirName);
  if (started.error) {
    // 启动失败时把半成品移到 /tmp，避免同名目录导致下次创建一直报「已存在」
    const failedRoot = '/tmp/hulibot-create-failed';
    try {
      fs.mkdirSync(failedRoot, { recursive: true });
      fs.renameSync(dir, path.join(failedRoot, dirName + '-' + Date.now()));
    } catch (e) {}
    return { error: started.error };
  }
  return {
    name: dirName,
    workdir: dir,
    port: readInstanceConfig(dirName).port,
    token,
    autoStart: true,
    started: !!started.running
  };
}

async function removeInstance(rawName) {
  const name = normalizeInstanceName(rawName);
  if (!name) return { error: 'bad name', status: 400 };
  const dir = instanceDir(name);
  if (!fs.existsSync(dir)) return { error: 'not found', status: 404 };
  const stopped = stopInstance(name);
  await waitInstanceStopped(name, 8000);
  const target = path.join('/tmp/hulibot-removed', name + '-' + Date.now());
  fs.mkdirSync('/tmp/hulibot-removed', { recursive: true });
  try {
    fs.renameSync(dir, target);
  } catch (e) {
    return { error: String((e && e.message) || e), status: 500 };
  }
  instanceLoginCache.delete(name);
  return { stopped: stopped.supervisorStopped, pid: stopped.pid, movedTo: target };
}

async function startInstanceSafe(name) {
  // 主实例由 supervise_one.sh 负责 Xvfb、dbus 与端口分配，直接调用它
  if (name === 'hulibot' && fs.existsSync('/opt/QQ/supervise_one.sh')) {
    if (!supervisorPid()) startSupervisor();
    const ready = await waitInstanceRunning(name, INSTANCE_START_TIMEOUT);
    return { started: ready, running: ready, port: instanceState(name).port };
  }
  return spawnInstance(name);
}

async function autoStartInstances() {
  if (!AUTOSTART_ENABLED) return;
  for (const name of instanceNames()) {
    const st = instanceState(name);
    if (st.cfg.autoStart === false) continue;
    if (st.running) continue;
    if (name === 'hulibot' && fs.existsSync('/opt/QQ/supervise_one.sh')) {
      if (supervisorPid()) continue;
      console.log('[panel] autostart ' + name + ' via supervisor');
      startSupervisor();
      continue;
    }
    console.log('[panel] autostart ' + name);
    try {
      const r = await spawnInstance(name);
      if (r.error) console.log('[panel] autostart ' + name + ' failed: ' + r.error);
    } catch (e) {
      console.log('[panel] autostart ' + name + ' failed: ' + ((e && e.message) || e));
    }
  }
}

function httpGetJson(port, reqPath) {
  return new Promise((resolve) => {
    const p = http.request({ host: '127.0.0.1', port, path: reqPath, method: 'GET' }, (r) => {
      let d = '';
      r.on('data', (c) => (d += c));
      r.on('end', () => {
        try {
          resolve(JSON.parse(d));
        } catch (e) {
          resolve(null);
        }
      });
    });
    p.on('error', () => resolve(null));
    p.setTimeout(20000, () => {
      p.destroy();
      resolve(null);
    });
    p.end();
  });
}

// ==================== 面板插件宿主 ====================
// 面板进程直接加载插件，QQ 实例没运行也能看到插件列表、配置和扩展页面。
const PANEL_PLUGIN_DIR = process.env.PANEL_PLUGIN_DIR || '';
const PANEL_PLUGIN_CONFIG_DIR = process.env.PANEL_PLUGIN_CONFIG_DIR || '/opt/panel/config/plugins';
const PANEL_PLUGIN_STATUS_FILE = process.env.PANEL_PLUGIN_STATUS_FILE || '/opt/panel/config/plugins.json';
const PANEL_STATE_FILE = process.env.PANEL_STATE_FILE || '/opt/panel/config/webui-state.json';
const PANEL_LOG_FILE = process.env.PANEL_LOG_FILE || '/opt/panel/panel.log';

const OFFICIAL_PLUGIN_IDS = new Set([
  'hulibot-plugin-builtin',
  'hulibot-plugin-cleaner',
  'hulibot-plugin-ssqq',
  'hulibot-plugin-qce'
]);

const MIME_TYPES = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8'
};

const pluginHost = { ready: false, loading: null, items: [], error: '' };

function pluginRoots() {
  if (PANEL_PLUGIN_DIR) return [PANEL_PLUGIN_DIR];
  const roots = [];
  for (const dir of ['/opt/panel/plugins', '/opt/hulibot/plugins']) {
    try {
      if (fs.statSync(dir).isDirectory()) roots.push(dir);
    } catch (e) {}
  }
  return roots;
}

const panelLogBuffer = [];
const panelLogSubscribers = new Set();

function appendPanelLog (level, message) {
  const entry = { level, message };
  panelLogBuffer.push(entry);
  if (panelLogBuffer.length > 500) panelLogBuffer.shift();
  for (const listener of panelLogSubscribers) {
    try {
      listener(entry);
    } catch (e) {}
  }
}

function hookConsole () {
  for (const [level, name] of [['info', 'log'], ['warn', 'warn'], ['error', 'error']]) {
    const original = console[name].bind(console);
    console[name] = (...args) => {
      original(...args);
      appendPanelLog(level, args.map((arg) => {
        if (typeof arg === 'string') return arg;
        if (arg instanceof Error) return arg.stack || arg.message;
        try { return JSON.stringify(arg); } catch (e) { return String(arg); }
      }).join(' '));
    };
  }
}

hookConsole();

const PANEL_AUTH_TOKEN = process.env.PANEL_AUTH_TOKEN || '';
const MIN_PANEL_TOKEN_LENGTH = 12;

// 面板自身的公开弱口令摘要（sha256(token + '.hulibot')）。
// 只保留摘要用于识别并强制轮换，避免弱口令明文继续留在代码里。
const WEAK_PANEL_TOKEN_HASHES = new Set([
  '9d9a33d3aa48d2d04af38fd8082fc7419faf2beab4ab9cf4f25468c38d68e162',
  '5b9f26566dd3d16ad1d114ca606b0e0f8260a25364b1ac899a61eefc68d811a1',
  '6dac63d6d7b94e46e4f1d34a4ff481c33ff5315c959c2597d7dae37adc1e316f'
]);

function hashPanelToken (token) {
  return crypto.createHash('sha256').update(String(token) + '.hulibot').digest('hex');
}

// 只接受「已持久化的强口令哈希」或「显式配置且非弱口令的环境变量」。
// 两者都缺失时返回空串，鉴权一律拒绝，避免退化成公开可算的哈希。
function expectedPanelTokenHash () {
  const stored = panelState().authTokenHash;
  if (stored && !WEAK_PANEL_TOKEN_HASHES.has(stored)) return stored;
  if (PANEL_AUTH_TOKEN) {
    const hash = hashPanelToken(PANEL_AUTH_TOKEN);
    if (!WEAK_PANEL_TOKEN_HASHES.has(hash)) return hash;
  }
  return '';
}

// 面板鉴权必须落到一个强口令上：
// - 显式设置 PANEL_AUTH_TOKEN 且非弱口令时直接使用；
// - 持久化状态里的口令命中弱口令或缺失时，强制轮换为随机口令并写入口令文件；
// - 旧部署若把 PANEL_ALLOW_DEFAULT_TOKEN=1 当作逃生口，会在这里被忽略并触发轮换。
function ensurePanelToken () {
  const state = panelState();
  const configured = process.env.PANEL_AUTH_TOKEN || '';

  // 环境变量优先：合法时同步进持久化状态，避免状态里的旧值覆盖新配置
  if (configured && !WEAK_PANEL_TOKEN_HASHES.has(hashPanelToken(configured))) {
    if (state.authTokenHash !== hashPanelToken(configured)) {
      savePanelState({ authTokenHash: hashPanelToken(configured) });
    }
    return;
  }
  // 已有强口令时沿用（明文只存在于首次生成时的口令文件里）
  if (state.authTokenHash && !WEAK_PANEL_TOKEN_HASHES.has(state.authTokenHash)) return;

  const token = crypto.randomBytes(24).toString('base64url');
  savePanelState({ authTokenHash: hashPanelToken(token) });
  const tokenFile = path.join(path.dirname(PANEL_STATE_FILE), 'panel-token.txt');
  try {
    fs.mkdirSync(path.dirname(tokenFile), { recursive: true });
    fs.writeFileSync(tokenFile, token + '\n', { encoding: 'utf-8', mode: 0o600 });
  } catch (e) {
    console.error('[panel] 写入口令文件失败:', e);
  }
  console.warn('[panel] 面板口令缺失或为已知弱口令，已轮换为随机口令: ' + token);
  console.warn('[panel] 口令同时写入 ' + tokenFile + '（权限 600），请妥善保存。');
}

function instanceConfigDir () {
  const dir = process.env.PANEL_INSTANCE_CONFIG_DIR || '/opt/hulibot/config';
  try {
    if (fs.statSync(dir).isDirectory()) return dir;
  } catch (e) {}
  return '';
}

function mirrorInstanceConfig (name, patch) {
  const dir = instanceConfigDir();
  if (!dir) return;
  const file = path.join(dir, name);
  const current = readJsonFile(file, {}) || {};
  writeJsonFile(file, { ...current, ...patch });
}

function panelState () {
  return readJsonFile(PANEL_STATE_FILE, {}) || {};
}

function savePanelState (patch) {
  const next = { ...panelState(), ...patch };
  writeJsonFile(PANEL_STATE_FILE, next);
  return next;
}

function defaultHulibotConfig () {
  return {
    fileLog: false,
    consoleLog: true,
    fileLogLevel: 'debug',
    consoleLogLevel: 'info',
    packetBackend: 'auto',
    packetServer: '',
    o3HookMode: 0,
    autoTimeSync: true,
    bypass: {
      hook: true,
      window: true,
      module: true,
      process: true,
      container: true,
      js: true
    }
  };
}

function defaultWebUIConfig () {
  return {
    host: '::',
    port: 1314,
    loginRate: 10,
    disableWebUI: false,
    accessControlMode: 'none',
    ipWhitelist: [],
    ipBlacklist: [],
    enableXForwardedFor: false
  };
}

function defaultOB11Config () {
  return {
    network: {
      httpServers: [],
      httpSseServers: [],
      httpClients: [],
      websocketServers: [],
      websocketClients: [],
      plugins: []
    },
    musicSignUrl: '',
    enableLocalFile2Url: false,
    parseMultMsg: false,
    imageDownloadProxy: '',
    timeout: {
      baseTimeout: 10000,
      uploadSpeedKBps: 256,
      downloadSpeedKBps: 256,
      maxTimeout: 1800000
    }
  };
}

function readJsonFile(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (e) {
    return fallback;
  }
}

function writeJsonFile(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

function pluginStatusConfig() {
  return readJsonFile(PANEL_PLUGIN_STATUS_FILE, {}) || {};
}

function setPluginStatusConfig(id, enable) {
  const cfg = pluginStatusConfig();
  cfg[id] = { ...(cfg[id] || {}), enable: !!enable };
  writeJsonFile(PANEL_PLUGIN_STATUS_FILE, cfg);
}

function pluginDataPath(id) {
  return path.join(PANEL_PLUGIN_CONFIG_DIR, id);
}

function pluginConfigPath(id) {
  return path.join(pluginDataPath(id), 'config.json');
}

function makeHulibotConfig() {
  const item = (type, key, label, def, description, reactive) => ({ key, type, label, default: def, description, reactive });
  return {
    text: (key, label, def, description, reactive) => item('string', key, label, def, description, reactive),
    number: (key, label, def, description, reactive) => item('number', key, label, def, description, reactive),
    boolean: (key, label, def, description, reactive) => item('boolean', key, label, def, description, reactive),
    select: (key, label, options, def, description, reactive) => ({ ...item('select', key, label, def, description, reactive), options }),
    multiSelect: (key, label, options, def, description, reactive) => ({ ...item('multi-select', key, label, def, description, reactive), options }),
    html: (content) => ({ key: `_html_${Math.random().toString(36).slice(2)}`, type: 'html', label: '', default: content }),
    plainText: (content) => ({ key: `_text_${Math.random().toString(36).slice(2)}`, type: 'text', label: '', default: content }),
    combine: (...items) => items
  };
}

function createRouterRegistry(pluginId, dir) {
  const apiRoutes = [];
  const noAuthRoutes = [];
  const pages = [];
  const staticRoutes = [];
  const memoryRoutes = [];
  const push = (arr) => (method, routePath, handler) => {
    arr.push({ method: String(method).toLowerCase(), path: routePath, handler });
  };
  const api = push(apiRoutes);
  const noAuth = push(noAuthRoutes);
  const registry = {
    api,
    get: (p, h) => api('get', p, h),
    post: (p, h) => api('post', p, h),
    put: (p, h) => api('put', p, h),
    delete: (p, h) => api('delete', p, h),
    apiNoAuth: noAuth,
    getNoAuth: (p, h) => noAuth('get', p, h),
    postNoAuth: (p, h) => noAuth('post', p, h),
    putNoAuth: (p, h) => noAuth('put', p, h),
    deleteNoAuth: (p, h) => noAuth('delete', p, h),
    page: (def) => pages.push(def),
    pages: (defs) => pages.push(...(defs || [])),
    static: (urlPath, localPath) => {
      staticRoutes.push({
        urlPath,
        localPath: path.isAbsolute(localPath) ? localPath : path.join(dir, localPath)
      });
    },
    staticOnMem: (urlPath, files) => memoryRoutes.push({ urlPath, files: files || [] }),
    hasApiRoutes: () => apiRoutes.length > 0,
    hasApiNoAuthRoutes: () => noAuthRoutes.length > 0,
    hasPages: () => pages.length > 0,
    hasStaticRoutes: () => staticRoutes.length > 0 || memoryRoutes.length > 0,
    getPages: () => pages.slice(),
    getStaticRoutes: () => staticRoutes.slice(),
    getMemoryStaticRoutes: () => memoryRoutes.slice(),
    getPluginId: () => pluginId,
    getPluginPath: () => dir
  };
  return { registry, apiRoutes, noAuthRoutes, pages, staticRoutes, memoryRoutes };
}

function findPluginEntry(dir, pkg) {
  const candidates = [pkg && pkg.main, 'index.mjs', 'index.js', 'index.cjs'].filter(Boolean);
  for (const name of candidates) {
    const file = path.join(dir, name);
    try {
      if (fs.statSync(file).isFile()) return file;
    } catch (e) {}
  }
  return '';
}

async function loadPluginItem(dir, statusCfg) {
  const dirName = path.basename(dir);
  const pkg = readJsonFile(path.join(dir, 'package.json'), {}) || {};
  const id = pkg.name || dirName;
  const item = {
    id,
    name: pkg.plugin || pkg.name || dirName,
    version: pkg.version || '0.0.0',
    description: pkg.description || '',
    author: pkg.author || '',
    homepage: pkg.homepage,
    repository: typeof pkg.repository === 'string' ? pkg.repository : (pkg.repository && pkg.repository.url),
    icon: pkg.icon,
    dir,
    pkg,
    module: null,
    ctx: null,
    routes: null,
    status: 'stopped',
    error: ''
  };

  if (!OFFICIAL_PLUGIN_IDS.has(id)) {
    item.error = '不在官方插件白名单内';
    return item;
  }

  const enable = !(statusCfg[id] && statusCfg[id].enable === false);
  if (!enable) {
    item.status = 'disabled';
    return item;
  }

  const entry = findPluginEntry(dir, pkg);
  if (!entry) {
    item.error = '找不到插件入口文件';
    return item;
  }

  try {
    const mod = await import('file://' + entry + '?v=' + Date.now());
    if (!mod || typeof mod.plugin_init !== 'function') {
      item.error = '插件缺少 plugin_init';
      return item;
    }

    const dataPath = pluginDataPath(id);
    fs.mkdirSync(dataPath, { recursive: true });
    const routes = createRouterRegistry(id, dir);
    const logger = {
      log: (...a) => console.log(`[Plugin: ${id}]`, ...a),
      debug: (...a) => console.log(`[Plugin: ${id}]`, ...a),
      info: (...a) => console.log(`[Plugin: ${id}]`, ...a),
      warn: (...a) => console.warn(`[Plugin: ${id}]`, ...a),
      error: (...a) => console.error(`[Plugin: ${id}]`, ...a)
    };
    const ctx = {
      pluginName: item.name,
      pluginPath: dir,
      dataPath,
      configPath: pluginConfigPath(id),
      adapterName: 'panel',
      logger,
      HulibotConfig: makeHulibotConfig(),
      router: routes.registry,
      core: {
        selfInfo: {},
        apis: {
          UserApi: {
            getCookies: async () => { throw new Error('QQ 未登录'); },
            getUserDetailInfoByUin: async () => { throw new Error('QQ 未登录'); }
          },
          FriendApi: {
            getBuddyReq: async () => { throw new Error('QQ 未登录'); },
            handleFriendRequest: async () => { throw new Error('QQ 未登录'); }
          }
        },
        context: {}
      },
      actions: {
        call: async () => {
          throw new Error('QQ 未登录');
        }
      },
      pluginManager: {
        config: {},
        getPluginExports: () => undefined
      },
      getPluginExports: () => undefined
    };

    await mod.plugin_init(ctx);
    item.module = mod;
    item.ctx = ctx;
    item.routes = routes;
    item.status = 'active';
  } catch (e) {
    item.status = 'stopped';
    item.error = String((e && e.message) || e);
    console.error(`[Plugin: ${id}] 加载失败:`, item.error);
  }
  return item;
}

function loadPanelPlugins() {
  if (pluginHost.loading) return pluginHost.loading;
  pluginHost.loading = (async () => {
    const roots = pluginRoots();
    const statusCfg = pluginStatusConfig();
    const items = [];
    const seen = new Set();
    for (const root of roots) {
      let names = [];
      try {
        names = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
      } catch (e) {
        continue;
      }
      for (const name of names) {
        const item = await loadPluginItem(path.join(root, name), statusCfg);
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        items.push(item);
      }
    }
    if (!roots.length) {
      pluginHost.error = '插件目录不存在';
      console.log('[panel] ' + pluginHost.error);
    }
    pluginHost.items = items;
    pluginHost.error = '';
    pluginHost.ready = true;
    console.log(`[panel] 已加载 ${items.filter((i) => i.status === 'active').length}/${items.length} 个插件`);
  })().catch((e) => {
    pluginHost.error = String((e && e.message) || e);
    console.error('[panel] 插件加载失败:', pluginHost.error);
  });
  return pluginHost.loading;
}

function pluginById(id) {
  return pluginHost.items.find((p) => p.id === id);
}

function pluginIconPath(item) {
  if (item.pkg && item.pkg.icon) {
    const file = path.join(item.dir, item.pkg.icon);
    try {
      if (fs.statSync(file).isFile()) return file;
    } catch (e) {}
  }
  const cached = path.join(pluginDataPath(item.id), 'icon.png');
  try {
    if (fs.statSync(cached).isFile()) return cached;
  } catch (e) {}
  return '';
}

function sendJson(res, code, data, message = '') {
  if (res.headersSent) {
    try { res.end(); } catch (e) {}
    return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ code, data, message }));
}

function readBody(req, limit = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseBody(buf, contentType) {
  const text = buf.toString('utf-8');
  if (/application\/json/i.test(contentType || '')) {
    try { return JSON.parse(text); } catch (e) { return {}; }
  }
  if (/application\/x-www-form-urlencoded/i.test(contentType || '')) {
    return Object.fromEntries(new URLSearchParams(text));
  }
  return buf.length ? text : undefined;
}

function matchRoute(pattern, pathname) {
  const pat = String(pattern || '').split('/').filter(Boolean);
  const seg = String(pathname || '').split('/').filter(Boolean);
  const params = {};
  for (let i = 0; i < pat.length; i++) {
    const p = pat[i];
    if (p === '*') {
      params['0'] = seg.slice(i).join('/');
      return params;
    }
    if (i >= seg.length) return null;
    if (p.startsWith(':')) {
      params[p.slice(1)] = decodeURIComponent(seg[i]);
    } else if (p.toLowerCase() !== seg[i].toLowerCase()) {
      return null;
    }
  }
  return seg.length === pat.length ? params : null;
}

function serveFile(res, file) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch (e) {
    sendJson(res, -1, null, '文件不存在');
    return;
  }
  if (!stat.isFile()) {
    sendJson(res, -1, null, '文件不存在');
    return;
  }
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(file).pipe(res);
}

async function dispatchPluginRoute(req, res, item, subPath, url) {
  const wrappedReq = {
    path: subPath,
    method: req.method,
    query: Object.fromEntries(url.searchParams),
    headers: req.headers,
    params: {},
    body: undefined,
    raw: req
  };
  const contentType = req.headers['content-type'] || '';
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    try {
      wrappedReq.body = parseBody(await readBody(req), contentType);
    } catch (e) {
      sendJson(res, -1, null, String((e && e.message) || e));
      return;
    }
  }
  let wrapped = null;
  const wrappedRes = {
    status(code) {
      res.statusCode = code;
      return wrappedRes;
    },
    json(data) {
      if (res.headersSent) {
        try { res.end(); } catch (e) {}
        return;
      }
      res.writeHead(res.statusCode || 200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    },
    send(data) {
      if (res.headersSent) {
        try { res.end(); } catch (e) {}
        return;
      }
      res.writeHead(res.statusCode || 200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    },
    setHeader(name, value) {
      try { res.setHeader(name, value); } catch (e) {}
      return wrappedRes;
    },
    sendFile(file) {
      serveFile(res, file);
    },
    redirect(target) {
      res.writeHead(302, { Location: target });
      res.end();
    },
    raw: res
  };
  wrapped = wrappedRes;

  const routes = [...item.routes.noAuthRoutes, ...item.routes.apiRoutes];
  for (const route of routes) {
    if (route.method !== 'all' && route.method !== String(req.method).toLowerCase()) continue;
    const params = matchRoute(route.path, subPath);
    if (!params) continue;
    wrappedReq.params = params;
    try {
      await route.handler(wrappedReq, wrapped, () => {});
    } catch (e) {
      const raw = String((e && e.message) || e);
      const needLogin = /(getCookies|msgService|GroupApi|UserApi|selfInfo|FriendApi|session)/.test(raw);
      if (!res.headersSent) {
        sendJson(res, -1, null, needLogin ? 'QQ 未登录，无法执行该操作' : `Plugin error: ${raw}`);
      }
    }
    return;
  }
  sendJson(res, -1, null, `插件 ${item.id} 没有匹配的路由: ${req.method} ${subPath}`);
}

function pluginListPayload() {
  const plugins = [];
  const extensionPages = [];
  for (const item of pluginHost.items) {
    const routes = item.routes;
    plugins.push({
      name: item.name,
      id: item.id,
      version: item.version,
      description: item.description,
      author: item.author,
      status: item.status === 'active' ? 'active' : (item.status === 'disabled' ? 'disabled' : 'stopped'),
      hasConfig: !!(item.module && (item.module.plugin_config_schema || item.module.plugin_config_ui)),
      hasPages: !!(routes && routes.pages.length),
      homepage: item.homepage,
      repository: item.repository,
      icon: pluginIconPath(item) ? `/api/Plugin/Icon/${encodeURIComponent(item.id)}` : undefined,
      error: item.error || undefined
    });
    if (routes && routes.pages.length) {
      for (const page of routes.pages) {
        extensionPages.push({
          pluginId: item.id,
          pluginName: item.name,
          path: page.path,
          title: page.title,
          icon: page.icon,
          description: page.description
        });
      }
    }
  }
  return { plugins, pluginManagerNotFound: false, extensionPages };
}

async function pluginGetConfig(item) {
  if (item.module && typeof item.module.plugin_get_config === 'function' && item.ctx) {
    try {
      return await item.module.plugin_get_config(item.ctx);
    } catch (e) {}
  }
  return readJsonFile(pluginConfigPath(item.id), {}) || {};
}

async function serveExtConfig (req, res, id) {
  await loadPanelPlugins();
  const item = pluginById(id);
  if (!item) {
    sendJson(res, -1, null, '插件不存在: ' + id);
    return;
  }
  if (req.method === 'GET') {
    sendJson(res, 0, await pluginGetConfig(item));
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, -1, null, '仅支持 GET/POST');
    return;
  }
  try {
    const next = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
    await pluginSetConfig(item, next);
    sendJson(res, 0, await pluginGetConfig(item), 'success');
  } catch (e) {
    sendJson(res, -1, null, String((e && e.message) || e));
  }
}

async function pluginSetConfig(item, patch) {
  if (item.module && typeof item.module.plugin_set_config === 'function' && item.ctx) {
    await item.module.plugin_set_config(item.ctx, patch);
    return;
  }
  const file = pluginConfigPath(item.id);
  const current = readJsonFile(file, {}) || {};
  Object.assign(current, patch || {});
  writeJsonFile(file, current);
}

let sched = { enabled: false, time: '00:00', panelScheduled: false, markedToday: false, today: '' };
let lastTrigger = 0;

setInterval(async () => {
  try {
    const port = instancePort();
    if (port) {
      const r = await httpGetJson(port, '/plugin/hulibot-plugin-builtin/api/qqsign/schedule');
      if (r && r.code === 0 && r.data) sched = r.data;
    }
    if (!sched.enabled || !sched.panelScheduled) return;
    const parts = String(sched.time || '00:00').split(':');
    const dueMin = (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
    const now = new Date();
    if (now.getHours() * 60 + now.getMinutes() < dueMin) return;
    if (sched.markedToday) return;
    if (Date.now() - lastTrigger < 5 * 60 * 1000) return;
    const p2 = instancePort();
    if (!p2) return;
    lastTrigger = Date.now();
    console.log('[scheduler] trigger run at ' + now.toTimeString().slice(0, 5));
    await httpGetJson(p2, '/plugin/hulibot-plugin-builtin/api/qqsign/run');
  } catch (e) {
    console.log('[scheduler] error: ' + ((e && e.message) || e));
  }
}, 60000);

const server = http.createServer((req, res) => {
  handle(req, res).catch((e) => {
    console.log('[panel] handler error: ' + ((e && e.message) || e));
    try {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: -1, message: 'internal error' }));
      } else {
        res.end();
      }
    } catch (e2) {}
  });
});

// 面板鉴权：敏感路由强制校验 Bearer token、?token= 或登录会话 Cookie
// 有效 token 由 PANEL_AUTH_TOKEN 环境变量指定；未配置时首次启动自动生成随机口令
// 同时接受 UI 修改后的持久化 token（通过 hash 比对）
const PANEL_SESSION_COOKIE = 'hulibot_panel_session';

function parseCookies (req) {
  const raw = req.headers['cookie'];
  const out = {};
  if (!raw || typeof raw !== 'string') return out;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    if (!k) continue;
    try {
      out[k] = decodeURIComponent(part.slice(idx + 1).trim());
    } catch (e) {
      out[k] = part.slice(idx + 1).trim();
    }
  }
  return out;
}

function safeEqual (a, b) {
  const bufA = Buffer.from(String(a), 'utf-8');
  const bufB = Buffer.from(String(b), 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function panelAuthOk (req, url) {
  const auth = req.headers['authorization'] || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const queryToken = typeof url.searchParams.get('token') === 'string' ? url.searchParams.get('token') : '';
  const cookieToken = parseCookies(req)[PANEL_SESSION_COOKIE] || '';
  const token = bearer || queryToken || cookieToken;
  if (!token) return false;
  const expected = expectedPanelTokenHash();
  if (!expected) return false;
  // 登录返回的凭证即当前口令哈希；同时接受直接用明文口令作为凭证
  if (safeEqual(token, expected)) return true;
  if (safeEqual(hashPanelToken(token), expected)) return true;
  return false;
}
const PANEL_PUBLIC_API = new Set(['/api/auth/login', '/api/auth/check']);

// 默认拒绝：除登录页与静态资源外，所有会触达实例或读写配置的路由都必须鉴权。
// 覆盖 /api/*、/plugin/*（含 /plugin/{id}/api 运行时接口）、/Plugin/ext/*（含无 /api 前缀写法）、/astrbot/*。
function requiresPanelAuth (pathname) {
  if (PANEL_PUBLIC_API.has(pathname)) return false;
  if (pathname.startsWith('/api/')) return true;
  if (pathname === '/Plugin' || pathname.startsWith('/Plugin/')) return true;
  if (pathname === '/plugin' || pathname.startsWith('/plugin/')) return true;
  if (pathname === '/astrbot' || pathname.startsWith('/astrbot/')) return true;
  return false;
}

// 实例代理仅允许前端代管实例所需的三类接口，禁止借道访问 File/Process/Plugin/Tools 等高危接口
const PROXY_ALLOWED_PREFIXES = ['/QQLogin/', '/OB11Config/', '/HulibotConfig/'];

function proxySubPathAllowed (subPath) {
  if (typeof subPath !== 'string' || !subPath.startsWith('/')) return false;
  if (subPath.includes('..') || subPath.includes('//') || subPath.includes('\\')) return false;
  return PROXY_ALLOWED_PREFIXES.some((prefix) => subPath.startsWith(prefix));
}

function sendUnauthorized (res) {
  res.writeHead(401, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ code: -1, message: '未授权' }));
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/login') {
    res.writeHead(302, { Location: '/' });
    res.end();
    return;
  }

  // 敏感路由强制鉴权（登录接口与静态资源除外）
  if (requiresPanelAuth(url.pathname) && !panelAuthOk(req, url)) {
    sendUnauthorized(res);
    return;
  }


  if (url.pathname === '/') {
    res.writeHead(302, { Location: '/webui/' });
    res.end();
    return;
  }
  if (url.pathname === '/api/instances') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: listInstances() }));
    return;
  }
  if (url.pathname === '/api/restart' && req.method === 'POST') {
    const pids = sh("pgrep -f '^\\./qq --no-sandbox'").split('\n').filter(Boolean);
    for (const p of pids) {
      try {
        process.kill(Number(p), 'SIGTERM');
      } catch (e) {}
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: { killed: pids.length } }));
    return;
  }
  if (url.pathname === '/api/Instances/Remove' && req.method === 'POST') {
    let body = {};
    try {
      body = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
    } catch (e) {}
    const r = await removeInstance(String(body.name || ''));
    if (r.error) {
      sendJson(res, -1, null, r.error);
      return;
    }
    sendJson(res, 0, r, 'removed');
    return;
  }
  if (url.pathname === '/api/start' && req.method === 'POST') {
    const started = startSupervisor();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: { started } }));
    return;
  }
  if (url.pathname === '/api/Instances/GetInstances' || url.pathname === '/api/Instances/GetInstance') {
    const instances = await listInstances();
    sendJson(res, 0, { instances, currentPort: instancePort() });
    return;
  }
  if (url.pathname === '/api/Instances/Create' && req.method === 'POST') {
    let body = {};
    try {
      body = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
    } catch (e) {}
    const r = await createInstance(body.name, String(body.account || '').trim());
    if (r.error) {
      sendJson(res, -1, null, r.error);
      return;
    }
    if (!r.started) {
      sendJson(res, -1, null, '实例已创建，但启动超时，请在列表中重试或查看日志: ' + path.join(r.workdir, 'logs/instance.log'));
      return;
    }
    sendJson(res, 0, r, 'created');
    return;
  }
  if (url.pathname === '/api/Instances/Start' && req.method === 'POST') {
    let body = {};
    try {
      body = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
    } catch (e) {}
    const name = normalizeInstanceName(String(body.name || ''));
    if (!name) {
      sendJson(res, -1, null, '实例名不合法');
      return;
    }
    const r = await startInstanceSafe(name);
    if (r.error) {
      sendJson(res, -1, null, r.error);
      return;
    }
    if (!r.running) {
      sendJson(res, -1, null, '实例启动失败或超时，请查看实例日志: ' + path.join(instanceDir(name), 'logs/instance.log'));
      return;
    }
    sendJson(res, 0, { running: true, port: r.port, pid: r.pid }, r.alreadyRunning ? 'already running' : 'started');
    return;
  }
  if (url.pathname === '/api/Instances/Stop' && req.method === 'POST') {
    let body = {};
    try {
      body = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
    } catch (e) {}
    const name = normalizeInstanceName(String(body.name || ''));
    if (!name) {
      sendJson(res, -1, null, '实例名不合法');
      return;
    }
    if (!fs.existsSync(instanceDir(name))) {
      sendJson(res, -1, null, '实例 ' + name + ' 不存在');
      return;
    }
    const r = stopInstance(name);
    const stopped = await waitInstanceStopped(name, 8000);
    sendJson(res, 0, { stopped, pid: r.pid }, stopped ? 'stopped' : 'stopping');
    return;
  }
  if (url.pathname === '/api/Instances/SetAutoStart' && req.method === 'POST') {
    let body = {};
    try {
      body = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
    } catch (e) {}
    const name = normalizeInstanceName(String(body.name || ''));
    if (!name || !fs.existsSync(instanceDir(name))) {
      sendJson(res, -1, null, '实例不存在');
      return;
    }
    const cfg = readInstanceConfig(name);
    cfg.autoStart = body.autoStart !== false;
    writeInstanceConfig(name, cfg);
    sendJson(res, 0, { autoStart: cfg.autoStart }, 'success');
    return;
  }
  if (url.pathname.startsWith('/api/Instances/Proxy/')) {
    const rest = url.pathname.slice('/api/Instances/Proxy/'.length);
    const slash = rest.indexOf('/');
    const rawName = slash >= 0 ? rest.slice(0, slash) : rest;
    const subPath = slash >= 0 ? rest.slice(slash) : '/';
    if (!proxySubPathAllowed(subPath)) {
      sendJson(res, -1, null, '代理接口不在白名单内: ' + subPath);
      return;
    }
    const name = normalizeInstanceName(decodeURIComponent(rawName));
    const st = name ? instanceState(name) : null;
    if (!name || !st || !st.running || !st.port) {
      sendJson(res, -1, null, '实例未运行: ' + (name || rawName));
      return;
    }
    const cred = await instanceCredential(st.port, st.cfg.token || '');
    if (!cred) {
      sendJson(res, -1, null, '实例鉴权失败: ' + name);
      return;
    }
    try {
      const raw = await readBody(req);
      const init = {
        method: req.method,
        headers: { 'Content-Type': req.headers['content-type'] || 'application/json', Authorization: 'Bearer ' + cred },
        signal: AbortSignal.timeout(30000)
      };
      if (req.method !== 'GET' && req.method !== 'HEAD') init.body = raw;
      let upstream = await fetch('http://127.0.0.1:' + st.port + '/api' + subPath + url.search, init);
      // 实例重启后旧凭证会失效，清缓存重试一次
      if (upstream.status === 401) {
        instanceCredentialCache.delete(st.port + ':' + (st.cfg.token || ''));
        const fresh = await instanceCredential(st.port, st.cfg.token || '');
        if (fresh) {
          init.headers.Authorization = 'Bearer ' + fresh;
          upstream = await fetch('http://127.0.0.1:' + st.port + '/api' + subPath + url.search, init);
        }
      }
      const text = await upstream.text();
      res.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type') || 'application/json' });
      res.end(text);
    } catch (e) {
      sendJson(res, -1, null, '代理请求失败: ' + String((e && e.message) || e));
    }
    return;
  }
  if (url.pathname === '/api/auth/check' && !instancePort()) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: true, message: 'success' }));
    return;
  }
  if (url.pathname === '/api/auth/login' && !instancePort()) {
    let body = {};
    try {
      body = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
    } catch (e) {}
    const expected = expectedPanelTokenHash();
    if (!expected || typeof body.hash !== 'string' || !safeEqual(body.hash, expected)) {
      sendJson(res, -1, null, '密码错误');
      return;
    }
    // 返回当前口令哈希作为访问凭证；改密后旧凭证自动失效
    // 同时下发会话 Cookie，供浏览器直接加载插件页面/静态资源/图标等无法携带 Authorization 头的请求
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Set-Cookie': PANEL_SESSION_COOKIE + '=' + encodeURIComponent(expected) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800'
    });
    res.end(JSON.stringify({ code: 0, data: { Credential: expected }, message: '' }));
    return;
  }
  if (url.pathname === '/api/auth/update_token' && !instancePort()) {
    let body = {};
    try {
      body = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
    } catch (e) {}
    if (!body.newToken || typeof body.newToken !== 'string') {
      sendJson(res, -1, null, '新密码不能为空');
      return;
    }
    const expected = expectedPanelTokenHash();
    if (!expected || !safeEqual(hashPanelToken(body.oldToken), expected)) {
      sendJson(res, -1, null, '原密码错误');
      return;
    }
    const nextHash = hashPanelToken(body.newToken);
    if (WEAK_PANEL_TOKEN_HASHES.has(nextHash) || String(body.newToken).length < MIN_PANEL_TOKEN_LENGTH) {
      sendJson(res, -1, null, '新密码过弱，请使用至少 ' + MIN_PANEL_TOKEN_LENGTH + ' 位且非常见弱口令');
      return;
    }
    savePanelState({ authTokenHash: nextHash });
    sendJson(res, 0, true, 'success');
    return;
  }
  if (url.pathname === '/api/base/GetHulibotVersion' && !instancePort()) {
    const pkgPath = ['/opt/hulibot/package.json', path.join(process.cwd(), 'package.json')]
      .find((file) => {
        try { return fs.statSync(file).isFile(); } catch (e) { return false; }
      });
    const pkg = (pkgPath && readJsonFile(pkgPath, null)) || {};
    sendJson(res, 0, {
      name: pkg.name || 'hulibot',
      version: pkg.version || 'unknown',
      private: pkg.private !== false,
      type: pkg.type || 'module',
      scripts: pkg.scripts || {},
      dependencies: pkg.dependencies || {},
      devDependencies: pkg.devDependencies || {}
    });
    return;
  }
  if (url.pathname === '/api/base/GetSysStatusRealTime' && !instancePort()) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    const status = () => {
      const totalMb = os.totalmem() / 1024 / 1024;
      const usedMb = (os.totalmem() - os.freemem()) / 1024 / 1024;
      const cpus = os.cpus();
      return {
        cpu: {
          core: cpus.length,
          model: (cpus[0] && cpus[0].model) || 'unknown',
          speed: cpus[0] ? (cpus[0].speed / 1000).toFixed(2) : '0',
          usage: { system: '0', qq: '0' }
        },
        memory: {
          total: String(Math.round(totalMb)),
          usage: { system: String(Math.round(usedMb)), qq: '0' }
        },
        arch: process.platform + '-' + process.arch
      };
    };
    const send = () => {
      if (!res.writableEnded) res.write('data: ' + JSON.stringify(status()) + '\n\n');
    };
    send();
    const timer = setInterval(send, 3000);
    req.on('close', () => clearInterval(timer));
    return;
  }
  if (url.pathname === '/api/QQLogin/CheckLoginStatus' && !instancePort()) {
    sendJson(res, 0, { isLogin: false, qrcodeurl: '' });
    return;
  }
  if (!instancePort()) {
    const apiExtConfig = url.pathname.match(/^\/api\/Plugin\/ext\/([^/]+)\/config\/?$/);
    if (apiExtConfig) {
      await serveExtConfig(req, res, decodeURIComponent(apiExtConfig[1]));
      return;
    }
    const state = panelState();
    const readJsonBody = async () => {
      try {
        return parseBody(await readBody(req), req.headers['content-type'] || '') || {};
      } catch (e) {
        return {};
      }
    };
    if (url.pathname === '/api/HulibotConfig/GetConfig' && req.method === 'GET') {
      sendJson(res, 0, Object.assign(defaultHulibotConfig(), state.hulibotConfig || {}));
      return;
    }
    if (url.pathname === '/api/HulibotConfig/GetUinConfig' && req.method === 'GET') {
      sendJson(res, 0, Object.assign(defaultHulibotConfig(), state.hulibotConfig || {}));
      return;
    }
    if ((url.pathname === '/api/HulibotConfig/SetConfig' || url.pathname === '/api/HulibotConfig/SetUinConfig') && req.method === 'POST') {
      const body = await readJsonBody();
      const next = Object.assign(defaultHulibotConfig(), state.hulibotConfig || {}, body);
      savePanelState({ hulibotConfig: next });
      mirrorInstanceConfig('hulibot.json', next);
      sendJson(res, 0, null, 'success');
      return;
    }
    if (url.pathname === '/api/WebUIConfig/GetConfig' && req.method === 'GET') {
      sendJson(res, 0, Object.assign(defaultWebUIConfig(), state.webuiConfig || {}));
      return;
    }
    if (url.pathname === '/api/WebUIConfig/UpdateConfig' && req.method === 'POST') {
      const body = await readJsonBody();
      const next = Object.assign(defaultWebUIConfig(), state.webuiConfig || {}, body);
      savePanelState({ webuiConfig: next });
      mirrorInstanceConfig('webui.json', {
        loginRate: next.loginRate,
        disableWebUI: next.disableWebUI,
        accessControlMode: next.accessControlMode,
        ipWhitelist: next.ipWhitelist,
        ipBlacklist: next.ipBlacklist,
        enableXForwardedFor: next.enableXForwardedFor
      });
      sendJson(res, 0, true, 'success');
      return;
    }
    if (url.pathname === '/api/WebUIConfig/GetDisableWebUI' && req.method === 'GET') {
      const conf = Object.assign(defaultWebUIConfig(), state.webuiConfig || {});
      sendJson(res, 0, !!conf.disableWebUI);
      return;
    }
    if (url.pathname === '/api/WebUIConfig/UpdateDisableWebUI' && req.method === 'POST') {
      const body = await readJsonBody();
      const conf = Object.assign(defaultWebUIConfig(), state.webuiConfig || {}, { disableWebUI: !!body.disable });
      savePanelState({ webuiConfig: conf });
      mirrorInstanceConfig('webui.json', { disableWebUI: conf.disableWebUI });
      sendJson(res, 0, conf.disableWebUI, 'success');
      return;
    }
    if (url.pathname === '/api/base/Theme' && req.method === 'GET') {
      sendJson(res, 0, state.theme || { dark: {}, light: {}, fontMode: 'system' });
      return;
    }
    if (url.pathname === '/api/base/SetTheme' && req.method === 'POST') {
      const body = await readJsonBody();
      savePanelState({ theme: body.theme || {} });
      mirrorInstanceConfig('webui.json', { theme: body.theme || {} });
      sendJson(res, 0, true, 'success');
      return;
    }
    if (url.pathname === '/api/OB11Config/GetConfig') {
      const conf = Object.assign(defaultOB11Config(), state.ob11Config || {});
      sendJson(res, 0, conf);
      return;
    }
    if (url.pathname === '/api/OB11Config/SetConfig' && req.method === 'POST') {
      const body = await readJsonBody();
      let conf = body.config;
      if (typeof conf === 'string') {
        try { conf = JSON.parse(conf); } catch (e) { conf = {}; }
      }
      const next = Object.assign(defaultOB11Config(), state.ob11Config || {}, conf || {});
      savePanelState({ ob11Config: next });
      mirrorInstanceConfig('onebot11.json', next);
      sendJson(res, 0, null, 'success');
      return;
    }
  }
  if (!instancePort() && url.pathname === '/api/WebUIConfig/GetClientIP') {
    const ip = (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
    sendJson(res, 0, { ip });
    return;
  }
  if (!instancePort() && url.pathname === '/api/WebUIConfig/GetSSLStatus') {
    sendJson(res, 0, { enabled: false, certExists: false, keyExists: false, certContent: '', keyContent: '' });
    return;
  }
  if (!instancePort() && url.pathname === '/api/auth/2fa/status') {
    sendJson(res, 0, { enable2FA: false, hasSecret: false });
    return;
  }
  if (!instancePort() && /^\/api\/(auth\/(2fa|passkey)|UpdateHulibot|WebUIConfig\/(Upload|Delete)SSLCert)/.test(url.pathname)) {
    sendJson(res, -1, null, '面板模式暂不支持该操作，请启动 QQ 实例后重试');
    return;
  }
  if (!instancePort() && url.pathname === '/api/Process/Restart') {
    sendJson(res, 0, { message: '面板宿主无需重启' });
    return;
  }
  if (!instancePort() && url.pathname === '/api/Plugin/Store/List') {
    sendJson(res, 0, { version: '', updateTime: '', plugins: [] });
    return;
  }
  if (!instancePort() && url.pathname === '/api/Log/GetLogList') {
    sendJson(res, 0, ['panel.log']);
    return;
  }
  if (!instancePort() && url.pathname === '/api/Log/GetLog') {
    let content = '';
    try {
      const stat = fs.statSync(PANEL_LOG_FILE);
      const start = Math.max(0, stat.size - 200 * 1024);
      const fd = fs.openSync(PANEL_LOG_FILE, 'r');
      const buf = Buffer.alloc(stat.size - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      fs.closeSync(fd);
      content = buf.toString('utf-8');
    } catch (e) {
      content = panelLogBuffer.map((entry) => `[${entry.level}] ${entry.message}`).join('\n');
    }
    sendJson(res, 0, content);
    return;
  }
  if (!instancePort() && url.pathname === '/api/Log/GetLogRealTime') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    const write = (entry) => {
      if (!res.writableEnded) res.write('data: ' + JSON.stringify(entry) + '\n\n');
    };
    panelLogBuffer.slice(-100).forEach(write);
    panelLogSubscribers.add(write);
    const keepAlive = setInterval(() => {
      if (!res.writableEnded) res.write(': ping\n\n');
    }, 15000);
    req.on('close', () => {
      clearInterval(keepAlive);
      panelLogSubscribers.delete(write);
    });
    return;
  }
  if (!instancePort() && url.pathname === '/api/Mirror/List') {
    sendJson(res, 0, { fileMirrors: [], rawMirrors: [], customMirror: '', timeout: 0 });
    return;
  }
  if (!instancePort() && url.pathname === '/api/File/list') {
    sendJson(res, 0, []);
    return;
  }
  if (!instancePort() && url.pathname === '/api/File/font/exists/webui') {
    sendJson(res, 0, false);
    return;
  }
  if (!instancePort()) {
    const baseStubs = {
      '/api/base/GetHulibotVersion': '1.0.0-dev',
      '/api/base/DeployMode': 'local',
      '/api/base/QQVersion': 'unknown',
      '/api/base/getMirrors': [],
      '/api/base/Theme': {}
    };
    if (Object.prototype.hasOwnProperty.call(baseStubs, url.pathname)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 0, data: baseStubs[url.pathname], message: '' }));
      return;
    }
  }
  if (!instancePort() && url.pathname.startsWith('/api/Plugin/')) {
    await loadPanelPlugins();

    if (url.pathname === '/api/Plugin/List') {
      sendJson(res, 0, pluginListPayload());
      return;
    }

    if (url.pathname === '/api/Plugin/RegisterManager') {
      sendJson(res, 0, { message: '插件由面板直接托管' });
      return;
    }

    if (url.pathname === '/api/Plugin/Config' && req.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const item = pluginById(id);
      if (!item) {
        sendJson(res, -1, null, '插件不存在: ' + id);
        return;
      }
      const schema = (item.module && (item.module.plugin_config_schema || item.module.plugin_config_ui)) || [];
      sendJson(res, 0, { schema, config: await pluginGetConfig(item), supportReactive: false });
      return;
    }

    if (url.pathname === '/api/Plugin/Config' && req.method === 'POST') {
      let payload = {};
      try {
        payload = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
      } catch (e) {
        sendJson(res, -1, null, String((e && e.message) || e));
        return;
      }
      const item = pluginById(payload.id || '');
      if (!item) {
        sendJson(res, -1, null, '插件不存在: ' + (payload.id || ''));
        return;
      }
      try {
        await pluginSetConfig(item, payload.config || {});
        sendJson(res, 0, null, 'success');
      } catch (e) {
        sendJson(res, -1, null, String((e && e.message) || e));
      }
      return;
    }

    if (url.pathname === '/api/Plugin/SetStatus' && req.method === 'POST') {
      let payload = {};
      try {
        payload = parseBody(await readBody(req), req.headers['content-type'] || '') || {};
      } catch (e) {}
      const item = pluginById(payload.id || '');
      if (!item) {
        sendJson(res, -1, null, '插件不存在: ' + (payload.id || ''));
        return;
      }
      const enable = payload.enable !== false;
      setPluginStatusConfig(item.id, enable);
      if (enable) {
        if (!item.module || item.error) {
          const reloaded = await loadPluginItem(item.dir, pluginStatusConfig());
          const idx = pluginHost.items.findIndex((p) => p.id === item.id);
          if (idx >= 0) pluginHost.items[idx] = reloaded;
        } else {
          item.status = 'active';
        }
      } else {
        item.status = 'disabled';
      }
      sendJson(res, 0, { message: enable ? '已启用' : '已禁用，需重启面板后插件才会完全停止' });
      return;
    }

    if (url.pathname.startsWith('/api/Plugin/Icon/')) {
      const id = decodeURIComponent(url.pathname.slice('/api/Plugin/Icon/'.length));
      const item = pluginById(id);
      const icon = item ? pluginIconPath(item) : '';
      if (!icon) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('not found');
        return;
      }
      serveFile(res, icon);
      return;
    }
  }
  if (url.pathname.startsWith('/api/') && !instancePort() && !url.pathname.startsWith('/api/Plugin/ext/')) {
    sendJson(res, -1, null, '面板模式暂不支持该接口，请启动 QQ 实例后重试: ' + url.pathname);
    return;
  }
  if (url.pathname.startsWith('/api/')) {
    const port = instancePort();
    if (!port) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: -1, message: 'no instance' }));
      return;
    }
    proxyToInstance(req, res, port);
    return;
  }
  if (url.pathname.startsWith('/webui')) {
    serveStatic(url.pathname, res);
    return;
  }
  // 插件配置：由面板直接读写外置配置文件，不依赖实例/登录
  const extConfig = url.pathname.match(/^(?:\/api)?\/Plugin\/ext\/([^/]+)\/config\/?$/);
  if (extConfig) {
    await serveExtConfig(req, res, decodeURIComponent(extConfig[1]));
    return;
  }
  if (url.pathname.startsWith('/plugin/') && !instancePort()) {
    await loadPanelPlugins();
    const apiMatch = url.pathname.match(/^\/plugin\/([^/]+)\/api(?:\/(.*))?$/);
    if (apiMatch) {
      const id = decodeURIComponent(apiMatch[1]);
      const item = pluginById(id);
      if (!item) {
        sendJson(res, -1, null, '插件不存在: ' + id);
        return;
      }
      if (!item.module) {
        sendJson(res, -1, null, item.error || '插件未加载');
        return;
      }
      if (item.status !== 'active') {
        sendJson(res, -1, null, '插件已禁用');
        return;
      }
      await dispatchPluginRoute(req, res, item, '/' + (apiMatch[2] || ''), url);
      return;
    }

    const pageMatch = url.pathname.match(/^\/plugin\/([^/]+)\/page\/(.+)$/);
    if (pageMatch) {
      const id = decodeURIComponent(pageMatch[1]);
      const item = pluginById(id);
      const pagePath = decodeURIComponent(pageMatch[2]);
      if (item && item.status !== 'active') {
        sendJson(res, -1, null, '插件已禁用');
        return;
      }
      const page = item && item.routes && item.routes.pages.find((p) => p.path === '/' + pagePath || p.path === pagePath);
      if (!page) {
        sendJson(res, -1, null, `插件 ${id} 没有页面 ${pagePath}`);
        return;
      }
      serveFile(res, path.join(item.dir, page.htmlFile));
      return;
    }

    const filesMatch = url.pathname.match(/^\/plugin\/([^/]+)\/files(?:\/(.*))?$/);
    if (filesMatch) {
      const id = decodeURIComponent(filesMatch[1]);
      const item = pluginById(id);
      const sub = '/' + (filesMatch[2] || '');
      const route = item && item.routes && item.routes.staticRoutes.find((r) => {
        const prefix = r.urlPath.startsWith('/') ? r.urlPath : '/' + r.urlPath;
        return sub === prefix || sub.startsWith(prefix + '/');
      });
      if (!route) {
        sendJson(res, -1, null, '静态资源不存在');
        return;
      }
      const prefix = route.urlPath.startsWith('/') ? route.urlPath : '/' + route.urlPath;
      const rel = sub.slice(prefix.length).replace(/^\/+/, '');
      const file = path.normalize(path.join(route.localPath, rel));
      if (!file.startsWith(path.normalize(route.localPath))) {
        sendJson(res, -1, null, '非法路径');
        return;
      }
      serveFile(res, file);
      return;
    }

    const memMatch = url.pathname.match(/^\/plugin\/([^/]+)\/mem(?:\/(.*))?$/);
    if (memMatch) {
      const id = decodeURIComponent(memMatch[1]);
      const item = pluginById(id);
      const sub = '/' + (memMatch[2] || '');
      let found = null;
      for (const route of (item && item.routes ? item.routes.memoryRoutes : [])) {
        const prefix = route.urlPath.startsWith('/') ? route.urlPath : '/' + route.urlPath;
        if (sub !== prefix && !sub.startsWith(prefix + '/')) continue;
        const rel = '/' + sub.slice(prefix.length).replace(/^\/+/, '');
        found = (route.files || []).find((f) => ('/' + f.path.replace(/^\/+/, '')) === rel);
        if (found) break;
      }
      if (!found) {
        sendJson(res, -1, null, '内存资源不存在');
        return;
      }
      try {
        const content = typeof found.content === 'function' ? await found.content() : found.content;
        res.writeHead(200, { 'Content-Type': found.contentType || 'application/octet-stream', 'Cache-Control': 'no-cache' });
        res.end(content);
      } catch (e) {
        sendJson(res, -1, null, String((e && e.message) || e));
      }
      return;
    }

    const id = decodeURIComponent(url.pathname.split('/')[2] || '');
    sendJson(res, -1, null, '插件资源不支持: ' + url.pathname + (id ? '' : ''));
    return;
  }
  if (url.pathname.startsWith('/plugin/')) {
    // 允许 WebUI 指定目标实例（多账号场景下切换账号），默认取第一个运行中的实例
    let name = '';
    const wantInst = url.searchParams.get('instance');
    if (wantInst) {
      const n = normalizeInstanceName(wantInst);
      const s = n ? instanceState(n) : null;
      if (s && s.running && s.port) name = n;
    }
    let port = name ? instanceState(name).port : instancePort();
    if (!port) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: -1, message: 'no instance' }));
      return;
    }
    if (!name) name = instanceNames().find((n) => { const s = instanceState(n); return s.port === port && s.running; }) || '';
    // 客户端凭证是用某一个实例的密钥签的，转发到别的实例会验签失败，这里按目标实例重新签发
    let cred = '';
    if (name) cred = await instanceCredential(port, instanceState(name).cfg.token || '');
    const headers = { ...req.headers, host: '127.0.0.1:' + port };
    delete headers.cookie;
    if (cred) headers.Authorization = 'Bearer ' + cred;
    const p = http.request(
      { host: '127.0.0.1', port, path: req.url, method: req.method, headers },
      (pr) => {
        if (!res.headersSent) res.writeHead(pr.statusCode || 502, pr.headers);
        pr.pipe(res);
        pr.on('error', () => { try { res.end(); } catch (e) {} });
      }
    );
    p.on('error', () => {
      if (res.headersSent) { try { res.end(); } catch (e) {} return; }
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: -1, message: 'instance not reachable' }));
    });
    req.pipe(p);
    return;
  }
  // 前端有些地方用根路径引用资源，同样从 static 目录取
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/') || url.pathname === '/favicon.ico') {
    serveStatic('/webui' + url.pathname, res);
    return;
  }
  // 未知路径：带扩展名的当资源，返回 404；其余当页面路由返回面板
  if (/\.[A-Za-z0-9]+$/.test(url.pathname)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
    return;
  }
  // 未知的无扩展名路径：交给前端路由
  res.writeHead(302, { Location: '/webui/' + url.pathname.replace(/^\/+/, '') });
  res.end();
}

server.on('upgrade', (req, socket, head) => {
  // WebSocket 升级同样需要面板鉴权（终端、调试 WS、AstrBot 反代）
  let upgradeUrl;
  try {
    upgradeUrl = new URL(req.url, 'http://localhost');
  } catch (e) {
    socket.destroy();
    return;
  }
  if (requiresPanelAuth(upgradeUrl.pathname) && !panelAuthOk(req, upgradeUrl)) {
    try {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
    } catch (e) {}
    socket.destroy();
    return;
  }
  const port = instancePort();
  if (!port) {
    socket.destroy();
    return;
  }
  const upstream = net.connect(port, '127.0.0.1', () => {
    const lines = [`${req.method} ${req.url} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const k = req.rawHeaders[i];
      const v = req.rawHeaders[i + 1];
      lines.push(`${k}: ${k.toLowerCase() === 'host' ? '127.0.0.1:' + port : v}`);
    }
    upstream.write(lines.join('\r\n') + '\r\n\r\n');
    if (head && head.length) upstream.write(head);
    socket.pipe(upstream).pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
});

// 先落定面板口令再监听：口令文件写不出来时直接失败，避免面板在无有效口令的情况下对外服务。
try {
  ensurePanelToken();
} catch (e) {
  console.error('[panel] 初始化面板口令失败，已拒绝启动:', e);
  process.exit(1);
}
if (!expectedPanelTokenHash()) {
  console.error('[panel] 未得到有效的面板口令，已拒绝启动');
  process.exit(1);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log('panel listening on ' + PORT);
});

// 面板启动即加载插件，不需要等 QQ 实例
loadPanelPlugins();
// 对已有实例做一次插件挂载收敛（升级场景：老实例还是私有配置/未挂插件）
for (const name of instanceNames()) {
  try {
    enableInstancePlugins(name);
  } catch (e) {
    console.log('[panel] enableInstancePlugins ' + name + ' failed: ' + ((e && e.message) || e));
  }
}
// 重启后默认拉起所有「自动启动」打开的实例
autoStartInstances().catch((e) => {
  console.log('[panel] autostart error: ' + ((e && e.message) || e));
});
