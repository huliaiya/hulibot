import { AxiosRequestConfig } from 'axios';
import { serverRequest } from '@/utils/request';

import { SelfInfo } from '@/types/user';

export default class QQManager {
  public static async getOB11Config () {
    const data = await serverRequest.post<ServerResponse<OneBotConfig>>(
      '/OB11Config/GetConfig'
    );

    const config = data.data.data;

    return typeof config === 'string' ? JSON.parse(config) : config;
  }

  public static async setOB11Config (config: OneBotConfig) {
    await serverRequest.post<ServerResponse<null>>('/OB11Config/SetConfig', {
      config: JSON.stringify(config),
    });
  }

  public static async checkQQLoginStatus () {
    const data = await serverRequest.post<
      ServerResponse<{
        isLogin: boolean;
        isOffline?: boolean;
        qrcodeurl: string;
      }>
    >('/QQLogin/CheckLoginStatus');

    return data.data.data;
  }

  public static async checkQQLoginStatusWithQrcode () {
    const data = await serverRequest.post<
      ServerResponse<{
        qrcodeurl: string;
        isLogin: boolean;
        isOffline?: boolean;
        loginError?: string;
        loginPhase?: 'waiting_qrcode' | 'generating_qrcode' | 'qrcode_scanned' | 'initializing' | 'ready' | 'offline' | 'reconnecting';
        qrLoginAccepted?: boolean;
        coreReady?: boolean;
      }>
    >('/QQLogin/CheckLoginStatus');

    return data.data.data;
  }

  public static async refreshQRCode () {
    const data = await serverRequest.post<ServerResponse<{ qrcodeurl: string; restarting?: boolean; }>>('/QQLogin/RefreshQRcode');
    return data.data.data;
  }

  public static async getQQLoginQrcode () {
    const data = await serverRequest.post<
      ServerResponse<{
        qrcode: string;
      }>
    >('/QQLogin/GetQQLoginQrcode');

    return data.data.data.qrcode;
  }

  public static async getQQQuickLoginListNew () {
    const data = await serverRequest.post<ServerResponse<LoginListItem[]>>(
      '/QQLogin/GetQuickLoginListNew'
    );
    return data.data.data;
  }

