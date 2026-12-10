import { webUiPathWrapper, getInitialWebUiToken } from '@/hulibot-webui-backend/index';
import { Type, Static } from '@sinclair/typebox';
import { TypeCompiler } from '@sinclair/typebox/compiler';
import { Value } from '@sinclair/typebox/value';
import fs, { constants } from 'node:fs/promises';

import { resolve } from 'node:path';

import { DEFAULT_VIRTUAL_HARDWARE, setVirtualHardwareConfig } from '@/hulibot-common/src/virtual-hardware';
import { deepMerge } from '../utils/object';
import { themeType, LEGACY_PINK_PRIMARY, LEGACY_BLUE_PRIMARY, blueThemeOverrides } from '../types/theme';
import { getRandomToken } from '../utils/url';

const MAX_ERROR_LOG_EXPORT_BYTES = 20 * 1024 * 1024;

// 限制尝试端口的次数，避免死循环
// 定义配置的类型
const WebUiConfigSchema = Type.Object({
  host: Type.String({ default: '::' }),
  port: Type.Number({ default: 1314 }),
  token: Type.String({ default: getRandomToken(32) }),
  loginRate: Type.Number({ default: 10 }),
  autoLoginAccount: Type.String({ default: '' }),
  theme: themeType,
  // 是否关闭WebUI
  disableWebUI: Type.Boolean({ default: false }),
  // 网络访问控制模式: 'none' | 'whitelist' | 'blacklist'
  accessControlMode: Type.Union([
    Type.Literal('none'),
    Type.Literal('whitelist'),
    Type.Literal('blacklist'),
  ], { default: 'none' }),
  // IP白名单列表
  ipWhitelist: Type.Array(Type.String(), { default: [] }),
  // IP黑名单列表
  ipBlacklist: Type.Array(Type.String(), { default: [] }),
  // 是否启用 X-Forwarded-For 获取真实IP
  enableXForwardedFor: Type.Boolean({ default: false }),
  virtualHardware: Type.Object({
    enabled: Type.Boolean({ default: DEFAULT_VIRTUAL_HARDWARE.enabled }),
    cpuModel: Type.String({ default: DEFAULT_VIRTUAL_HARDWARE.cpuModel }),
    cpuCores: Type.Number({ default: DEFAULT_VIRTUAL_HARDWARE.cpuCores }),
    cpuSpeedGHz: Type.Number({ default: DEFAULT_VIRTUAL_HARDWARE.cpuSpeedGHz }),
    cpuUsagePercent: Type.Number({ default: DEFAULT_VIRTUAL_HARDWARE.cpuUsagePercent }),
    memoryTotalMB: Type.Number({ default: DEFAULT_VIRTUAL_HARDWARE.memoryTotalMB }),
    memoryUsagePercent: Type.Number({ default: DEFAULT_VIRTUAL_HARDWARE.memoryUsagePercent }),
    arch: Type.String({ default: DEFAULT_VIRTUAL_HARDWARE.arch }),
  }, { default: DEFAULT_VIRTUAL_HARDWARE }),
  // 是否启用双因素认证（2FA）
  enable2FA: Type.Boolean({ default: false }),
  // TOTP 密钥
  totpSecret: Type.String({ default: '' }),
});

export type WebUiConfigType = Static<typeof WebUiConfigSchema>;

// 读取当前目录下名为 webui.json 的配置文件，如果不存在则创建初始化配置文件
export class WebUiConfigWrapper {
  WebUiConfigData: WebUiConfigType | undefined = undefined;

  // 旧版本默认主题是粉色，后来改成过深蓝，当前统一为浅蓝。存量 webui.json 里保存的是
  // 旧默认值时，仅靠修改默认值不会生效，这里在读取/更新配置时一次性迁移到浅蓝色。
  private migrateLegacyTheme (config: Partial<WebUiConfigType>): Partial<WebUiConfigType> {
    const theme = config.theme;
    if (!theme) {
      return config;
    }
    const light = theme.light as Record<string, string>;
    const dark = theme.dark as Record<string, string>;
    const legacyPrimaries: Array<string | undefined> = [LEGACY_PINK_PRIMARY, LEGACY_BLUE_PRIMARY];
    const isLegacy =
      legacyPrimaries.includes(light['--heroui-primary']) ||
      legacyPrimaries.includes(dark['--heroui-primary']);
    if (!isLegacy) {
      return config;
    }
    return {
      ...config,
      theme: {
        ...theme,
        light: { ...light, ...blueThemeOverrides.light },
        dark: { ...dark, ...blueThemeOverrides.dark },
      },
    };
  }

