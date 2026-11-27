import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';

const PORT = Number(process.env.PANEL_PORT || 1314);
const ROOT = '/opt';
const WEBUI_STATIC = '/opt/QQ/resources/app/app_launcher/hulibot/static';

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

const DEFAULT_TOKEN = process.env.PANEL_TOKEN || 'hulibot123';

function instanceToken() {
  if (process.env.PANEL_TOKEN) return process.env.PANEL_TOKEN;
  for (const dir of instanceDirs()) {
    try {
      const c = JSON.parse(fs.readFileSync(path.join(dir, 'config/webui.json'), 'utf-8'));
      if (c && c.token) return String(c.token);
    } catch (e) {}
  }
  return DEFAULT_TOKEN;
}

function listInstances() {
  const out = [];
  let names = [];
  try {
    names = fs.readdirSync(ROOT);
  } catch (e) {
    return out;
  }
  for (const name of names) {
    if (name !== 'hulibot' && !name.startsWith('hulibot-')) continue;
    const dir = path.join(ROOT, name);
    let port = 0;
    let pid = 0;
    let login = '';
    try {
      const rt = JSON.parse(fs.readFileSync(path.join(dir, 'config/webui-runtime.json'), 'utf-8'));
      port = Number(rt.port) || 0;
      pid = Number(rt.pid) || 0;
    } catch (e) {}
    try {
      const roster = JSON.parse(fs.readFileSync(path.join(dir, 'config/login-roster.json'), 'utf-8'));
      const keys = Object.keys(roster || {});
      if (keys.length) {
        const last = keys.sort((a, b) => (roster[b].lastLoginAt || 0) - (roster[a].lastLoginAt || 0))[0];
        login = (roster[last].nick || '') + ' (' + last + ')';
      }
    } catch (e) {}
    let alive = false;
    if (pid) {
      try {
        process.kill(pid, 0);
        alive = true;
      } catch (e) {}
    }
    out.push({ name, dir, port, pid, alive, login });
  }
  return out;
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

function page() {
  const items = listInstances();
  const rows = items
    .map((i) => {
      const link = i.port ? `<a href="/webui/?token=${instanceToken()}" target="_blank">打开面板</a>` : '无端口';
      return `<div class="card">
        <div class="title">${i.name} <span class="${i.alive ? 'ok' : 'bad'}">${i.alive ? '运行中' : '未运行'}</span></div>
        <div class="meta">端口 ${i.port || '-'} · PID ${i.pid || '-'} · 账号 ${i.login || '未登录'}</div>
        <div class="meta">${i.dir}</div>
        <div class="ops">${link}</div>
      </div>`;
    })
    .join('');
  const qpid = qqPid();
  return `<!doctype html><html><head><meta charset="utf-8"><title>控制面板</title>
<style>
body{font-family:-apple-system,system-ui,sans-serif;background:#0f1115;color:#e6e6e6;margin:0;padding:24px}
h1{font-size:18px;margin:0 0 16px}
.card{background:#171a21;border:1px solid #262b36;border-radius:12px;padding:16px;margin-bottom:12px}
.title{font-size:16px;font-weight:600;margin-bottom:6px}
.meta{font-size:12px;color:#9aa4b2;margin-top:2px}
.ok{color:#3ecf8e;font-size:12px;margin-left:8px}
.bad{color:#e05a5a;font-size:12px;margin-left:8px}
.ops{margin-top:10px;display:flex;gap:10px}
a{color:#6aa8ff;text-decoration:none;font-size:13px}
button{background:#2a3140;color:#e6e6e6;border:0;border-radius:8px;padding:6px 12px;font-size:13px;cursor:pointer}
.bar{margin-bottom:16px;display:flex;gap:10px;align-items:center}
</style></head><body>
<h1>hulibot 控制面板</h1>
<div class="bar"><span class="meta">QQ 主进程 PID：${qpid || '未运行'} · 守护：${supervisorPid() || '未运行'}</span>
<button onclick="fetch('/api/restart',{method:'POST'}).then(()=>location.reload())">重启 QQ</button>
<button onclick="fetch('/api/start',{method:'POST'}).then(()=>location.reload())">启动 QQ</button></div>
${rows || '<div class="card">未发现实例。点上方「启动 QQ」拉起后，在实例面板里新增实例并登录。</div>'}
<div class="meta">定时任务：${sched.enabled ? '已启用' : '未启用'} · ${sched.time} ${sched.panelScheduled ? '（由面板调度）' : '（插件内部调度）'} · 今日${sched.markedToday ? '已执行' : '未执行'}</div>
<div class="meta">实例 token：<code>${instanceToken()}</code> · <a href="/webui/?token=${instanceToken()}">直接登录</a></div>
<div class="meta">面板独立运行，不依赖实例进程。实例面板端口见上方。</div>
</body></html>`;
}

function instanceDirs() {
  const out = [];
  try {
    for (const n of fs.readdirSync(ROOT)) {
      if (n === 'hulibot' || n.startsWith('hulibot-')) out.push(path.join(ROOT, n));
    }
  } catch (e) {}
  return out;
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

function killQQ() {
  const pids = sh("pgrep -f '^\\./qq --no-sandbox'").split('\n').filter(Boolean);
  for (const p of pids) {
    try {
      process.kill(Number(p), 'SIGTERM');
    } catch (e) {}
  }
  return pids.length;
}

function startSupervisor() {
  if (supervisorPid()) return false;
  const child = spawn('bash', ['/opt/QQ/supervise_one.sh'], { detached: true, stdio: 'ignore' });
  child.unref();
  return true;
}

function instanceAlive(name) {
  try {
    const rt = JSON.parse(fs.readFileSync(path.join(ROOT, name, 'config/webui-runtime.json'), 'utf-8'));
    const pid = Number(rt.pid) || 0;
    if (!pid) return false;
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return false;
  }
}

function runtimePid (name) {
  try {
    const rt = JSON.parse(fs.readFileSync(path.join(ROOT, name, 'config/webui-runtime.json'), 'utf-8'));
    return Number(rt.pid) || 0;
  } catch (e) {
    return 0;
  }
}

// 杀掉某个实例的全部进程（按 HULIBOT_WORKDIR 扫描 /proc）
function killInstance (name) {
  const workdir = path.join(ROOT, name);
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

function removeInstance(name) {
  if (!/^hulibot(-[A-Za-z0-9-]+)?$/.test(name)) return { error: 'bad name', status: 400 };
  const dir = path.join(ROOT, name);
  if (!fs.existsSync(dir)) return { error: 'not found', status: 404 };
  let stopped = 0;
  let killed = 0;
  // 只有移除主实例时才停守护/杀 QQ，移除其他实例不能影响正在跑的主实例
  if (name === 'hulibot' && instanceAlive(name)) {
    stopped = stopSupervisor();
    killed = killQQ();
  } else {
    killed = killInstance(name);
  }
  const target = path.join('/tmp/hulibot-removed', name + '-' + Date.now());
  fs.mkdirSync('/tmp/hulibot-removed', { recursive: true });
  try {
    fs.renameSync(dir, target);
  } catch (e) {
    return { error: String((e && e.message) || e), status: 500 };
  }
  return { stopped, killed, movedTo: target };
}

function instancePort() {
  const names = [];
  try {
    for (const n of fs.readdirSync(ROOT)) {
      if (n === 'hulibot' || n.startsWith('hulibot-')) names.push(n);
    }
  } catch (e) {
    return 0;
  }
  names.sort((a, b) => (a === 'hulibot' ? -1 : b === 'hulibot' ? 1 : a.localeCompare(b)));
  for (const name of names) {
    try {
      const rt = JSON.parse(fs.readFileSync(path.join(ROOT, name, 'config/webui-runtime.json'), 'utf-8'));
      const port = Number(rt.port) || 0;
      const pid = Number(rt.pid) || 0;
      if (!port) continue;
      if (pid) {
        try {
          process.kill(pid, 0);
        } catch (e) {
          continue;
        }
      }
      return port;
    } catch (e) {}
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
  try {
    handle(req, res);
  } catch (e) {
    console.log('[panel] handler error: ' + ((e && e.message) || e));
    try {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: -1, message: 'internal error' }));
      } else {
        res.end();
      }
    } catch (e2) {}
  }
});

