const path = require('path');
const { pathToFileURL } = require('url');

// 公共目录变量
const BASE_DIR = __dirname;
const WRAPPER_NODE_PATH = path.join(BASE_DIR, 'wrapper.node');
const PACKAGE_JSON_PATH = path.join(BASE_DIR, 'package.json');
const CONFIG_JSON_PATH = path.join(BASE_DIR, 'config.json');
const HULIBOT_MJS_PATH = path.join(BASE_DIR, 'hulibot', 'hulibot.mjs');
process.env.HULIBOT_WRAPPER_PATH = WRAPPER_NODE_PATH;
process.env.HULIBOT_QQ_PACKAGE_INFO_PATH = PACKAGE_JSON_PATH;
process.env.HULIBOT_QQ_VERSION_CONFIG_PATH = CONFIG_JSON_PATH;
process.env.HULIBOT_DISABLE_PIPE = '1';
import(pathToFileURL(HULIBOT_MJS_PATH).href);
