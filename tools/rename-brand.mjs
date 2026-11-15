#!/usr/bin/env node
/**
 * Hulibot 显示层改名工具（仅个人自用）
 *
 * 用法:
 *   node tools/rename-brand.mjs hulibot
 *   node tools/rename-brand.mjs 我的框架
 *
 * 只替换「用户看得见」的品牌字样：
 *   - 控制台日志前缀   [Hulibot]        -> [品牌]
 *   - WebUI 标题/页头   Hulibot WebUI    -> 品牌 WebUI
 *   - 页面文案里的独立单词 Hulibot
 *   - OneBot get_version_info 的 app_name
 *
 * 不会改动（避免编译/运行失败）：
 *   - 包名、import 路径、@/hulibot-* 别名
 *   - HulibotCore / HulibotPathWrapper / HulibotConfig 等标识符
 *   - Hulibot.Framework.zip / Hulibot.Shell.zip 等更新产物名
 *   - 配置目录、环境变量 HULIBOT_*、Windows 引导文件名
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MARKER = path.join(ROOT, '.brand.json');

const newBrand = process.argv[2];
if (!newBrand) {
  console.error('用法: node tools/rename-brand.mjs <新名字>');
  process.exit(1);
}
if (!/^[\w\u4e00-\u9fa5.-]{1,32}$/.test(newBrand)) {
  console.error('名字只能用字母/数字/下划线/中文/点/连字符，长度 1-32');
  process.exit(1);
}

// 记录当前品牌，便于二次改名
let oldBrand = '';
try {
  oldBrand = JSON.parse(fs.readFileSync(MARKER, 'utf8')).name || '';
} catch { /* 首次运行 */ }

const EXT = new Set(['.ts', '.tsx', '.js', '.cjs', '.mjs', '.html', '.json', '.bat', '.ps1', '.txt', '.css']);
const SKIP_DIR = new Set(['node_modules', 'dist', '.git', 'out', '.vite']);

// 允许做「独立单词」替换的文件（显示层）
const DISPLAY_FILES = [
  /^packages\/hulibot-webui-frontend\//,
  /^packages\/hulibot-shell\/[^/]+\.ts$/,
  /^packages\/hulibot-common\/src\/system\.ts$/,
  /^packages\/hulibot-plugin-builtin\//,
  /^packages\/hulibot-onebot\/action\/system\/GetVersionInfo\.ts$/,
  /^packages\/hulibot-webui-backend\/src\/api\/Auth\.ts$/,
  /^packages\/hulibot-webui-backend\/src\/helper\/PasskeyHelper\.ts$/,
  /^packages\/hulibot-webui-backend\/src\/assets\/sw_template\.js$/,
  /^packages\/hulibot-webui-backend\/src\/terminal\/terminal_manager\.ts$/,,
  /^packages\/hulibot-webui-backend\/index\.ts$/,
];
const isDisplayFile = rel => DISPLAY_FILES.some(re => re.test(rel));

function walk (dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIR.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (EXT.has(path.extname(entry.name))) out.push(full);
  }
  return out;
}

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordRe = s => new RegExp(`\\b${escapeRe(s)}\\b`, 'g');

// 功能性标识白名单：这些 token 只能保留，不允许消失
const GUARD = ['Hulibot.Framework', 'Hulibot.Shell', 'Hulibot-Mirror-Test', 'hulibot', 'HulibotWinBoot', 'HulibotConfig', 'HulibotCore', 'NAP CAT'.replace(' ', ''), 'HULIBOT_WEBUI_SECRET_KEY'];

const files = walk(ROOT).filter(f => !path.relative(ROOT, f).startsWith('tools'));

// 记录改动前每个文件包含哪些受保护 token
const baseline = new Map();
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  baseline.set(file, GUARD.filter(t => text.includes(t)));
}

const stats = [];
let changedFiles = 0;
let changedHits = 0;

for (const file of files) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const original = fs.readFileSync(file, 'utf8');
  let text = original;
  let hits = 0;

  // 1) 所有文件：日志前缀
  for (const brand of new Set([oldBrand, 'Hulibot'])) {
    if (!brand) continue;
    const needle = `[${brand}]`;
    const n = text.split(needle).length - 1;
    if (n > 0) {
      text = text.split(needle).join(`[${newBrand}]`);
      hits += n;
    }
  }
  // 1.5) 所有文件：WebUI 标题
  {
    const n = text.split('Hulibot WebUI').length - 1;
    if (n > 0) {
      text = text.split('Hulibot WebUI').join(`${newBrand} WebUI`);
      hits += n;
    }
  }

  // 2) 显示层文件：独立单词替换（含中文语境）
  if (isDisplayFile(rel)) {
    for (const brand of new Set([oldBrand, 'Hulibot'])) {
      if (!brand) continue;
      const re = wordRe(brand);
      const n = (text.match(re) || []).length;
      if (n > 0) {
        text = text.replace(re, newBrand);
        hits += n;
      }
    }
  }

  if (text !== original) {
    fs.writeFileSync(file, text);
    changedFiles++;
    changedHits += hits;
    stats.push(`${rel} (${hits})`);
  }
}

fs.writeFileSync(MARKER, JSON.stringify({ name: newBrand }, null, 2) + '\n');

console.log(`品牌已改为: ${newBrand}`);
console.log(`改动文件: ${changedFiles}，替换点: ${changedHits}`);
for (const s of stats) console.log('  - ' + s);

// 校验：改动前存在的功能性标识，改动后必须仍然存在
const problems = [];
for (const [file, tokens] of baseline) {
  if (!tokens.length) continue;
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const text = fs.readFileSync(file, 'utf8');
  for (const token of tokens) {
    if (!text.includes(token)) problems.push(`${rel}: 丢失 ${token}`);
  }
}
if (problems.length) {
  console.error('\n[警告] 以下功能性标识可能被误改，请检查:');
  for (const p of problems) console.error('  ! ' + p);
  process.exit(2);
}
console.log('\n功能性标识校验通过。');