function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/login') {
    res.writeHead(302, { Location: '/' });
    res.end();
    return;
  }



  if (url.pathname === '/') {
    res.writeHead(302, { Location: '/webui/' });
    res.end();
    return;
  }
  if (url.pathname === '/panel') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(page());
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
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        let name = '';
        try {
          name = JSON.parse(body || '{}').name || '';
        } catch (e) {}
        const r = removeInstance(name);
        if (r.error) {
          res.writeHead(r.status || 500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ code: -1, message: r.error }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 0, data: r, message: 'removed' }));
      } catch (e) {
        try {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ code: -1, message: String((e && e.message) || e) }));
        } catch (e2) {}
      }
    });
    return;
  }
  if (url.pathname === '/api/start' && req.method === 'POST') {
    const started = startSupervisor();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: { started } }));
    return;
  }
  if ((url.pathname === '/api/Instances/GetInstances' || url.pathname === '/api/Instances/GetInstance') && !instancePort()) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: { instances: [] }, message: '' }));
    return;
  }
  if (url.pathname === '/api/Instances/Create' && !instancePort()) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: -1, message: '实例未启动，请先在 1314 首页点「启动 QQ」' }));
    return;
  }
  if (url.pathname === '/api/auth/check' && !instancePort()) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: true, message: 'success' }));
    return;
  }
  if (url.pathname === '/api/auth/login' && !instancePort()) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: { Credential: 'panel-local' }, message: 'success' }));
    return;
  }
  if (url.pathname === '/api/base/GetHulibotVersion' && !instancePort()) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: '1.0.0-dev', message: '' }));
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
  if (!instancePort()) {
    if (url.pathname === '/api/Plugin/List') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: 0, data: { plugins: [] }, message: '' }));
      return;
    }
  }
  if (url.pathname === '/api/OB11Config/GetConfig' && !instancePort()) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      code: 0,
      data: {
        enable: false,
        network: {
          httpServers: [],
          httpSseServers: [],
          httpClients: [],
          websocketServers: [],
          websocketClients: [],
          plugins: []
        },
        musicSignServerUrl: '',
        token: ''
      },
      message: ''
    }));
    return;
  }
  if (url.pathname.startsWith('/api/') && !instancePort()) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data: {}, message: '' }));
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
  // 插件接口：没实例时返回未登录状态，不让页面 404
  if (url.pathname.startsWith('/plugin/hulibot-plugin-builtin/api/') && !instancePort()) {
    const ep = url.pathname.replace('/plugin/hulibot-plugin-builtin/api/', '');
    const actions = /(\/run|browse|claim|claim-benefit|grab-test|activate|run)$/;
    if (actions.test(ep)) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: -1, message: 'QQ 未登录' }));
      return;
    }
    let data = {};
    if (ep === 'qqsign/level') {
      data = { nick: '', level: 0, rank: 0, days: 0, totalDays: 0, tasks: [] };
    } else if (ep === 'qqsign/schedule') {
      data = { enabled: false, time: '00:00', panelScheduled: false, today: '', markedToday: false };
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ code: 0, data, message: '' }));
    return;
  }
  if (url.pathname.startsWith('/plugin/')) {
    const port = instancePort();
    if (!port) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: -1, message: 'no instance' }));
      return;
    }
    proxyToInstance(req, res, port);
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
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(page());
}

server.on('upgrade', (req, socket, head) => {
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

server.listen(PORT, '0.0.0.0', () => {
  console.log('panel listening on ' + PORT);
});