  private validateAndApplyDefaults (config: Partial<WebUiConfigType>): WebUiConfigType {
    let data = config;
    data = Value.Parse(WebUiConfigSchema, data) as Partial<WebUiConfigType>;
    data = this.migrateLegacyTheme(data);
    const validate = TypeCompiler.Compile(WebUiConfigSchema);
    if (!validate.Check(data)) {
      // Return original if validation failed, or throw
    }
    return data as WebUiConfigType;
  }

  private async ensureConfigFileExists (configPath: string): Promise<void> {
    const configExists = await fs
      .access(configPath, constants.F_OK)
      .then(() => true)
      .catch(() => false);
    if (!configExists) {
      await fs.writeFile(configPath, JSON.stringify(this.validateAndApplyDefaults({}), null, 4));
    }
  }

  private async readAndValidateConfig (configPath: string): Promise<WebUiConfigType> {
    const fileContent = await fs.readFile(configPath, 'utf-8');
    return this.validateAndApplyDefaults(JSON.parse(fileContent));
  }

  private async writeConfig (configPath: string, config: WebUiConfigType): Promise<void> {
    const hasWritePermission = await fs
      .access(configPath, constants.W_OK)
      .then(() => true)
      .catch(() => false);
    if (hasWritePermission) {
      await fs.writeFile(configPath, JSON.stringify(config, null, 4));
    } else {
      console.warn(`文件: ${configPath} 没有写入权限, 配置的更改部分可能会在重启后还原.`);
    }
  }

  async GetWebUIConfig (): Promise<WebUiConfigType> {
    if (this.WebUiConfigData) {
      return this.WebUiConfigData;
    }

    try {
      const configPath = resolve(webUiPathWrapper.configPath, './webui.json');
      await this.ensureConfigFileExists(configPath);
      const parsedConfig = await this.readAndValidateConfig(configPath);
      // 使用内存中缓存的token进行覆盖，确保强兼容性
      this.WebUiConfigData = {
        ...parsedConfig,
        // 首次读取内存中是没有token的，需要进行一层兜底
        token: getInitialWebUiToken() || parsedConfig.token,
      };
      setVirtualHardwareConfig(this.WebUiConfigData.virtualHardware);
      return this.WebUiConfigData;
    } catch (e) {
      console.log('读取配置文件失败', e);
      const defaultConfig = this.validateAndApplyDefaults({});
      this.WebUiConfigData = {
        ...defaultConfig,
        token: getInitialWebUiToken() || defaultConfig.token,
      };
      setVirtualHardwareConfig(this.WebUiConfigData.virtualHardware);
      return this.WebUiConfigData;
    }
  }

  async UpdateWebUIConfig (newConfig: Partial<WebUiConfigType>): Promise<void> {
    const configPath = resolve(webUiPathWrapper.configPath, './webui.json');
    // 使用原始配置进行合并，避免内存token覆盖影响配置更新
    const currentConfig = await this.GetRawWebUIConfig();
    const mergedConfig = deepMerge({ ...currentConfig }, newConfig);
    const updatedConfig = this.validateAndApplyDefaults(mergedConfig);
    await this.writeConfig(configPath, updatedConfig);
    this.WebUiConfigData = updatedConfig;
    setVirtualHardwareConfig(updatedConfig.virtualHardware);
  }

  /**
     * 获取配置文件中实际存储的配置（不被内存token覆盖）
     * 主要用于配置更新和特殊场景
     */
  async GetRawWebUIConfig (): Promise<WebUiConfigType> {
    if (this.WebUiConfigData) {
      return this.WebUiConfigData;
    }
    try {
      const configPath = resolve(webUiPathWrapper.configPath, './webui.json');
      await this.ensureConfigFileExists(configPath);
      const parsedConfig = await this.readAndValidateConfig(configPath);
      this.WebUiConfigData = parsedConfig;
      return this.WebUiConfigData;
    } catch (e) {
      console.log('读取配置文件失败', e);
      return this.validateAndApplyDefaults({});
    }
  }