  public static async setQuickLogin (uin: string) {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/SetQuickLogin', {
      uin,
    });
  }

  public static async getQQLoginInfo (config?: AxiosRequestConfig) {
    const data = await serverRequest.post<ServerResponse<SelfInfo>>(
      '/QQLogin/GetQQLoginInfo',
      {},
      config
    );
    return data.data.data;
  }

  public static async getQuickLoginQQ () {
    const { data } = await serverRequest.post<ServerResponse<string>>(
      '/QQLogin/GetQuickLoginQQ'
    );
    return data.data;
  }

  public static async setQuickLoginQQ (uin: string) {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/SetQuickLoginQQ', {
      uin,
    });
  }

  public static async passwordLogin (uin: string, passwordMd5: string) {
    const data = await serverRequest.post<ServerResponse<{
      needCaptcha?: boolean;
      proofWaterUrl?: string;
      needNewDevice?: boolean;
      jumpUrl?: string;
      newDevicePullQrCodeSig?: string;
    } | null>>('/QQLogin/PasswordLogin', {
      uin,
      passwordMd5,
    });
    return data.data.data;
  }

  public static async captchaLogin (uin: string, passwordMd5: string, ticket: string, randstr: string, sid: string) {
    const data = await serverRequest.post<ServerResponse<{
      needNewDevice?: boolean;
      jumpUrl?: string;
      newDevicePullQrCodeSig?: string;
    } | null>>('/QQLogin/CaptchaLogin', {
      uin,
      passwordMd5,
      ticket,
      randstr,
      sid,
    });
    return data.data.data;
  }

  public static async newDeviceLogin (uin: string, passwordMd5: string, newDevicePullQrCodeSig: string) {
    const data = await serverRequest.post<ServerResponse<{
      needNewDevice?: boolean;
      jumpUrl?: string;
      newDevicePullQrCodeSig?: string;
    } | null>>('/QQLogin/NewDeviceLogin', {
      uin,
      passwordMd5,
      newDevicePullQrCodeSig,
    });
    return data.data.data;
  }

  public static async getNewDeviceQRCode (uin: string, jumpUrl: string) {
    const data = await serverRequest.post<ServerResponse<{
      str_url?: string;
      bytes_token?: string;
      uint32_guarantee_status?: number;
      ActionStatus?: string;
      ErrorCode?: number;
      ErrorInfo?: string;
    }>>('/QQLogin/GetNewDeviceQRCode', {
      uin,
      jumpUrl,
    });
    const result = data.data.data;
    if (result?.str_url) {
      let bytesToken = result.bytes_token || '';
      if (!bytesToken && result.str_url) {
        // 只对 str_url 参数值做 base64 编码
        try {
          const urlObj = new URL(result.str_url);
          const strUrlParam = urlObj.searchParams.get('str_url') || '';
          bytesToken = strUrlParam ? btoa(strUrlParam) : '';
        } catch {
          bytesToken = '';
        }
      }
      return {
        str_url: result.str_url,
        bytes_token: bytesToken,
        uint32_guarantee_status: result.uint32_guarantee_status,
        ActionStatus: result.ActionStatus,
        ErrorCode: result.ErrorCode,
        ErrorInfo: result.ErrorInfo,
      };
    }
    return result;
  }

  public static async pollNewDeviceQR (uin: string, bytesToken: string) {
    const data = await serverRequest.post<ServerResponse<{
      uint32_guarantee_status?: number;
      str_nt_succ_token?: string;
    }>>('/QQLogin/PollNewDeviceQR', {
      uin,
      bytesToken,
    });
    return data.data.data;
  }

  public static async resetDeviceID () {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/ResetDeviceID');
  }

  public static async restartHulibot () {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/RestartHulibot');
  }

  public static async getDeviceGUID () {
    const data = await serverRequest.post<ServerResponse<{ guid: string; }>>('/QQLogin/GetDeviceGUID');
    return data.data.data;
  }

  public static async setDeviceGUID (guid: string) {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/SetDeviceGUID', { guid });
  }

  public static async getGUIDBackups () {
    const data = await serverRequest.post<ServerResponse<string[]>>('/QQLogin/GetGUIDBackups');
    return data.data.data;
  }

  public static async restoreGUIDBackup (backupName: string) {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/RestoreGUIDBackup', { backupName });
  }

  public static async createGUIDBackup () {
    const data = await serverRequest.post<ServerResponse<{ path: string; }>>('/QQLogin/CreateGUIDBackup');
    return data.data.data;
  }

  // ============================================================
  // 平台信息 & Linux GUID 管理
  // ============================================================

  public static async getPlatformInfo () {
    const data = await serverRequest.post<ServerResponse<{ platform: string; }>>('/QQLogin/GetPlatformInfo');
    return data.data.data;
  }

  public static async getLinuxMAC () {
    const data = await serverRequest.post<ServerResponse<{ mac: string; }>>('/QQLogin/GetLinuxMAC');
    return data.data.data;
  }

  public static async setLinuxMAC (mac: string) {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/SetLinuxMAC', { mac });
  }

  public static async getLinuxMachineId () {
    const data = await serverRequest.post<ServerResponse<{ machineId: string; }>>('/QQLogin/GetLinuxMachineId');
    return data.data.data;
  }

  public static async computeLinuxGUID (mac?: string, machineId?: string) {
    const data = await serverRequest.post<ServerResponse<{ guid: string; machineId: string; mac: string; }>>('/QQLogin/ComputeLinuxGUID', { mac, machineId });
    return data.data.data;
  }

  public static async getLinuxMachineInfoBackups () {
    const data = await serverRequest.post<ServerResponse<string[]>>('/QQLogin/GetLinuxMachineInfoBackups');
    return data.data.data;
  }

  public static async createLinuxMachineInfoBackup () {
    const data = await serverRequest.post<ServerResponse<{ path: string; }>>('/QQLogin/CreateLinuxMachineInfoBackup');
    return data.data.data;
  }

  public static async restoreLinuxMachineInfoBackup (backupName: string) {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/RestoreLinuxMachineInfoBackup', { backupName });
  }

  public static async resetLinuxDeviceID () {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/ResetLinuxDeviceID');
  }

  // ============================================================
  // macOS GUID 管理
  // ============================================================

  public static async getMacGUIDInfo () {
    const data = await serverRequest.post<ServerResponse<{
      guid: string;
      guidUuid: string;
      machineId: string;
      sn: string;
      mac: string;
      platformUuid: string;
      source: 'machineid-info' | 'mac-fallback';
    }>>('/QQLogin/GetMacGUIDInfo');
    return data.data.data;
  }

  public static async getMacHardwareInfo () {
    const data = await serverRequest.post<ServerResponse<{
      platformUuid: string;
      serialNumber: string;
      diskSerial: string;
      mac: string;
    }>>('/QQLogin/GetMacHardwareInfo');
    return data.data.data;
  }

  public static async setMacMachineId (machineId: string, sn?: string) {
    const data = await serverRequest.post<ServerResponse<{ guid: string; guidUuid: string; }>>(
      '/QQLogin/SetMacMachineId', { machineId, sn });
    return data.data.data;
  }

  public static async getMacInfoBackups () {
    const data = await serverRequest.post<ServerResponse<string[]>>('/QQLogin/GetMacInfoBackups');
    return data.data.data;
  }

  public static async createMacInfoBackup () {
    const data = await serverRequest.post<ServerResponse<{ path: string; }>>('/QQLogin/CreateMacInfoBackup');
    return data.data.data;
  }

  public static async restoreMacInfoBackup (backupName: string) {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/RestoreMacInfoBackup', { backupName });
  }

  public static async resetMacDeviceID () {
    await serverRequest.post<ServerResponse<null>>('/QQLogin/ResetMacDeviceID');
  }

  // ============================================================
  // hulibot 配置管理
  // ============================================================

  public static async getHulibotConfig () {
    const { data } = await serverRequest.get<ServerResponse<HulibotConfig>>(
      '/HulibotConfig/GetConfig'
    );
    return data.data;
  }

  public static async setHulibotConfig (config: Partial<HulibotConfig>) {
    await serverRequest.post<ServerResponse<null>>(
      '/HulibotConfig/SetConfig',
      config
    );
  }

  // per-uin 配置（hulibot_{uin}.json）

  public static async getHulibotUinConfig () {
    const { data } = await serverRequest.get<ServerResponse<HulibotConfig>>(
      '/HulibotConfig/GetUinConfig'
    );
    return data.data;
  }

  public static async setHulibotUinConfig (config: Partial<HulibotConfig>) {
    await serverRequest.post<ServerResponse<null>>(
      '/HulibotConfig/SetUinConfig',
      config
    );
  }
}
