import CryptoJS from 'crypto-js';
import { EventSourcePolyfill } from 'event-source-polyfill';

import { LogLevel } from '@/const/enum';

import { requestServerWithFetch, serverRequest } from '@/utils/request';

export interface Log {
  level: LogLevel;
  message: string;
}

export default class WebUIManager {
  public static async checkWebUiLogined () {
    const { data } =
      await serverRequest.post<ServerResponse<boolean>>('/auth/check');
    return data.data;
  }

  public static async loginWithToken (token: string, totpCode?: string) {
    const sha256 = CryptoJS.SHA256(token + '.hulibot').toString();
    const { data } = await serverRequest.post<ServerResponse<AuthResponse>>(
      '/auth/login',
      { hash: sha256, totpCode }
    );
    return data.data;
  }

  public static async get2FAStatus () {
    const { data } = await serverRequest.get<ServerResponse<{ enable2FA: boolean; hasSecret: boolean; }>>(
      '/auth/2fa/status'
    );
    return data.data;
  }

  public static async generate2FASecret () {
    const { data } = await serverRequest.post<ServerResponse<{ secret: string; qrCodeUrl: string; }>>(
      '/auth/2fa/generate-secret'
    );
    return data.data;
  }

  public static async enable2FA (secret: string, totpCode: string) {
    const { data } = await serverRequest.post<ServerResponse<{ message: string; }>>(
      '/auth/2fa/enable',
      { secret, totpCode }
    );
    return data.data;
  }

  public static async disable2FA (totpCode: string) {
    const { data } = await serverRequest.post<ServerResponse<{ message: string; }>>(
      '/auth/2fa/disable',
      { totpCode }
    );
    return data.data;
  }

  public static async changePassword (oldToken: string, newToken: string) {
    const { data } = await serverRequest.post<ServerResponse<boolean>>(
      '/auth/update_token',
      { oldToken, newToken }
    );
    return data.data;
  }

  public static async proxy<T> (url = '') {
    const data = await serverRequest.get<ServerResponse<string>>(
      '/base/proxy?url=' + encodeURIComponent(url)
    );
    data.data.data = JSON.parse(data.data.data);
    return data.data as ServerResponse<T>;
  }

  public static async GetHulibotVersion () {
    const { data } =
      await serverRequest.get<ServerResponse<PackageInfo>>('/base/GetHulibotVersion');
    return data.data;
  }

  public static async getLatestTag () {
    const { data } =
      await serverRequest.get<ServerResponse<string>>('/base/getLatestTag');
    return data.data;
  }

  /**
   * 版本信息接口
   */
  static readonly VersionTypes = {
    RELEASE: 'release',
    PRERELEASE: 'prerelease',
    ACTION: 'action',
  } as const;

  /**
   * 获取所有可用的版本列表（支持分页、过滤和搜索）
   * 懒加载：根据 type 参数只获取对应类型的版本
   */
  public static async getAllReleases (options: {
    page?: number;
    pageSize?: number;
    type?: 'release' | 'action' | 'all';
    search?: string;
    mirror?: string;
  } = {}) {
    const { page = 1, pageSize = 20, type = 'release', search = '', mirror } = options;
    const { data } = await serverRequest.get<ServerResponse<{
      versions: Array<{
        tag: string;
        type: 'release' | 'prerelease' | 'action';
        artifactId?: number;
        artifactName?: string;
        createdAt?: string;
        expiresAt?: string;
        size?: number;
        workflowRunId?: number;
        headSha?: string;
      }>;
      pagination: {
        page: number;
        pageSize: number;
        total: number;
        totalPages: number;
      };
      mirror?: string;
    }>>('/base/getAllReleases', {
      params: { page, pageSize, type, search, mirror },
    });
    return data.data;
  }

  public static async getMirrors () {
    const { data } =
      await serverRequest.get<ServerResponse<{ mirrors: string[]; }>>('/base/getMirrors');
    return data.data;
  }

  public static async UpdateHulibot (mirror?: string) {
    const { data } = await serverRequest.post<ServerResponse<any>>(
      '/UpdateHulibot/update',
      { mirror },
      { timeout: 120000 } // 2分钟超时
    );
    return data;
  }

  /**
   * 更新到指定版本
   * @param targetVersion 目标版本 tag，如 "v4.9.9" 或 "action-123456"
   * @param force 是否强制更新（允许降级）
   * @param mirror 指定使用的镜像
   */
  public static async UpdateHulibotToVersion (targetVersion: string, force: boolean = false, mirror?: string) {
    const { data } = await serverRequest.post<ServerResponse<any>>(
      '/UpdateHulibot/update',
      { targetVersion, force, mirror },
      { timeout: 120000 } // 2分钟超时
    );
    return data;
  }

  public static async getDeployMode () {
    const { data } =
      await serverRequest.get<ServerResponse<{ mode: string; }>>('/base/DeployMode');
    return data.data;
  }

