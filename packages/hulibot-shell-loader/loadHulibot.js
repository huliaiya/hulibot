const path = require('path');
const { pathToFileURL } = require('url');
const mainPath = process.env.HULIBOT_MAIN_PATH || path.join(__dirname, 'hulibot.mjs');
(async () => {
  await import(pathToFileURL(mainPath).href);
})();
