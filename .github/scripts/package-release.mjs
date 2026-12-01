/**
 * package-release.mjs
 *
 * 把正式发布所需的产物整理到输出目录：
 *   - Hulibot.Shell.zip          Shell 预编译产物（含 loader.cjs 与生产依赖）
 *   - Hulibot.Framework.zip      Framework 预编译产物（含生产依赖）
 *   - hulibot-plugin-builtin.zip 内置插件
 *   - install.sh                 已固定到当前 tag 的安装脚本
 *   - hulibot.sh                 管理 CLI
 *
 * 用法:
 *   node .github/scripts/package-release.mjs --tag v1.0.0 [--out ./release-assets]
 *
 * 依赖: 需要工程已执行 `pnpm build:webui && pnpm build:shell && pnpm build:framework && pnpm build:plugin-builtin`
 */

import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

function parseArgs () {
  const args = process.argv.slice(2);
  const result = {};
  for (let i = 0; i < args.length; i += 2) {
    result[args[i].replace(/^--/, '')] = args[i + 1];
  }
  return result;
}

const { tag, out } = parseArgs();
if (!tag) {
  console.error('Usage: node package-release.mjs --tag <vX.Y.Z> [--out <dir>]');
  process.exit(1);
}

const root = process.cwd();
const outDir = resolve(out || './release-assets');
const staging = mkdtempSync(join(tmpdir(), 'hulibot-release-'));
const version = tag.replace(/^v/, '');

function run (cmd, cwd) {
  execSync(cmd, { cwd, stdio: 'inherit', shell: '/bin/bash' });
}

function installProdDeps (dir) {
  console.log(`→ [${dir}] 安装生产依赖`);
  run('npm pkg delete devDependencies && npm install --omit=dev --no-audit --no-fund', dir);
  if (existsSync(join(dir, 'package-lock.json'))) {
    rmSync(join(dir, 'package-lock.json'));
  }
}

function zipDir (srcDir, zipName) {
  const zipPath = join(outDir, zipName);
  if (existsSync(zipPath)) rmSync(zipPath);
  console.log(`→ 打包 ${zipName}`);
  run(`zip -qr -X "${zipPath}" .`, srcDir);
  writeSha512(zipPath);
}

// 为产物生成 .sha512 旁文件（sha512sum 兼容格式：`<hash>  <name>`），
// 供 install.sh 下载后做完整性校验，避免发行包在传输中被篡改。
function writeSha512 (filePath) {
  const hash = createHash('sha512').update(readFileSync(filePath)).digest('hex');
  const sidecar = `${filePath}.sha512`;
  writeFileSync(sidecar, `${hash}  ${basename(filePath)}\n`);
  console.log(`→ 生成校验和 ${basename(sidecar)}`);
}

function stageCopy (src, dest) {
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
}

function main () {
  mkdirSync(outDir, { recursive: true });
  mkdirSync(staging, { recursive: true });
  const shellDist = join(root, 'packages/hulibot-shell/dist');
  const frameworkDist = join(root, 'packages/hulibot-framework/dist');
  const pluginDist = join(root, 'packages/hulibot-plugin-builtin/dist');
  const pluginRoot = join(root, 'packages/hulibot-plugin-builtin');

  // ---- Shell ----
  if (!existsSync(join(shellDist, 'hulibot.mjs'))) {
    throw new Error(`缺少 Shell 产物: ${shellDist}/hulibot.mjs`);
  }
  const shellStage = join(staging, 'shell');
  stageCopy(shellDist, shellStage);
  cpSync(join(root, 'docker/loader.cjs'), join(shellStage, 'loader.cjs'));
  installProdDeps(shellStage);
  zipDir(shellStage, 'Hulibot.Shell.zip');

  // ---- Framework ----
  if (!existsSync(join(frameworkDist, 'hulibot.mjs'))) {
    throw new Error(`缺少 Framework 产物: ${frameworkDist}/hulibot.mjs`);
  }
  const frameworkStage = join(staging, 'framework');
  stageCopy(frameworkDist, frameworkStage);
  installProdDeps(frameworkStage);
  zipDir(frameworkStage, 'Hulibot.Framework.zip');

  // ---- 内置插件 ----
  if (!existsSync(join(pluginDist, 'index.mjs'))) {
    throw new Error(`缺少内置插件产物: ${pluginDist}/index.mjs`);
  }
  const pluginStage = join(staging, 'plugin');
  if (existsSync(pluginStage)) rmSync(pluginStage, { recursive: true, force: true });
  mkdirSync(pluginStage, { recursive: true });
  cpSync(join(pluginDist, 'index.mjs'), join(pluginStage, 'index.mjs'));
  cpSync(join(pluginRoot, 'package.json'), join(pluginStage, 'package.json'));
  if (existsSync(join(pluginRoot, 'webui'))) {
    cpSync(join(pluginRoot, 'webui'), join(pluginStage, 'webui'), { recursive: true });
  }
  zipDir(pluginStage, 'hulibot-plugin-builtin.zip');

  // ---- install.sh（固定 tag） ----
  const installSrc = join(root, 'install.sh');
  let install = readFileSync(installSrc, 'utf-8');
  const pinned = install.replace(
    /HULIBOT_TAG="\$\{HULIBOT_TAG:-latest\}"/,
    `HULIBOT_TAG="\${HULIBOT_TAG:-${tag}}"`
  );
  if (pinned === install) {
    console.warn('⚠ install.sh 未找到 HULIBOT_TAG 默认值，安装脚本将使用 latest');
  }
  const installOut = join(outDir, 'install.sh');
  writeFileSync(installOut, pinned);
  chmodSync(installOut, 0o755);

  // ---- 管理 CLI ----
  const cliOut = join(outDir, 'hulibot.sh');
  cpSync(join(root, 'scripts/hulibot.sh'), cliOut);
  chmodSync(cliOut, 0o755);

  console.log(`\n✓ 产物已输出到 ${outDir}`);
  console.log(`  版本: ${version} (${tag})`);
  rmSync(staging, { recursive: true, force: true });
}

try {
  main();
} catch (error) {
  console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
