// const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

async function initializeHulibot (session, loginService, registerCallback) {
  // const logFile = path.join(currentPath, 'hulibot.log');

  console.log('[hulibot] [Info] 开始初始化Hulibot');

  // fs.writeFileSync(logFile, '', { flag: 'w' });

  // fs.writeFileSync(logFile, '[hulibot] [Info] Hulibot 初始化成功\n', { flag: 'a' });

  try {
    const currentPath = path.dirname(__filename);
    const { NCoreInitFramework } = await import(pathToFileURL(path.join(currentPath, './hulibot.mjs')).href);
    await NCoreInitFramework(session, loginService, (callback) => { registerCallback(callback); });
  } catch (error) {
    console.log('[hulibot] [Error] 初始化Hulibot', error);
    // fs.writeFileSync(logFile, `[hulibot] [Error] 初始化Hulibot失败: ${error.message}\n`, { flag: 'a' });
  }
}

module.exports = {
  initializeHulibot,
};
