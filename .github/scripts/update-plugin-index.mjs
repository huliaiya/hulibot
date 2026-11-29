/**
 * update-plugin-index.mjs
 *
 * 更新插件商店索引（plugins.v4.json）中的单个插件条目。
 * 已存在同 id 的插件则覆盖对应字段，否则追加。
 *
 * 用法:
 *   node .github/scripts/update-plugin-index.mjs \
 *     --file ./plugins.v4.json \
 *     --id hulibot-plugin-builtin \
 *     --name 内置插件 \
 *     --version 1.0.0 \
 *     --description "hulibot 内置插件" \
 *     --author hulibot \
 *     --download-url https://github.com/huliaiya/hulibot/releases/download/plugin-xxx/xxx.zip \
 *     [--tags 官方,内置] [--min-version 0.0.1] [--homepage https://...]
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

function parseArgs () {
  const args = process.argv.slice(2);
  const result = {};
  for (let i = 0; i < args.length; i += 2) {
    result[args[i].replace(/^--/, '')] = args[i + 1];
  }
  return result;
}

const opts = parseArgs();
const required = ['file', 'id', 'name', 'version', 'description', 'author', 'download-url'];
for (const key of required) {
  if (!opts[key]) {
    console.error(`缺少参数: --${key}`);
    console.error('Usage: node update-plugin-index.mjs --file <path> --id <id> --name <name> --version <version> --description <desc> --author <author> --download-url <url> [--tags a,b] [--min-version v] [--homepage url]');
    process.exit(1);
  }
}

const file = opts.file;
const index = existsSync(file)
  ? JSON.parse(readFileSync(file, 'utf-8'))
  : { version: '1', updateTime: new Date().toISOString(), plugins: [] };

if (!Array.isArray(index.plugins)) index.plugins = [];

const entry = {
  id: opts.id,
  name: opts.name,
  version: opts.version,
  description: opts.description,
  author: opts.author,
  downloadUrl: opts['download-url'],
};

if (opts.tags) {
  entry.tags = opts.tags.split(',').map(t => t.trim()).filter(Boolean);
}
if (opts['min-version']) entry.minVersion = opts['min-version'];
if (opts.homepage) entry.homepage = opts.homepage;

const position = index.plugins.findIndex(p => p.id === opts.id);
if (position >= 0) {
  index.plugins[position] = { ...index.plugins[position], ...entry };
  console.log(`更新已有插件: ${opts.id} -> ${opts.version}`);
} else {
  index.plugins.push(entry);
  console.log(`新增插件: ${opts.id} -> ${opts.version}`);
}

index.version = index.version || '1';
index.updateTime = new Date().toISOString();

writeFileSync(file, `${JSON.stringify(index, null, 2)}\n`, 'utf-8');
console.log(`已写入 ${file}（共 ${index.plugins.length} 个插件）`);