  async UpdateToken (oldToken: string, newToken: string): Promise<void> {
    // 使用内存中缓存的token进行验证，确保强兼容性
    const cachedToken = getInitialWebUiToken();
    const tokenToCheck = cachedToken || (await this.GetWebUIConfig()).token;

    if (tokenToCheck !== oldToken) {
      throw new Error('旧 token 不匹配');
    }
    await this.UpdateWebUIConfig({ token: newToken });
  }

  // 获取日志文件夹路径
  async GetLogsPath (): Promise<string> {
    return resolve(webUiPathWrapper.logsPath);
  }

  // 获取日志列表
  async GetLogsList (): Promise<string[]> {
    const logsPath = resolve(webUiPathWrapper.logsPath);
    const logsExist = await fs
      .access(logsPath, constants.F_OK)
      .then(() => true)
      .catch(() => false);
    if (logsExist) {
      return (await fs.readdir(logsPath))
        .filter((file) => file.endsWith('.log'))
        .map((file) => file.replace('.log', ''));
    }
    return [];
  }

  // 获取指定日志文件内容
  async GetLogContent (filename: string): Promise<string> {
    const logPath = resolve(webUiPathWrapper.logsPath, `${filename}.log`);
    const logExists = await fs
      .access(logPath, constants.R_OK)
      .then(() => true)
      .catch(() => false);
    if (logExists) {
      return await fs.readFile(logPath, 'utf-8');
    }
    return '';
  }

  private isErrorLogFile (filename: string): boolean {
    return /^error-\d{4}-\d{2}-\d{2}\.log$/.test(filename);
  }

  private async getErrorLogFiles (): Promise<string[]> {
    const logsPath = resolve(webUiPathWrapper.logsPath);
    const logsExist = await fs
      .access(logsPath, constants.F_OK)
      .then(() => true)
      .catch(() => false);
    if (!logsExist) {
      return [];
    }
    return (await fs.readdir(logsPath))
      .filter((file) => this.isErrorLogFile(file))
      .sort();
  }

  // 获取错误日志文件列表和总大小
  async GetErrorLogInfo (): Promise<{
    files: Array<{ name: string; size: number; mtimeMs: number; }>;
    totalSize: number;
  }> {
    const logsPath = resolve(webUiPathWrapper.logsPath);
    const fileNames = await this.getErrorLogFiles();
    const files: Array<{ name: string; size: number; mtimeMs: number; }> = [];
    for (const name of fileNames) {
      try {
        const stats = await fs.stat(resolve(logsPath, name));
        files.push({ name, size: stats.size, mtimeMs: stats.mtimeMs });
      } catch {
        // 文件可能在读取列表后被清理，跳过即可
      }
    }
    return {
      files,
      totalSize: files.reduce((sum, file) => sum + file.size, 0),
    };
  }

  // 导出全部错误日志
  async ExportErrorLogs (): Promise<string> {
    const logsPath = resolve(webUiPathWrapper.logsPath);
    const fileNames = await this.getErrorLogFiles();
    if (fileNames.length === 0) {
      return '# 暂无错误日志\n';
    }
    const sections: string[] = [
      `# hulibot 错误日志导出时间：${new Date().toISOString()}`,
      `# 文件数量：${fileNames.length}`,
      '',
    ];
    let totalBytes = 0;
    let truncated = false;
    for (const name of fileNames) {
      const filePath = resolve(logsPath, name);
      let size = 0;
      try {
        size = (await fs.stat(filePath)).size;
      } catch {
        continue;
      }
      if (totalBytes + size > MAX_ERROR_LOG_EXPORT_BYTES) {
        truncated = true;
        break;
      }
      const content = await fs.readFile(filePath, 'utf-8');
      totalBytes += Buffer.byteLength(content, 'utf-8');
      sections.push(`# ===== ${name} =====`, content.replace(/\s*$/, ''), '');
    }
    if (truncated) {
      sections.push(`# 导出内容超过 ${MAX_ERROR_LOG_EXPORT_BYTES} 字节，已截断，请清理旧错误日志后重试`);
    }
    return sections.join('\n');
  }

  // 清空错误日志
  async ClearErrorLogs (): Promise<number> {
    const logsPath = resolve(webUiPathWrapper.logsPath);
    const fileNames = await this.getErrorLogFiles();
    let deleted = 0;
    for (const name of fileNames) {
      try {
        await fs.unlink(resolve(logsPath, name));
        deleted++;
      } catch {
        // 单个文件删除失败时继续处理其它文件
      }
    }
    return deleted;
  }

