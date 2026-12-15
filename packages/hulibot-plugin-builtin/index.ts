import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import net from 'node:net';
import { promises as dns } from 'node:dns';
import { gunzipSync } from 'node:zlib';

// ===== 临时诊断：红包 walletElement 探针 =====
// 目的是拿到红包消息的原始字段，确认后删除。
let lastWallet: any = null;
let lastWalletMsg: any = null;
let grabFnRef: any = null;
// 已挂载的消息监听。重载插件时必须先摘掉旧的，
// 否则同一个红包会被多个监听重复处理。
let msgListenerId: any = null;
let msgServiceRef: any = null;
let levelAccelInFlight: Promise<any> | null = null;
const vipLevelCache = new Map<string, any>();
let vipBlockedUntil = 0;

// 配置热加载：多个实例共用同一个 config.json，但各自内存里是副本。
// 在一个实例的 WebUI 改完设置，其他实例不重启就还是旧值，
// 所以这里按文件 mtime 定时重新读一次。
let cfgPathRef: any = null;
let cfgMtimeMs = 0;
let cfgCheckedAt = 0;

function refreshConfigIfChanged (ctx) {
  if (!cfgPathRef) cfgPathRef = ctx.configPath;
  const now = Date.now();
  if (now - cfgCheckedAt < 5000) return;
  cfgCheckedAt = now;
  try {
    const st = fs.statSync(cfgPathRef);
    if (st.mtimeMs === cfgMtimeMs) return;
    cfgMtimeMs = st.mtimeMs;
    const saved = JSON.parse(fs.readFileSync(cfgPathRef, 'utf-8'));
    if (saved && typeof saved === 'object') {
      Object.assign(currentConfig, saved);
      syncDragonTagState();
      syncImageTamperState();
      ctx.logger.info('[红包设置] 配置已热加载（其他实例修改了设置）');
    }
  } catch (_e: any) {
    // 文件读不到时保持现有配置
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 人类化延迟：区间内随机，避免固定节奏被识别
function humanDelay (min, max) {
  const lo = Math.max(0, Math.min(min, max));
  const hi = Math.max(min, max);
  return Math.round(lo + Math.random() * (hi - lo));
}

async function humanPause (min, max) {
  await sleep(humanDelay(min, max));
}

function shuffle (arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

// ==================== 红包统计 ====================
// 按账号存一份，记录累计和每日抢到的个数与金额（单位：分）

function statsFilePath (ctx) {
  const uin = String((ctx.core && ctx.core.selfInfo && ctx.core.selfInfo.uin) || '');
  if (!uin) return null;
  return path.join(ctx.dataPath, 'redpacket-stats-' + uin + '.json');
}

function dayKey (dateObj = new Date()) {
  const d = dateObj || new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

// 首次使用时从抢包日志回填历史，避免统计从 0 开始
function backfillStats (ctx) {
  const logPath = path.join(ctx.dataPath, 'grab-attempts.log');
  if (!fs.existsSync(logPath)) return null;
  const selfUin = String((ctx.core && ctx.core.selfInfo && ctx.core.selfInfo.uin) || '');
  let raw = '';
  try {
    raw = fs.readFileSync(logPath, 'utf-8');
  } catch (_e: any) {
    return null;
  }
  const stats = { totalCount: 0, totalFen: 0, daily: {} };
  for (const part of raw.split('\n---\n')) {
    if (!part.trim()) continue;
    try {
      const rec = JSON.parse(part);
      const rsp = (rec.ret && rec.ret.grabRedBagRsp) || rec.ret || {};
      const amount = parseInt((rsp.recvdOrder && rsp.recvdOrder.amount) || '0', 10) || 0;
      if (amount <= 0) continue;
      // 日志是多个实例共用的，只统计本账号抢到的那部分
      const recvUin = String((rsp.recvdOrder && rsp.recvdOrder.recvUin) || '');
      if (selfUin && recvUin && recvUin !== selfUin) continue;
      const t = rec.time ? new Date(rec.time) : new Date();
      const key = dayKey(isNaN(t.getTime()) ? new Date() : t);
      stats.totalCount += 1;
      stats.totalFen += amount;
      const day = stats.daily[key] || { count: 0, fen: 0 };
      day.count += 1;
      day.fen += amount;
      stats.daily[key] = day;
    } catch (_e: any) {}
  }
  return stats.totalCount > 0 ? stats : null;
}

function loadStats (ctx) {
  const p = statsFilePath(ctx);
  if (!p) return { totalCount: 0, totalFen: 0, daily: {} };
  try {
    const obj = JSON.parse(fs.readFileSync(p, 'utf-8'));
    return {
      totalCount: Number(obj.totalCount) || 0,
      totalFen: Number(obj.totalFen) || 0,
      daily: obj.daily && typeof obj.daily === 'object' ? obj.daily : {},
    };
  } catch (_e: any) {
    // 没有统计文件时，先尝试从历史日志回填一次
    const filled = backfillStats(ctx);
    if (filled) {
      saveStats(ctx, filled);
      return filled;
    }
    return { totalCount: 0, totalFen: 0, daily: {} };
  }
}

function saveStats (ctx, stats) {
  const p = statsFilePath(ctx);
  if (!p) return;
  try {
    fs.mkdirSync(ctx.dataPath, { recursive: true });
    fs.writeFileSync(p, JSON.stringify(stats, null, 2), 'utf-8');
  } catch (_e: any) {}
}

function recordStats (ctx, amountFen) {
  const fen = parseInt(amountFen, 10) || 0;
  if (fen <= 0) return;
  const stats = loadStats(ctx);
  stats.totalCount += 1;
  stats.totalFen += fen;
  const key = dayKey();
  const day = stats.daily[key] || { count: 0, fen: 0 };
  day.count += 1;
  day.fen += fen;
  stats.daily[key] = day;
  // 只保留最近 120 天
  const keys = Object.keys(stats.daily).sort();
  while (keys.length > 120) { const oldKey = keys.shift(); if (oldKey) delete stats.daily[oldKey]; }
  saveStats(ctx, stats);
}

function buildStatsMessage (ctx) {
  const stats = loadStats(ctx);
  const key = dayKey();
  const day = stats.daily[key] || { count: 0, fen: 0 };
  const yuan = (f) => (f / 100).toFixed(2);
  const now = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const timeText = now.getFullYear() + '-' + p(now.getMonth() + 1) + '-' + p(now.getDate()) +
    ' ' + p(now.getHours()) + ':' + p(now.getMinutes());
  return [
    '🧧 红包统计',
    '累计：' + stats.totalCount + ' 个，共 ' + yuan(stats.totalFen) + ' 元',
    '今日：' + day.count + ' 个，共 ' + yuan(day.fen) + ' 元',
    '统计时间：' + timeText,
  ].join('\n');
}

// 内置一言库：用户没配置本地一言时使用。
// 混合古诗名句与科技语录，避免评论重复。
const QZONE_BUILTIN_COMMENTS = [
  // 古诗词
  '落霞与孤鹜齐飞，秋水共长天一色',
  '会当凌绝顶，一览众山小',
  '海内存知己，天涯若比邻',
  '长风破浪会有时，直挂云帆济沧海',
  '天生我材必有用，千金散尽还复来',
  '仰天大笑出门去，我辈岂是蓬蒿人',
  '采菊东篱下，悠然见南山',
  '大鹏一日同风起，扶摇直上九万里',
  '莫愁前路无知己，天下谁人不识君',
  '沉舟侧畔千帆过，病树前头万木春',
  '纸上得来终觉浅，绝知此事要躬行',
  '问渠那得清如许？为有源头活水来',
  '不畏浮云遮望眼，自缘身在最高层',
  '山重水复疑无路，柳暗花明又一村',
  '小荷才露尖尖角，早有蜻蜓立上头',
  '接天莲叶无穷碧，映日荷花别样红',
  '春江潮水连海平，海上明月共潮生',
  '人生得意须尽欢，莫使金樽空对月',
  '抽刀断水水更流，举杯消愁愁更愁',
  '俱怀逸兴壮思飞，欲上青天揽明月',
  // 科技 / 编程
  'Talk is cheap. Show me the code.',
  '代码是最好的文档',
  '简洁是可靠的前提',
  '过早的优化是万恶之源',
  '任何足够先进的科技都与魔法无异',
  '站在巨人的肩膀上，才能看得更远',
  '技术的边界，就是想象力的边界',
  '每一行代码，都是与世界对话的方式',
  '好的架构让复杂的事情变简单',
  '理解问题比解决问题更重要',
  // 文艺 / 生活
  '愿你走出半生，归来仍是少年',
  '生活明朗，万物可爱',
  '慢慢来，比较快',
  '星光不问赶路人，时光不负有心人',
  '保持热爱，奔赴山海',
];

// ==================== QQ 空间秒赞 ====================
// 定时拉取好友动态（GetFriendFeeds），给最近发的新说说点赞（DoLike）。
// 依赖 QQ 空间网页侧的 p_skey / skey，由内核的 getCookies 提供。

// 插件热重载会重新 import 本模块并再跑一遍 plugin_init，但旧模块实例的
// setInterval 不会自动停。若不统一登记并清理，重载几次就会有好几套定时器
// 并发跑同一批动态，导致同一条说说被重复点赞/评论。
// 定时器集合挂在 globalThis 上，这样新实例初始化时能清掉旧实例遗留的定时器。
const LOOP_TIMERS_KEY = Symbol.for('hulibot.builtin.loopTimers');
function loopTimerSet () {
  if (!globalThis[LOOP_TIMERS_KEY]) globalThis[LOOP_TIMERS_KEY] = new Set();
  return globalThis[LOOP_TIMERS_KEY];
}
function trackTimer (timer) {
  loopTimerSet().add(timer);
  return timer;
}
function clearLoopTimers () {
  const set = loopTimerSet();
  for (const timer of set) {
    try { clearInterval(timer); } catch (_e: any) {}
  }
  set.clear();
}

// 秒赞的运行态同样跨模块实例共享，避免重载后新实例认不出旧实例正在跑。
const QZONE_LOOP_STATE_KEY = Symbol.for('hulibot.builtin.qzoneLoopState');
function qzoneLoopState () {
  if (!globalThis[QZONE_LOOP_STATE_KEY]) {
    globalThis[QZONE_LOOP_STATE_KEY] = { lastRunAt: 0, running: false };
  }
  return globalThis[QZONE_LOOP_STATE_KEY];
}

// 其它循环（发说说/打卡/回赞）的「正在执行」标志也挂到 globalThis：
// 热重载后旧实例的异步任务可能仍在后台跑，新实例必须能看到它，否则会重复发布。
const RUNNING_FLAGS_KEY = Symbol.for('hulibot.builtin.runningFlags');
function runningFlags () {
  if (!globalThis[RUNNING_FLAGS_KEY]) {
    globalThis[RUNNING_FLAGS_KEY] = {
      qzonePost: false,
      qqSign: false,
      likeBackAuto: false,
      likeBackDaily: false,
      groupSign: false,
      postCleanup: false,
    };
  }
  return globalThis[RUNNING_FLAGS_KEY];
}
const QZONE_TICK_LOCK_KEY = Symbol.for('hulibot.builtin.qzoneTickLock');

function bknHash (key) {
  let h = 5381;
  for (let i = 0; i < key.length; i++) h += (h << 5) + key.charCodeAt(i);
  return h & 0x7fffffff;
}

async function queryVipQQLevel (ctx, uin) {
  const hit = vipLevelCache.get(uin);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.value;
  if (Date.now() < vipBlockedUntil) return null;
  try {
    const selfUin = String((ctx.core.selfInfo || {}).uin || '');
    if (!selfUin || !uin) return null;
    const cookies = await ctx.core.apis.UserApi.getCookies('vip.qq.com');
    const pskey = String(cookies['p_skey'] || '');
    if (!pskey) { logger?.warn('[等级] VIP 接口取不到 p_skey'); return null; }
    const cookie = Object.entries(cookies || {})
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => k + '=' + String(v))
      .concat(['uin=o' + selfUin, 'p_uin=o' + selfUin])
      .join('; ');
    const requestBody = encodeURIComponent(JSON.stringify({ iUin: uin }));
    const resp = await fetch('https://club.vip.qq.com/api/vip/getQQLevelInfo?requestBody=' + requestBody + '&g_tk=' + bknHash(pskey), {
      headers: {
        Accept: 'application/json, text/plain, */*',
        Cookie: cookie,
        Origin: 'https://club.vip.qq.com',
        Referer: 'https://club.vip.qq.com/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      const t = await resp.text();
      logger?.warn('[等级] VIP 接口 HTTP ' + resp.status + ' ' + t.slice(0, 160));
      if (resp.status === 403 || resp.status === 501) vipBlockedUntil = Date.now() + 15 * 60 * 1000;
      return null;
    }
    const json: any = await resp.json();
    const m = json && json.data && json.data.mRes;
    const level = Number(m && m.iQQLevel);
    if (!Number.isFinite(level) || level <= 0) return null;
    const value = { level, nick: String(m.sNickName || '') };
    // 缓存上限，避免长期运行查询过多人后 Map 无限增长
    if (vipLevelCache.size >= 500) vipLevelCache.clear();
    vipLevelCache.set(uin, { at: Date.now(), value });
    return value;
  } catch {
    return null;
  }
}

async function qzoneAuth (ctx) {
  const uin = String((ctx.core.selfInfo || {}).uin || '');
  if (!uin) throw new Error('未登录');
  const cookies = await ctx.core.apis.UserApi.getCookies('qzone.qq.com');
  const pskey = String(cookies['p_skey'] || '');
  const skey = String(cookies['skey'] || '');
  if (!pskey && !skey) throw new Error('QQ 空间取票失败');
  const parts: any[] = [];
  for (const [k, v] of Object.entries(cookies || {})) {
    if (v === undefined || v === null || v === '') continue;
    parts.push(k + '=' + String(v));
  }
  parts.push('uin=o' + uin, 'p_uin=o' + uin);
  // skey/pskey 一并返回：图片上传接口的 upload body 需要单独带上这两个票据，
  // 只靠 cookie 串不够，否则 buildUploadBody 里恒为空导致上传失败。
  return { uin, cookie: parts.join('; '), gtk: bknHash(pskey || skey), skey, pskey };
}

async function qzoneRpc (auth, service, method, cmd, type, body) {
  const url = 'https://h5.qzone.qq.com/http2rpc/gotrpc/v1/' + service + '/' + method + '?g_tk=' + auth.gtk;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      Cookie: auth.cookie,
      'Content-Type': 'application/json',
      Origin: 'https://h5.qzone.qq.com',
      Referer: 'https://h5.qzone.qq.com/pc-qzone/index.html',
      'x-web-qua': 'V1_HT5_QZ_9.9.32_001_IDC_B',
      'x-oidb': JSON.stringify({ uint32_command: cmd, uint32_service_type: type }),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await resp.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch (_e: any) {
    throw new Error('QQ 空间响应不是 JSON');
  }
  if (!json || json.retcode !== 0) {
    throw new Error('QQ 空间请求失败 retcode=' + (json && json.retcode) + ' ' + ((json && json.message) || ''));
  }
  return (json && json.data) || {};
}

function qzoneLikedFile (ctx) {
  const uin = String((ctx.core.selfInfo || {}).uin || '');
  if (!uin) return null;
  return path.join(ctx.dataPath, 'qzone-liked-' + uin + '.json');
}

function loadQzoneLiked (ctx) {
  const p = qzoneLikedFile(ctx);
  if (!p) return {};
  try {
    const obj = JSON.parse(fs.readFileSync(p, 'utf-8'));
    return obj && typeof obj === 'object' ? obj : {};
  } catch (_e: any) {
    return {};
  }
}

function trimByTime (map, keep) {
  const keys = Object.keys(map);
  if (keys.length <= keep) return;
  // 按时间戳从旧到新删，保留最近 keep 条；按 key 排序会误删新记录导致重复点赞。
  keys.sort((a, b) => (Number(map[a]) || 0) - (Number(map[b]) || 0));
  let excess = keys.length - keep;
  for (const k of keys) {
    if (excess <= 0) break;
    delete map[k];
    excess--;
  }
}

function saveQzoneLiked (ctx, map) {
  const p = qzoneLikedFile(ctx);
  if (!p) return;
  try {
    trimByTime(map, 2000);
    fs.writeFileSync(p, JSON.stringify(map, null, 2), 'utf-8');
  } catch (_e: any) {}
}

function qzoneCommentedFile (ctx) {
  const uin = String((ctx.core.selfInfo || {}).uin || '');
  if (!uin) return null;
  return path.join(ctx.dataPath, 'qzone-commented-' + uin + '.json');
}

function loadQzoneCommented (ctx) {
  const p = qzoneCommentedFile(ctx);
  if (!p) return {};
  try {
    const obj = JSON.parse(fs.readFileSync(p, 'utf-8'));
    return obj && typeof obj === 'object' ? obj : {};
  } catch (_e: any) {
    return {};
  }
}

function saveQzoneCommented (ctx, map) {
  const p = qzoneCommentedFile(ctx);
  if (!p) return;
  try {
    trimByTime(map, 2000);
    fs.writeFileSync(p, JSON.stringify(map, null, 2), 'utf-8');
  } catch (_e: any) {}
}

/** 从说说的 union_id 里提取 tid，H5 评论接口需要 */
function feedTidOf (feed) {
  const common = (feed && feed.cell_common) || {};
  const union = common.union_id || null;
  if (!union) return null;
  if (Array.isArray(union.ext_ids)) {
    const ext = union.ext_ids.map(x => x && typeof x === 'object' ? x : {}).find(
      (item) => item && item.ext_id_type === 5
    );
    if (ext) {
      const tid = String(ext.str || '') || (typeof ext.unsigned_numeric === 'number' ? String(ext.unsigned_numeric) : '') ||
        (typeof ext.numeric === 'number' ? String(ext.numeric) : '');
      if (tid) return tid;
    }
  }
  if (common.feed_sub_type !== 1 && common.app_id !== 311) return null;
  return typeof union.ugc_id === 'string' && union.ugc_id.trim() ? union.ugc_id : null;
}

/** 评论内容解析：text / hitokoto / local 三种来源 */
async function resolveCommentText () {
  const mode = String(currentConfig.qzoneCommentMode || 'text');
  if (mode === 'local') {
    // 用户配置的本地一言库优先；没配置时用内置一言库
    const userList = String(currentConfig.qzoneLocalComments || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const list = userList.length ? userList : QZONE_BUILTIN_COMMENTS;
    if (!list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  }
  if (mode === 'hitokoto') {
    const url = String(currentConfig.qzoneHitokotoUrl || 'https://v1.hitokoto.cn/?c=a&encode=json');
    try {
      const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
      const data: any = await resp.json();
      return String(data.hitokoto || '').trim() || null;
    } catch (_e: any) {
      return null;
    }
  }
  // 固定文本也支持一行一条，评论时随机取一条
  const lines = String(currentConfig.qzoneCommentText || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return null;
  return lines[Math.floor(Math.random() * lines.length)];
}

// ==================== Qzone 评论与图片 ====================

const QZONE_IMAGE_DIR = 'qzone-images';

function qzoneImageDir (ctx) {
  return path.join(ctx.dataPath, QZONE_IMAGE_DIR);
}

function qzoneImageList (ctx) {
  const dir = qzoneImageDir(ctx);
  try {
    return fs.readdirSync(dir)
      .filter((f) => /\.(jpe?g|png|gif|webp)$/i.test(f))
      .sort();
  } catch {
    return [];
  }
}

const MAX_QZONE_IMAGE_BYTES = 10 * 1024 * 1024;

function isPrivateIPv4 (ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127);
}

function isPrivateAddress (address) {
  const ip = String(address || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (net.isIPv4(ip)) return isPrivateIPv4(ip);
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice(7);
    if (net.isIPv4(tail)) return isPrivateIPv4(tail);
    const hex = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(tail);
    if (hex) {
      const hi = parseInt(hex[1]!, 16);
      const lo = parseInt(hex[2]!, 16);
      return isPrivateIPv4([hi >> 8, hi & 255, lo >> 8, lo & 255].join('.'));
    }
    return true;
  }
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
    if (/^fe[89ab]/.test(ip)) return true;
    return false;
  }
  return true;
}

async function assertPublicHost (hostname) {
  const host = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.local')) throw new Error('不允许内网地址');
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new Error('不允许内网地址');
    return;
  }
  const addresses = await dns.lookup(host, { all: true });
  if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) {
    throw new Error('不允许内网地址');
  }
}

function buildUploadBody (account, skey, pskey, gtk, base64) {
  const backUrls = 'http://upbak.photo.qzone.qq.com/cgi-bin/upload/cgi_upload_image,http://119.147.64.75/cgi-bin/upload/cgi_upload_image' +
    '&url=https://up.qzone.qq.com/cgi-bin/upload/cgi_upload_image?g_tk=' + gtk;
  return {
    filename: 'filename',
    uin: account,
    skey,
    zzpaneluin: account,
    p_uin: account,
    p_skey: pskey,
    uploadtype: '1',
    albumtype: '7',
    exttype: '0',
    refer: 'mood',
    output_type: 'jsonhtml',
    charset: 'utf-8',
    output_charset: 'utf-8',
    upload_hd: '1',
    hd_width: '2048',
    hd_height: '10000',
    hd_quality: '96',
    backUrls,
    base64: '1',
    jsonhtml_callback: 'callback',
    picfile: base64,
    qzreferrer: 'https://user.qzone.qq.com/' + account + '/main',
  };
}

async function fetchImageAsBase64 (raw) {
  const u = new URL(raw);
  if (!/^https?:$/.test(u.protocol)) throw new Error('只支持 http/https 图片链接');
  // 统一走 assertPublicHost：解析 DNS 并拦截内网/回环/链路本地等地址，
  // 覆盖十进制 IP、IPv6 私网等易绕过字符串前缀判断的写法，防止 SSRF。
  await assertPublicHost(u.hostname);
  const resp = await fetch(u.href, { signal: AbortSignal.timeout(20000) });
  // 跟随重定向后最终地址也可能指向内网，再校验一次
  if (resp.url) {
    let finalHost: any = null;
    try { finalHost = new URL(resp.url).hostname; } catch (_e: any) {}
    if (finalHost) await assertPublicHost(finalHost);
  }
  if (!resp.ok) throw new Error('图片下载失败 HTTP ' + resp.status);
  const type = String(resp.headers.get('content-type') || '');
  if (!type.startsWith('image/')) throw new Error('链接不是图片（' + (type || '未知类型') + '）');
  const buf = Buffer.from(await resp.arrayBuffer());
  if (!buf.length || buf.length > 10 * 1024 * 1024) throw new Error('图片大小需在 10MB 内');
  return 'base64://' + buf.toString('base64');
}

/** 把本地图片上传到 Qzone，返回评论用的 richval 字符串 */
async function uploadQzoneImage (ctx, source) {
  const auth = await qzoneAuth(ctx);
  let local;
  const temporary = false;
  if (source.startsWith('base64://')) {
    const data = source.slice('base64://'.length);
    const dir = path.join(os.tmpdir(), 'hulibot-qzone');
    fs.mkdirSync(dir, { recursive: true });
    local = { path: path.join(dir, crypto.randomUUID() + '.img'), temporary: true };
    fs.writeFileSync(local.path, Buffer.from(data, 'base64'));
  } else {
    local = { path: source, temporary: false };
  }
  try {
    const base64 = fs.readFileSync(local.path).toString('base64');
    const body = new URLSearchParams(buildUploadBody(
      auth.uin,
      String(auth.skey || ''),
      String(auth.pskey || ''),
      auth.gtk,
      base64
    )).toString();
    const text = await fetch('https://up.qzone.qq.com/cgi-bin/upload/cgi_upload_image?g_tk=' + auth.gtk, {
      method: 'POST',
      headers: { Cookie: auth.cookie, 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(30000),
    }).then((r) => r.text());
    // 返回可能是 jsonp 包裹，提取 JSON
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    const parsed = JSON.parse(text.slice(start, end + 1));
    const data = (parsed && parsed.data) || {};
    const albumid = String(data.albumid || '');
    const lloc = String(data.lloc || '');
    const type = String(data.type || '');
    const height = String(data.height || '');
    const width = String(data.width || '');
    if (!albumid || !lloc) throw new Error('上传响应缺少相册信息: ' + text.slice(0, 120));
    return ',' + albumid + ',' + lloc + ',' + lloc + ',' + type + ',' + height + ',' + width + ',,' + height + ',' + width;
  } finally {
    if (temporary) {
      try { fs.rmSync(local.path, { force: true }); } catch {}
    }
  }
}

/** 空间评论（H5 接口，支持带图） */
async function qzoneCommentH5 (_ctx, auth, targetUin, tid, content, richval) {
  const body = {
    uin: auth.uin,
    hostUin: targetUin,
    inCharset: 'utf-8',
    outCharset: 'utf-8',
    topicId: targetUin + '_' + tid + '__1',
    content,
    richtype: richval ? '1' : '',
    richval: richval || '',
    format: 'json',
    ref: 'feeds',
    feedsType: '100',
    private: '0',
    paramstr: '1',
    plat: 'qzone',
    source: 'ic',
    platformid: '52',
    qzreferrer: 'https://user.qzone.qq.com/' + auth.uin,
  };
  const url = 'https://taotao.qzone.qq.com/cgi-bin/emotion_cgi_re_feeds?g_tk=' + encodeURIComponent(String(auth.gtk || ''));
  const text = await fetch(url, {
    method: 'POST',
    headers: {
      Cookie: auth.cookie,
      'Content-Type': 'application/x-www-form-urlencoded',
      Origin: 'https://user.qzone.qq.com',
      Referer: 'https://user.qzone.qq.com/' + targetUin,
    },
    body: new URLSearchParams(body).toString(),
    signal: AbortSignal.timeout(15000),
  }).then((r) => r.text());
  let parsed: any = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    // 响应可能非纯 JSON，回读评论确认
  }
  if (parsed) {
    const rawId = parsed.commentid || parsed.commentId || (parsed.data && parsed.data.commentid);
    const commentId = typeof rawId === 'object' && rawId !== null
      ? String(rawId.commentid || rawId.id || '')
      : String(rawId || '');
    if (parsed.code === 0 && commentId) return { comment_id: commentId, verified: true };
    if (parsed.code !== 0 && parsed.code !== undefined) {
      throw new Error('QQ 空间评论失败 code=' + parsed.code + ' ' + (parsed.message || parsed.errMsg || text.slice(0, 120)));
    }
    // code=0 但没有 commentid：无法确认是否真的写入，交给调用方记录警告
    return { comment_id: '', verified: false, raw: text.slice(0, 160) };
  }
  // 接口没回 commentid 时，回读评论列表确认已提交
  try {
    const detail = await qzoneRpc(auth, 'trpc.qzone.feeds_reader.FeedsReader', 'GetComment', '0x9bfd', '1', {
      host_uin: String(targetUin),
      tid: String(tid),
      page_start: 0,
      req_num: 20,
    });
    const comments = detail.comment_list || detail.comments || [];
    const mine = comments.filter((x) => String((x.user || {}).uin || x.uin || '') === auth.uin);
    const found = mine[mine.length - 1];
    if (found) return { comment_id: String(found.comment_id || found.id || ''), verified: true };
  } catch {
    // 回读失败不影响已提交的评论
  }
  return { comment_id: '', verified: false, raw: text.slice(0, 160) };
}

/** 执行一轮：拉好友动态 → 过滤新帖 → 点赞 */
async function qzoneLikeTick (ctx, options: any = {}) {
  // 进程内互斥：自动循环、手动触发、以及重载前未跑完的旧一轮，都可能同时进来，
  // 若并发处理同一批动态就会对同一条说说重复点赞/评论。
  const lock = globalThis[QZONE_TICK_LOCK_KEY] || (globalThis[QZONE_TICK_LOCK_KEY] = { busy: false });
  if (lock.busy) {
    return { total: 0, liked: 0, commented: 0, skipped: 0, failed: 0, busy: true };
  }
  lock.busy = true;
  try {
    return await qzoneLikeTickInner(ctx, options);
  } finally {
    lock.busy = false;
  }
}

async function qzoneLikeTickInner (ctx, options: any = {}) {
  const auth = await qzoneAuth(ctx);
  const data = await qzoneRpc(
    auth,
    'trpc.qzone.feeds_reader.FeedsReader',
    'GetFriendFeeds',
    '0x97e5',
    '0',
    { refresh_id: auth.uin + '_' + Date.now() }
  );
  const feeds = Array.isArray(data.feeds) ? data.feeds : [];
  const liked = loadQzoneLiked(ctx);
  const commented = loadQzoneCommented(ctx);
  const likeEnabled = currentConfig.qzoneLikeEnabled === true;
  const commentEnabled = currentConfig.qzoneCommentEnabled === true;
  const self = ctx.core.selfInfo || {};
  const intervalMin = Math.max(1, Number(currentConfig.qzoneLikeIntervalMin) || 10);
  // 只处理最近几个周期内发出的说说，避免刚开启时把历史动态全翻出来
  const maxAgeMs = options.maxAgeMs || Math.max(30 * 60 * 1000, intervalMin * 60000 * 3);
  const maxActions = options.limit || 0;
  const now = Date.now();
  const result = { total: feeds.length, liked: 0, commented: 0, skipped: 0, failed: 0 };

  if (!likeEnabled && !commentEnabled) {
    result.skipped = feeds.length;
    return result;
  }

  for (const entry of feeds) {
    if (maxActions && result.liked + result.commented >= maxActions) break;
    const feed = entry && entry.feed;
    if (!feed) continue;
    const common = feed.cell_common || {};
    const likeKey = String(common.cur_like_key || '').trim();
    const unionId = common.union_id;
    const tid = feedTidOf(feed);
    const author = (feed.cell_user_info && feed.cell_user_info.user) || {};
    const authorUin = String(author.uin || '');
    const timeSec = Number(common.time) || 0;

    if (!likeKey || !unionId) { result.skipped++; continue; }
    if (authorUin && authorUin === auth.uin) { result.skipped++; continue; }
    if (timeSec && timeSec * 1000 < now - maxAgeMs) { result.skipped++; continue; }

    const needLike = likeEnabled && !liked[likeKey];
    const needComment = commentEnabled && !commented[likeKey];
    if (!needLike && !needComment) { result.skipped++; continue; }

    if (needLike) {
      try {
        const body: any = { like_key: likeKey, union_id: unionId, like_type: 1 };
        if (common.cell_feed_transfer !== undefined) body.cell_feed_transfer = common.cell_feed_transfer;
        await qzoneRpc(auth, 'trpc.qzone.interaction_writer.InteractionWriter', 'DoLike', '0x9699', '1', body);
        liked[likeKey] = now;
        result.liked++;
        ctx.logger.info('[空间] 已点赞 作者=' + (authorUin || '?') + ' 时间=' + timeSec);
      } catch (e: any) {
        result.failed++;
        ctx.logger.warn('[空间] 点赞失败: ' + ((e && e.message) || e));
      }
      await humanPause(1200, 3800);
    }

    if (needComment) {
      try {
        if (!tid) throw new Error('无法解析说说 tid');
        // 评论内容：固定文本 / 一言接口 / 本地一言库，按配置取
        const text = await resolveCommentText();
        // 带图评论：本地已上传图片 + 配置的图片链接（评论时实时下载，不落盘）
        let richval = '';
        const fileImages = qzoneImageList(ctx);
        const urlImages = String(currentConfig.qzoneCommentImageUrls || '')
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const pool = [
          ...fileImages.map((name) => ({ kind: 'file', value: name })),
          ...urlImages.map((u) => ({ kind: 'url', value: u })),
        ];
        if (pool.length) {
          const pick = pool[Math.floor(Math.random() * pool.length)]!;
          richval = pick.kind === 'file'
            ? await uploadQzoneImage(ctx, path.join(qzoneImageDir(ctx), pick.value))
            : await uploadQzoneImage(ctx, await fetchImageAsBase64(pick.value));
        }
        if (!text && !richval) throw new Error('评论内容与图片均为空');

        // 纯文本走 RPC AddComment（稳定）；带图走 H5，失败时回退纯文本
        let via = 'rpc';
        if (richval) {
          const h5 = await qzoneCommentH5(ctx, auth, authorUin, tid, text || '', richval);
          if (h5 && h5.comment_id) {
            via = 'h5';
          } else {
            ctx.logger.warn('[空间] 带图评论未生效，回退纯文本 作者=' + (authorUin || '?') + ' 响应=' + String((h5 && h5.raw) || '').replace(/\s+/g, ' '));
            richval = '';
          }
        }
        if (via === 'rpc') {
          const body: any = {
            union_id: unionId,
            comment: {
              user: { uin: auth.uin, uid: String(self.uid || ''), nick: String(self.nick || '') },
              content: [{
                content: text || '',
                media_items: [],
                name: '',
                type: 0,
                uid: '',
                uin: '',
                url: '',
                who: 0,
              }],
            },
          };
          if (common.cell_feed_transfer !== undefined) body.cell_feed_transfer = common.cell_feed_transfer;
          await qzoneRpc(auth, 'trpc.qzone.interaction_writer.InteractionWriter', 'AddComment', '0x9676', '1', body);
        }
        commented[likeKey] = now;
        result.commented++;
        ctx.logger.info('[空间] 已评论 作者=' + (authorUin || '?') + ' 方式=' + via + ' 内容=' + (text || '（图片）'));
      } catch (e: any) {
        result.failed++;
        ctx.logger.warn('[空间] 评论失败: ' + ((e && e.message) || e));
      }
      await humanPause(1500, 4200);
    }
  }

  saveQzoneLiked(ctx, liked);
  saveQzoneCommented(ctx, commented);
  return result;
}

/** 30 秒心跳：开关和间隔都读 currentConfig，配置热加载后自动生效 */
function startQzoneLikeLoop (ctx) {
  trackTimer(setInterval(() => {
    const anyEnabled = currentConfig.qzoneLikeEnabled === true || currentConfig.qzoneCommentEnabled === true;
    if (!anyEnabled) return;
    const intervalMin = Math.max(1, Number(currentConfig.qzoneLikeIntervalMin) || 10);
    // 间隔上下浮动 15%，避免每次都在同一时间点醒来
    const intervalJitter = 0.85 + Math.random() * 0.3;
    const state = qzoneLoopState();
    if (Date.now() - state.lastRunAt < intervalMin * 60000 * intervalJitter) return;
    if (state.running) return;
    state.running = true;
    state.lastRunAt = Date.now();
    qzoneLikeTick(ctx)
      .then((r) => ctx.logger.info('[秒赞] 本轮完成 ' + JSON.stringify(r)))
      .catch((e) => ctx.logger.warn('[秒赞] 执行失败: ' + ((e && e.message) || e)))
      .finally(() => { state.running = false; });
  }, 30000));
}

// ==================== QQ 等级加速（每日打卡） ====================
// 参考 ZakoAlice/QQSignAuto：ti.qq.com 的 H5 打卡接口，
// 票据取内核 getCookies('ti.qq.com') 的 p_skey（skey 兜底），bkn = gtk(p_skey)。

const QQ_SIGN_BASE = 'https://ti.qq.com/hybrid-h5/api/json/daily_attendance/';

async function qqSignSession (ctx) {
  const cookies = await ctx.core.apis.UserApi.getCookies('ti.qq.com');
  const uin = String(cookies.uin || (ctx.core.selfInfo || {}).uin || '').replace(/\D/g, '');
  const key = String(cookies.p_skey || cookies.skey || '');
  if (!uin || !key) throw new Error('未取到 ti.qq.com 票据（p_skey/skey）');
  const cookie = Object.entries(cookies).map(([k, v]) => k + '=' + v).join('; ');
  return { uin, bkn: bknHash(key), cookie };
}

async function qqSignPost (s, action, body) {
  const res = await fetch(QQ_SIGN_BASE + action + '?bkn=' + s.bkn, {
    method: 'POST',
    headers: {
      'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36',
      Accept: 'application/json, text/plain, */*',
      'Content-Type': 'application/json',
      Referer: 'https://ti.qq.com/signin/public/index.html?_wv=1090528161&_wwv=13',
      Origin: 'https://ti.qq.com',
      Cookie: s.cookie,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (_e: any) {
    throw new Error('打卡响应非 JSON: ' + text.slice(0, 120));
  }
}

function qqSignCards (page) {
  const node = page && page.data && page.data.vecSignInfo;
  const vec = Array.isArray(node) ? node : (node && Array.isArray(node.value) ? node.value : []);
  return vec.map((c) => ({
    type: Number(c.type) || 0,
    subType: Number(c.subType) || 0,
    done: Number(c.signInResult) === 1,
    title: String((c.signInCover && c.signInCover.title) || c.title || ('类型' + (c.type || '?'))),
  }));
}

function qqSignFindInt (node, key) {
  if (!node || typeof node !== 'object') return NaN;
  if (Object.prototype.hasOwnProperty.call(node, key)) {
    const n = Number(node[key]);
    if (Number.isFinite(n)) return n;
  }
  for (const v of Object.values(node)) {
    const n = qqSignFindInt(v, key);
    if (Number.isFinite(n)) return n;
  }
  return NaN;
}

async function qqSignTick (ctx, options: any = {}) {
  if (currentConfig.qqSignAutoEnabled !== true && !options.force) return null;
  const s = await qqSignSession(ctx);
  const page = await qqSignPost(s, 'SignInMainPage', { uin: s.uin });
  const cards = qqSignCards(page);
  if (!cards.length) throw new Error('未解析到打卡卡片: ' + JSON.stringify(page).slice(0, 160));
  const out: any = { uin: s.uin, total: cards.length, signed: [], already: [], pending: [], failed: [] };
  for (const c of cards) {
    if (c.done) { out.already.push(c.title); continue; }
    try {
      const r = await qqSignPost(s, 'SignIn', { uin: s.uin, type: c.type, subType: c.subType });
      const code = qqSignFindInt(r, 'retCode');
      if (!Number.isFinite(code)) {
        out.failed.push(c.title + ':无retCode');
        ctx.logger.warn('[打卡] ' + c.title + ' 响应异常: ' + JSON.stringify(r).slice(0, 200));
      } else if (code === 0) { out.signed.push(c.title); ctx.logger.info('[打卡] ' + c.title + ' 完成'); } else if (code === 1) { out.already.push(c.title); } else if (code === 2) { out.pending.push(c.title); ctx.logger.info('[打卡] ' + c.title + ' 还没到打卡时间'); } else { out.failed.push(c.title + ':' + code); ctx.logger.warn('[打卡] ' + c.title + ' retCode=' + code); }
    } catch (e: any) {
      out.failed.push(c.title + ':异常');
      ctx.logger.warn('[打卡] ' + c.title + ' 失败: ' + ((e && e.message) || e));
    }
    await humanPause(900, 2600);
  }
  if (out.signed.length) ctx.logger.info('[打卡] 本轮完成: ' + out.signed.join('、'));
  return out;
}

// 每天到点跑一次：HH:mm 可配，跑过的日期记在内存里，重启当天可能重跑一次（接口会返回已打过，无害）
function qqSignScheduledAt () {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(currentConfig.qqSignAutoTime || '00:00').trim());
  const hour = m ? Math.min(23, Math.max(0, Number(m[1]))) : 0;
  const minute = m ? Math.min(59, Math.max(0, Number(m[2]))) : 0;
  const at = new Date();
  at.setHours(hour, minute, 0, 0);
  // 每天一个固定的随机偏移（0-10 分钟），避免总在整分整秒触发
  const seed = at.getFullYear() * 372 + (at.getMonth() + 1) * 31 + at.getDate();
  const offsetMin = ((seed * 2654435761) >>> 0) % 11;
  return at.getTime() + offsetMin * 60000;
}

function qqSignDayKey () {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

// 将「今天已执行」落盘，避免重启后重复执行
function readRunMark (ctx, name) {
  try {
    const d = JSON.parse(fs.readFileSync(path.join(ctx.dataPath, name), 'utf-8'));
    return d && typeof d === 'object' ? d : {};
  } catch (_e: any) {
    return {};
  }
}

function writeRunMark (ctx, name, mark) {
  try {
    fs.writeFileSync(path.join(ctx.dataPath, name), JSON.stringify(mark));
  } catch (_e: any) {}
}

function levelDoneFile (ctx) {
  const uin = String((ctx.core.selfInfo || {}).uin || '');
  if (!uin) return null;
  return path.join(ctx.dataPath, 'level-done-' + uin + '.json');
}

function readLevelDone (ctx) {
  const p = levelDoneFile(ctx);
  if (!p) return {};
  try {
    const d = JSON.parse(fs.readFileSync(p, 'utf-8'));
    return d && typeof d === 'object' ? d : {};
  } catch (_e: any) {
    return {};
  }
}

function writeLevelDone (ctx, map) {
  const p = levelDoneFile(ctx);
  if (!p) return;
  try {
    fs.writeFileSync(p, JSON.stringify(map));
  } catch (_e: any) {}
}

// 浏览好友说说：分页拉取动态流，逐个访问说说页，凑满 10 条（等级任务「浏览十条」）
async function browseFriendFeeds (ctx, limit = 10) {
  const auth = await qzoneAuth(ctx);
  const ua = 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/109.0.0.0 Mobile Safari/537.36';
  const visited: any[] = [];
  const seen = new Set();
  const candidates: any[] = [];
  let attachInfo = '';
  let feedPages = 0;
  // 首页只有部分好友动态，其余是自己或非说说类型，需要翻页凑够 10 条好友动态
  for (let p = 1; p <= 8 && candidates.length < limit; p++) {
    const body: any = { refresh_id: auth.uin + '_' + Date.now() };
    if (attachInfo) body.attach_info = attachInfo;
    let data;
    try {
      data = await qzoneRpc(
        auth,
        'trpc.qzone.feeds_reader.FeedsReader',
        'GetFriendFeeds',
        '0x97e5',
        '0',
        body
      );
    } catch (e: any) {
      if (!candidates.length) throw e;
      break;
    }
    feedPages++;
    const feeds = Array.isArray(data.feeds) ? data.feeds : [];
    for (const entry of feeds) {
      const f = entry && entry.feed;
      if (!f) continue;
      const u = (f.cell_user_info && f.cell_user_info.user) || {};
      const authorUin = String(u.uin || '');
      if (!authorUin || authorUin === auth.uin) continue;
      const tid = feedTidOf(f);
      if (!tid) continue;
      const key = authorUin + ':' + tid;
      if (seen.has(key)) continue;
      seen.add(key);
      candidates.push({ authorUin, tid });
    }
    attachInfo = data.attach_info || '';
    if (!attachInfo) break;
    await humanPause(800, 1800);
  }
  for (const c of shuffle(candidates)) {
    if (visited.length >= limit) break;
    try {
      await fetch('https://user.qzone.qq.com/' + c.authorUin + '/mood/' + c.tid, {
        headers: { Cookie: auth.cookie, 'User-Agent': ua, Referer: 'https://user.qzone.qq.com/' + auth.uin },
        signal: AbortSignal.timeout(12000),
      });
      visited.push(c);
    } catch (_e: any) {}
    await humanPause(1800, 5200);
  }
  ctx.logger.info('[等级] 已浏览 ' + visited.length + ' 条好友说说，动态流 ' + feedPages + ' 页');
  return { count: visited.length, feedPages, visited };
}

// 领取已完成待领取的等级任务（接口来自抓包）
async function claimLevelRewards (ctx, options: any = {}) {
  const zone = await ctx.core.apis.UserApi.getCookies('qzone.qq.com');
  let ti: any = {};
  try { ti = await ctx.core.apis.UserApi.getCookies('ti.qq.com'); } catch (_e: any) {}
  const cookieStr = Object.entries({ ...zone, ...ti }).map(([k, v]) => k + '=' + v).join('; ');
  const uin = String(zone.uin || (ctx.core.selfInfo || {}).uin || '').replace(/\D/g, '');
  const pskey = String(zone.p_skey || ti.p_skey || '');
  const gtk = bknHash(pskey || String(zone.skey || ''));
  const ua = 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/109.0.0.0 Mobile Safari/537.36';
  const html = await fetch('https://ti.qq.com/qqlevel/index?_wv=3&_wwv=1&tab=7&source=1', {
    headers: { Cookie: cookieStr, 'User-Agent': ua, Accept: 'text/html' },
    signal: AbortSignal.timeout(15000),
  }).then((r) => r.text());
  const m = html.match(/window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\});/);
  if (!m) throw new Error('未解析到等级数据');
  const d = JSON.parse(m[1]!);
  const pending = (d.taskList || []).filter((x) => x.awardRuleId && (Number(x.status) === 2 || (options.force && Number(x.status) === 3)));
  const claimed: any[] = [];
  const failed: any[] = [];
  for (const t of pending) {
    const subActId = String(t.awardRuleId);
    const taskId = Number(t.businessTaskId || t.uniqueTaskId || 0);
    try {
      const res = await fetch('https://act.qzone.qq.com/v2/vip/tx/trpc/subact/ExecAct?g_tk=' + gtk, {
        method: 'POST',
        headers: {
          Cookie: 'uin=' + uin + '; p_uin=' + uin + '; p_skey=' + pskey,
          'Content-Type': 'application/json',
          Referer: 'https://ti.qq.com/qqlevel/index',
          Origin: 'https://ti.qq.com',
          'User-Agent': ua,
        },
        body: JSON.stringify({
          ActReqData: JSON.stringify({
            sub_act_id: subActId,
            task_id: taskId,
            uid: uin,
            unique_task_id: Number(t.uniqueTaskId || taskId),
            business_task_id: Number(t.businessTaskId || taskId),
          }),
          SubActId: subActId,
          ReportInfo: JSON.stringify({ enteranceId: 'cty' }),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch (_e: any) {
        throw new Error('响应非 JSON: ' + text.slice(0, 120));
      }
      if (Number(json.Code) !== 0) throw new Error('Code=' + json.Code + ' ' + (json.Msg || '') + ' ' + text.slice(0, 100));
      claimed.push(String(t.title || ''));
      ctx.logger.info('[等级] 已领取 ' + t.title);
    } catch (e: any) {
      failed.push(String(t.title || '') + ':' + ((e && e.message) || e));
      ctx.logger.warn('[等级] 领取失败 ' + t.title + '：' + ((e && e.message) || e));
    }
    await humanPause(1200, 3200);
  }
  return { pending: pending.length, claimed, failed };
}

// ============ 会员福利社领券 ============
async function actAuth (ctx) {
  const zone = await ctx.core.apis.UserApi.getCookies('qzone.qq.com');
  const uin = String(zone.uin || (ctx.core.selfInfo || {}).uin || '').replace(/\D/g, '');
  const pskey = String(zone.p_skey || '');
  if (!pskey) throw new Error('空间域取票失败');
  return { uin, pskey, gtk: bknHash(pskey) };
}

async function vipAuth (ctx) {
  const uin = String((ctx.core.selfInfo || {}).uin || '').replace(/\D/g, '');
  let cookies: any = {};
  for (const domain of ['vip.qq.com', 'club.vip.qq.com']) {
    try {
      const c = await ctx.core.apis.UserApi.getCookies(domain);
      if (c && c.p_skey) { cookies = c; break; }
    } catch (_e: any) {}
  }
  const pskey = String(cookies['p_skey'] || '');
  if (!pskey) throw new Error('会员域取票失败');
  return {
    uin,
    gtk: bknHash(pskey),
    cookie: 'uin=' + uin + '; p_uin=' + uin + '; p_skey=' + pskey,
  };
}

async function claimBenefitCoupon (ctx, options: any = {}) {
  const vip = await vipAuth(ctx);
  const ua = 'Dalvik/2.1.0 (Linux; U; Android 16; PJV110 Build/BP2A.250605.015) V1_AND_SQ_9.3.85_16920_YYB_D QQ/9.3.85.43200 NetType/WIFI';
  const referer = 'https://club.vip.qq.com/kuikly/vas_qqvip_benefit/2130';
  const count = Math.min(20, Math.max(1, Number(options.count) || 10));

  const listRes = await fetch('https://club.vip.qq.com/mono/api/benefits/get-ext-recommend?ADTAG=&g_tk=' + vip.gtk, {
    method: 'POST',
    headers: { Cookie: vip.cookie, 'Content-Type': 'application/json', Referer: referer, 'User-Agent': ua },
    body: JSON.stringify({
      data: { source: 1, count },
      opt: { extendContext: { 'vipopen-env': 'debug', fromsrc: 'benefits_center_page', 'vipopen-version': '1' } },
    }),
    signal: AbortSignal.timeout(15000),
  });
  const list: any = await listRes.json();
  const items = Array.isArray(list && list.benefits) ? list.benefits : [];
  const candidates = items.filter((b) => b && b.base && b.base.tianxuanAct && b.base.tianxuanAct.getSubactId && b.hasGet !== true);
  if (!candidates.length) return { tried: 0, claimed: null, failed: [], total: items.length };

  const act = await actAuth(ctx);
  const failed: any[] = [];
  for (const b of candidates.slice(0, 3)) {
    const name = String((b.base.displayInfo || {}).name || b.base.benefitsId || '');
    const subActId = String(b.base.tianxuanAct.getSubactId);
    try {
      const res = await fetch('https://act.qzone.qq.com/v2/vip/tx/trpc/subact/ExecAct?g_tk=' + act.gtk, {
        method: 'POST',
        headers: {
          Cookie: 'uin=' + act.uin + '; p_uin=' + act.uin + '; p_skey=' + act.pskey,
          'Content-Type': 'application/json',
          Referer: referer,
          'User-Agent': ua,
        },
        body: JSON.stringify({
          ActReqData: JSON.stringify({
            send_type: '2',
            ext_recommend_source: 1,
            appid: 'pg_qqvip_benefit',
            page_id: 'pg_new_benefit_homepage',
            date: '0',
            sub_id: '',
          }),
          SubActId: subActId,
          ReportInfo: JSON.stringify({ enteranceId: 'level' }),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      let json: any = null;
      try {
        json = JSON.parse(text);
      } catch (_e: any) {
        throw new Error('响应非 JSON: ' + text.slice(0, 100));
      }
      if (Number(json.Code) !== 0) throw new Error('Code=' + json.Code + ' ' + (json.Msg || ''));
      ctx.logger.info('[福利社] 已领 ' + name);
      return { tried: 1, claimed: { name, subActId }, failed, total: items.length };
    } catch (e: any) {
      failed.push(name + ':' + ((e && e.message) || e));
      ctx.logger.warn('[福利社] 领取失败 ' + name + '：' + ((e && e.message) || e));
    }
    await humanPause(1500, 3600);
  }
  return { tried: Math.min(3, candidates.length), claimed: null, failed, total: items.length };
}

// ==================== 福利社 · 福利积分每日签到 ====================
// club.vip.qq.com/qqvip/vip-score：GET 接口，g_tk 用 club.vip.qq.com 域的 p_skey 计算。
// 先查 getTaskInfo.isTodaySigned，未签再 ExecAct；data.code === 0 成功，-4020 视为今日已签。
const VIP_SCORE_BASE = 'https://club.vip.qq.com/qqvip/api/vip-score';
const VIP_SCORE_REFERER = 'https://club.vip.qq.com/qqvip/vip-score/sign-in?_wwv=68&_wv=16777221';
const VIP_SCORE_UA = 'Mozilla/5.0 (Linux; Android 11; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/157.0.8103.50 Mobile Safari/537.36 V1_AND_SQ_9.3.85_16920_YYB_D QQ/9.3.85.43200 NetType/WIFI WebP/0.4.1 AppId/537402595';
const VIP_SCORE_SIGN_RULE = '63460_0ef7a815';

async function vipScoreAuth (ctx) {
  const uin = String((ctx.core.selfInfo || {}).uin || '').replace(/\D/g, '');
  if (!uin) throw new Error('未登录');
  let cookies: any = {};
  for (const domain of ['club.vip.qq.com', 'vip.qq.com', 'qzone.qq.com']) {
    try {
      const c = await ctx.core.apis.UserApi.getCookies(domain);
      if (c && c.p_skey) { cookies = c; break; }
    } catch {}
  }
  const pskey = String((cookies && cookies['p_skey']) || '');
  if (!pskey) throw new Error('会员域取票失败');
  const parts: string[] = [];
  for (const [k, v] of Object.entries(cookies || {})) {
    if (v === undefined || v === null || v === '') continue;
    parts.push(k + '=' + String(v));
  }
  parts.push('uin=o' + uin, 'p_uin=o' + uin);
  return { uin, gtk: bknHash(pskey), cookie: parts.join('; ') };
}

async function vipScoreGet (auth, name, extra) {
  const url = VIP_SCORE_BASE + '/' + name + '?g_tk=' + auth.gtk + (extra ? '&' + extra : '');
  const resp = await fetch(url, {
    headers: {
      Cookie: auth.cookie,
      'User-Agent': VIP_SCORE_UA,
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'zh-CN,zh;q=0.9',
      'X-Requested-With': 'com.tencent.mobileqq',
      Referer: VIP_SCORE_REFERER,
    },
    signal: AbortSignal.timeout(15000),
  });
  const text = await resp.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('响应非 JSON: ' + text.slice(0, 100));
  }
}

async function vipScoreSign (ctx) {
  const auth = await vipScoreAuth(ctx);
  const task = await vipScoreGet(auth, 'getTaskInfo', '');
  if (Number(task.code) !== 0 || !task.data) {
    throw new Error('getTaskInfo 失败: code=' + task.code + ' ' + (task.message || ''));
  }
  const signInfo = task.data.signInfo || {};
  const before = await vipScoreGet(auth, 'GetScore', '').catch(() => null);
  const scoreBefore = before && before.data ? Number(before.data.score) : null;
  if (signInfo.isTodaySigned === true) {
    return { already: true, continuedDays: signInfo.continuedDays, score: scoreBefore, scoreBefore };
  }
  // 活动参数可能随活动轮换，优先从 getTaskInfo 里抓，兜底默认值
  let rule: string = VIP_SCORE_SIGN_RULE;
  try {
    const m = /(\d{4,6}_[0-9a-f]{8})/.exec(JSON.stringify(task.data));
    if (m && m[1]) rule = m[1];
  } catch {}
  const args = Buffer.from(JSON.stringify([rule]), 'utf-8').toString('base64');
  const r = await vipScoreGet(auth, 'ExecAct', 'isomorphism-args=' + encodeURIComponent(args));
  const inner = (r && r.data) || {};
  const code = Number(inner.code);
  if (Number(r.code) === 0 && code === 0) {
    let packetName = '';
    try {
      packetName = String(inner.data.op[0].packet[0].name || '');
    } catch {}
    const after = await vipScoreGet(auth, 'GetScore', '').catch(() => null);
    const scoreAfter = after && after.data ? Number(after.data.score) : null;
    ctx.logger.info('[福利积分] 签到成功 ' + (packetName || '') + (scoreAfter !== null ? ' 积分 ' + scoreBefore + '→' + scoreAfter : ''));
    return { already: false, success: true, packetName, billNo: inner.data && inner.data.bill_no, scoreBefore, scoreAfter };
  }
  if (code === -4020) {
    ctx.logger.info('[福利积分] 今日已签（-4020）');
    return { already: true, continuedDays: signInfo.continuedDays, score: scoreBefore, scoreBefore };
  }
  throw new Error('ExecAct 失败: code=' + code + ' ' + (inner.msg || inner.info || ''));
}

// ==================== QQ 大会员签到 ====================
const BIG_VIP_BASE = 'https://h5.qzone.qq.com';
const BIG_VIP_UA = 'Mozilla/5.0 (Linux; Android 11; 21051182C) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36 V1_AND_SQ_9.3.85_16920_YYB_D QQ/9.3.85.43200 NetType/WIFI';
const BIG_VIP_RULES = {
  website: { subActId: '102920_9822d87a', taskId: 'task_login_in_qq_big_vip_website', name: '大会员官网签到' },
  mentor: { subActId: '102921_9d92dbdd', taskId: 'task_qq_big_vip_relationship_sign_in', name: '师徒打卡' },
};

async function bigVipAuth (ctx) {
  const uin = String((ctx.core.selfInfo || {}).uin || '').replace(/\D/g, '');
  if (!uin) throw new Error('未登录');
  let cookies: any = null;
  let cookieDomain = '';
  for (const domain of ['h5.qzone.qq.com', 'qzone.qq.com']) {
    try {
      const c = await ctx.core.apis.UserApi.getCookies(domain);
      if (c && (c.p_skey || c.skey)) { cookies = c; cookieDomain = domain; break; }
    } catch (_e: any) {}
  }
  if (!cookies) throw new Error('未取到大会员票据（p_skey/skey）');
  const pskey = String(cookies.p_skey || cookies.skey || '');
  const parts: any[] = [];
  for (const [k, v] of Object.entries(cookies)) {
    if (v === undefined || v === null || v === '') continue;
    parts.push(k + '=' + String(v));
  }
  parts.push('uin=' + uin, 'p_uin=' + uin);
  return { uin, cookie: parts.join('; '), gtk: bknHash(pskey), domain: cookieDomain };
}

function bigVipParseJson (text, label) {
  try {
    return JSON.parse(text);
  } catch (_e: any) {
    throw new Error(label + ' 响应非 JSON: ' + String(text || '').slice(0, 120));
  }
}

async function bigVipGetTasks (ctx, scene = 'scene_1') {
  const a = await bigVipAuth(ctx);
  const url = BIG_VIP_BASE + '/v2/vip/dhy/trpc/taskcenter/GetTaskInfos/TaskCenter' +
    '?appID=qq_big_vip&sceneID=' + encodeURIComponent(scene) + '&clientPlat=1&g_tk=' + a.gtk;
  const res = await fetch(url, {
    headers: {
      Cookie: a.cookie,
      Referer: 'https://h5.qzone.qq.com/bigVip/home?_wv=16778243&_wwv=1',
      'User-Agent': BIG_VIP_UA,
      Accept: 'application/json, text/plain, */*',
    },
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch (_e: any) {
    throw new Error('GetTaskInfos 响应非 JSON(HTTP ' + res.status + ', ' + a.domain + '): ' + text.slice(0, 180));
  }
  const code = Number(json.code ?? json.Code);
  if (Number.isFinite(code) && code !== 0) {
    throw new Error('GetTaskInfos 失败 Code=' + code + ' ' + (json.message || json.Msg || ''));
  }
  return json;
}

async function bigVipExec (ctx, subActId, actReqData = {}) {
  const a = await bigVipAuth(ctx);
  const res = await fetch(BIG_VIP_BASE + '/v2/vip/tx/trpc/subact/ExecAct', {
    method: 'POST',
    headers: {
      Cookie: a.cookie,
      'Content-Type': 'application/json;charset=UTF-8',
      Referer: 'https://h5.qzone.qq.com/bigVip/home?_wv=16778243&_wwv=1',
      Origin: 'https://h5.qzone.qq.com',
      'User-Agent': BIG_VIP_UA,
      Accept: 'application/json, text/plain, */*',
    },
    body: JSON.stringify({
      g_tk: a.gtk,
      SubActId: subActId,
      ActReqData: typeof actReqData === 'string' ? actReqData : JSON.stringify(actReqData || {}),
      ExecInfo: {},
    }),
    signal: AbortSignal.timeout(15000),
  });
  const json = bigVipParseJson(await res.text(), 'ExecAct');
  const code = Number(json.Code ?? json.code);
  const data = json.Data || json.data || {};
  return {
    code: Number.isFinite(code) ? code : -1,
    message: String(json.Msg || json.message || ''),
    billNo: String(data.bill_no || (data.data && data.data.bill_no) || ''),
    raw: json,
  };
}

function bigVipTaskList (json) {
  const infos = (json && json.data && json.data.infos) || (json && json.Data && json.Data.infos) || [];
  return infos.map((info, i) => {
    let extra: any = {};
    try {
      extra = typeof info.data === 'string' ? JSON.parse(info.data || '{}') : (info.data || {});
    } catch (_e: any) {}
    return {
      taskId: String(info.taskID || info.taskId || extra.task_id || ('task_' + i)),
      state: Number(info.state) || 0,
      budget: extra.user_daily_budget || '',
      title: String(info.taskName || info.title || extra.task_name || ''),
      raw: info,
    };
  });
}

async function bigVipRun (ctx) {
  const before = await bigVipGetTasks(ctx, 'scene_1');
  const tasks = bigVipTaskList(before);
  const results: any[] = [];
  for (const key of Object.keys(BIG_VIP_RULES)) {
    const rule = BIG_VIP_RULES[key];
    const task = tasks.find((t) => t.taskId === rule.taskId);
    if (!task) {
      results.push({ key, name: rule.name, status: 'skipped', message: '服务端未下发该任务' });
      continue;
    }
    if (task.state === 2 || task.state === 1) {
      results.push({ key, name: rule.name, status: 'already', message: task.state === 2 ? '今日已完成' : '已完成待领取' });
      continue;
    }
    try {
      const r = await bigVipExec(ctx, rule.subActId);
      if (r.code === 0) {
        results.push({ key, name: rule.name, status: 'success', message: r.billNo ? '签到成功' : '接口返回成功' });
      } else if (r.code === -4020) {
        results.push({ key, name: rule.name, status: 'already', code: r.code, message: '今日次数已用尽' });
      } else {
        results.push({ key, name: rule.name, status: 'failed', code: r.code, message: r.message || ('Code=' + r.code) });
      }
    } catch (e: any) {
      results.push({ key, name: rule.name, status: 'failed', message: String((e && e.message) || e) });
    }
    await humanPause(1200, 2800);
  }
  let after: any = null;
  try { after = bigVipTaskList(await bigVipGetTasks(ctx, 'scene_1')); } catch (_e: any) {}
  return { results, tasks: after || tasks };
}

const BLIND_BOX_API = 'https://ai.tu.qq.com/trpc.shadow_cv.ai_processor_cgi.AIProcessorCgi/Process';
const BLIND_BOX_REFERER = 'https://h5.tu.qq.com/';

async function blindBoxAuth (ctx) {
  const uin = String((ctx.core.selfInfo || {}).uin || '').replace(/\D/g, '');
  if (!uin) throw new Error('未登录');
  let cookies: any = null;
  let cookieDomain = '';
  for (const domain of ['h5.tu.qq.com', 'tu.qq.com', 'qzone.qq.com', 'h5.qzone.qq.com']) {
    try {
      const c = await ctx.core.apis.UserApi.getCookies(domain);
      if (c && (c.p_skey || c.skey)) { cookies = c; cookieDomain = domain; break; }
    } catch (_e: any) {}
  }
  if (!cookies) throw new Error('未取到盲盒签票据（p_skey/skey）');
  const pskey = String(cookies.p_skey || '');
  const skey = String(cookies.skey || '');
  const sig = pskey || skey;
  const authType = pskey ? '12' : '1';
  const uid = uin.replace(/^[oO]/, '').replace(/^0+/, '');
  const parts: string[] = [];
  for (const [k, v] of Object.entries(cookies)) {
    if (v === undefined || v === null || v === '') continue;
    parts.push(k + '=' + String(v));
  }
  parts.push('uin=o' + uin, 'p_uin=o' + uin);
  if (!/(^|;\s*)p_skey=/.test(parts.join('; ')) && pskey) parts.push('p_skey=' + pskey);
  if (!/(^|;\s*)skey=/.test(parts.join('; ')) && skey) parts.push('skey=' + skey);
  return { uin, uid, sig, authType, cookie: parts.join('; '), domain: cookieDomain };
}

async function blindBoxDraw (ctx) {
  const a = await blindBoxAuth(ctx);
  const nickname = String(currentConfig.blindBoxNickname || (ctx.core.selfInfo || {}).nick || 'QQ用户').slice(0, 20);
  const theme = String(currentConfig.blindBoxTheme || '2025_new_year');
  const channel = String(currentConfig.blindBoxChannel || 'qiandao');
  const traceId = (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function')
    ? globalThis.crypto.randomUUID()
    : (Date.now().toString(16) + '-' + Math.random().toString(16).slice(2));
  const extra = {
    nickname,
    theme,
    platform: 'web',
    data_report: { parent_trace_id: traceId, root_channel: channel, level: 0 },
  };
  const body = {
    busiId: 'ai_painting_word_daily_check_entry',
    images: [],
    extra: JSON.stringify(extra),
  };
  const res = await fetch(BLIND_BOX_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://h5.tu.qq.com',
      Referer: BLIND_BOX_REFERER,
      Cookie: a.cookie,
      'x-qzone-sig': a.sig,
      'x-qzone-auth-type': a.authType,
      'x-qzone-uid': a.uid,
      'x-qzone-appid': '16',
      'x-qzone-ptlogin-domain-id': '689',
      'x-uin': a.uin,
      'x-platform': 'qq',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 11; 21051182C) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch (_e: any) {
    throw new Error('盲盒签响应非 JSON(HTTP ' + res.status + ', ' + a.domain + '): ' + text.slice(0, 180));
  }
  const code = Number(json.code ?? json.Code);
  if (code !== 0) throw new Error('盲盒签失败 Code=' + code + ' ' + (json.msg || json.message || ''));
  let extraOut = json.extra;
  if (typeof extraOut === 'string') {
    try { extraOut = JSON.parse(extraOut); } catch (_e: any) {}
  }
  return {
    images: (extraOut && extraOut.img_urls) || json.images || [],
    nickname,
    theme,
    traceId,
    domain: a.domain,
    authType: a.authType,
    raw: json,
  };
}

async function blindBoxPublish (ctx) {
  const draw = await blindBoxDraw(ctx);
  const shareImage = String((draw.images && draw.images[1]) || '');
  if (!shareImage) throw new Error('盲盒签没有返回分享图');
  const text = String(currentConfig.blindBoxShareText || '我抽到了今日专属盲盒签，快来试试～ #抽取今日专属盲盒签#');
  const post = await qzonePublishContent(ctx, text, [shareImage]);
  queuePostDelete(ctx, post.tid);
  return { draw, post, deleteAfterHours: 24 };
}

// ==================== QQ 福利签到（OIDB 原生协议 0x9e9a / 0x9e99） ====================
// 复刻 qfun 脚本的福利签到：通过 OneBot send_packet 发送 OIDB 原生包。
// cmd: OidbSvcTrpcTcp.0x9e9a_0（签到）/ OidbSvcTrpcTcp.0x9e99_0（查询今日奖励）
// body 为裸 protobuf：field1=service id(40602/40601), field4=scene 子消息, field6=版本串。
const WELFARE_SVC_SIGN = 'OidbSvcTrpcTcp.0x9e9a_0';
const WELFARE_SVC_QUERY = 'OidbSvcTrpcTcp.0x9e99_0';
const WELFARE_ID_SIGN = 40602;
const WELFARE_ID_QUERY = 40601;
const WELFARE_SCENE = 3;
const WELFARE_VER = '9.3.75';

function wfVarint (value: number): number[] {
  let v = value >>> 0;
  const out: number[] = [];
  while (true) {
    let b = v & 0x7f;
    v >>>= 7;
    if (v !== 0) b |= 0x80;
    out.push(b);
    if (v === 0) break;
  }
  return out;
}

function wfTag (field: number, wire: number): number[] {
  return wfVarint(((field << 3) | wire) >>> 0);
}

function wfPutInt (field: number, value: number): number[] {
  return [...wfTag(field, 0), ...wfVarint(value)];
}

function wfPutBytes (field: number, bytes: number[]): number[] {
  return [...wfTag(field, 2), ...wfVarint(bytes.length), ...bytes];
}

function wfUtf8 (s: string): number[] {
  return Array.from(Buffer.from(s, 'utf-8'));
}

function wfPutStr (field: number, s: string): number[] {
  return wfPutBytes(field, wfUtf8(s));
}

function wfSignBody (): Buffer {
  // field4 子消息：field1=scene(3), field2=0
  const inner = [...wfPutInt(1, WELFARE_SCENE), ...wfPutInt(2, 0)];
  const body = [
    ...wfPutInt(1, WELFARE_ID_SIGN),
    ...wfPutInt(2, 0),
    ...wfPutInt(3, 0),
    ...wfPutBytes(4, inner),
    ...wfPutStr(6, 'android ' + WELFARE_VER),
  ];
  return Buffer.from(body);
}

function wfQueryBody (): Buffer {
  const inner = wfPutInt(1, WELFARE_SCENE);
  const body = [
    ...wfPutInt(1, WELFARE_ID_QUERY),
    ...wfPutInt(2, 0),
    ...wfPutInt(3, 0),
    ...wfPutBytes(4, inner),
    ...wfPutStr(6, 'android ' + WELFARE_VER),
  ];
  return Buffer.from(body);
}

// 读取 varint，支持最多 10 字节（64 位）；返回 [值, 新偏移]。
// 用 BigInt 精确累加，避免浮点在 >2^53 时丢精度；负数按无符号 64 位返回其
// two's-complement 数值（与 qfun 脚本一致，本功能字段均为小正整数）。
function wfReadVarint (buf: Buffer, pos: number): [number, number] {
  let result = 0n;
  let shift = 0n;
  while (pos < buf.length && shift < 70n) {
    const b = buf[pos++]! & 0xff;
    result |= BigInt(b & 0x7f) << shift;
    if ((b & 0x80) === 0) break;
    shift += 7n;
  }
  const num = result > BigInt(Number.MAX_SAFE_INTEGER)
      ? Number.MAX_SAFE_INTEGER : Number(result);
  return [num, pos];
}

// 解码 protobuf 到 { [field:number]: value|value[] }，字符串按 UTF-8 解析。
function wfDecode (buf: Buffer, depth = 0): Record<string, any> {
  const out: Record<string, any> = {};
  if (depth > 12) return out;
  let pos = 0;
  const add = (key: string, value: any) => {
    if (!(key in out)) { out[key] = value; return; }
    if (!Array.isArray(out[key])) out[key] = [out[key]];
    out[key].push(value);
  };
  while (pos < buf.length) {
    const [tag, tagEnd] = wfReadVarint(buf, pos);
    if (tagEnd === pos) break;
    pos = tagEnd;
    const field = Math.floor(tag / 8);
    const wire = tag & 7;
    if (wire === 0) {
      const [v, end] = wfReadVarint(buf, pos);
      pos = end;
      add(String(field), v);
    } else if (wire === 2) {
      const [len, lenEnd] = wfReadVarint(buf, pos);
      pos = lenEnd;
      const size = Number(len);
      if (size < 0 || pos + size > buf.length) break;
      const slice = buf.subarray(pos, pos + size);
      pos += size;
      // 子消息尝试递归解析；解析不出结构则按文本处理。
      const nested = wfDecodeSafe(slice, depth);
      if (nested !== null) add(String(field), nested);
      else {
        const text = slice.toString('utf-8').replace(/\uFFFD/g, '');
        add(String(field), text);
      }
    } else if (wire === 5) {
      pos += 4;
    } else if (wire === 1) {
      pos += 8;
    } else {
      break;
    }
  }
  return out;
}

function wfDecodeSafe (buf: Buffer, depth = 0): Record<string, any> | null {
  if (!buf.length || depth > 12) return null;
  // 可读 UTF-8 文本优先：奖励描述、状态文案等是文本，不能被误解析成 protobuf map。
  // 判断：解码后几乎无替换字符，且控制字符占比极低。
  const text = buf.toString('utf-8');
  let bad = 0;
  let replacement = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 0xFFFD) replacement++;
    else if (c < 0x20 && c !== 9 && c !== 10 && c !== 13) bad++;
  }
  if (replacement === 0 && bad === 0 && text.length > 0) {
    return null;
  }
  // 仅当以合法 tag 开头时才尝试按子消息解析。
  const first = buf[0]! & 0xff;
  if (((first & 7) !== 0 && (first & 7) !== 2 && (first & 7) !== 5 && (first & 7) !== 1)) return null;
  try {
    const r = wfDecode(buf, depth + 1);
    return Object.keys(r).length ? r : null;
  } catch {
    return null;
  }
}

function wfUnpack (buf: Buffer): Buffer {
  if (!buf || !buf.length) return buf;
  // gzip 魔数 1f 8b
  if (buf.length >= 2 && (buf[0]! & 0xff) === 0x1f && (buf[1]! & 0xff) === 0x8b) {
    try {
      buf = gunzipSync(buf);
    } catch (_e: any) {}
  }
  // 4 字节长度前缀
  if (buf.length > 4) {
    const len = ((buf[0]! & 0xff) << 24) | ((buf[1]! & 0xff) << 16) | ((buf[2]! & 0xff) << 8) | (buf[3]! & 0xff);
    if (len === buf.length || len === buf.length - 4) buf = buf.subarray(4);
  }
  return buf;
}

function wfCollectStrings (node: any, out: string[]) {
  if (node == null) return;
  if (typeof node === 'string') {
    if (node.length) out.push(node);
    return;
  }
  if (Array.isArray(node)) {
    for (const item of node) wfCollectStrings(item, out);
    return;
  }
  if (typeof node === 'object') {
    for (const k of Object.keys(node)) wfCollectStrings(node[k], out);
  }
}

// 从响应里抽取奖励描述文本。
function wfRewards (inner: any): string {
  const out: string[] = [];
  if (inner) wfCollectStrings(inner['3'], out);
  // 过滤掉纯数字/版本类噪声，保留可读文本。不再兜底抓整个 inner，
  // 避免把状态文案/版本号当作奖励。
  const clean = out.filter((s) => /[^\d\s]/.test(s) && !/^[\d.]+$/.test(s)
      && !/^\d+\.\d+/.test(s));
  return clean.join(' · ').slice(0, 200);
}

async function wfSendPacket (ctx, cmd: string, body: Buffer): Promise<Buffer | null> {
  try {
    const hex = body.toString('hex');
    const resp: any = await ctx.actions.call(
      'send_packet',
      { cmd, data: hex, rsp: true },
      ctx.adapterName,
      ctx.pluginManager.config
    );
    if (typeof resp === 'string' && resp.length) return Buffer.from(resp, 'hex');
    if (Buffer.isBuffer(resp)) return resp;
    return null;
  } catch (e: any) {
    throw new Error('OIDB 发包失败: ' + String((e && e.message) || e));
  }
}

function wfToday (): string {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return '' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
}

async function welfareOidbSign (ctx) {
  // 先查询今日奖励（失败不影响签到主流程）
  let todayReward = '';
  try {
    const qraw = await wfSendPacket(ctx, WELFARE_SVC_QUERY, wfQueryBody());
    if (qraw) {
      const r = wfDecode(wfUnpack(qraw));
      const inner = r['4'];
      if (inner && typeof inner === 'object') {
        const list = inner['6'];
        const arr = Array.isArray(list) ? list : [list];
        const today = wfToday();
        for (const item of arr) {
          if (!item || typeof item !== 'object') continue;
          if (String(item['2']) !== today) continue;
          const rew = item['4'];
          const texts: string[] = [];
          wfCollectStrings(rew, texts);
          todayReward = texts.join(' · ').slice(0, 200);
          break;
        }
      }
    }
  } catch (_e: any) {}

  const raw = await wfSendPacket(ctx, WELFARE_SVC_SIGN, wfSignBody());
  if (!raw) throw new Error('签到无响应');

  const r = wfDecode(wfUnpack(raw));
  if (!Object.keys(r).length) throw new Error('签到响应数据异常');

  const inner = r['4'] && typeof r['4'] === 'object' && !Array.isArray(r['4']) ? r['4'] : {};
  const already = Number(inner['1'] || 0) === 1;
  const ok2 = Number(inner['2'] || 0) === 1;
  let rewards = wfRewards(inner);
  if (!rewards && todayReward) rewards = todayReward;
  // OidbSvcTrpcTcpBase: field 3 = errorCode, field 5 = errorMsg。
  const errCode = Number(Array.isArray(r['3']) ? r['3'][0] : (r['3'] || 0)) || 0;
  const errMsg = String(Array.isArray(r['5']) ? r['5'][0] : (r['5'] || ''));
  const failed = errCode !== 0 || errMsg.length > 0;

  // 先判失败，避免错误响应里的展示文案被当作奖励而误报成功。
  if (failed && !already && !ok2) {
    return { status: 'failed', rewards: '', message: '签到失败' + (errMsg ? '：' + errMsg : '（code=' + errCode + '）') };
  }
  if (already) {
    return { status: 'already', rewards: rewards || '', message: rewards ? ('今日任务已完成，今日奖励：' + rewards) : '今日任务已完成，明天再来' };
  }
  if (ok2) {
    return { status: 'success', rewards: rewards || '奖励已到账', message: '签到成功' + (rewards ? '：' + rewards : '，奖励已到账') };
  }
  return { status: 'done', rewards: '', message: '签到完成' };
}

async function runLevelAcceleration (ctx) {
  const out: any = { sign: null, browse: null, claim: null, benefit: null, bigVip: null, blindBox: null, vipScore: null, welfareOidb: null };
  try {
    out.sign = await qqSignTick(ctx, { force: true });
  } catch (e: any) {
    out.signError = String((e && e.message) || e);
  }
  await humanPause(2000, 6000);
  try {
    out.browse = await browseFriendFeeds(ctx, 10);
  } catch (e: any) {
    out.browseError = String((e && e.message) || e);
  }
  await humanPause(2500, 7000);
  try {
    out.claim = await claimLevelRewards(ctx);
  } catch (e: any) {
    out.claimError = String((e && e.message) || e);
  }
  await humanPause(2500, 7000);
  try {
    out.benefit = await claimBenefitCoupon(ctx);
  } catch (e: any) {
    out.benefitError = String((e && e.message) || e);
  }
  await humanPause(2500, 7000);
  try {
    out.bigVip = await bigVipRun(ctx);
  } catch (e: any) {
    out.bigVipError = String((e && e.message) || e);
  }
  await humanPause(2500, 7000);
  try {
    // 等级任务要求「参与盲盒签并成功发布至空间」，只抽不发不算完成
    out.blindBox = await blindBoxPublish(ctx);
  } catch (e: any) {
    out.blindBoxError = String((e && e.message) || e);
  }
  await humanPause(2000, 5000);
  try {
    out.vipScore = await vipScoreSign(ctx);
  } catch (e: any) {
    out.vipScoreError = String((e && e.message) || e);
  }
  if (currentConfig.welfareOidbEnabled !== false) {
    await humanPause(2000, 5000);
    try {
      out.welfareOidb = await welfareOidbSign(ctx);
    } catch (e: any) {
      out.welfareOidbError = String((e && e.message) || e);
    }
  }
  writeRunMark(ctx, 'qqsign-last.json', { date: qqSignDayKey() });
  return out;
}

// 面板/定时器/指令三套入口共用同一趟执行，避免并发重复跑等级任务。
function runLevelAccelerationOnce (ctx) {
  if (levelAccelInFlight) return levelAccelInFlight;
  const p = runLevelAcceleration(ctx).finally(() => {
    if (levelAccelInFlight === p) levelAccelInFlight = null;
  });
  levelAccelInFlight = p;
  return p;
}

function formatLevelReport (out) {
  const lines = ['#等级加速 执行完成'];
  if (out.sign) {
    const parts: any[] = [];
    if (out.sign.signed && out.sign.signed.length) parts.push('成功 ' + out.sign.signed.join('、'));
    if (out.sign.already && out.sign.already.length) parts.push('已打过 ' + out.sign.already.join('、'));
    if (out.sign.pending && out.sign.pending.length) parts.push('未到时间 ' + out.sign.pending.join('、'));
    if (out.sign.failed && out.sign.failed.length) parts.push('失败 ' + out.sign.failed.join('、'));
    lines.push('打卡：' + (parts.length ? parts.join('；') : '无'));
  } else {
    lines.push('打卡：失败' + (out.signError ? ' - ' + out.signError : ''));
  }

  if (out.browse) {
    lines.push('浏览：已浏览 ' + (out.browse.count || 0) + ' 条好友说说');
  } else {
    lines.push('浏览：失败' + (out.browseError ? ' - ' + out.browseError : ''));
  }

  if (out.claim) {
    const parts: any[] = [];
    if (out.claim.claimed && out.claim.claimed.length) parts.push('成功 ' + out.claim.claimed.join('、'));
    if (out.claim.failed && out.claim.failed.length) parts.push('失败 ' + out.claim.failed.join('、'));
    if (!parts.length && out.claim.pending) parts.push('有 ' + out.claim.pending + ' 个任务待领取');
    lines.push('加速领取：' + (parts.length ? parts.join('；') : '无'));
  } else {
    lines.push('加速领取：失败' + (out.claimError ? ' - ' + out.claimError : ''));
  }

  if (out.benefit) {
    const parts: any[] = [];
    if (out.benefit.claimed && out.benefit.claimed.name) parts.push('成功 ' + out.benefit.claimed.name);
    if (out.benefit.failed && out.benefit.failed.length) parts.push('失败 ' + out.benefit.failed.join('、'));
    if (!parts.length) parts.push('无');
    lines.push('福利券：' + parts.join('；'));
  } else {
    lines.push('福利券：失败' + (out.benefitError ? ' - ' + out.benefitError : ''));
  }

  if (out.bigVip) {
    const parts = (out.bigVip.results || []).map((r) => {
      const label = r.status === 'success' ? '成功' : r.status === 'already' ? '已完成' : r.status === 'skipped' ? '跳过' : '失败';
      return r.name + '：' + label + (r.status === 'failed' && r.message ? '（' + r.message + '）' : '');
    });
    lines.push('大会员：' + (parts.length ? parts.join('；') : '无'));
  } else {
    lines.push('大会员：失败' + (out.bigVipError ? ' - ' + out.bigVipError : ''));
  }

  if (out.blindBox) {
    lines.push('盲盒：已抽取并发布到空间' + (out.blindBox.draw && out.blindBox.draw.theme ? '（' + out.blindBox.draw.theme + '）' : ''));
  } else {
    lines.push('盲盒：失败' + (out.blindBoxError ? ' - ' + out.blindBoxError : ''));
  }

  if (out.vipScore) {
    const v = out.vipScore;
    const parts: any[] = [];
    if (v.already) parts.push('今日已签');
    else if (v.success) parts.push('签到成功' + (v.packetName ? '（' + v.packetName + '）' : ''));
    if (v.scoreAfter !== null && v.scoreAfter !== undefined) {
      parts.push('积分 ' + (v.scoreBefore !== null && v.scoreBefore !== undefined ? v.scoreBefore + '→' : '') + v.scoreAfter);
    } else if (v.score !== null && v.score !== undefined) {
      parts.push('积分 ' + v.score);
    }
    if (v.continuedDays !== null && v.continuedDays !== undefined) parts.push('连续 ' + v.continuedDays + ' 天');
    lines.push('福利社：' + (parts.length ? parts.join('，') : '无'));
  } else {
    lines.push('福利社：失败' + (out.vipScoreError ? ' - ' + out.vipScoreError : ''));
  }

  if (out.welfareOidb) {
    const w = out.welfareOidb;
    lines.push('福利签到：' + (w.message || w.status) + (w.rewards ? '（' + w.rewards + '）' : ''));
  } else if (out.welfareOidbError) {
    lines.push('福利签到：失败 - ' + out.welfareOidbError);
  }
  return lines.join('\n');
}

function startQqSignLoop (ctx) {
  trackTimer(setInterval(() => {
    if (currentConfig.qqSignAutoEnabled !== true) return;
    if (currentConfig.qqSignPanelScheduled === true) return;
    const flags = runningFlags();
    if (flags.qqSign) return;
    if (Date.now() < qqSignScheduledAt()) return;
    const today = qqSignDayKey();
    if (String(readRunMark(ctx, 'qqsign-last.json').date || '') === today) return;
    flags.qqSign = true;
    runLevelAccelerationOnce(ctx)
      .then((out) => {
        ctx.logger.info('[等级] 自动任务完成\n' + formatLevelReport(out));
      })
      .catch((e) => ctx.logger.warn('[打卡] 执行失败: ' + ((e && e.message) || e)))
      .finally(() => { flags.qqSign = false; });
  }, 60000));
}

// ==================== 群打卡（群签到） ====================
// 走 OneBot action send_group_sign，底层是 QQ 群签到协议包。
// 默认全部群打卡，支持白名单（只打卡列出的群）和黑名单（列出的群不打卡）。
// 单次执行超过该时长视为卡死，强制释放运行标志，避免永远不再执行。
const GROUP_SIGN_MAX_MS = 30 * 60 * 1000;

// 每次执行前一次性解析白/黑名单，返回一个判定函数，避免逐群重复解析。
function groupSignSelector () {
  const mode = String(currentConfig.groupSignMode || 'all');
  if (mode === 'whitelist') {
    const set = new Set(parseIdList(currentConfig.groupSignWhitelist));
    return (code) => set.has(code);
  }
  if (mode === 'blacklist') {
    const set = new Set(parseIdList(currentConfig.groupSignBlacklist));
    return (code) => !set.has(code);
  }
  return () => true;
}

function groupSignBusy (flags) {
  if (flags.groupSign !== true) return false;
  if (typeof flags.groupSignAt === 'number' && Date.now() - flags.groupSignAt > GROUP_SIGN_MAX_MS) {
    // 卡死自愈：旧任务 assumed dead，释放标志
    flags.groupSign = false;
    flags.groupSignAt = 0;
    return false;
  }
  return true;
}

function acquireGroupSign (flags) {
  if (groupSignBusy(flags)) return false;
  flags.groupSign = true;
  flags.groupSignAt = Date.now();
  return true;
}

function releaseGroupSign (flags) {
  flags.groupSign = false;
  flags.groupSignAt = 0;
}

async function groupSignOnce (ctx): Promise<any> {
  const groupApi = ctx.core?.apis?.GroupApi;
  if (!groupApi || typeof groupApi.getGroups !== 'function') {
    return { error: '缺少 GroupApi' };
  }
  let groups;
  try {
    groups = await groupApi.getGroups(true);
  } catch (e: any) {
    return { error: 'getGroups failed: ' + ((e && e.message) || e) };
  }
  if (!Array.isArray(groups)) return { error: '群列表格式异常' };

  const allow = groupSignSelector();
  const out: any = { total: 0, signed: [], skipped: 0, failed: [] };
  for (const g of groups) {
    const code = String(g.groupCode || g.groupCodeStr || '').replace(/\D/g, '');
    if (!code) continue;
    out.total++;
    if (!allow(code)) { out.skipped++; continue; }
    try {
      await ctx.actions.call(
        'send_group_sign',
        { group_id: code },
        ctx.adapterName,
        ctx.pluginManager.config
      );
      out.signed.push(code);
      ctx.logger.info('[群打卡] 已打卡 ' + code + (g.groupName ? '（' + g.groupName + '）' : ''));
    } catch (e: any) {
      const reason = (e && e.message) || String(e);
      out.failed.push(code + ':' + reason);
      ctx.logger.warn('[群打卡] 打卡失败 ' + code + ': ' + reason);
    }
    await sleep(humanDelay(800, 2000));
  }
  return out;
}

function formatGroupSignReport (out) {
  if (!out || out.error) return '群打卡失败：' + ((out && out.error) || '未知错误');
  const lines = [
    '群打卡完成：成功 ' + out.signed.length + ' / 共 ' + out.total + ' 个群' +
      (out.skipped ? '，跳过 ' + out.skipped + ' 个' : ''),
  ];
  if (out.failed.length) lines.push('失败：' + out.failed.join('；'));
  return lines.join('\n');
}

function startGroupSignLoop (ctx) {
  trackTimer(setInterval(() => {
    if (currentConfig.groupSignEnabled !== true) return;
    const flags = runningFlags();
    if (groupSignBusy(flags)) return;
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(currentConfig.groupSignTime || '00:00').trim());
    const hour = m ? Math.min(23, Math.max(0, Number(m[1]))) : 0;
    const minute = m ? Math.min(59, Math.max(0, Number(m[2]))) : 0;
    const at = new Date();
    at.setHours(hour, minute, 0, 0);
    if (Date.now() < at.getTime()) return;
    const today = qqSignDayKey();
    if (String(readRunMark(ctx, 'group-sign-last.json').date || '') === today) return;
    if (!acquireGroupSign(flags)) return;
    groupSignOnce(ctx)
      .then((out) => {
        const ok = !!(out && !out.error);
        ctx.logger[ok ? 'info' : 'warn'](formatGroupSignReport(out));
        // 只有真正执行成功才落盘「今日已完成」，失败留待下一分钟重试
        if (ok) {
          writeRunMark(ctx, 'group-sign-last.json', { date: today, ts: Date.now() });
          if (currentConfig.groupSignNotify === true) notifyGroupSignResult(ctx, out);
        }
      })
      .catch((e) => ctx.logger.warn('[群打卡] 执行失败: ' + ((e && e.message) || e)))
      .finally(() => { releaseGroupSign(flags); });
  }, 60000));
}

function notifyGroupSignResult (ctx, out) {
  const targets = parseIdList(currentConfig.notifyUins);
  if (!targets.length) return;
  const content = formatGroupSignReport(out);
  (async () => {
    for (const uin of targets) {
      try {
        await ctx.actions.call(
          'send_msg',
          { message: content, message_type: 'private', user_id: String(uin) },
          ctx.adapterName,
          ctx.pluginManager.config
        );
      } catch (e: any) {
        ctx.logger.warn('[群打卡] 通知 ' + uin + ' 失败: ' + ((e && e.message) || e));
      }
      await sleep(600);
    }
  })();
}

// ==================== QQ 空间自动发说说 ====================
// 走 Qzone 网页的发布 / 删除接口
const QZONE_PUBLISH_URL = 'https://user.qzone.qq.com/proxy/domain/taotao.qzone.qq.com/cgi-bin/emotion_cgi_publish_v6';

function qzonePostPendingFile (ctx) {
  const uin = String((ctx.core.selfInfo || {}).uin || '');
  if (!uin) return null;
  return path.join(ctx.dataPath, 'qzone-post-pending-' + uin + '.json');
}

function loadPostPending (ctx) {
  const p = qzonePostPendingFile(ctx);
  if (!p) return [];
  try {
    const a = JSON.parse(fs.readFileSync(p, 'utf-8'));
    return Array.isArray(a) ? a : [];
  } catch (_e: any) {
    return [];
  }
}

function savePostPending (ctx, list) {
  const p = qzonePostPendingFile(ctx);
  if (!p) return;
  try {
    fs.writeFileSync(p, JSON.stringify(list));
  } catch (_e: any) {}
}

function queuePostDelete (ctx, tid, delayMs = 24 * 60 * 60 * 1000) {
  const id = String(tid || '');
  if (!id) return;
  const list = loadPostPending(ctx);
  if (list.some((item) => item && item.tid === id)) return;
  list.push({ tid: id, deleteAt: Date.now() + delayMs });
  savePostPending(ctx, list);
  ctx.logger.info('[说说] 已加入自动删除队列 tid=' + id + ' 延迟=' + Math.round(delayMs / 3600000) + '小时');
}

async function qzoneDeleteMood (ctx, tid) {
  const auth = await qzoneAuth(ctx);
  const referer = 'https://user.qzone.qq.com/' + auth.uin;
  const commonHeaders = {
    Cookie: auth.cookie,
    'Content-Type': 'application/x-www-form-urlencoded',
    Referer: referer,
    Origin: 'https://user.qzone.qq.com',
  };
  const candidates = [
    {
      url: 'https://mobile.qzone.qq.com/operation/operation_add?g_tk=' + auth.gtk,
      body: new URLSearchParams({
        opr_type: 'delugc',
        res_type: '311',
        res_id: tid,
        real_del: '0',
        res_uin: String(auth.uin),
        format: 'json',
      }).toString(),
    },
    {
      url: 'https://user.qzone.qq.com/proxy/domain/taotao.qzone.qq.com/cgi-bin/emotion_cgi_delete_v6?g_tk=' + auth.gtk + '&uin=' + auth.uin,
      body: new URLSearchParams({
        uin: String(auth.uin),
        hostuin: String(auth.uin),
        tid,
        t1: tid,
        format: 'json',
        qzreferrer: referer,
      }).toString(),
    },
    {
      url: 'https://h5.qzone.qq.com/proxy/domain/taotao.qzone.qq.com/cgi-bin/emotion_cgi_delete_v6?g_tk=' + auth.gtk + '&uin=' + auth.uin,
      body: new URLSearchParams({
        uin: String(auth.uin),
        hostuin: String(auth.uin),
        tid,
        format: 'json',
        qzreferrer: referer,
      }).toString(),
    },
  ];
  let lastErr: any = null;
  for (const item of candidates) {
    try {
      const text = await fetch(item.url, {
        method: 'POST',
        headers: commonHeaders,
        body: item.body,
        signal: AbortSignal.timeout(20000),
      }).then((r) => r.text());
      const json = JSON.parse(text);
      const code = Number(json && json.code);
      if (code === 0) {
        if (lastErr) ctx.logger.info('[说说] 删除接口回退成功: ' + item.url.split('?')[0]);
        return json;
      }
      lastErr = new Error('code=' + code + ' ' + (json && (json.message || json.msg)) || '');
    } catch (e: any) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('删除失败');
}

async function qzonePublishContent (ctx, text, imageUrls) {
  if (!text && !imageUrls.length) throw new Error('说说内容和图片都为空，先在配置里填写');
  const auth = await qzoneAuth(ctx);

  // 图片先上传到 Qzone 换 richval，多张用 \t 分隔
  let richval = '';
  if (imageUrls.length) {
    const parts: any[] = [];
    for (const u of imageUrls.slice(0, 9)) {
      try {
        parts.push(await uploadQzoneImage(ctx, await fetchImageAsBase64(u)));
      } catch (e: any) {
        ctx.logger.warn('[说说] 图片处理失败: ' + ((e && e.message) || e));
      }
    }
    richval = parts.join('\t');
  }

  const params: any = {
    syn_tweet_verson: '1',
    paramstr: '1',
    who: '1',
    con: text,
    feedversion: '1',
    ver: '1',
    ugc_right: String(currentConfig.qzonePostRight || '1'),
    to_sign: '0',
    hostuin: String(auth.uin),
    code_version: '1',
    format: 'json',
    qzreferrer: 'https://user.qzone.qq.com/' + auth.uin,
    plat: 'qzone',
    source: 'ic',
  };
  if (richval) {
    params.richtype = '1';
    params.richval = richval;
    params.subrichtype = '1';
  }
  const text2 = await fetch(QZONE_PUBLISH_URL + '?g_tk=' + auth.gtk, {
    method: 'POST',
    headers: {
      Cookie: auth.cookie,
      'Content-Type': 'application/x-www-form-urlencoded',
      Referer: 'https://user.qzone.qq.com/' + auth.uin,
    },
    body: new URLSearchParams(params).toString(),
    signal: AbortSignal.timeout(30000),
  }).then((r) => r.text());
  let json: any = null;
  try {
    json = JSON.parse(text2);
  } catch (_e: any) {
    throw new Error('说说响应非 JSON: ' + text2.slice(0, 120));
  }
  const code = Number(json && json.code);
  if (code !== 0) throw new Error('发说说失败 code=' + code + ' ' + (json.message || ''));
  const data = (json && json.data) || {};
  const tid = String(data.tid || json.tid || json.t1_tid || '');
  ctx.logger.info('[说说] 已发布 tid=' + (tid || '?') + (richval ? ' 带图' : '') + ' 内容=' + text.slice(0, 40));

  if (currentConfig.qzonePostDeleteAfter === true && tid) {
    queuePostDelete(ctx, tid);
  }
  return { ...data, tid };
}

async function qzonePublishOnce (ctx) {
  // 说说内容支持一行一条，每次随机取一条
  const lines = String(currentConfig.qzonePostText || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const text = lines.length ? lines[Math.floor(Math.random() * lines.length)] : '';
  const imageUrls = String(currentConfig.qzonePostImages || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  return qzonePublishContent(ctx, text, imageUrls);
}

function startPostCleanupLoop (ctx) {
  // 用全局运行标志防止并发：自动循环、以及热重载前未跑完的旧一轮，都可能同时进来。
  // 标志挂在 globalThis 上，重载后新旧实例共享；超过 30 分钟视为卡死自动释放。
  const CLEANUP_MAX_MS = 30 * 60 * 1000;
  trackTimer(setInterval(async () => {
    const flags = runningFlags();
    if (flags.postCleanup) {
      if (typeof flags.postCleanupAt === 'number' && Date.now() - flags.postCleanupAt > CLEANUP_MAX_MS) {
        flags.postCleanup = false;
        flags.postCleanupAt = 0;
      } else {
        return;
      }
    }
    flags.postCleanup = true;
    flags.postCleanupAt = Date.now();
    try {
      const list = loadPostPending(ctx);
      if (!list.length) return;
      const now = Date.now();
      const rest: any[] = [];
      for (const item of list) {
        if (!item || !item.tid) continue;
        if (Number(item.deleteAt) > now) {
          rest.push(item);
          continue;
        }
        try {
          await qzoneDeleteMood(ctx, item.tid);
          ctx.logger.info('[说说] 已按设置删除 tid=' + item.tid);
        } catch (e: any) {
          item.tries = Number(item.tries || 0) + 1;
          if (item.tries >= 10) {
            ctx.logger.warn('[说说] 删除连续失败 10 次，放弃 tid=' + item.tid + '：' + ((e && e.message) || e));
          } else {
            ctx.logger.warn('[说说] 定时删除失败（第 ' + item.tries + ' 次，将重试）: ' + ((e && e.message) || e));
            rest.push(item);
          }
        }
      }
      savePostPending(ctx, rest);
    } catch (e: any) {
      // 兜底：loadPostPending/savePostPending 读写异常不能变成未捕获的 rejection
      ctx.logger.warn('[说说] 定时删除循环异常: ' + ((e && e.message) || e));
    } finally {
      flags.postCleanup = false;
      flags.postCleanupAt = 0;
    }
  }, 60000));
}

function startQzonePostLoop (ctx) {
  trackTimer(setInterval(() => {
    if (currentConfig.qzonePostEnabled !== true) return;
    const hasText = String(currentConfig.qzonePostText || '').trim().length > 0;
    const hasImages = String(currentConfig.qzonePostImages || '').trim().length > 0;
    if (!hasText && !hasImages) return;
    const flags = runningFlags();
    if (flags.qzonePost) return;
    const mode = String(currentConfig.qzonePostMode || 'interval');
    const markName = 'qzone-post-last.json';
    const mark = readRunMark(ctx, markName);
    if (mode === 'daily') {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(currentConfig.qzonePostTime || '00:00').trim());
      const hour = m ? Math.min(23, Math.max(0, Number(m[1]))) : 0;
      const minute = m ? Math.min(59, Math.max(0, Number(m[2]))) : 0;
      const at = new Date();
      at.setHours(hour, minute, 0, 0);
      if (Date.now() < at.getTime()) return;
      if (String(mark.date || '') === qqSignDayKey()) return;
    } else {
      const intervalMin = Math.max(1, Number(currentConfig.qzonePostIntervalMin) || 10);
      if (mark.ts && Date.now() - Number(mark.ts) < intervalMin * 60000) return;
    }
    flags.qzonePost = true;
    qzonePublishOnce(ctx)
      .then(() => {
        writeRunMark(ctx, markName, {
          date: mode === 'daily' ? qqSignDayKey() : '',
          ts: Date.now(),
        });
      })
      .catch((e) => ctx.logger.warn('[说说] 发布失败: ' + ((e && e.message) || e)))
      .finally(() => { flags.qzonePost = false; });
  }, 60000));
}

// 日志上限 2MB，超过就只保留最后 256KB，避免长期运行把磁盘写满
function appendLogCapped (filePath, text, maxBytes = 2 * 1024 * 1024) {
  try {
    let size = 0;
    try {
      size = fs.statSync(filePath).size;
    } catch (_e: any) {
      size = 0;
    }
    if (size > maxBytes) {
      const buf = fs.readFileSync(filePath);
      const keep = 256 * 1024;
      fs.writeFileSync(filePath, buf.subarray(Math.max(0, buf.length - keep)));
    }
    fs.appendFileSync(filePath, text, 'utf-8');
  } catch (_e: any) {
    // 日志失败不影响业务
  }
}

function parseUinList (raw) {
  return String(raw || '').split(/[\s,，;；]+/).map((s) => s.trim()).filter(Boolean);
}

// 返回跳过原因；null 表示允许抢
/**
 * 红包类型判定。
 * redChannel 是大渠道：1=普通、32=口令、1024=语音；
 * 普通渠道再按 msgType 区分：2=拼手气、3=专属。
 * 过滤开关和通知文案都走这里，避免两处用不同字段导致判断不一致。
 */
function redPacketTypeInfo (wallet) {
  const ch = Number(wallet.redChannel);
  const mt = Number(wallet.msgType);
  // 指定领取人：专属红包的标志字段。
  // 实测所有 redChannel=1024 的红包都带 grapUin，普通渠道全为空。
  const grap = Array.isArray(wallet.grapUin)
    ? wallet.grapUin.filter((g) => g && String(g) !== '0')
    : [];

  if (ch === 32) return { key: 'grabPassword', label: '口令红包' };

  // 只要指定了领取人，不管哪个渠道都是专属红包
  if (grap.length) return { key: 'grabExclusive', label: '专属红包' };

  // 1024 渠道在不带指定人时当语音红包（暂无样本，保守兜底）
  if (ch === 1024) return { key: 'grabVoice', label: '语音红包' };

  if (ch === 1) return { key: 'grabLucky', label: '拼手气红包' };

  // 未知类型带上原始值，方便排查是什么新红包
  return { key: 'grabOther', label: '其他红包(渠道' + ch + '/类型' + mt + ')' };
}

function grabSkipReason (msg, wallet) {
  if (currentConfig.grabEnabled === false) return '总开关已关闭';
  const typeKey = redPacketTypeInfo(wallet).key;
  if (currentConfig[typeKey] === false) return '红包类型已关闭(' + typeKey + ')';
  if (String(msg.chatType) === '2') {
    const groupUin = String(msg.peerUin || '');
    const mode = currentConfig.listMode || 'off';
    if (mode === 'whitelist' && !parseUinList(currentConfig.whitelist).includes(groupUin)) return '不在白名单';
    if (mode === 'blacklist' && parseUinList(currentConfig.blacklist).includes(groupUin)) return '在黑名单';
  }
  return null;
}

function sendChatText (ctx, msg, content, tag) {
  const params = String(msg.chatType) === '2'
    ? { message: content, message_type: 'group', group_id: String(msg.peerUin) }
    : { message: content, message_type: 'private', user_id: String(msg.peerUin) };
  return Promise.resolve(ctx.actions.call('send_msg', params, ctx.adapterName, ctx.pluginManager.config))
    .then(() => ctx.logger.info('[红包设置] 已发送' + tag))
    .catch((e) => ctx.logger.warn('[红包设置] ' + tag + '发送失败: ' + ((e && e.message) || e)));
}

// 口令红包：抢到后把口令文本发到会话里
function sendRedPacketPassword (ctx, msg, wallet, amountFen) {
  const isPassword = Number(wallet.redChannel) === 32;
  if (isPassword && currentConfig.sendPassword === true) {
    const password = String((wallet.receiver && wallet.receiver.title) || '').trim();
    if (password) sendChatText(ctx, msg, password, '口令');
  }
  sendGrabReply(ctx, msg, amountFen);
}

function sendGrabReply (ctx, msg, amountFen) {
  if (currentConfig.grabReply !== true) return;
  const template = String(currentConfig.grabReplyText || '').trim();
  if (!template) return;
  const amount = (parseInt(amountFen || '0', 10) / 100).toFixed(2);
  const content = template.replace(/\{amount\}/g, amount);
  sendChatText(ctx, msg, content, '抢到回复');
}

function redPacketTypeLabel (wallet) {
  return redPacketTypeInfo(wallet).label;
}

// 抢到红包后，把结果私聊发给配置的 QQ（可多个）
function notifyGrabSuccess (ctx, msg, wallet, amountFen, elapsedMs) {
  if (currentConfig.notifyEnabled !== true) return;
  const targets = parseUinList(currentConfig.notifyUins);
  if (!targets.length) return;

  const amount = (parseInt(amountFen || '0', 10) / 100).toFixed(2);
  const isGroup = String(msg.chatType) === '2';
  const sender = msg.sendMemberName || msg.sendNickName || msg.sendNickName || '未知';
  const lines = [
    '🎉 抢到红包',
    isGroup ? ('群名：' + String(msg.peerName || '未知')) : '会话：私聊',
    isGroup ? ('群号：' + String(msg.peerUin || '')) : ('对方：' + String(msg.peerUin || '')),
    '发送者：' + sender + '(' + String(msg.senderUin || '') + ')',
    '抢到：' + amount + ' 元',
    '类型：' + redPacketTypeLabel(wallet),
    '耗时：' + elapsedMs + 'ms',
  ];
  const content = lines.join('\n');

  // 逐个发送并留间隔：同一秒内向多个号发私聊容易被 QQ 限流，
  // 表现为接口返回成功但对方收不到。
  (async () => {
    for (const uin of targets) {
      try {
        const r = await ctx.actions.call(
          'send_msg',
          { message: content, message_type: 'private', user_id: String(uin) },
          ctx.adapterName,
          ctx.pluginManager.config
        );
        const id = r && (r.message_id || r.messageId);
        ctx.logger.info('[红包设置] 已发送抢包通知 -> ' + uin + (id ? (' (msgId=' + id + ')') : ''));
      } catch (e: any) {
        ctx.logger.warn('[红包设置] 通知 ' + uin + ' 失败: ' + ((e && e.message) || e));
      }
      await sleep(600);
    }
  })();
}
function installRedPacketProbe (ctx) {
  if (msgListenerId !== null) return true;
  const seen = new Set();
  // seen 只用于同一会话内按 msgId 去重；长时间运行会无限增长，需要设上限。
  const SEEN_LIMIT = 3000;
  function markSeen (key) {
    seen.add(key);
    while (seen.size > SEEN_LIMIT) {
      seen.delete(seen.values().next().value);
    }
  }
  const dumpPath = path.join(ctx.dataPath, 'redpacket-probe.log');
  try {
    fs.mkdirSync(ctx.dataPath, { recursive: true });
  } catch (_e: any) {}

  // 已结算红包（确认领到 / 确认已被他人领完），按 billNo 持久化。
  // 只记录确定性结果：超时、异常不记录，留待下次重试。
  // 文件名带 selfUin：两个实例可能共用同一 dataPath，去重必须按账号隔离。
  const settled = new Map();
  let settledPath: any = null;
  let settledLoaded = false;
  const SETTLED_LIMIT = 5000;
  // QQ 红包 24 小时过期，过期后必定领不到，不再发请求
  const RED_PACKET_TTL_SEC = 24 * 3600;

  function ensureSettledLoaded () {
    if (settledLoaded) return;
    const uin = String((ctx.core.selfInfo || {}).uin || '');
    if (!uin) return;
    settledLoaded = true;
    settledPath = path.join(ctx.dataPath, 'claimed-billnos-' + uin + '.json');
    try {
      const obj = JSON.parse(fs.readFileSync(settledPath, 'utf-8'));
      if (obj && typeof obj === 'object') {
        for (const k of Object.keys(obj)) settled.set(String(k), obj[k]);
      }
    } catch (_e: any) {}
  }

  function markSettled (billNo, reason) {
    if (!billNo) return;
    ensureSettledLoaded();
    settled.set(String(billNo), reason);
    while (settled.size > SETTLED_LIMIT) {
      settled.delete(settled.keys().next().value);
    }
    if (!settledPath) return;
    try {
      fs.writeFileSync(settledPath, JSON.stringify(Object.fromEntries(settled)), 'utf-8');
    } catch (_e: any) {}
  }

  // 串行抢包：多个红包同时到达时排队处理，避免瞬时并发请求
  const grabQueue: any[] = [];
  let grabRunning = false;
  const GRAB_INTERVAL_MS = 800;
  // 同一个红包会随多条消息重复到达（主消息、回复引用里的 records），
  // msgId 不同但 billNo 相同，必须按 billNo 去重，否则会重复入队。
  const inFlight = new Set();
  // 登录时服务端会重放历史消息，其中可能包含多个未领取红包。
  // 全部一次性领取会在登录瞬间堆出一批请求，因此限制单次会话的回填数量。
  const HISTORY_GRAB_LIMIT = 20;
  let historyGrabbed = 0;

  function enqueueGrab (ctx, msg, wallet, msgService) {
    const key = String(wallet.billNo || '');
    if (key) {
      if (inFlight.has(key)) return;
      inFlight.add(key);
    }
    // 队列上限：红包洪峰或处理缓慢时避免 grabQueue 无限堆积占内存。
    if (grabQueue.length >= 200) {
      if (key) inFlight.delete(key);
      return;
    }
    grabQueue.push({ ctx, msg, wallet, msgService, key, at: Date.now() });
    if (grabRunning) return;
    grabRunning = true;
    (async () => {
      try {
        while (grabQueue.length) {
          const job = grabQueue.shift();
          try {
            await tryGrab(job.ctx, job.msg, job.wallet, job.msgService, job.at);
          } catch (e: any) {
            ctx.logger.warn('[红包设置] 抢包异常: ' + ((e && e.message) || e));
          }
          if (job.key) inFlight.delete(job.key);
          if (grabQueue.length) await sleep(GRAB_INTERVAL_MS);
        }
      } catch (e: any) {
        // 兜底：确保任何意外都不会让 grabRunning 永久卡在 true，否则后续红包永远不抢
        ctx.logger.warn('[红包设置] 抢包队列异常: ' + ((e && e.message) || e));
      } finally {
        grabRunning = false;
      }
    })();
  }

  const msgService = ctx.core && ctx.core.context && ctx.core.context.session
    ? ctx.core.context.session.getMsgService()
    : null;
  if (!msgService) {
    ctx.logger.error('[红包探针] 拿不到 msgService');
    return false;
  }

  const listener = {
    onRecvMsg: (msgs) => {
      try {
        refreshConfigIfChanged(ctx);
        for (const msg of msgs || []) {
          for (const el of msg.elements || []) {
            if (el.elementType !== 9) continue;
            const w = el.walletElement;
            if (!w) continue;
            // 只处理未领取的红包；grabState 非 0 说明已被领（自己或他人），直接忽略
            if (String(w.grabState) !== '0') continue;
            const billNo = w.billNo ? String(w.billNo) : '';
            ensureSettledLoaded();
            if (billNo && settled.has(billNo)) continue;
            const key = msg.chatType + ':' + msg.peerUid + ':' + msg.msgId;
            if (seen.has(key)) continue;
            markSeen(key);

            const msgTs = Number(msg.msgTime) || 0;
            if (msgTs && msgTs + RED_PACKET_TTL_SEC < Math.floor(Date.now() / 1000)) {
            // 已过期，必然领不到，记录后不再尝试
              ctx.logger.info('[红包设置] 跳过已过期红包 billNo=' + billNo);
              markSettled(billNo, 'expired');
              continue;
            }

            const skipReason = grabSkipReason(msg, w);
            if (skipReason) {
              ctx.logger.info('[红包设置] 跳过 billNo=' + billNo + ' 原因=' + skipReason);
            } else if (msg.isOnlineMsg === false) {
            // 历史重放的红包：按上限回填，避免登录瞬间大量请求
              if (historyGrabbed >= HISTORY_GRAB_LIMIT) {
                ctx.logger.info('[红包设置] 历史红包回填已达上限，跳过 billNo=' + billNo);
              } else {
                historyGrabbed++;
                lastWallet = w;
                lastWalletMsg = msg;
                enqueueGrab(ctx, msg, w, msgService);
              }
            } else {
              lastWallet = w;
              lastWalletMsg = msg;
              enqueueGrab(ctx, msg, w, msgService);
            }

            // 捕获记录（含已领的，供回查/恢复）放在抢包之后，不占用抢包热路径
            const record = {
              time: new Date().toISOString(),
              chatType: msg.chatType,
              peerUid: msg.peerUid,
              peerUin: msg.peerUin,
              peerName: msg.peerName,
              senderUin: String(msg.senderUin || ''),
              senderName: msg.sendMemberName || msg.sendNickName || '',
              msgId: msg.msgId,
              msgSeq: msg.msgSeq,
              msgTime: msg.msgTime,
              walletElement: w,
              allElementTypes: (msg.elements || []).map((x) => x.elementType),
              selfUin: String((ctx.core.selfInfo || {}).uin || ''),
              selfNick: (ctx.core.selfInfo || {}).nick || '',
            };
            ctx.logger.info('[红包探针] 捕获红包 chatType=' + record.chatType + ' peerUid=' + record.peerUid + ' msgSeq=' + record.msgSeq + ' redType=' + w.redType + ' redChannel=' + w.redChannel + ' msgType=' + w.msgType + ' envelopeId=' + w.envelopeId);
            try {
              appendLogCapped(dumpPath, JSON.stringify(record, null, 2) + '\n---\n');
            } catch (_e: any) {}
          }
        }
      } catch (e: any) {
        // 单条消息解析异常不能冒泡到内核监听器，否则可能影响后续消息分发
        ctx.logger.warn('[红包探针] 消息处理异常: ' + ((e && e.message) || e));
      }
    },
  };

  // 领取红包。注意 grabRedBag 是 SDK 自带方法，不走原生发包通道，
  // 因此不受 packetBackend/偏移表缺失的影响。
  // 速度优化：首选 raw-object 单次请求（已验证形态），请求一构造就派发；
  // 仅在抛错/超时才回退 buffer，避免成功路径上串行等待两次往返。
  async function tryGrab (ctx, msg, wallet, msgService, enqueuedAt) {
    const startAt = Number(enqueuedAt) || Date.now();
    const delayMs = Math.max(0, Number(currentConfig.grabDelayMs) || 0);
    if (delayMs > 0) {
      ctx.logger.info('[红包设置] 延迟 ' + delayMs + 'ms 后抢 billNo=' + wallet.billNo);
      await sleep(delayMs);
    }
    const selfUin = String((ctx.core.selfInfo || {}).uin || '');
    const selfNick = (ctx.core.selfInfo || {}).nick || selfUin;
    const chatType = msg.chatType;
    // 私聊（chatType=1）的 recvUin 是接收方自己，群聊是群号
    const recvUin = chatType === 1 ? selfUin : String(msg.peerUin || '');
    const wishing = (wallet.receiver && wallet.receiver.title) || '';

    // 内核 grabRedBag 的 napi 解码器按固定顺序读 9 个字段：
    // pcBody / index / pbReserve / name / wishing / recvUin / peerUid / recvType / msgSeq。
    // 之前漏了 pbReserve，部分红包（尤其语音/异常类型）会拿不到结果。
    const base = {
      recvUin,
      recvType: chatType,
      peerUid: msg.peerUid,
      name: selfNick,
      wishing,
      msgSeq: msg.msgSeq,
      pbReserve: wallet.pbReserve,
    };
    const logPath = path.join(ctx.dataPath, 'grab-attempts.log');

    const doGrab = async (variant, pcBody, index, pbReserve) => {
      const req = Object.assign({}, base, { pcBody, index, pbReserve });
      const t0 = Date.now();
      // 先派发网络请求，再做日志，避免日志拖慢请求
      const p = msgService.grabRedBag(req);
      ctx.logger.info('[红包探针] 发射(' + variant + ') billNo=' + wallet.billNo + ' recvUin=' + recvUin + ' msgSeq=' + msg.msgSeq);
      const ret = await withTimeout(p, 1500, variant);
      const ms = Date.now() - t0;
      const rsp = (ret && ret.grabRedBagRsp) || ret || {};
      const amount = rsp.recvdOrder && rsp.recvdOrder.amount;
      ctx.logger.info('[红包探针] (' + variant + ') 返回 ' + ms + 'ms: ' + JSON.stringify(ret));
      try {
        appendLogCapped(logPath, JSON.stringify({ time: new Date().toISOString(), billNo: wallet.billNo, variant, req, ret, ms }, null, 2) + '\n---\n');
      } catch (_e: any) {}
      return { ret, amount };
    };

    // 首选 raw-object：单次请求最快。result=2/7/8 是“已被领完/无权限”等确定性结果，
    // 记录后不再重试；只有抛错或超时的瞬时故障才回退 buffer。
    const DETERMINISTIC_FAIL = new Set([2, 7, 8]);
    const resultCode = (r) => {
      const rsp = (r && r.grabRedBagRsp) || r || {};
      return rsp.result !== undefined ? Number(rsp.result) : undefined;
    };
    try {
      const r = await doGrab('raw-object', wallet.pcBody, wallet.stringIndex, toBuf(wallet.pbReserve));
      if (r.amount && r.amount !== '0') {
        const cost = Date.now() - startAt;
        ctx.logger.info('[红包探针] 🎉 领取成功 ' + (parseInt(r.amount) / 100).toFixed(2) + ' 元（raw-object）');
        markSettled(wallet.billNo, 'claimed');
        sendRedPacketPassword(ctx, msg, wallet, r.amount);
        recordStats(ctx, r.amount);
        notifyGrabSuccess(ctx, msg, wallet, r.amount, cost);
        return r.ret;
      }
      const code = resultCode(r.ret);
      if (code !== undefined && DETERMINISTIC_FAIL.has(code)) {
        // 已被领完 / 无权限：记下 billNo，避免重启后重复尝试
        markSettled(wallet.billNo, 'result-' + code);
      }
      ctx.logger.warn('[红包探针] raw-object 未领到 billNo=' + wallet.billNo + ' result=' + code);
      return r.ret;
    } catch (e: any) {
      ctx.logger.error('[红包探针] raw-object 抛错/超时，回退 buffer: ' + ((e && e.message) || e));
      try {
        const r = await doGrab('buffer', toBuf(wallet.pcBody), toBuf(wallet.stringIndex), toBuf(wallet.pbReserve));
        if (r.amount && r.amount !== '0') {
          const cost = Date.now() - startAt;
          ctx.logger.info('[红包探针] 🎉 领取成功 ' + (parseInt(r.amount) / 100).toFixed(2) + ' 元（buffer）');
          markSettled(wallet.billNo, 'claimed');
          sendRedPacketPassword(ctx, msg, wallet, r.amount);
          recordStats(ctx, r.amount);
          notifyGrabSuccess(ctx, msg, wallet, r.amount, cost);
          return r.ret;
        }
        const code = resultCode(r.ret);
        if (code !== undefined && DETERMINISTIC_FAIL.has(code)) {
          markSettled(wallet.billNo, 'result-' + code);
        }
        ctx.logger.warn('[红包探针] buffer 也未领到 billNo=' + wallet.billNo + ' result=' + code);
        return r.ret;
      } catch (e2: any) {
        // 网络级失败：不记录，留待下次重试
        ctx.logger.error('[红包探针] buffer 抛错/超时: ' + ((e2 && e2.message) || e2));
        return null;
      }
    }
  }

  grabFnRef = tryGrab;

  try {
    const id = msgService.addKernelMsgListener(listener);
    msgListenerId = id;
    msgServiceRef = msgService;
    ctx.logger.info('[红包探针] 已挂载监听 id=' + id);
  } catch (e: any) {
    ctx.logger.error('[红包探针] 挂载失败', e);
    return false;
  }

  // 预热统计文件：首次会从历史日志回填，之后直接读文件
  try {
    const s = loadStats(ctx);
    ctx.logger.info('[红包设置] 统计已就绪，累计 ' + s.totalCount + ' 个 / ' + (s.totalFen / 100).toFixed(2) + ' 元');
  } catch (_e: any) {}

  // 注意：秒赞 / 打卡 / 群打卡 / 发说说等定时循环与红包探针无关，
  // 统一由 onSessionReady 的 ensureFeatureLoops 启动，避免探针挂载失败时这些功能一起失效。

  // 重启后内存状态会丢，从已有日志恢复最近一个红包，便于重试不用重新发
  try {
    const raw = fs.readFileSync(dumpPath, 'utf-8');
    const parts = raw.split('\n---\n').filter((x) => x.trim());
    if (parts.length) {
      const last = JSON.parse(parts[parts.length - 1]!);
      lastWallet = last.walletElement;
      lastWalletMsg = {
        chatType: last.chatType,
        peerUid: last.peerUid,
        peerUin: last.peerUin,
        msgSeq: last.msgSeq,
        msgId: last.msgId,
      };
      ctx.logger.info('[红包探针] 已从日志恢复最近红包 billNo=' + (lastWallet && lastWallet.billNo) + ' grabState=' + (lastWallet && lastWallet.grabState));
    }
  } catch (_e: any) {}
  return true;
}

const EventType: any = /* @__PURE__ */ ((EventType2) => {
  EventType2['META'] = 'meta_event';
  EventType2['REQUEST'] = 'request';
  EventType2['NOTICE'] = 'notice';
  EventType2['MESSAGE'] = 'message';
  EventType2['MESSAGE_SENT'] = 'message_sent';
  return EventType2;
})({});

const startTime = Date.now();
let logger: any = null;
let currentConfig = {
  command: '#hu',
  enableReply: true,
  grabEnabled: true,
  grabLucky: true,
  grabExclusive: true,
  grabPassword: true,
  grabVoice: true,
  grabOther: true,
  sendPassword: false,
  listMode: 'off',
  whitelist: '',
  blacklist: '',
  grabDelayMs: 0,
  grabReply: false,
  grabReplyText: '🎉 抢到红包啦',
  notifyEnabled: false,
  notifyUins: '',
  // QQ 空间秒赞 / 评论
  qzoneLikeEnabled: false,
  qzoneLikeIntervalMin: 10,
  qzoneCommentEnabled: false,
  qzoneCommentText: '赞一个',
  // 评论内容来源：text 固定文本 / hitokoto 一言接口 / local 本地一言库
  qzoneCommentMode: 'text',
  qzoneHitokotoUrl: 'https://v1.hitokoto.cn/?c=a&encode=json',
  qzoneLocalComments: '',
  qzoneCommentImages: [],
  qzoneCommentImageUrls: '',
  // QQ 每日打卡
  qqSignAutoEnabled: false,
  qqSignAutoTime: '00:00',
  qqSignPanelScheduled: false,
  friendAutoAcceptEnabled: false,
  levelCmdEnabled: false,
  levelAccelCmdOwner: '',
  welfareOidbEnabled: true,
  // 名片赞
  likeBackAutoEnabled: false,
  likeBackMatchReceived: true,
  likeBackMaxPerUser: 20,
  likeBackDailyEnabled: false,
  likeBackDailyTime: '00:00',
  likeBackDailyTargets: '',
  likeBackDailyCount: 1,
  // QQ 空间自动发说说
  qzonePostEnabled: false,
  qzonePostMode: 'interval',
  qzonePostIntervalMin: 10,
  qzonePostTime: '00:00',
  qzonePostText: '',
  qzonePostRight: '1',
  qzonePostDeleteAfter: false,
  qzonePostImages: '',
  blindBoxNickname: '',
  blindBoxTheme: '2025_new_year',
  blindBoxChannel: 'qiandao',
  blindBoxShareText: '我抽到了今日专属盲盒签，快来试试～ #抽取今日专属盲盒签#',
  // 假接龙标签：开启后本框架发出的所有消息都带群接龙 TAG
  dragonTagEnabled: false,
  // 篡改图片比例：发送时改写 picWidth/picHeight，0=关闭，1=1x1，-1=每次随机档位，其他为长边像素
  imageTamperSize: 0,
  // 表情回应：开启后对白名单人 / 白名单群的消息自动点表情
  emojiReactionEnabled: false,
  emojiReactionUsers: '',
  emojiReactionGroups: '',
  emojiReactionEmojiId: '46',
  emojiReactionRandom: false,
  emojiReactionRandomCount: 5,
  // 群打卡
  groupSignEnabled: false,
  groupSignMode: 'all',
  groupSignWhitelist: '',
  groupSignBlacklist: '',
  groupSignTime: '00:00',
  groupSignNotify: false,
};
let plugin_config_ui: any[] = [];

// 假接龙标签：拦截框架的统一发送事件，给消息属性追加 type=21 的群接龙属性
const DRAGON_TAG_LADDER_ID = 1919810;

function buildDragonAttrMap (existing) {
  const map = existing instanceof Map ? new Map(existing) : new Map();
  if (!map.has(21)) {
    map.set(21, { attrType: 21, groupDragonLadder: { dragonLadderId: DRAGON_TAG_LADDER_ID } });
  }
  return map;
}

// 插件热重载会生成新的模块实例，钩子闭包里不能直接引用 currentConfig，
// 否则开关状态会停留在旧实例。用全局状态做唯一真相。
function dragonTagState () {
  const g = globalThis;
  if (!g.__hulibotDragonTagState) g.__hulibotDragonTagState = { enabled: false };
  return g.__hulibotDragonTagState;
}

function syncDragonTagState () {
  dragonTagState().enabled = currentConfig.dragonTagEnabled === true;
}

const SEND_HOOK_VERSION = 2;
function imageTamperState () {
  const g = globalThis;
  if (!g.__hulibotImageTamperState) g.__hulibotImageTamperState = { size: 0 };
  return g.__hulibotImageTamperState;
}

const IMAGE_TAMPER_RANDOM_TIERS = [1, 64, 512, 1024];

function syncImageTamperState () {
  const n = Number(currentConfig.imageTamperSize);
  imageTamperState().size = Number.isFinite(n) && n === -1
    ? -1
    : (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
}

function pickImageTamperSize () {
  const configured = imageTamperState().size;
  if (configured !== -1) return configured;
  return IMAGE_TAMPER_RANDOM_TIERS[Math.floor(Math.random() * IMAGE_TAMPER_RANDOM_TIERS.length)];
}

// 只改发送时上行的宽高声明，不动图片文件本身
function tamperImageElements (msgElements, peer) {
  const size = pickImageTamperSize();
  if (!size || !Array.isArray(msgElements)) return msgElements;
  let changed = false;
  const next = msgElements.map((element) => {
    if (!element || element.elementType !== 2 || !element.picElement) return element;
    const pic = element.picElement;
    const w = Number(pic.picWidth);
    const h = Number(pic.picHeight);
    if (!(w > 0) || !(h > 0)) return element;
    let nw;
    let nh;
    if (size === 1) {
      nw = 1;
      nh = 1;
    } else if (w >= h) {
      nw = size;
      nh = Math.max(1, Math.round((h * size) / w));
    } else {
      nh = size;
      nw = Math.max(1, Math.round((w * size) / h));
    }
    if (nw === w && nh === h && peer && peer.chatType === 4) return element;
    const nextPic = { ...pic, picWidth: nw, picHeight: nh };
    if (peer && peer.chatType !== 4) nextPic.picSubType = 0;
    changed = true;
    return { ...element, picElement: nextPic };
  });
  return changed ? next : msgElements;
}

let imageTamperObApiRef: any = null;
let imageTamperObOrig: any = null;
let imageTamperCoreApiRef: any = null;
let imageTamperCoreOrig: any = null;

function installImageTamperHook (ctx) {
  const apply = (elements, peer) => {
    try { refreshConfigIfChanged(ctx); } catch (_e: any) {}
    try { syncImageTamperState(); } catch (_e: any) {}
    return tamperImageElements(elements, peer);
  };

  try {
    const obApi = ctx && ctx.oneBot && ctx.oneBot.apis && ctx.oneBot.apis.MsgApi;
    if (obApi && typeof obApi.sendMsgWithOb11UniqueId === 'function' && obApi.__hulibotImageTamperObVersion !== 1) {
      const orig = obApi.sendMsgWithOb11UniqueId.bind(obApi);
      obApi.sendMsgWithOb11UniqueId = async function (peer, sendElements, deleteAfterSentFiles, timeoutOverride) {
        return orig(peer, apply(sendElements, peer), deleteAfterSentFiles, timeoutOverride);
      };
      obApi.__hulibotImageTamperObVersion = 1;
      imageTamperObApiRef = obApi;
      imageTamperObOrig = orig;
      logger?.info('[图片比例] 已挂载发送钩子');
    }
  } catch (_e: any) {}

  try {
    const api = ctx && ctx.core && ctx.core.apis && ctx.core.apis.MsgApi;
    if (api && typeof api.sendMsg === 'function' && api.__hulibotImageTamperCoreVersion !== 1) {
      const orig = api.sendMsg.bind(api);
      api.sendMsg = async function (peer, msgElements, timeout) {
        return orig(peer, apply(msgElements, peer), timeout);
      };
      api.__hulibotImageTamperCoreVersion = 1;
      imageTamperCoreApiRef = api;
      imageTamperCoreOrig = orig;
    }
  } catch (_e: any) {}
}

function installDragonTagHook (ctx) {
  syncDragonTagState();
  const ew = ctx && ctx.core && ctx.core.eventWrapper;
  if (!ew || typeof ew.callNormalEventV2 !== 'function') return;
  if (ew.__hulibotSendHookVersion === SEND_HOOK_VERSION) return;
  // 旧版本钩子可能已经包在 callNormalEventV2 上，先保留当前实现作为底层
  if (!ew.__hulibotOrigCallNormalEventV2) ew.__hulibotOrigCallNormalEventV2 = ew.callNormalEventV2;
  const orig = ew.__hulibotOrigCallNormalEventV2;
  ew.callNormalEventV2 = async function (eventName, cbEventName, args, ...rest) {
    if (eventName === 'NodeIKernelMsgService/sendMsg' && Array.isArray(args)) {
      try {
        refreshConfigIfChanged(ctx);
      } catch (_e: any) {}
      let nextArgs = args;
      if (dragonTagState().enabled === true) {
        if (nextArgs === args) nextArgs = args.slice();
        nextArgs[3] = buildDragonAttrMap(nextArgs[3]);
      }
      if (nextArgs !== args) {
        return orig.call(this, eventName, cbEventName, nextArgs, ...rest);
      }
    }
    return orig.call(this, eventName, cbEventName, args, ...rest);
  };
  ew.__hulibotDragonTagHooked = true;
  ew.__hulibotSendHookVersion = SEND_HOOK_VERSION;
  logger?.info('[假接龙] 已挂载发送钩子 v' + SEND_HOOK_VERSION);
}

// 表情回应的预览图必须和 QQ 客户端一致，否则同一个 ID 看起来像另一张脸。
// 直接读取 QQ 自带的 default-emojis 资源，取不到时前端再回退到在线图床。
let qqEmojiDirCache: any = null;
let qqEmojiListCache: any = null;
let qqEmojiListCachedAt = 0;

function findQQEmojiDir () {
  if (qqEmojiDirCache !== null) return qqEmojiDirCache;
  const candidates: any[] = [];
  if (process.env['HULIBOT_QQ_EMOJI_DIR']) candidates.push(process.env['HULIBOT_QQ_EMOJI_DIR']);
  try {
    candidates.push(path.join(path.dirname(process.execPath), 'resources', 'app', 'resource', 'default-emojis'));
  } catch (_e: any) {}
  candidates.push(
    '/opt/QQ/resources/app/resource/default-emojis',
    '/usr/share/qq/resources/app/resource/default-emojis',
    '/Applications/QQ.app/Contents/Resources/app/resource/default-emojis',
    'C:\\Program Files\\Tencent\\QQNT\\resources\\app\\resource\\default-emojis',
    'C:\\Program Files (x86)\\Tencent\\QQNT\\resources\\app\\resource\\default-emojis'
  );
  for (const dir of candidates) {
    try {
      if (dir && fs.existsSync(path.join(dir, 'default_config.json'))) {
        qqEmojiDirCache = dir;
        return dir;
      }
    } catch (_e: any) {}
  }
  qqEmojiDirCache = '';
  return '';
}

function readQQEmojiList () {
  const now = Date.now();
  if (qqEmojiListCache && now - qqEmojiListCachedAt < 10 * 60 * 1000) return qqEmojiListCache;
  const dir = findQQEmojiDir();
  if (!dir) return [];
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'default_config.json'), 'utf-8'));
    const groups = (cfg.normalPanelResult && cfg.normalPanelResult.SysEmojiGroupList) || [];
    const seen = new Set();
    const list: any[] = [];
    for (const group of groups) {
      for (const item of (group.SysEmojiList || [])) {
        const id = String(item.emojiId || '').replace(/\D/g, '');
        if (!id || seen.has(id)) continue;
        const file = path.join(dir, id + '.png');
        if (!fs.existsSync(file)) continue;
        seen.add(id);
        list.push({
          id,
          name: String(item.describe || '').replace(/^\//, ''),
          type: Number(item.emojiType) || 0,
          icon: 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'),
        });
      }
    }
    list.sort((a, b) => Number(a.id) - Number(b.id));
    qqEmojiListCache = list;
    qqEmojiListCachedAt = now;
    return list;
  } catch (_e: any) {
    return [];
  }
}

const plugin_init = async (ctx) => {
  logger = ctx.logger;
  // 热重载时旧模块实例的定时器不会自己停，先清掉再重新挂，避免多套循环并发。
  clearLoopTimers();
  logger.info('hulibot 内置插件已初始化');
  syncImageTamperState();
  installDragonTagHook(ctx);
  installImageTamperHook(ctx);
  // 插件可能在扫码登录前就初始化，拿不到 msgService；登录后再挂探针并激活群会话
  let sessionReady = false;
  let loopsStarted = false;
  let sessionTimer: any = null;
  const ensureFeatureLoops = () => {
    if (loopsStarted) return;
    loopsStarted = true;
    // 这些循环与红包探针无依赖，先各自启动，探针挂载失败也不影响它们
    startQzoneLikeLoop(ctx);
    startQqSignLoop(ctx);
    startGroupSignLoop(ctx);
    startQzonePostLoop(ctx);
    startPostCleanupLoop(ctx);
  };
  const onSessionReady = () => {
    if (sessionReady) return;
    try {
      const ms = ctx.core?.context?.session?.getMsgService?.();
      if (!ms) return;
      ensureFeatureLoops();
      if (!installRedPacketProbe(ctx)) return;
      sessionReady = true;
      if (sessionTimer) clearInterval(sessionTimer);
      activateGroupChats(ctx, true).catch((e) => logger?.warn('[会话激活] 异常', e));
    } catch (e: any) {
      // 会话探测失败不能变成未捕获异常（每 5s 反复抛），记录后等待下一轮重试
      logger?.warn('[会话激活] 探测异常: ' + ((e && e.message) || e));
    }
  };
  onSessionReady();
  if (!sessionReady) {
    sessionTimer = trackTimer(setInterval(onSessionReady, 5000));
    if (sessionTimer.unref) sessionTimer.unref();
  }
  plugin_config_ui = ctx.HulibotConfig.combine(
    ctx.HulibotConfig.html('<div style="padding: 10px; background: rgba(0,0,0,0.05); border-radius: 8px;"><h3>hulibot 状态插件</h3><p>发送触发指令即可获取版本、平台、QQ 版本、协议延迟和运行时长。</p></div>'),
    ctx.HulibotConfig.text('command', '触发指令', '#hu', '发送该指令获取 hulibot 运行状态'),
    ctx.HulibotConfig.boolean('enableReply', '启用回复', true, '关闭后不再响应指令'),
    ctx.HulibotConfig.html('<hr style="margin: 16px 0; border: none; border-top: 1px solid rgba(0,0,0,0.08);"><h3>抢红包设置</h3><p>自动领取群里的 QQ 红包。以下开关保存后立即生效。</p>'),
    ctx.HulibotConfig.boolean('grabEnabled', '启用抢红包', true, '总开关，关闭后不再自动领取任何红包'),
    ctx.HulibotConfig.boolean('grabLucky', '拼手气红包', true, '群里的拼手气红包（普通红包）'),
    ctx.HulibotConfig.boolean('grabExclusive', '专属红包', true, '指定人可领的专属红包'),
    ctx.HulibotConfig.boolean('grabPassword', '口令红包', true, '口令红包'),
    ctx.HulibotConfig.boolean('grabVoice', '语音红包', true, '语音红包（Linux 端通常无法领取）'),
    ctx.HulibotConfig.boolean('grabOther', '其他类型红包', true, '未识别类型的红包'),
    ctx.HulibotConfig.boolean('sendPassword', '口令红包抢到后发口令', false, '开启后，抢到口令红包时把口令文本发到会话里'),
    ctx.HulibotConfig.select('listMode', '群名单模式', [
      { label: '不限制', value: 'off' },
      { label: '仅白名单', value: 'whitelist' },
      { label: '仅黑名单', value: 'blacklist' },
    ], 'off', '白名单/黑名单只对群聊生效'),
    ctx.HulibotConfig.text('whitelist', '白名单群号', '', '仅白名单模式生效，多个群号用逗号或空格分隔'),
    ctx.HulibotConfig.text('blacklist', '黑名单群号', '', '仅黑名单模式生效，多个群号用逗号或空格分隔'),
    ctx.HulibotConfig.number('grabDelayMs', '延迟抢（毫秒）', 0, '收到红包后等待指定时间再抢，0 为立即'),
    ctx.HulibotConfig.boolean('grabReply', '抢到后回复', false, '成功领取红包后自动发送一条消息'),
    ctx.HulibotConfig.text('grabReplyText', '抢到回复内容', '🎉 抢到红包啦', '可用 {amount} 表示金额（元）'),
    ctx.HulibotConfig.html('<hr style="margin: 16px 0; border: none; border-top: 1px solid rgba(0,0,0,0.08);"><h3>抢红包通知</h3><p>抢到红包后，把结果私聊发给指定的 QQ 号。</p>'),
    ctx.HulibotConfig.boolean('notifyEnabled', '启用抢包通知', false, '开启后抢到红包会给下方 QQ 发私聊'),
    ctx.HulibotConfig.text('notifyUins', '通知QQ号', '', '多个号用逗号或空格分隔'),
    ctx.HulibotConfig.html('<hr style="margin: 16px 0; border: none; border-top: 1px solid rgba(0,0,0,0.08);"><h3>QQ 空间</h3><p>定时检查好友动态，自动点赞和评论。</p>'),
    ctx.HulibotConfig.boolean('qzoneLikeEnabled', '启用空间秒赞', false, '开启后按间隔检查好友动态并点赞'),
    ctx.HulibotConfig.number('qzoneLikeIntervalMin', '检查间隔（分钟）', 10, '最短 1 分钟，建议 10 分钟以上'),
    ctx.HulibotConfig.boolean('qzoneCommentEnabled', '启用空间评论', false, '开启后给新说说自动评论'),
    ctx.HulibotConfig.text('qzoneCommentText', '评论内容', '赞一个', '自动评论时使用的文本'),
    ctx.HulibotConfig.select('qzoneCommentMode', '评论内容来源', [
      { label: '固定文本', value: 'text' },
      { label: '一言接口', value: 'hitokoto' },
      { label: '本地一言库', value: 'local' },
    ], 'text', '每条评论随机取一条或从接口拉取'),
    ctx.HulibotConfig.text('qzoneHitokotoUrl', '一言接口地址', 'https://v1.hitokoto.cn/?c=a&encode=json', '接口返回 JSON，取 hitokoto 字段'),
    ctx.HulibotConfig.text('qzoneLocalComments', '本地一言库', '', '每行一条，多条用换行分隔'),
    ctx.HulibotConfig.text('qzoneCommentImageUrls', '评论图片链接', '', '每行一条，评论时随机取一个并实时下载，不保存到本地'),
    ctx.HulibotConfig.html('<hr style="margin: 16px 0; border: none; border-top: 1px solid rgba(0,0,0,0.08);"><h3>QQ 等级加速</h3><p>调用 ti.qq.com 的每日任务接口，完成日签卡 / 晚安卡 / 收集卡。</p>'),
    ctx.HulibotConfig.boolean('qqSignAutoEnabled', '启用自动打卡', false, '开启后每天到设定时间自动执行整套等级任务：打卡、浏览、领奖、领券、大会员签到、AI 盲盒签'),
    ctx.HulibotConfig.text('qqSignAutoTime', '每天执行时间', '00:00', '24 小时制 HH:mm；到点后今日打卡、AI 盲盒、大会员签到等全部等级任务一起执行'),
    ctx.HulibotConfig.boolean('qqSignPanelScheduled', '由面板调度', false, '开启后插件内部定时器不再触发，改由 1314 面板到点调用（面板常驻，实例重启后也能补跑）'),
    ctx.HulibotConfig.boolean('friendAutoAcceptEnabled', '自动通过好友申请', false, '开启后收到好友申请自动通过，可用于完成「加一位好友」等级任务'),
    ctx.HulibotConfig.boolean('levelCmdEnabled', '启用 #我的等级 指令', false, '开启后群里发送 #我的等级 会查询发送者自己的 QQ 等级'),
    ctx.HulibotConfig.text('levelAccelCmdOwner', '等级加速指令主人', '', '只有该 QQ 号发送 #等级加速 才会执行并回复结果；留空禁用该指令'),
    ctx.HulibotConfig.boolean('welfareOidbEnabled', '福利签到（OIDB）', true, '等级加速时额外执行 QQ 福利签到（OidbSvcTrpcTcp 0x9e9a），依赖原生发包通道；关闭则跳过'),
    ctx.HulibotConfig.html('<hr style="margin: 16px 0; border: none; border-top: 1px solid rgba(0,0,0,0.08);"><h3>名片赞</h3><p>别人给你点赞后自动回赞，也可以每天定时给指定好友点赞。</p>'),
    ctx.HulibotConfig.boolean('likeBackAutoEnabled', '启用自动回赞', false, '开启后每分钟检查新收到的名片赞，并自动回赞'),
    ctx.HulibotConfig.boolean('likeBackMatchReceived', '按对方点赞数等量回赞', true, '开启后别人点几个就回几个，上限由下方数量决定；关闭后固定回赞下方数量'),
    ctx.HulibotConfig.number('likeBackMaxPerUser', '单个好友回赞上限', 20, '1-20，按等量回赞时超过该值只回该值'),
    ctx.HulibotConfig.boolean('likeBackDailyEnabled', '启用每天定时点赞', false, '每天到设定时间给下方 QQ 号点赞'),
    ctx.HulibotConfig.text('likeBackDailyTime', '每天点赞时间', '00:00', '24 小时制 HH:mm'),
    ctx.HulibotConfig.text('likeBackDailyTargets', '定时点赞 QQ 号', '', '多个 QQ 号用逗号、空格或换行分隔'),
    ctx.HulibotConfig.number('likeBackDailyCount', '每个号点赞次数', 1, '1-20'),
    ctx.HulibotConfig.html('<hr style="margin: 16px 0; border: none; border-top: 1px solid rgba(0,0,0,0.08);"><h3>QQ 空间自动发说说</h3><p>按间隔或每天固定时间发一条说说。</p>'),
    ctx.HulibotConfig.boolean('qzonePostEnabled', '启用自动发说说', false, '开启后按下方模式发布'),
    ctx.HulibotConfig.select('qzonePostMode', '发布模式', [
      { label: '按间隔', value: 'interval' },
      { label: '每天定时', value: 'daily' },
    ], 'interval', '按间隔：每 N 分钟发一次；每天定时：到点发一次'),
    ctx.HulibotConfig.number('qzonePostIntervalMin', '间隔（分钟）', 10, '按间隔模式下生效'),
    ctx.HulibotConfig.text('qzonePostTime', '每天时间', '00:00', '每天定时模式下生效，HH:mm'),
    ctx.HulibotConfig.text('qzonePostText', '说说内容', '', '要发布的内容，可留空只发图'),
    ctx.HulibotConfig.select('qzonePostRight', '可见范围', [
      { label: '所有人', value: '1' },
      { label: '仅QQ好友', value: '4' },
      { label: '私密（仅自己）', value: '64' },
    ], '1', '发布时使用的查看权限'),
    ctx.HulibotConfig.boolean('qzonePostDeleteAfter', '24 小时后自动删除', false, '开启后发布的说说会在 24 小时后自动删除'),
    ctx.HulibotConfig.text('qzonePostImages', '说说图片链接', '', '每行一条，发布时全部带上；不保存到本地'),
    ctx.HulibotConfig.html('<hr style="margin: 16px 0; border: none; border-top: 1px solid rgba(0,0,0,0.08);"><h3>小功能</h3><p>群打卡：按设定时间自动给群签到（QQ 群打卡）。</p>'),
    ctx.HulibotConfig.boolean('groupSignEnabled', '启用群打卡', false, '开启后每天到设定时间自动给群打卡签到'),
    ctx.HulibotConfig.text('groupSignTime', '每天打卡时间', '00:00', '24 小时制 HH:mm；到点后自动执行一次'),
    ctx.HulibotConfig.select('groupSignMode', '打卡范围', [
      { label: '全部群聊（默认）', value: 'all' },
      { label: '白名单（只打卡这些群）', value: 'whitelist' },
      { label: '黑名单（这些群不打卡）', value: 'blacklist' },
    ], 'all', '默认给全部群打卡；也可只打卡白名单群，或排除黑名单群'),
    ctx.HulibotConfig.text('groupSignWhitelist', '白名单群号', '', '「白名单」模式生效，多个群号用逗号、空格或换行分隔'),
    ctx.HulibotConfig.text('groupSignBlacklist', '黑名单群号', '', '「黑名单」模式生效，这些群不打卡；多个用逗号、空格或换行分隔'),
    ctx.HulibotConfig.boolean('groupSignNotify', '打卡结果通知', false, '勾选后把打卡结果私聊发给「抢红包通知」里配置的 QQ 号')
  );
  try {
    if (fs.existsSync(ctx.configPath)) {
      const savedConfig = JSON.parse(fs.readFileSync(ctx.configPath, 'utf-8'));
      // 旧版本只有 grabNormal（普通红包），拆分为拼手气/专属两类后做一次迁移
      if (savedConfig.grabNormal !== undefined && savedConfig.grabLucky === undefined) {
        savedConfig.grabLucky = savedConfig.grabNormal !== false;
        savedConfig.grabExclusive = savedConfig.grabNormal !== false;
      }
      Object.assign(currentConfig, savedConfig);
      // 钩子在配置加载之前就已安装，这里必须把开关同步到全局状态
      syncDragonTagState();
      syncImageTamperState();
      // 记录初始 mtime，供热加载判断是否变更
      cfgPathRef = ctx.configPath;
      try {
        cfgMtimeMs = fs.statSync(ctx.configPath).mtimeMs;
      } catch (_e: any) {}
    }
  } catch (e: any) {
    logger?.warn('Failed to load config', e);
  }
  // 名片赞不依赖红包探针，单独启动定时器，避免探针挂载失败时一起失效
  startLikeBackLoop(ctx);
  ctx.router.static('/static', 'webui');
  ctx.router.staticOnMem('/dynamic', [
    {
      path: '/info.json',
      contentType: 'application/json',
      // 使用生成器函数动态生成内容
      content: () => JSON.stringify({
        pluginName: ctx.pluginName,
        generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        uptime: Date.now() - startTime,
        config: currentConfig,
      }, null, 2),
    },
    {
      path: '/readme.txt',
      contentType: 'text/plain',
      content: `hulibot Builtin Plugin
=====================
This is a demonstration of the staticOnMem feature.
Plugin: ${ctx.pluginName}
Path: ${ctx.pluginPath}`,
    },
  ]);
  ctx.router.get('/status', (_req, res) => {
    const uptime = Date.now() - startTime;
    res.json({
      code: 0,
      data: {
        pluginName: ctx.pluginName,
        uptime,
        uptimeFormatted: formatUptime(uptime),
        config: currentConfig,
        platform: process.platform,
        arch: process.arch,
      },
    });
  });
  ctx.router.get('/config', (_req, res) => {
    // 读取前先对齐磁盘，避免不同实例看到的配置不一致
    refreshConfigIfChanged(ctx);
    res.json({
      code: 0,
      data: currentConfig,
    });
  });
  ctx.router.post('/config', (req, res) => {
    try {
      const newConfig = req.body;
      Object.assign(currentConfig, newConfig);
      syncDragonTagState();
      syncImageTamperState();
      const configDir = path.dirname(ctx.configPath);
      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }
      fs.writeFileSync(ctx.configPath, JSON.stringify(currentConfig, null, 2), 'utf-8');
      res.json({ code: 0, message: 'Config saved successfully' });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: e.message });
    }
  });
  ctx.router.getNoAuth('/public/info', (_req, res) => {
    const uptime = Date.now() - startTime;
    res.json({
      code: 0,
      data: {
        pluginName: ctx.pluginName,
        uptime,
        uptimeFormatted: formatUptime(uptime),
        platform: process.platform,
      },
    });
  });
  ctx.router.getNoAuth('/qzone/post/run', async (_req, res) => {
    try {
      const data = await qzonePublishOnce(ctx);
      res.json({ code: 0, data });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/groupsign/status', (_req, res) => {
    const today = qqSignDayKey();
    res.json({
      code: 0,
      data: {
        enabled: currentConfig.groupSignEnabled === true,
        time: String(currentConfig.groupSignTime || '00:00'),
        mode: String(currentConfig.groupSignMode || 'all'),
        whitelist: parseIdList(currentConfig.groupSignWhitelist),
        blacklist: parseIdList(currentConfig.groupSignBlacklist),
        today,
        markedToday: String(readRunMark(ctx, 'group-sign-last.json').date || '') === today,
      },
    });
  });

  ctx.router.getNoAuth('/groupsign/run', async (_req, res) => {
    const flags = runningFlags();
    if (!acquireGroupSign(flags)) {
      return res.status(409).json({ code: -1, message: '群打卡正在执行中，请稍后再试' });
    }
    try {
      const data = await groupSignOnce(ctx);
      const ok = !!(data && !data.error);
      if (ok) writeRunMark(ctx, 'group-sign-last.json', { date: qqSignDayKey(), ts: Date.now() });
      res.json({ code: ok ? 0 : -1, data, message: formatGroupSignReport(data) });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    } finally {
      releaseGroupSign(flags);
    }
  });

  ctx.router.getNoAuth('/qqsign/schedule', (_req, res) => {
    const today = qqSignDayKey();
    res.json({
      code: 0,
      data: {
        enabled: currentConfig.qqSignAutoEnabled === true,
        time: String(currentConfig.qqSignAutoTime || '00:00'),
        panelScheduled: currentConfig.qqSignPanelScheduled === true,
        today,
        markedToday: String(readRunMark(ctx, 'qqsign-last.json').date || '') === today,
      },
    });
  });

  ctx.router.getNoAuth('/bigvip/tasks', async (_req, res) => {
    try {
      const data = await bigVipGetTasks(ctx, 'scene_1');
      res.json({ code: 0, data: { tasks: bigVipTaskList(data) } });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/blindbox/draw', async (_req, res) => {
    try {
      res.json({ code: 0, data: await blindBoxDraw(ctx) });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/blindbox/publish', async (_req, res) => {
    try {
      res.json({ code: 0, data: await blindBoxPublish(ctx) });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/bigvip/run', async (_req, res) => {
    try {
      res.json({ code: 0, data: await bigVipRun(ctx) });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/qqsign/cards', async (_req, res) => {
    try {
      const s = await qqSignSession(ctx);
      const page = await qqSignPost(s, 'SignInMainPage', { uin: s.uin });
      res.json({ code: 0, data: { cards: qqSignCards(page) } });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/qqsign/run', async (_req, res) => {
    try {
      res.json({ code: 0, data: await runLevelAccelerationOnce(ctx) });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/qqsign/vip-score-sign', async (_req, res) => {
    try {
      res.json({ code: 0, data: await vipScoreSign(ctx) });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  // 等级信息：解析 ti.qq.com 页面里的 __INITIAL_STATE__
  // 临时：返回任务的原始字段，用于确认「浏览十条」状态含义
  ctx.router.getNoAuth('/qqsign/claim-benefit', async (req, res) => {
    try {
      const r = await claimBenefitCoupon(ctx, { count: Number(req.query.count) || 10 });
      res.json({ code: 0, data: r });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/qqsign/claim', async (req, res) => {
    try {
      const r = await claimLevelRewards(ctx, { force: String(req.query.force || '') === '1' });
      res.json({ code: 0, data: r });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/qqsign/level-raw', async (_req, res) => {
    try {
      const zone = await ctx.core.apis.UserApi.getCookies('qzone.qq.com');
      let ti: any = {};
      try { ti = await ctx.core.apis.UserApi.getCookies('ti.qq.com'); } catch (_e: any) {}
      const cookieStr = Object.entries({ ...zone, ...ti }).map(([k, v]) => k + '=' + v).join('; ');
      const ua = 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/109.0.0.0 Mobile Safari/537.36';
      const html = await fetch('https://ti.qq.com/qqlevel/index?_wv=3&_wwv=1&tab=7&source=1', {
        headers: { Cookie: cookieStr, 'User-Agent': ua, Accept: 'text/html' },
        signal: AbortSignal.timeout(15000),
      }).then((r) => r.text());
      const m = html.match(/window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\});/);
      if (!m) { res.json({ code: -1, message: '未解析到数据' }); return; }
      const d = JSON.parse(m[1]!);
      const tasks = (d.taskList || []).filter((x) => String(x.title || '').includes('浏览'));
      res.json({ code: 0, data: { tasks, levelInfo: d.levelInfo || {} } });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/qqsign/level', async (_req, res) => {
    try {
      const zone = await ctx.core.apis.UserApi.getCookies('qzone.qq.com');
      let ti: any = {};
      try { ti = await ctx.core.apis.UserApi.getCookies('ti.qq.com'); } catch (_e: any) {}
      const cookieStr = Object.entries({ ...zone, ...ti }).map(([k, v]) => k + '=' + v).join('; ');
      const ua = 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/109.0.0.0 Mobile Safari/537.36';
      const html = await fetch('https://ti.qq.com/qqlevel/index?_wv=3&_wwv=1&tab=7&source=1', {
        headers: { Cookie: cookieStr, 'User-Agent': ua, Accept: 'text/html' },
        signal: AbortSignal.timeout(15000),
      }).then((r) => r.text());
      const m = html.match(/window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\});/);
      if (!m) {
        res.json({ code: -1, message: '未解析到等级数据' });
        return;
      }
      const d = JSON.parse(m[1]!);
      const lp = (d.levelInfo || {}).levelProgress || {};
      const oi = (d.levelInfo || {}).oriInfo || {};
      // 任务接口不带完成时间，这里记下每个任务首次变成已完成的时间，用于排序
      const doneMap = readLevelDone(ctx);
      const now = Date.now();
      const tasks = (d.taskList || []).map((x) => {
        const taskKey = String(x.taskId || x.uniqueTaskId || x.title || '');
        const status = Number(x.status) || 0;
        if ((status === 1 || status === 3) && !doneMap[taskKey]) doneMap[taskKey] = now;
        return {
          taskKey,
          title: String(x.title || ''),
          status,
          days: Number(x.finishedAccelerateDays) || 0,
          awardRuleId: String(x.awardRuleId || ''),
          businessTaskId: String(x.businessTaskId || ''),
          uniqueTaskId: String(x.uniqueTaskId || ''),
          doneAt: doneMap[taskKey] || 0,
        };
      });
      const alive = new Set(tasks.map((t) => t.taskKey));
      for (const k of Object.keys(doneMap)) if (!alive.has(k)) delete doneMap[k];
      writeLevelDone(ctx, doneMap);
      res.json({
        code: 0,
        data: {
          nick: (d.qqLevelInfo || {}).sNickName || '',
          level: Number(oi.oriLevel) || 0,
          rank: Number(oi.oriRank) || 0,
          days: Number(lp.curLevelDays) || 0,
          totalDays: Number(lp.curLevelTotalDays) || 0,
          tasks,
        },
      });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  // 浏览好友说说：拉动态列表，逐个访问说说页（用于等级加速的「浏览十条」任务）
  ctx.router.getNoAuth('/qqsign/browse', async (req, res) => {
    try {
      const limit = Math.min(20, Math.max(1, Number(req.query.count) || 10));
      const result = await browseFriendFeeds(ctx, limit);
      let claim: any = null;
      try {
        claim = await claimLevelRewards(ctx);
      } catch (e: any) {
        ctx.logger.warn('[等级] 浏览后领取失败: ' + ((e && e.message) || e));
      }
      res.json({ code: 0, data: { ...result, claim } });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/like/probe', async (_req, res) => {
    try {
      res.json({ code: 0, data: await profileLikeRaw(ctx) });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/like/today', async (_req, res) => {
    try {
      const voters = await todayVoters(ctx, { resolve: true });
      voters.sort((a, b) => (b.latestTime || 0) - (a.latestTime || 0));
      res.json({ code: 0, data: { total: voters.length, voters } });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/like/back', async (req, res) => {
    try {
      const limit = Math.min(50, Math.max(1, Number(req.query.limit || req.query.count) || 20));
      const perUser = Math.min(20, Math.max(1, Number(req.query.perUser) || Number(currentConfig.likeBackMaxPerUser) || 1));
      const matchReceived = String(req.query.matchReceived ?? (currentConfig.likeBackMatchReceived !== false ? '1' : '0')) !== '0';
      res.json({ code: 0, data: await likeBack(ctx, limit, { perUser, matchReceived }) });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/like/daily/run', async (_req, res) => {
    try {
      const data = await likeBackDailyTick(ctx, { force: true });
      res.json({ code: 0, data });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/like/send', async (req, res) => {
    try {
      const uin = String(req.query.uin || '').replace(/\D/g, '');
      if (!uin) {
        res.status(400).json({ code: -1, message: '缺少 uin' });
        return;
      }
      const count = Math.min(20, Math.max(1, Number(req.query.count) || 1));
      res.json({ code: 0, data: await likeByUin(ctx, uin, count) });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  ctx.router.getNoAuth('/health', (_req, res) => {
    res.json({
      code: 0,
      data: {
        status: 'ok',
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      },
    });
  });

  // 临时诊断：验证 QQ 空间取票与好友动态拉取是否可用
  ctx.router.getNoAuth('/qzone/probe', async (_req, res) => {
    const out: any = {};
    try {
      const core = ctx.core;
      const uin = String((core.selfInfo || {}).uin || '');
      out.uin = uin;

      const cookies = await core.apis.UserApi.getCookies('qzone.qq.com');
      const pskey = String(cookies['p_skey'] || '');
      const skey = String(cookies['skey'] || '');
      out.hasPskey = !!pskey;
      out.hasSkey = !!skey;
      out.cookieKeys = Object.keys(cookies || {});
      if (!pskey && !skey) {
        res.json({ code: -1, data: out, message: '未取到 p_skey/skey' });
        return;
      }

      const bkn = (key) => {
        let h = 5381;
        for (let i = 0; i < key.length; i++) h += (h << 5) + key.charCodeAt(i);
        return h & 0x7fffffff;
      };
      // 参考实现是带上全部 cookie，只有 skey/pskey 会被判为未授权
      const cookieParts: any[] = [];
      for (const [k, v] of Object.entries(cookies || {})) {
        if (v === undefined || v === null || v === '') continue;
        cookieParts.push(k + '=' + String(v));
      }
      cookieParts.push('uin=o' + uin);
      cookieParts.push('p_uin=o' + uin);
      const cookieStr = cookieParts.join('; ');
      out.cookieLen = cookieStr.length;

      const gtk = bkn(pskey || skey);
      const url = 'https://h5.qzone.qq.com/http2rpc/gotrpc/v1/trpc.qzone.feeds_reader.FeedsReader/GetFriendFeeds?g_tk=' + gtk;
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Cookie: cookieStr,
          'Content-Type': 'application/json',
          Origin: 'https://h5.qzone.qq.com',
          Referer: 'https://h5.qzone.qq.com/pc-qzone/index.html',
          'x-web-qua': 'V1_HT5_QZ_9.9.32_001_IDC_B',
          'x-oidb': JSON.stringify({ uint32_command: '0x97e5', uint32_service_type: '0' }),
        },
        body: JSON.stringify({ refresh_id: uin + '_' + Date.now() }),
        signal: AbortSignal.timeout(15000),
      });
      const text = await resp.text();
      out.httpStatus = resp.status;
      out.bodyLen = text.length;
      let parsed: any = null;
      try {
        parsed = JSON.parse(text);
      } catch (_e: any) {
        out.bodyHead = text.slice(0, 200);
      }
      if (parsed) {
        out.retcode = parsed.retcode;
        out.message = parsed.message || '';
        const feeds = parsed.data && parsed.data.feeds;
        out.feedCount = Array.isArray(feeds) ? feeds.length : -1;
        if (Array.isArray(feeds) && feeds.length) {
          const first = feeds[0] && feeds[0].feed;
          const common = (first && first.cell_common) || {};
          out.firstHasLikeKey = !!(common.cur_like_key && String(common.cur_like_key).trim());
          out.firstTime = common.time;
        }
      }
      res.json({ code: 0, data: out });
    } catch (e: any) {
      out.error = String((e && e.message) || e);
      res.json({ code: -1, data: out, message: out.error });
    }
  });

  // 手动触发一轮秒赞（调试用）
  // 可选参数：maxAgeMin 覆盖时间窗口（分钟），limit 限制最多点赞几条
  ctx.router.getNoAuth('/qzone/run', async (req, res) => {
    try {
      const maxAgeMin = Number(req.query['maxAgeMin']);
      const limit = Number(req.query['limit']);
      const result = await qzoneLikeTick(ctx, {
        maxAgeMs: Number.isFinite(maxAgeMin) && maxAgeMin > 0 ? maxAgeMin * 60000 : undefined,
        limit: Number.isFinite(limit) && limit > 0 ? limit : undefined,
      });
      res.json({ code: 0, data: result });
    } catch (e: any) {
      res.json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  // 上传评论用图片（base64）
  ctx.router.postNoAuth('/qzone/upload', async (req, res) => {
    try {
      const name = path.basename(String(req.body?.name || '')).replace(/[\\/]/g, '');
      const data = String(req.body?.base64 || '');
      if (!name || !data) {
        res.json({ code: -1, message: 'name 和 base64 不能为空' });
        return;
      }
      const buf = Buffer.from(data, 'base64');
      if (!buf.length || buf.length > MAX_QZONE_IMAGE_BYTES) {
        res.json({ code: -1, message: '图片大小需在 10MB 内' });
        return;
      }
      const dir = qzoneImageDir(ctx);
      fs.mkdirSync(dir, { recursive: true });
      const safeName = Date.now() + '-' + (name.slice(-80) || 'image.png');
      fs.writeFileSync(path.join(dir, safeName), buf);
      res.json({ code: 0, data: { name: safeName } });
    } catch (e: any) {
      res.json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  // 从图片链接添加（不依赖浏览器文件选择器）
  ctx.router.postNoAuth('/qzone/upload-url', async (req, res) => {
    try {
      const raw = String(req.body?.url || '').trim();
      if (!/^https?:\/\//i.test(raw)) {
        res.json({ code: -1, message: '只支持 http/https 图片链接' });
        return;
      }
      let host = '';
      try {
        host = new URL(raw).hostname.toLowerCase();
      } catch (_e: any) {
        res.json({ code: -1, message: '链接格式不正确' });
        return;
      }
      try {
        await assertPublicHost(host);
      } catch (e: any) {
        res.json({ code: -1, message: String((e && e.message) || '不允许内网地址') });
        return;
      }
      const resp = await fetch(raw, { signal: AbortSignal.timeout(20000) });
      if (!resp.ok) {
        res.json({ code: -1, message: '下载失败 HTTP ' + resp.status });
        return;
      }
      const type = String(resp.headers.get('content-type') || '');
      if (!type.startsWith('image/')) {
        res.json({ code: -1, message: '链接不是图片（' + (type || '未知类型') + '）' });
        return;
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      if (!buf.length || buf.length > 10 * 1024 * 1024) {
        res.json({ code: -1, message: '图片大小需在 10MB 内' });
        return;
      }
      const ext = ((type.split('/')[1] || 'jpg').split(';')[0] || 'jpg').replace(/[^a-z0-9]/gi, '') || 'jpg';
      const dir = qzoneImageDir(ctx);
      fs.mkdirSync(dir, { recursive: true });
      const safeName = Date.now() + '-url.' + ext;
      fs.writeFileSync(path.join(dir, safeName), buf);
      res.json({ code: 0, data: { name: safeName } });
    } catch (e: any) {
      res.json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  // 列出已上传的评论图片
  ctx.router.getNoAuth('/qzone/images', (_req, res) => {
    res.json({ code: 0, data: qzoneImageList(ctx) });
  });

  // 删除已上传的图片
  ctx.router.postNoAuth('/qzone/images/delete', async (req, res) => {
    try {
      const name = path.basename(String(req.body?.name || ''));
      if (!name || name === '.' || name === '..' || /[\\/]/.test(name)) {
        res.json({ code: -1, message: 'name 不能为空' });
        return;
      }
      fs.rmSync(path.join(qzoneImageDir(ctx), name), { force: true });
      res.json({ code: 0 });
    } catch (e: any) {
      res.json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  // 临时诊断：调用 SDK 红包服务端接口，看能否独立列出/拉取红包（绕开推送缺失）。确认后删除
  ctx.router.getNoAuth('/probe', async (_req, res) => {
    const out: any = {};
    const ms = ctx.core?.context?.session?.getMsgService?.();
    out.hasMsgService = !!ms;
    const logPath = path.join(ctx.dataPath, 'redbag-apis.log');
    const tryCall = async (name, fn) => {
      try {
        const r = await Promise.race([
          fn(),
          new Promise((_resolve, reject) => setTimeout(() => reject(new Error('timeout 6s')), 6000)),
        ]);
        out[name] = { ok: true, result: r };
        try { fs.appendFileSync(logPath, name + ' => ' + JSON.stringify(r, null, 2) + '\n---\n', 'utf-8'); } catch (_e: any) {}
      } catch (e: any) {
        out[name] = { ok: false, error: String((e && e.message) || e) };
      }
    };
    if (ms) {
      // 无参、只读：拉取待领红包（口令/语音等）列表
      await tryCall('pullRedBagPasswordList', () => ms.pullRedBagPasswordList());
    }
    res.json({ code: 0, data: out });
  });

  // 临时诊断：触发会话激活，确认后删除
  ctx.router.getNoAuth('/emoji/list', (_req, res) => {
    res.json({ code: 0, data: readQQEmojiList() });
  });

  ctx.router.getNoAuth('/emoji/icon', (req, res) => {
    try {
      const id = String(req.query.id || '').replace(/\D/g, '');
      const dir = findQQEmojiDir();
      const file = id && dir ? path.join(dir, id + '.png') : '';
      if (!file || !fs.existsSync(file)) {
        res.status(404).end();
        return;
      }
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      fs.createReadStream(file).pipe(res);
    } catch (_e: any) {
      res.status(500).end();
    }
  });

  ctx.router.getNoAuth('/activate', async (req, res) => {
    try {
      const out = await activateGroupChats(ctx, String(req.query.scan || '') === '1');
      res.json({ code: 0, data: out });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });

  // 临时诊断：触发红包重试，确认后删除
  ctx.router.getNoAuth('/grab-test', async (_req, res) => {
    try {
      const out = await runGrabVariants(ctx);
      res.json({ code: 0, data: out });
    } catch (e: any) {
      res.status(500).json({ code: -1, message: String((e && e.message) || e) });
    }
  });
  ctx.router.get('/call-plugin/:pluginId', (req, res) => {
    const { pluginId } = req.params;
    if (!pluginId) {
      res.status(400).json({
        code: -1,
        message: 'Plugin ID is required',
      });
      return;
    }
    const targetPlugin = ctx.getPluginExports(pluginId);
    if (!targetPlugin) {
      res.status(404).json({
        code: -1,
        message: `Plugin '${pluginId}' not found or not loaded`,
      });
      return;
    }
    res.json({
      code: 0,
      data: {
        pluginId,
        hasInit: typeof targetPlugin.plugin_init === 'function',
        hasOnMessage: typeof targetPlugin.plugin_onmessage === 'function',
        hasOnEvent: typeof targetPlugin.plugin_onevent === 'function',
        hasCleanup: typeof targetPlugin.plugin_cleanup === 'function',
        hasConfigSchema: Array.isArray(targetPlugin.plugin_config_schema),
        hasConfigUI: Array.isArray(targetPlugin.plugin_config_ui),
      },
    });
  });
  ctx.router.page({
    path: 'dashboard',
    title: '插件仪表盘',
    icon: '📊',
    htmlFile: 'webui/dashboard.html',
    description: '查看内置插件的运行状态和配置',
  });
  logger.info('WebUI 路由已注册:');
  logger.info('  - API 路由(需认证): /api/Plugin/ext/' + ctx.pluginName + '/');
  logger.info('  - API 路由(无认证): /plugin/' + ctx.pluginName + '/api/');
  logger.info('  - 扩展页面: /plugin/' + ctx.pluginName + '/page/dashboard');
  logger.info('  - 静态资源: /plugin/' + ctx.pluginName + '/files/static/');
  logger.info('  - 内存资源: /plugin/' + ctx.pluginName + '/mem/dynamic/');
};
const plugin_get_config = async () => {
  return currentConfig;
};
const plugin_set_config = async (ctx, config) => {
  const merged = Object.assign({}, currentConfig, config);
  currentConfig = merged;
  syncDragonTagState();
  syncImageTamperState();
  if (ctx && ctx.configPath) {
    try {
      const configPath = ctx.configPath;
      const configDir = path.dirname(configPath);
      if (!fs.existsSync(configDir)) {
        fs.mkdirSync(configDir, { recursive: true });
      }
      // 所有实例共用同一份设置，全量写入，改一处全部生效
      fs.writeFileSync(configPath, JSON.stringify(currentConfig, null, 2), 'utf-8');
      // 自己写的配置不算“其他实例修改”，同步 mtime 避免无意义的热加载日志
      cfgPathRef = configPath;
      try {
        cfgMtimeMs = fs.statSync(configPath).mtimeMs;
      } catch (_e: any) {}
    } catch (e: any) {
      logger?.error('Failed to save config', e);
      throw e;
    }
  }
};
const plugin_config_controller = async (_ctx, ui, initialConfig) => {
  logger?.info('配置控制器已初始化', initialConfig);
  if (initialConfig['apiUrl']) {
    await loadEndpointsForUrl(ui, initialConfig['apiUrl']);
  }
  return () => {
    logger?.info('配置控制器已清理');
  };
};
const plugin_on_config_change = async (_ctx, ui, key, value, _currentConfig) => {
  logger?.info(`配置字段变化: ${key} = ${value}`);
  if (key === 'apiUrl') {
    await loadEndpointsForUrl(ui, value);
  }
};
async function loadEndpointsForUrl (ui, apiUrl) {
  if (!apiUrl) {
    ui.removeField('apiEndpoints');
    return;
  }
  const mockEndpoints = [
    { label: `${apiUrl}/users`, value: '/users' },
    { label: `${apiUrl}/posts`, value: '/posts' },
    { label: `${apiUrl}/comments`, value: '/comments' },
    { label: `${apiUrl}/albums`, value: '/albums' },
  ];
  const currentSchema = ui.getCurrentConfig();
  if ('apiEndpoints' in currentSchema) {
    ui.updateField('apiEndpoints', {
      options: mockEndpoints,
      description: `从 ${apiUrl} 加载的端点`,
    });
  } else {
    ui.addField({
      key: 'apiEndpoints',
      type: 'multi-select',
      label: 'API Endpoints',
      description: `从 ${apiUrl} 加载的端点`,
      options: mockEndpoints,
      default: [],
    }, 'apiUrl');
  }
}
// 从 JS 传过来的二进制字段可能是 Uint8Array、Buffer，也可能是 {"0":8,"1":2,...} 形式的普通对象，
// 直接传给原生接口会报类型错误或收到无效参数，这里统一转成 Buffer。
function toBuf (v) {
  if (!v) return Buffer.alloc(0);
  if (Buffer.isBuffer(v)) return v;
  if (v instanceof Uint8Array) return Buffer.from(v);
  if (v instanceof ArrayBuffer) return Buffer.from(new Uint8Array(v));
  if (Array.isArray(v)) return Buffer.from(v);
  if (typeof v === 'object') {
    const nums = Object.keys(v).filter((k) => /^\d+$/.test(k)).map(Number);
    if (!nums.length) return Buffer.alloc(0);
    const max = Math.max.apply(null, nums);
    const arr = new Uint8Array(max + 1);
    for (const k of nums) arr[k] = v[k];
    return Buffer.from(arr);
  }
  return Buffer.alloc(0);
}

// 给可能挂死的 Promise 加超时（grabRedBag 在 msgSeq 类型不对时可能永不 resolve）
function withTimeout (p, ms, label) {
  let timer: any = null;
  const timeout = new Promise(function (_resolve, reject) {
    timer = setTimeout(function () { reject(new Error('timeout ' + ms + 'ms ' + label)); }, ms);
  });
  return Promise.race([p, timeout]).finally(function () {
    // 无论先完成还是超时，都清掉定时器，避免残留计时器占用事件循环
    if (timer) { clearTimeout(timer); timer = null; }
  });
}

/**
 * 领取接口的 recvUin：私聊（chatType=1）是自己，
 * 群聊（chatType=2）是群号，NTQQ 的群消息用 peerUin 携带群号。
 */
function recvUinFor (msg, selfUin) {
  return msg.chatType === 1 ? selfUin : String(msg.peerUin || '');
}

/**
 * 登录后 NTQQ 不会主动推送未激活会话的消息，需要逐个群拉一次最新消息把会话激活。
 * scan=true 时顺便扫描最近消息里未领取的红包，补上激活前漏掉的那些。
 */
async function activateGroupChats (ctx, scan) {
  const groupApi = ctx.core?.apis?.GroupApi;
  const msgService = ctx.core?.context?.session?.getMsgService?.();
  if (!groupApi || !msgService) {
    ctx.logger.warn('[会话激活] 缺少 GroupApi 或 msgService');
    return { error: 'missing api' };
  }

  let groups;
  try {
    groups = await groupApi.getGroups(true);
  } catch (e: any) {
    ctx.logger.error('[会话激活] 获取群列表失败', e);
    return { error: 'getGroups failed' };
  }
  if (!Array.isArray(groups)) {
    ctx.logger.warn('[会话激活] 群列表格式异常');
    return { error: 'bad group list' };
  }

  const out: any = { total: groups.length, activated: 0, grabbed: [] };
  for (const g of groups) {
    const code = String(g.groupCode || g.groupCodeStr || '');
    if (!code) continue;
    try {
      const res = await msgService.getAioFirstViewLatestMsgs({ chatType: 2, peerUid: code, guildId: '' }, scan ? 10 : 0);
      out.activated++;
      if (!scan || !res || !Array.isArray(res.msgList)) continue;
      for (const m of res.msgList) {
        const fresh = !m.msgTime || (Date.now() / 1000 - Number(m.msgTime)) < 300;
        if (!fresh || !Array.isArray(m.elements)) continue;
        for (const el of m.elements) {
          if (el.elementType === 9 && el.walletElement && String(el.walletElement.grabState) === '0') {
            ctx.logger.info('[会话激活] 发现未领取红包 billNo=' + el.walletElement.billNo + ' 群=' + code);
            const skipReason = grabSkipReason({ chatType: 2, peerUin: code }, el.walletElement);
            if (skipReason) {
              ctx.logger.info('[红包设置] 跳过 billNo=' + el.walletElement.billNo + ' 原因=' + skipReason);
              continue;
            }
            if (grabFnRef) {
              const ret = await grabFnRef(ctx, { ...m, peerUin: m.peerUin || code }, el.walletElement, msgService);
              out.grabbed.push({ billNo: el.walletElement.billNo, ret });
            }
          }
        }
      }
    } catch (e: any) {
      ctx.logger.warn('[会话激活] 群 ' + code + ' 激活失败: ' + ((e && e.message) || e));
    }
  }
  ctx.logger.info('[会话激活] 完成，群数=' + out.total + ' 已激活=' + out.activated);
  return out;
}

// 用最近抓到的红包测试不同参数组合，找出能领取成功的那个
async function runGrabVariants (ctx): Promise<any> {
  if (!lastWallet || !lastWalletMsg) return { error: 'no cached wallet' };

  const msgService = ctx.core?.context?.session?.getMsgService?.();
  if (!msgService) return { error: 'no msgService' };

  const selfUin = String(ctx.core?.selfInfo?.uin || '');
  if (!selfUin) return { error: 'no self uin' };
  const selfNick = ctx.core?.selfInfo?.nick || selfUin;
  const msg = lastWalletMsg;
  const wallet = lastWallet;

  const pcBuf = toBuf(wallet.pcBody);
  const idxBuf = toBuf(wallet.stringIndex);

  const variants = [
    { name: 'msgSeq-string', recvUin: recvUinFor(msg, selfUin), recvType: msg.chatType, pcBody: wallet.pcBody, index: wallet.stringIndex, msgSeq: String(msg.msgSeq) },
    { name: 'msgSeq-number', recvUin: recvUinFor(msg, selfUin), recvType: msg.chatType, pcBody: wallet.pcBody, index: wallet.stringIndex, msgSeq: Number(msg.msgSeq) },
    { name: 'msgSeq-num+buffer', recvUin: recvUinFor(msg, selfUin), recvType: msg.chatType, pcBody: pcBuf, index: idxBuf, msgSeq: Number(msg.msgSeq) },
  ];

  const results: any[] = [];
  for (const v of variants) {
    const req = {
      recvUin: v.recvUin,
      recvType: v.recvType,
      peerUid: msg.peerUid,
      name: selfNick,
      pcBody: v.pcBody,
      wishing: (wallet.receiver && wallet.receiver.title) || '',
      msgSeq: v.msgSeq,
      index: v.index,
    };
    try {
      // 某些参数形态会让 Promise 永不 resolve，必须加超时，否则接口会挂死
      const ret = await Promise.race([
        msgService.grabRedBag(req),
        new Promise((resolve) => setTimeout(() => resolve('__timeout__'), 4000)),
      ]);
      if (ret === '__timeout__') {
        results.push({ name: v.name, error: 'timeout(4s)' });
        ctx.logger.warn('[红包重试] ' + v.name + ' 4s 无响应');
        continue;
      }
      results.push({ name: v.name, ret });
      ctx.logger.info('[红包重试] ' + v.name + ' => ' + JSON.stringify(ret));
      const code = ret && ret.grabRedBagRsp ? ret.grabRedBagRsp.result : -999;
      if (code === 0) break;
    } catch (e: any) {
      results.push({ name: v.name, error: String((e && e.message) || e) });
      ctx.logger.error('[红包重试] ' + v.name + ' 抛错', e);
    }
  }
  return { billNo: wallet.billNo, results };
}

async function handleGrabCommand (_ctx, event) {
  const out = await runGrabVariants(_ctx);
  if (out.error) {
    await sendMessage(_ctx.actions, event, out.error, _ctx.adapterName, _ctx.pluginManager.config);
    return;
  }
  const lines = out.results.map((r) => r.name + ' -> ' + JSON.stringify(r.ret || r.error));
  await sendMessage(_ctx.actions, event, lines.join('\n'), _ctx.adapterName, _ctx.pluginManager.config);
}

const plugin_onevent = async (ctx, event) => {
  try {
    if (currentConfig.friendAutoAcceptEnabled !== true) return;
    if (!event || event.post_type !== 'request' || event.request_type !== 'friend') return;
    const reqs = await ctx.core.apis.FriendApi.getBuddyReq();
    const list = (reqs && reqs.buddyReqs) || [];
    const target = list.find((r) => String(r.reqTime) === String(event.flag));
    if (!target) return;
    await ctx.core.apis.FriendApi.handleFriendRequest(target, true);
    ctx.logger.info('[好友] 已通过好友申请 uin=' + (event.user_id || ''));
  } catch (e: any) {
    ctx.logger.warn('[好友] 自动通过失败: ' + ((e && e.message) || e));
  }
};

// ==================== 名片点赞 / 回赞 ====================
function apiFn (ctx, name) {
  const apis = (ctx.core && ctx.core.apis) || {};
  for (const k of Object.keys(apis)) {
    const g = apis[k];
    if (g && typeof g[name] === 'function') return g[name].bind(g);
  }
  return null;
}

async function likeByUid (ctx, uid, count = 1) {
  const like = apiFn(ctx, 'like');
  if (!like) throw new Error('当前客户端不支持点赞');
  const n = Math.min(20, Math.max(1, Number(count) || 1));
  const r = await like(String(uid), n);
  const code = Number(r && r.result);
  if (Number.isFinite(code) && code !== 0) {
    const err = new Error((r && r.errMsg) || ('点赞失败，错误码 ' + code));
    (err as any).code = code;
    throw err;
  }
  return { uid: String(uid), count: n, result: r };
}

async function likeByUin (ctx, uin, count = 1) {
  const self = ctx.core.selfInfo || {};
  let uid = '';
  if (String(uin) === String(self.uin) && self.uid) {
    uid = String(self.uid);
  } else {
    const toUid = apiFn(ctx, 'getUidByUinV2');
    if (!toUid) throw new Error('取 uid 接口不可用');
    uid = String(await toUid(String(uin)) || '');
  }
  if (!uid) throw new Error('拿不到 ' + uin + ' 的 uid');
  const out = await likeByUid(ctx, uid, count);
  ctx.logger.info('[点赞] ' + uin + ' x' + out.count);
  return { uin: String(uin), ...out };
}

async function profileLikeRaw (ctx) {
  const self = ctx.core.selfInfo || {};
  const get = apiFn(ctx, 'getProfileLike');
  if (!get) throw new Error('当前客户端不支持查赞');
  if (!self.uid) throw new Error('拿不到自己的 uid');
  return get(String(self.uid), 0, 50, 2);
}

function collectLikeVoters (raw, self: any = {}) {
  const map = new Map();
  const infos = (raw && raw.info && raw.info.userLikeInfos) || [];
  for (const info of infos) {
    const list = (info && info.favoriteInfo && info.favoriteInfo.userInfos) || [];
    for (const u of list) {
      if (!u || !u.uid || u.uid === self.uid) continue;
      const today = Math.max(0, Number(u.bTodayVotedCnt) || 0);
      const latest = Number(u.latestTime) || 0;
      const prev = map.get(u.uid);
      if (!prev) {
        map.set(u.uid, {
          uid: String(u.uid),
          uin: String(u.uin || ''),
          nick: String(u.nick || ''),
          todayCount: today,
          totalCount: Number(u.count) || 0,
          latestTime: latest,
        });
      } else {
        prev.todayCount += today;
        prev.totalCount += Number(u.count) || 0;
        if (latest > prev.latestTime) prev.latestTime = latest;
      }
    }
  }
  return [...map.values()];
}

function isTodaySec (sec) {
  if (!sec) return false;
  return dayKey(new Date(Number(sec) * 1000)) === dayKey();
}

async function resolveVoterUin (ctx, voter) {
  if (voter.uin) return voter.uin;
  const toUin = apiFn(ctx, 'getUinByUidV2');
  if (!toUin) return '';
  try {
    const uin = String(await toUin(voter.uid) || '');
    if (uin && uin !== '0') voter.uin = uin;
  } catch (_e: any) {}
  return voter.uin;
}

async function todayVoters (ctx, options: any = {}) {
  const raw = await profileLikeRaw(ctx);
  const all = collectLikeVoters(raw, ctx.core.selfInfo || {});
  const list = all.filter((v) => v.todayCount > 0 || isTodaySec(v.latestTime));
  if (options.resolve) {
    for (const v of list) await resolveVoterUin(ctx, v);
  }
  return list;
}

function likeBackCountFor (voter, perUser, matchReceived) {
  const cap = Math.min(20, Math.max(1, Number(perUser) || 1));
  if (matchReceived === false) return cap;
  return Math.min(cap, Math.max(1, Number(voter.todayCount) || 1));
}

async function likeBack (ctx, limit = 20, options: any = {}) {
  const voters = await todayVoters(ctx, { resolve: true });
  const self = ctx.core.selfInfo || {};
  const done: any[] = [];
  const failed: any[] = [];
  for (const v of voters) {
    if (done.length + failed.length >= limit) break;
    if (!v.uid || v.uid === self.uid) continue;
    const count = likeBackCountFor(v, options.perUser, options.matchReceived);
    try {
      await likeByUid(ctx, v.uid, count);
      done.push({ uid: v.uid, uin: v.uin || '', count, todayCount: v.todayCount, latestTime: v.latestTime });
    } catch (e: any) {
      failed.push({ uid: v.uid, uin: v.uin || '', error: String((e && e.message) || e) });
      ctx.logger.warn('[回赞] 失败 ' + (v.uin || v.uid) + ': ' + ((e && e.message) || e));
    }
    await humanPause(800, 2200);
  }
  // 手动回赞后同步自动回赞的已见记录，避免定时器把同一批赞再回一次
  try {
    const uin = String(self.uin || '');
    const seenName = 'likeback-seen-' + uin + '.json';
    const seenPath = path.join(ctx.dataPath, seenName);
    if (uin && done.length && fs.existsSync(seenPath)) {
      const seen = readRunMark(ctx, seenName);
      for (const d of done) seen[d.uid] = Number(d.latestTime) || Math.floor(Date.now() / 1000);
      writeRunMark(ctx, seenName, seen);
    }
  } catch (_e: any) {}
  ctx.logger.info('[回赞] 完成 ' + done.length + ' 人，失败 ' + failed.length + ' 人');
  return { total: voters.length, liked: done.map((x) => x.uin || x.uid), detail: done, failed };
}

function likeBackTargets () {
  return String(currentConfig.likeBackDailyTargets || '')
    .split(/[\s,，;；]+/)
    .map((s) => s.replace(/\D/g, ''))
    .filter((s) => s.length >= 5);
}

function likeBackScheduledAt () {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(currentConfig.likeBackDailyTime || '00:00').trim());
  const hour = m ? Math.min(23, Math.max(0, Number(m[1]))) : 0;
  const minute = m ? Math.min(59, Math.max(0, Number(m[2]))) : 0;
  const at = new Date();
  at.setHours(hour, minute, 0, 0);
  const seed = at.getFullYear() * 372 + (at.getMonth() + 1) * 31 + at.getDate();
  const offsetMin = ((seed * 2654435761) >>> 0) % 11;
  return at.getTime() + offsetMin * 60000;
}

async function likeBackAutoTick (ctx) {
  const flags = runningFlags();
  if (flags.likeBackAuto || currentConfig.likeBackAutoEnabled !== true) return null;
  flags.likeBackAuto = true;
  try {
    const uin = String((ctx.core.selfInfo || {}).uin || '');
    if (!uin) return null;
    const seenName = 'likeback-seen-' + uin + '.json';
    const seenPath = path.join(ctx.dataPath, seenName);
    const seen = readRunMark(ctx, seenName);
    const voters = await todayVoters(ctx);
    const self = ctx.core.selfInfo || {};
    const pending = voters.filter((v) => v.uid !== self.uid && (Number(v.latestTime) || 0) > (Number(seen[v.uid]) || 0));
    if (!fs.existsSync(seenPath)) {
      // 首次开启先把当前点赞人记为已见，只回赞之后新收到的赞
      for (const v of voters) seen[v.uid] = Number(v.latestTime) || Math.floor(Date.now() / 1000);
      writeRunMark(ctx, seenName, seen);
      ctx.logger.info('[名片赞] 已初始化，今日已有 ' + voters.length + ' 人点赞，后续新点赞自动回赞');
      return { initialized: true, total: voters.length };
    }
    let liked = 0;
    for (const v of pending.slice(0, 20)) {
      const count = likeBackCountFor(v, currentConfig.likeBackMaxPerUser, currentConfig.likeBackMatchReceived !== false);
      try {
        await likeByUid(ctx, v.uid, count);
        seen[v.uid] = Number(v.latestTime) || Math.floor(Date.now() / 1000);
        liked++;
      } catch (e: any) {
        // 今日额度已满时不再每分钟重试，等明天自然恢复
        if (Number(e && e.code) === 20003) {
          seen[v.uid] = Number(v.latestTime) || Math.floor(Date.now() / 1000);
        }
        ctx.logger.warn('[名片赞] 自动回赞失败 ' + (v.uin || v.uid) + ': ' + ((e && e.message) || e));
      }
      await humanPause(700, 1800);
    }
    const cutoff = Math.floor((Date.now() - 7 * 24 * 3600 * 1000) / 1000);
    for (const k of Object.keys(seen)) {
      if (Number(seen[k]) < cutoff) delete seen[k];
    }
    writeRunMark(ctx, seenName, seen);
    if (liked) ctx.logger.info('[名片赞] 自动回赞 ' + liked + ' 人');
    return { liked, pending: pending.length };
  } catch (e: any) {
    ctx.logger.warn('[名片赞] 自动回赞检查失败: ' + ((e && e.message) || e));
    return null;
  } finally {
    flags.likeBackAuto = false;
  }
}

async function likeBackDailyTick (ctx, options: any = {}) {
  const flags = runningFlags();
  if (flags.likeBackDaily) return null;
  if (currentConfig.likeBackDailyEnabled !== true && !options.force) return null;
  const targets = likeBackTargets();
  if (!targets.length) return null;
  flags.likeBackDaily = true;
  try {
    const count = Math.min(20, Math.max(1, Number(currentConfig.likeBackDailyCount) || 1));
    const out: any = { targets: targets.length, liked: [], failed: [] };
    for (const target of targets) {
      try {
        await likeByUin(ctx, target, count);
        out.liked.push(target);
      } catch (e: any) {
        out.failed.push(target + ':' + ((e && e.message) || e));
        ctx.logger.warn('[名片赞] 定时点赞 ' + target + ' 失败: ' + ((e && e.message) || e));
      }
      await humanPause(1200, 3000);
    }
    ctx.logger.info('[名片赞] 定时点赞完成 ' + out.liked.length + '/' + targets.length);
    return out;
  } catch (e: any) {
    ctx.logger.warn('[名片赞] 定时点赞失败: ' + ((e && e.message) || e));
    return null;
  } finally {
    flags.likeBackDaily = false;
  }
}

function startLikeBackLoop (ctx) {
  const autoTimer = trackTimer(setInterval(() => {
    try {
      likeBackAutoTick(ctx).catch(() => {});
    } catch (e: any) {
      ctx.logger.warn('[名片赞] 自动回赞循环异常: ' + ((e && e.message) || e));
    }
  }, 60000));
  if (autoTimer.unref) autoTimer.unref();
  const dailyTimer = trackTimer(setInterval(() => {
    try {
      if (currentConfig.likeBackDailyEnabled !== true) return;
      if (Date.now() < likeBackScheduledAt()) return;
      const today = dayKey();
      if (String(readRunMark(ctx, 'likeback-daily-last.json').date || '') === today) return;
      likeBackDailyTick(ctx).then((r) => {
        if (r) writeRunMark(ctx, 'likeback-daily-last.json', { date: today });
      }).catch(() => {});
    } catch (e: any) {
      ctx.logger.warn('[名片赞] 定时点赞循环异常: ' + ((e && e.message) || e));
    }
  }, 30000));
  if (dailyTimer.unref) dailyTimer.unref();
}

function parseIdList (value) {
  return String(value || '')
    .split(/[^0-9]+/)
    .map(v => v.trim())
    .filter(Boolean);
}

function shufflePick (list, count) {
  const pool = list.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

async function maybeReactEmojiLike (ctx, event) {
  if (currentConfig.emojiReactionEnabled !== true) return;
  if (event.post_type !== EventType.MESSAGE || event.message_type !== 'group') return;
  const groupId = String(event.group_id || '').replace(/\D/g, '');
  const senderUin = String((event.sender && event.sender.user_id) || event.user_id || '').replace(/\D/g, '');
  if (!groupId || !senderUin) return;
  const selfUin = String((ctx.core && ctx.core.selfInfo && ctx.core.selfInfo.uin) || '');
  if (selfUin && senderUin === selfUin) return;
  const users = parseIdList(currentConfig.emojiReactionUsers);
  const groups = parseIdList(currentConfig.emojiReactionGroups);
  if (!users.length && !groups.length) return;
  if (!users.includes(senderUin) && !groups.includes(groupId)) return;
  const msgSeq = String(event.real_seq || event.message_seq || '');
  if (!msgSeq) return;
  let emojiIds = Array.from(new Set(
    parseIdList(currentConfig.emojiReactionEmojiId).map(v => v.replace(/\D/g, '')).filter(Boolean)
  ));
  if (!emojiIds.length) emojiIds.push('46');
  if (currentConfig.emojiReactionRandom === true) {
    // 随机模式忽略配置的表情 ID，从 QQ 官方静态表情（type 0/1）里抽取，数量跟随「随机回应数量」
    // type 2/3 为动态/超级表情，本地 PNG 只是首帧，纳进来会让预览与客户端不一致
    const official = readQQEmojiList()
      .filter((item) => item.type === 0 || item.type === 1)
      .map((item) => item.id);
    const pool = official.length ? official : emojiIds;
    const count = Math.max(1, Math.min(20, Number(currentConfig.emojiReactionRandomCount) || 5));
    emojiIds = shufflePick(pool, Math.min(count, pool.length));
  } else {
    emojiIds = emojiIds.slice(0, 20);
  }
  for (const emojiId of emojiIds) {
    try {
      const ret = await ctx.core.apis.MsgApi.setEmojiLike(
        { chatType: 2, peerUid: groupId, guildId: '' },
        msgSeq,
        emojiId,
        true
      );
      if (ret && ret.result === 65002) {
        // 已经回应过该表情，属于重复触发的正常情况
        continue;
      }
      if (ret && ret.result !== 0) {
        logger?.warn('[表情回应] 回应失败 seq=' + msgSeq + ' id=' + emojiId + ' code=' + ret.result + ' ' + (ret.errMsg || ''));
      }
    } catch (e: any) {
      logger?.warn('[表情回应] 回应异常 id=' + emojiId + ': ' + ((e && e.message) || e));
    }
  }
}

const plugin_onmessage = async (_ctx, event) => {
  // ===== 表情回应 =====
  try {
    await maybeReactEmojiLike(_ctx, event);
  } catch (e: any) {
    logger?.warn('[表情回应] 处理异常: ' + ((e && e.message) || e));
  }

  // ===== 红包统计指令 =====
  if (event.post_type === EventType.MESSAGE && /^#红包统计$/.test(String(event.raw_message || '').trim())) {
    try {
      await sendMessage(_ctx.actions, event, buildStatsMessage(_ctx), _ctx.adapterName, _ctx.pluginManager.config);
    } catch (e: any) {
      logger?.warn('回复红包统计失败', e);
    }
    return;
  }

  // ===== 临时诊断：红包重试命令（仅指令主人可用，未配置主人时禁用，避免被群成员滥用） =====
  if (event.post_type === EventType.MESSAGE && String(event.raw_message || '').trim().startsWith('#grab')) {
    const grabOwner = String(currentConfig.levelAccelCmdOwner || '').replace(/\D/g, '');
    const grabSender = String((event.sender && event.sender.user_id) || event.user_id || '').replace(/\D/g, '');
    if (!grabOwner || grabSender !== grabOwner) return;
    try {
      await handleGrabCommand(_ctx, event);
    } catch (e: any) {
      logger?.warn('[红包设置] 诊断命令失败: ' + ((e && e.message) || e));
    }
    return;
  }

  // ===== #等级加速：主人指令触发整套等级任务 =====
  if (
    event.post_type === EventType.MESSAGE &&
    String(event.raw_message || '').trim() === '#等级加速'
  ) {
    const owner = String(currentConfig.levelAccelCmdOwner || '').replace(/\D/g, '');
    const sender = String((event.sender && event.sender.user_id) || event.user_id || '').replace(/\D/g, '');
    if (!owner) {
      await sendMessage(_ctx.actions, event, '未配置等级加速指令主人，请在「更多功能 → QQ 等级加速」里设置', _ctx.adapterName, _ctx.pluginManager.config);
      return;
    }
    if (!sender || sender !== owner) {
      await sendMessage(_ctx.actions, event, '只有等级加速指令主人才能触发执行', _ctx.adapterName, _ctx.pluginManager.config);
      return;
    }
    if (levelAccelInFlight) {
      await sendMessage(_ctx.actions, event, '等级加速正在执行中，请稍后再试', _ctx.adapterName, _ctx.pluginManager.config);
      return;
    }
    try {
      await sendMessage(_ctx.actions, event, '收到，开始执行等级加速…', _ctx.adapterName, _ctx.pluginManager.config);
      const out = await runLevelAccelerationOnce(_ctx);
      await sendMessage(_ctx.actions, event, formatLevelReport(out), _ctx.adapterName, _ctx.pluginManager.config);
      logger?.info('[等级] 指令触发完成');
    } catch (e: any) {
      logger?.warn('[等级] 指令触发失败', e);
      await sendMessage(_ctx.actions, event, '#等级加速 执行失败：' + ((e && e.message) || e), _ctx.adapterName, _ctx.pluginManager.config);
    }
    return;
  }

  // ===== #我的等级：查询发送者自己的 QQ 等级 =====
  if (
    currentConfig.levelCmdEnabled === true &&
    event.post_type === EventType.MESSAGE &&
    event.message_type === 'group' &&
    String(event.raw_message || '').trim() === '#我的等级'
  ) {
    try {
      const uin = String((event.sender && event.sender.user_id) || event.user_id || '').replace(/\D/g, '');
      if (!uin) {
        await sendMessage(_ctx.actions, event, '取不到你的 QQ 号', _ctx.adapterName, _ctx.pluginManager.config);
        return;
      }
      const info = await _ctx.core.apis.UserApi.getUserDetailInfoByUin(uin);
      const detail = (info && info.detail) || {};
      const lv = detail.commonExt && detail.commonExt.qqLevel;
      const crown = Number(lv && lv.crownNum) || 0;
      const sun = Number(lv && lv.sunNum) || 0;
      const moon = Number(lv && lv.moonNum) || 0;
      const star = Number(lv && lv.starNum) || 0;
      const penguin = Number(lv && lv.penguinNum) || 0;
      let level = penguin * 256 + crown * 64 + sun * 16 + moon * 4 + star;
      let nick = (detail.simpleInfo && detail.simpleInfo.coreInfo && detail.simpleInfo.coreInfo.nick) || '';
      let icons = '🐧'.repeat(Math.min(penguin, 4)) + '👑'.repeat(Math.min(crown, 4)) + '☀️'.repeat(Math.min(sun, 4)) + '🌙'.repeat(Math.min(moon, 4)) + '⭐'.repeat(Math.min(star, 4));
      if (level === 0) {
        const alt = await queryVipQQLevel(_ctx, uin);
        if (alt) {
          level = alt.level;
          icons = '';
          if (!nick) nick = alt.nick;
        }
      }
      nick = nick || (event.sender && event.sender.nickname) || uin;
      const msg = nick + ' 的 QQ 等级：LV' + level + (icons ? '\n' + icons : '');
      await sendMessage(_ctx.actions, event, msg, _ctx.adapterName, _ctx.pluginManager.config);
    } catch (e: any) {
      logger?.warn('查询等级失败', e);
      try {
        await sendMessage(_ctx.actions, event, '查询等级失败：' + ((e && e.message) || e), _ctx.adapterName, _ctx.pluginManager.config);
      } catch (_) {}
    }
    return;
  }

  if (currentConfig.enableReply === false) {
    return;
  }
  const command = String(currentConfig.command || '#hu').trim();
  const rawMessage = typeof event.raw_message === 'string' ? event.raw_message.trim() : '';
  if (event.post_type !== EventType.MESSAGE || !command || rawMessage !== command) {
    return;
  }
  try {
    const protocolLatencyPromise = measureProtocolLatency(_ctx);
    const versionInfo = await getVersionInfo(_ctx.actions, _ctx.adapterName, _ctx.pluginManager.config);
    const coreVersion = versionInfo?.appVersion || process.env['HULIBOT_VERSION'] || '0.0.1';
    const webVersion = process.env['HULIBOT_WEBUI_VERSION'] || '0.0.1';
    let qqVersion = '未知';
    try {
      const fullQQVersion = _ctx.core.context?.basicInfoWrapper?.getFullQQVersion?.();
      if (typeof fullQQVersion === 'string' && fullQQVersion) {
        qqVersion = fullQQVersion.split('-')[0] || '未知';
      }
    } catch {
      qqVersion = '未知';
    }
    const protocolLatency = await protocolLatencyPromise;
    const message = [
      'hulibot状态',
      `版本: ${coreVersion}`,
      `web:${webVersion}`,
      `平台: ${process.platform}-${process.arch}`,
      `QQ:${qqVersion}`,
      `协议延迟: ${protocolLatency == null ? '不可用' : protocolLatency + 'ms'}`,
      `运行时长: ${formatUptime(process.uptime() * 1e3)}`,
    ].join('\n');
    await sendMessage(_ctx.actions, event, message, _ctx.adapterName, _ctx.pluginManager.config);
    logger?.info('已回复运行状态');
  } catch (error: any) {
    logger?.error('处理消息时发生错误:', error);
  }
};
const PROTOCOL_LATENCY_CACHE_MS = 5000;
const PROTOCOL_LATENCY_FAIL_COOLDOWN_MS = 30000;
let protocolLatencyCacheValue: number | null = null;
let protocolLatencyCachedAt = 0;
let protocolLatencyFailUntil = 0;
let protocolLatencyPending: Promise<number | null> | null = null;

function monotonicNowMs () {
  if (typeof process.hrtime === 'function') {
    const [seconds, nanoseconds] = process.hrtime();
    return seconds * 1000 + nanoseconds / 1e6;
  }
  return Date.now();
}

async function measureProtocolLatency (ctx) {
  const now = Date.now();
  if (protocolLatencyCachedAt && now - protocolLatencyCachedAt < PROTOCOL_LATENCY_CACHE_MS) {
    return protocolLatencyCacheValue;
  }
  if (now < protocolLatencyFailUntil) {
    return null;
  }
  if (protocolLatencyPending) {
    return protocolLatencyPending;
  }

  const pending = (async () => {
    try {
      const packetApi = ctx?.core?.apis?.PacketApi;
      if (!packetApi || packetApi.available === false) return null;
      const operation = packetApi.pkt?.operation;
      if (!operation || typeof operation.FetchRkey !== 'function') return null;
      const started = monotonicNowMs();
      await operation.FetchRkey(3000);
      const latency = Math.max(0, Math.round(monotonicNowMs() - started));
      protocolLatencyCacheValue = latency;
      protocolLatencyCachedAt = Date.now();
      return latency;
    } catch (error: any) {
      protocolLatencyFailUntil = Date.now() + PROTOCOL_LATENCY_FAIL_COOLDOWN_MS;
      ctx?.logger?.warn('协议延迟探测失败:', error);
      return null;
    }
  })();

  protocolLatencyPending = pending;
  try {
    return await pending;
  } finally {
    if (protocolLatencyPending === pending) {
      protocolLatencyPending = null;
    }
  }
}
async function getVersionInfo (actions, adapter, config) {
  if (!actions) return null;
  try {
    const data = await actions.call('get_version_info', undefined, adapter, config);
    return {
      appName: data.app_name,
      appVersion: data.app_version,
      protocolVersion: data.protocol_version,
    };
  } catch (error: any) {
    logger?.error('获取版本信息失败:', error);
    return null;
  }
}
function formatUptime (ms) {
  const seconds = Math.floor(ms / 1e3);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) {
    return `${days}天 ${hours % 24}小时 ${minutes % 60}分钟`;
  } else if (hours > 0) {
    return `${hours}小时 ${minutes % 60}分钟`;
  } else if (minutes > 0) {
    return `${minutes}分钟 ${seconds % 60}秒`;
  } else {
    return `${seconds}秒`;
  }
}
async function sendMessage (actions, event, message, adapter, config) {
  const params = {
    message,
    message_type: event.message_type,
    ...event.message_type === 'group' && event.group_id ? { group_id: String(event.group_id) } : {},
    ...event.message_type === 'private' && event.user_id ? { user_id: String(event.user_id) } : {},
  };
  try {
    await actions.call('send_msg', params, adapter, config);
  } catch (error: any) {
    logger?.error('发送消息失败:', error);
  }
}

/** 卸载时摘掉消息监听，避免重载后重复挂载 */
const plugin_cleanup = async () => {
  // 清掉所有定时器，否则重载后旧循环会继续跑，和新的循环一起重复点赞/评论。
  clearLoopTimers();
  try {
    if (msgServiceRef && msgListenerId !== null && typeof msgServiceRef.removeKernelMsgListener === 'function') {
      msgServiceRef.removeKernelMsgListener(String(msgListenerId));
      logger?.info('[红包探针] 已移除监听 id=' + msgListenerId);
    }
  } catch (e: any) {
    logger?.warn('[红包探针] 移除监听失败: ' + ((e && e.message) || e));
  }
  msgListenerId = null;
  msgServiceRef = null;
  try {
    if (imageTamperObApiRef && typeof imageTamperObOrig === 'function') {
      imageTamperObApiRef.sendMsgWithOb11UniqueId = imageTamperObOrig;
      delete imageTamperObApiRef.__hulibotImageTamperObVersion;
    }
  } catch (_e: any) {}
  imageTamperObApiRef = null;
  imageTamperObOrig = null;
  try {
    if (imageTamperCoreApiRef && typeof imageTamperCoreOrig === 'function') {
      imageTamperCoreApiRef.sendMsg = imageTamperCoreOrig;
      delete imageTamperCoreApiRef.__hulibotImageTamperCoreVersion;
    }
  } catch (_e: any) {}
  imageTamperCoreApiRef = null;
  imageTamperCoreOrig = null;
};

export { plugin_cleanup, plugin_config_controller, plugin_config_ui, plugin_get_config, plugin_init, plugin_on_config_change, plugin_onmessage, plugin_onevent, plugin_set_config };
