import os from 'node:os';
import path from 'node:path';

// 缓解Win7设备兼容性问题
let osName: string;

try {
  osName = os.hostname();
} catch {
  osName = 'hulibot'; // + crypto.randomUUID().substring(0, 4);
}

const homeDir = os.homedir();

export const systemPlatform = os.platform();
export const cpuArch = os.arch();
export const systemVersion = os.release();
export const hostname = osName;

// 扫码登录时展示给用户的设备名。所有平台统一显示“生死符”，
// 额外实例通过 HULIBOT_DEVICE_NAME 注入“生死符N”，避免登录设备列表重名。
export const deviceName = (process.env['HULIBOT_DEVICE_NAME'] || '').trim() || '生死符';
export const downloadsPath = path.join(homeDir, 'Downloads');
export const systemName = os.type();
