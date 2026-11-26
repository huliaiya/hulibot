import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';

const PORT = Number(process.env.PANEL_PORT || 1314);
const ROOT = '/opt';
const PANEL_CONF = '/opt/panel/config.json';

function panelToken() {
  if (process.env.PANEL_TOKEN) return process.env.PANEL_TOKEN;
  try {
    const c = JSON.parse(fs.readFileSync(PANEL_CONF, 'utf-8'));
    if (c && c.token) return String(c.token);
  } catch (e) {}
  const t = crypto.randomBytes(9).toString('hex');
  try {
    fs.writeFileSync(PANEL_CONF, JSON.stringify({ token: t }, null, 2));
  } catch (e) {}
  return t;
}

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

function isAuthed(req) {
  return cookies(req).panel_token === panelToken();
}

function loginPage(bad) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>面板登录</title>
<style>body{font-family:-apple-system,system-ui,sans-serif;background:#0f1115;color:#e6e6e6;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
form{background:#171a21;border:1px solid #262b36;border-radius:12px;padding:24px;width:280px}
h1{font-size:16px;margin:0 0 16px}
input{width:100%;box-sizing:border-box;padding:10px;border-radius:8px;border:1px solid #2a3140;background:#0f1115;color:#e6e6e6}
button{margin-top:12px;width:100%;padding:10px;border:0;border-radius:8px;background:#2f6fed;color:#fff;font-size:14px;cursor:pointer}
.err{color:#e05a5a;font-size:12px;margin-top:8px}
</style></head><body>
<form method="GET" action="/login"><h1>hulibot 控制面板</h1>
<input name="token" placeholder="面板 token" autofocus>
<button type="submit">进入</button>
${bad ? '<div class="err">token 不正确</div>' : ''}
</form></body></html>`;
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

function mergedLogList() {
  const ids = new Set();
  for (const dir of instanceDirs()) {
    const logDir = path.join(dir, 'logs');
    let files = [];
    try {
      files = fs.readdirSync(logDir);
    } catch (e) {
      continue;
    }
    for (const f of files) {
      if (f.endsWith('.log')) ids.add(f.slice(0, -4));
    }
  }
  return Array.from(ids).sort();
}

function findLog(id) {
  if (!/^[0-9A-Za-z_.-]+$/.test(id)) return null;
  for (const dir of instanceDirs()) {
    const f = path.join(dir, 'logs', id + '.log');
    try {
      return fs.readFileSync(f, 'utf-8');
    } catch (e) {}
  }
  return null;
}

function checkAuth(req, port, cb) {
  const headers = { ...req.headers, host: '127.0.0.1:' + port };
  delete headers['content-length'];
  const p = http.request(
    { host: '127.0.0.1', port, path: '/api/Instances/GetInstances', method: 'POST', headers },
    (r) => {
      let d = '';
      r.on('data', (c) => (d += c));
      r.on('end', () => {
        try {
          const j = JSON.parse(d);
          cb(r.statusCode === 200 && j && j.code === 0);
        } catch (e) {
          cb(false);
        }
      });
    }
  );
  p.on('error', () => cb(false));
  p.end('{}');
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

function removeInstance(name) {
  if (!/^hulibot(-[a-z0-9-]+)?$/.test(name)) return { error: 'bad name', status: 400 };
  const dir = path.join(ROOT, name);
  if (!fs.existsSync(dir)) return { error: 'not found', status: 404 };
  let stopped = 0;
  let killed = 0;
  if (instanceAlive(name)) {
    stopped = stopSupervisor();
    killed = killQQ();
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

function noInstancePage() {
  return `<!doctype html><html><head><meta charset="utf-8"><title>hulibot</title>
<style>body{font-family:-apple-system,system-ui,sans-serif;background:#0f1115;color:#e3e6ea;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
.box{text-align:center;max-width:320px;padding:24px}
h1{font-size:17px;margin:0 0 8px;font-weight:600}
p{font-size:13px;color:#8b94a3;margin:0 0 20px;line-height:1.6}
button{padding:10px 18px;border:0;border-radius:8px;background:#2f6fed;color:#fff;font-size:14px;cursor:pointer}
a{display:block;margin-top:14px;color:#6aa8ff;font-size:13px;text-decoration:none}
</style></head><body><div class="box">
<h1>实例已停止</h1>
<p>当前没有运行中的实例。<br>启动后会自动初始化为空环境。</p>
<button onclick="fetch('/api/start',{method:'POST'}).then(()=>location.reload())">启动 QQ</button>
<a href="/panel">打开控制面板</a>
</div></body></html>`;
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
    if (url.searchParams.get('token') === panelToken()) {
      res.writeHead(302, {
        'Set-Cookie': `panel_token=${panelToken()}; Path=/; HttpOnly; Max-Age=31536000`,
        Location: '/panel'
      });
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(loginPage(true));
    return;
  }

  const PANEL_API = new Set(['/api/instances', '/api/restart']);
  const panelRoute = url.pathname === '/panel' || PANEL_API.has(url.pathname);
  if (panelRoute && !isAuthed(req)) {
    if (url.searchParams.get('token') === panelToken()) {
      res.writeHead(302, {
        'Set-Cookie': `panel_token=${panelToken()}; Path=/; HttpOnly; Max-Age=31536000`,
        Location: '/panel'
      });
      res.end();
      return;
    }
    if (url.pathname.startsWith('/api/') && PANEL_API.has(url.pathname)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: -1, message: 'Unauthorized' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(loginPage(false));
    return;
  }

  if (url.pathname === '/') {
    res.writeHead(302, { Location: '/webui/?token=' + encodeURIComponent(instanceToken()) });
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
  if (url.pathname === '/api/Log/GetLogList' || url.pathname === '/api/Log/GetLog') {
    const port = instancePort();
    if (!port) {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: -1, message: 'no instance' }));
      return;
    }
    checkAuth(req, port, (ok) => {
      if (!ok) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: -1, message: 'Unauthorized' }));
        return;
      }
      if (url.pathname === '/api/Log/GetLogList') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: 0, data: mergedLogList(), message: '' }));
        return;
      }
      const id = url.searchParams.get('id') || '';
      const text = findLog(id);
      res.writeHead(text === null ? 404 : 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(text === null
        ? { code: -1, data: '', message: 'log not found' }
        : { code: 0, data: text, message: '' }));
    });
    return;
  }
  if (url.pathname === '/api/Instances/Remove' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const go = () => {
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
      };
      if (isAuthed(req)) {
        go();
        return;
      }
      const port = instancePort();
      if (!port) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ code: -1, message: 'Unauthorized' }));
        return;
      }
      checkAuth(req, port, (ok) => {
        if (!ok) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ code: -1, message: 'Unauthorized' }));
          return;
        }
        go();
      });
    });
    return;
  }
  if (url.pathname === '/api/start' && req.method === 'POST') {
    if (!isAuthed(req) && instancePort()) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: -1, message: 'Unauthorized' }));
      return;
    }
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
    const port = instancePort();
    if (!port) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(noInstancePage());
      return;
    }
    if (!url.searchParams.get('token')) {
      const tok = instanceToken();
      if (tok) {
        const sep = req.url.includes('?') ? '&' : '?';
        res.writeHead(302, { Location: req.url + sep + 'token=' + encodeURIComponent(tok) });
        res.end();
        return;
      }
    }
    proxyToInstance(req, res, port);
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
  console.log('panel token: ' + panelToken());
});