  /** 获取所有 Hulibot 实例（多机器人） */
  public static async getInstances () {
    const { data } = await serverRequest.post<ServerResponse<{
      instances: Array<{
        name: string;
        workdir: string;
        port: number;
        token: string;
        autoLoginAccount: string;
        running: boolean;
        current: boolean;
        isLogin: boolean;
        loginUin: string;
        nickname: string;
        autoStart?: boolean;
      }>;
      currentPort: number;
    }>>('/Instances/GetInstances', {});
    return data.data;
  }

  /** 新建实例并启动进程 */
  public static async createInstance (name: string, account?: string) {
    const { data } = await serverRequest.post<ServerResponse<{
      name: string;
      workdir: string;
      port: number;
      token: string;
      autoStart?: boolean;
      started?: boolean;
    }>>('/Instances/Create', { name, account }, { timeout: 60000 });
    return data.data;
  }

  /** 停止并移除实例（目录移到 /tmp 保留） */
  public static async removeInstance (name: string) {
    const { data } = await serverRequest.post<ServerResponse<{ message: string; }>>(
      '/Instances/Remove',
      { name },
      { timeout: 30000 }
    );
    return data.data;
  }

  /** 启动已停止的实例 */
  public static async startInstance (name: string) {
    const { data } = await serverRequest.post<ServerResponse<{
      running: boolean;
      port: number;
      pid?: number;
      alreadyRunning?: boolean;
    }>>(
      '/Instances/Start',
      { name },
      { timeout: 90000 }
    );
    return data.data;
  }

  /** 停止实例进程，保留目录与配置 */
  public static async stopInstance (name: string) {
    const { data } = await serverRequest.post<ServerResponse<{ stopped: boolean; port?: number; }>>(
      '/Instances/Stop',
      { name },
      { timeout: 60000 }
    );
    return data.data;
  }

  /** 设置实例是否随面板自动启动 */
  public static async setInstanceAutoStart (name: string, autoStart: boolean) {
    const { data } = await serverRequest.post<ServerResponse<{ autoStart: boolean; }>>(
      '/Instances/SetAutoStart',
      { name, autoStart }
    );
    return data.data;
  }

  /** 读取更新授权状态（token 已脱敏） */
  public static async getUpdateAuth () {
    const { data } = await serverRequest.get<ServerResponse<{
      authorized: boolean;
      tokenMasked: string;
      authorizedAt: string;
      repo: string;
    }>>('/UpdateHulibot/auth');
    return data.data;
  }

  /** 保存设备授权码（后端会先校验权限） */
  public static async setUpdateAuth (token: string) {
    const { data } = await serverRequest.post<ServerResponse<{
      authorized: boolean;
      repo: string;
      private?: boolean;
    }>>('/UpdateHulibot/auth', { token }, { timeout: 30000 });
    return data.data;
  }

  /** 清除授权 */
  public static async clearUpdateAuth () {
    const { data } = await serverRequest.delete<ServerResponse<{ authorized: boolean; }>>('/UpdateHulibot/auth');
    return data.data;
  }

  public static async requestDockerUpdate (mode: 'pull' | 'no-pull' = 'pull') {
    const { data } = await serverRequest.post<ServerResponse<{
      mode: 'pull' | 'no-pull';
      requestedAt: string;
    }>>('/UpdateHulibot/request', { mode });
    return data.data;
  }

  public static async getDockerUpdateStatus () {
    const { data } = await serverRequest.get<ServerResponse<{
      state: 'idle' | 'running' | 'success' | 'failed';
      message?: string;
      mode?: 'pull' | 'no-pull';
      updatedAt?: string;
    }>>('/UpdateHulibot/status');
    return data.data;
  }

  public static async getQQVersion () {
    const { data } =
      await serverRequest.get<ServerResponse<string>>('/base/QQVersion');
    return data.data;
  }

  public static async getThemeConfig () {
    const { data } =
      await serverRequest.get<ServerResponse<ThemeConfig>>('/base/Theme');
    return data.data;
  }

  public static async setThemeConfig (theme: ThemeConfig) {
    const { data } = await serverRequest.post<ServerResponse<boolean>>(
      '/base/SetTheme',
      { theme }
    );
    return data.data;
  }

  public static async restart () {
    const { data } = await serverRequest.post<ServerResponse<any>>('/Process/Restart');
    return data.data;
  }

  public static async restartApp () {
    const { data } = await serverRequest.post<ServerResponse<any>>('/Process/RestartApp');
    return data.data;
  }

  public static async getLogList () {
    const { data } =
      await serverRequest.get<ServerResponse<string[]>>('/Log/GetLogList');
    return data.data;
  }

  public static async getLogContent (logName: string) {
    const { data } = await serverRequest.get<ServerResponse<string>>(
      `/Log/GetLog?id=${logName}`
    );
    return data.data;
  }

  public static async getErrorLogInfo () {
    const { data } = await serverRequest.get<ServerResponse<{
      files: Array<{ name: string; size: number; mtimeMs: number; }>;
      totalSize: number;
    }>>('/Log/GetErrorLogInfo');
    return data.data;
  }