  // 获取字体文件夹内的字体列表
  async GetFontList (): Promise<string[]> {
    const fontsPath = resolve(webUiPathWrapper.configPath, './fonts');
    const fontsExist = await fs
      .access(fontsPath, constants.F_OK)
      .then(() => true)
      .catch(() => false);
    if (fontsExist) {
      return (await fs.readdir(fontsPath)).filter((file) => file.endsWith('.ttf'));
    }
    return [];
  }

  // 判断字体是否存在（支持多种格式）
  async CheckWebUIFontExist (): Promise<boolean> {
    const fontPath = await this.GetWebUIFontPath();
    if (!fontPath) return false;
    return await fs
      .access(fontPath, constants.F_OK)
      .then(() => true)
      .catch(() => false);
  }

  // 获取webui字体文件路径（支持多种格式）
  async GetWebUIFontPath (): Promise<string | null> {
    const fontsPath = resolve(webUiPathWrapper.configPath, './fonts');
    const extensions = ['.woff', '.woff2', '.ttf', '.otf'];
    for (const ext of extensions) {
      const fontPath = resolve(fontsPath, `webui${ext}`);
      const exists = await fs
        .access(fontPath, constants.F_OK)
        .then(() => true)
        .catch(() => false);
      if (exists) {
        return fontPath;
      }
    }
    return null;
  }

  // 同步版本，用于 multer 配置
  GetWebUIFontPathSync (): string {
    return resolve(webUiPathWrapper.configPath, './fonts/webui.woff');
  }

  getAutoLoginAccount (): string | undefined {
    return this.WebUiConfigData?.autoLoginAccount;
  }

  // 获取自动登录账号
  async GetAutoLoginAccount (): Promise<string> {
    return (await this.GetWebUIConfig()).autoLoginAccount;
  }

  // 更新自动登录账号
  async UpdateAutoLoginAccount (uin: string): Promise<void> {
    await this.UpdateWebUIConfig({ autoLoginAccount: uin });
  }

  // 获取主题内容
  async GetTheme (): Promise<WebUiConfigType['theme']> {
    const config = await this.GetWebUIConfig();

    return config.theme;
  }

  // 更新主题内容
  async UpdateTheme (theme: WebUiConfigType['theme']): Promise<void> {
    await this.UpdateWebUIConfig({ theme });
  }

  // 获取是否禁用WebUI
  async GetDisableWebUI (): Promise<boolean> {
    const config = await this.GetWebUIConfig();
    return config.disableWebUI;
  }

  // 更新是否禁用WebUI
  async UpdateDisableWebUI (disable: boolean): Promise<void> {
    await this.UpdateWebUIConfig({ disableWebUI: disable });
  }

  // 获取访问控制模式
  async GetAccessControlMode (): Promise<'none' | 'whitelist' | 'blacklist'> {
    const config = await this.GetWebUIConfig();
    return config.accessControlMode;
  }

  // 更新访问控制模式
  async UpdateAccessControlMode (mode: 'none' | 'whitelist' | 'blacklist'): Promise<void> {
    await this.UpdateWebUIConfig({ accessControlMode: mode });
  }

  // 获取IP白名单
  async GetIpWhitelist (): Promise<string[]> {
    const config = await this.GetWebUIConfig();
    return config.ipWhitelist;
  }

  // 更新IP白名单
  async UpdateIpWhitelist (whitelist: string[]): Promise<void> {
    await this.UpdateWebUIConfig({ ipWhitelist: whitelist });
  }

  // 获取IP黑名单
  async GetIpBlacklist (): Promise<string[]> {
    const config = await this.GetWebUIConfig();
    return config.ipBlacklist;
  }

  // 更新IP黑名单
  async UpdateIpBlacklist (blacklist: string[]): Promise<void> {
    await this.UpdateWebUIConfig({ ipBlacklist: blacklist });
  }

  // 获取是否启用 X-Forwarded-For
  async GetEnableXForwardedFor (): Promise<boolean> {
    const config = await this.GetWebUIConfig();
    return config.enableXForwardedFor || false;
  }

  // 更新是否启用 X-Forwarded-For
  async UpdateEnableXForwardedFor (enable: boolean): Promise<void> {
    await this.UpdateWebUIConfig({ enableXForwardedFor: enable });
  }
}
