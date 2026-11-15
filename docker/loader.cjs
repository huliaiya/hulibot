// hulibot 启动器
// QQ 的 package.json 里 "main" 会被改成指向本文件，
// 由它把真正的 hulibot 主程序（ESM）加载起来。
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const mainPath = process.env.HULIBOT_MAIN_PATH || path.join(__dirname, 'hulibot.mjs');

import(pathToFileURL(mainPath).href).catch((err) => {
  console.error('[hulibot] 启动失败:', err);
  process.exit(1);
});