  public static async exportErrorLogs () {
    const response = await requestServerWithFetch('/Log/ExportErrorLog', {
      method: 'GET',
    });
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || contentType.includes('application/json')) {
      const body = await response.text();
      let message = body;
      try {
        const parsed = JSON.parse(body) as { message?: string; };
        message = parsed.message || body;
      } catch {
        // 非 JSON 响应直接使用原文
      }
      throw new Error(message || `导出失败 (${response.status})`);
    }
    return await response.blob();
  }

  public static async clearErrorLogs () {
    const { data } = await serverRequest.post<ServerResponse<{ deleted: number; }>>(
      '/Log/ClearErrorLog'
    );
    return data.data;
  }

  public static getRealTimeLogs (writer: (data: Log[]) => void) {
    const token = localStorage.getItem('token');
    if (!token) {
      throw new Error('未登录');
    }
    const _token = JSON.parse(token);
    const eventSource = new EventSourcePolyfill('/api/Log/GetLogRealTime', {
      headers: {
        Authorization: `Bearer ${_token}`,
        Accept: 'text/event-stream',
      },
      withCredentials: true,
    });

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        data.message = data.message.replace(/\n/g, '\r\n');
        writer([data]);
      } catch (error) {
        console.error(error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE连接出错:', error);
      eventSource.close();
    };

    return eventSource;
  }

  public static getSystemStatus (writer: (data: SystemStatus) => void) {
    const token = localStorage.getItem('token');
    if (!token) {
      throw new Error('未登录');
    }
    const _token = JSON.parse(token);
    const eventSource = new EventSourcePolyfill(
      '/api/base/GetSysStatusRealTime',
      {
        headers: {
          Authorization: `Bearer ${_token}`,
          Accept: 'text/event-stream',
        },
        withCredentials: true,
      }
    );

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as SystemStatus;
        writer(data);
      } catch (error) {
        console.error(error);
      }
    };

    eventSource.onerror = (error) => {
      console.error('SSE连接出错:', error);
      eventSource.close();
    };

    return eventSource;
  }

  // 获取WebUI基础配置
  public static async getWebUIConfig () {
    const { data } = await serverRequest.get<ServerResponse<WebUIConfig>>(
      '/WebUIConfig/GetConfig'
    );
    return data.data;
  }

  // 更新WebUI基础配置
  public static async updateWebUIConfig (config: Partial<WebUIConfig>) {
    const { data } = await serverRequest.post<ServerResponse<boolean>>(
      '/WebUIConfig/UpdateConfig',
      config
    );
    return data.data;
  }

  // 获取是否禁用WebUI
  public static async getDisableWebUI () {
    const { data } = await serverRequest.get<ServerResponse<boolean>>(
      '/WebUIConfig/GetDisableWebUI'
    );
    return data.data;
  }

  // 更新是否禁用WebUI
  public static async updateDisableWebUI (disable: boolean) {
    const { data } = await serverRequest.post<ServerResponse<boolean>>(
      '/WebUIConfig/UpdateDisableWebUI',
      { disable }
    );
    return data.data;
  }

  // 获取当前客户端IP
  public static async getClientIP () {
    const { data } = await serverRequest.get<ServerResponse<{ ip: string; }>>(
      '/WebUIConfig/GetClientIP'
    );
    return data.data;
  }

  // 获取SSL证书状态
  public static async getSSLStatus () {
    const { data } = await serverRequest.get<ServerResponse<{
      enabled: boolean;
      certExists: boolean;
      keyExists: boolean;
      certContent: string;
      keyContent: string;
    }>>('/WebUIConfig/GetSSLStatus');
    return data.data;
  }

  // 保存SSL证书
  public static async saveSSLCert (cert: string, key: string) {
    const { data } = await serverRequest.post<ServerResponse<{ message: string; }>>(
      '/WebUIConfig/UploadSSLCert',
      { cert, key }
    );
    return data.data;
  }

  // 删除SSL证书
  public static async deleteSSLCert () {
    const { data } = await serverRequest.post<ServerResponse<{ message: string; }>>(
      '/WebUIConfig/DeleteSSLCert'
    );
    return data.data;
  }

  // Passkey相关方法
  public static async generatePasskeyRegistrationOptions () {
    const { data } = await serverRequest.post<ServerResponse<any>>(
      '/auth/passkey/generate-registration-options'
    );
    return data.data;
  }

  public static async verifyPasskeyRegistration (response: any) {
    const { data } = await serverRequest.post<ServerResponse<any>>(
      '/auth/passkey/verify-registration',
      { response }
    );
    return data.data;
  }

  public static async generatePasskeyAuthenticationOptions () {
    const { data } = await serverRequest.post<ServerResponse<any>>(
      '/auth/passkey/generate-authentication-options'
    );
    return data.data;
  }

  public static async verifyPasskeyAuthentication (response: any) {
    const { data } = await serverRequest.post<ServerResponse<any>>(
      '/auth/passkey/verify-authentication',
      { response }
    );
    return data.data;
  }
}
