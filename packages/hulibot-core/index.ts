import {
  NTQQFileApi,
  NTQQFriendApi,
  NTQQGroupApi,
  NTQQMsgApi,
  NTQQSystemApi,
  NTQQUserApi,
  NTQQWebApi,
  NTQQFlashApi,
  NTQQOnlineApi,
  NTQQDatabaseApi,
  NTQQQzoneApi,
  NTQQQzonePublicApi,
} from '@/hulibot-core/apis';
import { NTQQCollectionApi } from '@/hulibot-core/apis/collection';
import {
  NodeIQQNTWrapperSession,
  NodeQQNTWrapperUtil,
  PlatformType,
  VendorType,
  WrapperNodeApi,
  WrapperSessionInitConfig,
} from '@/hulibot-core/wrapper';
import { LogLevel, LogWrapper } from '@/hulibot-core/helper/log';
import { QQBasicInfoWrapper } from '@/hulibot-core/helper/qq-basic-info';
import { getQQDataDirOverride, HulibotPathWrapper } from 'hulibot-common/src/path';
import path from 'node:path';
import fs from 'node:fs';
import { deviceName, systemName, systemVersion } from 'hulibot-common/src/system';
import { NTEventWrapper } from '@/hulibot-core/helper/event';
import { createSessionProxy } from '@/hulibot-core/helper/session-proxy';
import { KickedOffLineInfo, RawMessage, SelfInfo, SelfStatusInfo } from '@/hulibot-core/types';
import { HulibotConfigLoader, HulibotConfigSchema } from '@/hulibot-core/helper/config';
import os from 'node:os';
import { NodeIKernelMsgListener, NodeIKernelProfileListener } from '@/hulibot-core/listeners';
import { proxiedListenerOf } from '@/hulibot-core/helper/proxy-handler';
import { NTQQPacketApi } from './apis/packet';
import { NativePacketHandler } from './packet/handler/client';
import { Napi2NativeLoader } from './packet/handler/napi2nativeLoader';
import { container, ReceiverServiceRegistry } from './packet/handler/serviceRegister';
import { appEvent } from './packet/handler/eventList';
import { TypedEventEmitter } from './packet/handler/typeEvent';
import { hookGlobalDateNow } from './helper/server-time';
export * from './wrapper';
export * from './types/index';

// status=20 的宽限期：期间只要收到过消息，就判定会话仍然在线
const OFFLINE_GRACE_MS = 20_000;
export * from './services/index';
export * from './listeners/index';
export * from './apis/index';
export * from './helper/log';
export * from './helper/qq-basic-info';
export * from './helper/event';
export * from './helper/config';
export * from './helper/config-base';
export * from './helper/proxy-handler';
export * from './helper/session-proxy';
export * from './helper/server-time';

export enum HulibotCoreWorkingEnv {
  Unknown = 0,
  Shell = 1,
  Framework = 2,
}

function dlopenWrapper (wrapperPath: string): WrapperNodeApi {
  const nativemodule: { exports: WrapperNodeApi; } = { exports: {} as WrapperNodeApi };
  try {
    process.dlopen(nativemodule, wrapperPath);
  } catch (error) {
    // QQNT.dll 依赖媒体基础（mfplat.dll 等），Windows Server 默认不装这个组件。
    // 缺了它系统只会报 The specified module could not be found，看不出缺的是什么
    const mfplatPath = path.join(process.env['SystemRoot'] || 'C:\\Windows', 'System32', 'mfplat.dll');
    if (os.platform() === 'win32' && !fs.existsSync(mfplatPath)) {
      throw new Error(
        '加载 wrapper.node 失败：系统缺少「媒体基础」组件（找不到 mfplat.dll），Windows Server 默认不安装它。' +
        '请在服务器管理器的「添加角色和功能」里勾选「媒体基础」，' +
        '或在管理员 PowerShell 中执行 Install-WindowsFeature Server-Media-Foundation，重启后再启动。' +
        `原始错误：${(error as Error).message}`
      );
    }
    throw error;
  }
  return nativemodule.exports;
}

export function loadQQWrapper (execPath: string | undefined, QQVersion: string): WrapperNodeApi {
  if (process.env['HULIBOT_WRAPPER_PATH']) {
    return dlopenWrapper(process.env['HULIBOT_WRAPPER_PATH']);
  }
  if (!execPath) {
    throw new Error('无法加载Wrapper，execPath未定义');
  }
  let appPath;
  if (os.platform() === 'darwin') {
    appPath = path.resolve(path.dirname(execPath), '../Resources/app');
  } else if (os.platform() === 'linux') {
    appPath = path.resolve(path.dirname(execPath), './resources/app');
  } else {
    appPath = path.resolve(path.dirname(execPath), `./versions/${QQVersion}/`);
  }
  let wrapperNodePath = path.resolve(appPath, 'wrapper.node');
  if (!fs.existsSync(wrapperNodePath)) {
    wrapperNodePath = path.join(appPath, './resources/app/wrapper.node');
  }
  // 老版本兼容 未来去掉
  if (!fs.existsSync(wrapperNodePath)) {
    wrapperNodePath = path.join(path.dirname(execPath), `./resources/app/versions/${QQVersion}/wrapper.node`);
  }
  const exports = dlopenWrapper(wrapperNodePath);
  process.env['HULIBOT_WRAPPER_PATH'] = wrapperNodePath;
  return exports;
}
export function getMajorPath (execPath: string, QQVersion: string): string {
  // major.node
  let appPath;
  if (os.platform() === 'darwin') {
    appPath = path.resolve(path.dirname(execPath), '../Resources/app');
  } else if (os.platform() === 'linux') {
    appPath = path.resolve(path.dirname(execPath), './resources/app');
  } else {
    appPath = path.resolve(path.dirname(execPath), `./versions/${QQVersion}/`);
  }
  let majorPath = path.resolve(appPath, 'major.node');
  if (!fs.existsSync(majorPath)) {
    majorPath = path.join(appPath, './resources/app/major.node');
  }
  // 老版本兼容 未来去掉
  if (!fs.existsSync(majorPath)) {
    majorPath = path.join(path.dirname(execPath), `./resources/app/versions/${QQVersion}/major.node`);
  }
  return majorPath;
}
export class HulibotCore {
  readonly context: InstanceContext;
  readonly eventWrapper: NTEventWrapper;
  event = appEvent;
  HulibotDataPath: string = '';
  HulibotTempPath: string = '';
  apis: StableNTApiWrapper;
  // runtime info, not readonly
  selfInfo: SelfInfo;
  // 最近一次收到消息的时间。用来判断 status=20 到底是真的掉线，
  // 还是只是客户端状态展示变化（隐身/后台）——后者下消息仍在正常涌入。
  lastRecvAt: number = 0;
  // status=20 的宽限期定时器
  private selfOfflineTimer: ReturnType<typeof setTimeout> | null = null;
  util: NodeQQNTWrapperUtil;
  configLoader: HulibotConfigLoader;
  /** 数据库 passphrase，由 OidbSvcTrpcTcp.0xcde_2 包获取 */
  dbPassphrase: string | undefined;

  // 通过构造器递过去的 runtime info 应该尽量少
  constructor (context: InstanceContext, selfInfo: SelfInfo) {
    this.selfInfo = selfInfo;
    // 先用原始 session 创建 eventWrapper
    this.eventWrapper = new NTEventWrapper(context.session);
    // 通过环境变量 HULIBOT_SESSION_PROXY 开启 session 代理
    if (process.env['HULIBOT_SESSION_PROXY'] === '1') {
      const proxiedSession = createSessionProxy(context.session, this.eventWrapper);
      this.context = {
        ...context,
        session: proxiedSession,
      };
    } else {
      this.context = context;
    }
    this.util = this.context.wrapper.NodeQQNTWrapperUtil;
    this.configLoader = new HulibotConfigLoader(this, this.context.pathWrapper.configPath, HulibotConfigSchema);
    this.apis = {
      FileApi: new NTQQFileApi(this.context, this),
      SystemApi: new NTQQSystemApi(this.context, this),
      CollectionApi: new NTQQCollectionApi(this.context, this),
      PacketApi: new NTQQPacketApi(this.context, this),
      WebApi: new NTQQWebApi(this.context, this),
      FriendApi: new NTQQFriendApi(this.context, this),
      MsgApi: new NTQQMsgApi(this.context, this),
      UserApi: new NTQQUserApi(this.context, this),
      GroupApi: new NTQQGroupApi(this.context, this),
      FlashApi: new NTQQFlashApi(this.context, this),
      OnlineApi: new NTQQOnlineApi(this.context, this),
      DatabaseApi: new NTQQDatabaseApi(this.context, this),
      QzoneApi: new NTQQQzoneApi(this.context, this),
      QzonePublicApi: new NTQQQzonePublicApi(this.context, this),
    };
    container.bind(HulibotCore).toConstantValue(this);
    container.bind(TypedEventEmitter).toConstantValue(this.event);
    ReceiverServiceRegistry.forEach((ServiceClass, serviceName) => {
      container.bind(ServiceClass).toSelf();
      // console.log(`Registering service handler for: ${serviceName}`);
      this.context.packetHandler.onCmd(serviceName, ({ seq, hex_data }) => {
        const serviceInstance = container.get(ServiceClass);
        return serviceInstance.handler(seq, hex_data);
      });
    });
  }

  async initCore () {
    this.HulibotDataPath = path.join(this.dataPath, 'Hulibot');
    fs.mkdirSync(this.HulibotDataPath, { recursive: true });
    this.HulibotTempPath = path.join(this.HulibotDataPath, 'temp');
    // 创建临时目录
    if (!fs.existsSync(this.HulibotTempPath)) {
      fs.mkdirSync(this.HulibotTempPath, { recursive: true });
    }
    // 通过 getServerTime 全局 hook Date.now() 矫正本地时间偏差
    // 可通过环境变量 HULIBOT_DISABLE_TIME_SYNC=1 或配置 autoTimeSync: false 禁用
    if (process.env['HULIBOT_DISABLE_TIME_SYNC'] === '1' || !this.configLoader.configData.autoTimeSync) {
      this.context.logger.log('[ServerTime] 自动对时已禁用');
    } else {
      const doTimeSync = () => {
        try {
          const offsetMs = hookGlobalDateNow(() => this.context.session.getMSFService().getServerTime());
          if (Math.abs(offsetMs) > 5000) {
            this.context.logger.logWarn(`[ServerTime] 本地时间与服务器时间偏差 ${(offsetMs / 1000).toFixed(1)}s，已自动矫正`);
          } else {
            this.context.logger.log(`[ServerTime] 时间同步完成，偏差 ${offsetMs}ms`);
          }
        } catch (e) {
          this.context.logger.logError('[ServerTime] 时间矫正失败', e);
        }
      };
      doTimeSync();
      // 每小时定期重同步，防止长时间运行后本地时钟漂移触发风控
      const syncTimer = setInterval(doTimeSync, 3600000);
      syncTimer.unref();
    }
    // 遍历this.apis[i].initApi 如果存在该函数进行async 调用
    for (const apiKey in this.apis) {
      const api = this.apis[apiKey as keyof StableNTApiWrapper];
      if ('initApi' in api && typeof api.initApi === 'function') {
        await api.initApi();
      }
    }
    this.initHulibotCoreListeners().then().catch((e) => this.context.logger.logError(e));

    this.context.logger.setFileLogEnabled(
      this.configLoader.configData.fileLog
    );
    this.context.logger.setConsoleLogEnabled(
      this.configLoader.configData.consoleLog
    );
    this.context.logger.setFileAndConsoleLogLevel(
      this.configLoader.configData.fileLogLevel as LogLevel,
      this.configLoader.configData.consoleLogLevel as LogLevel
    );
    this.context.logger.setErrorLogOptions(
      this.configLoader.configData.errorLog,
      this.configLoader.configData.errorLogRetentionDays
    );
  }

  get dataPath (): string {
    const override = getQQDataDirOverride();
    if (override) return override;
    let result = this.context.wrapper.NodeQQNTWrapperUtil.getNTUserDataInfoConfig();
    if (!result) {
      result = path.resolve(os.homedir(), './.config/QQ');
      fs.mkdirSync(result, { recursive: true });
    }
    return result;
  }

  // Renamed from 'InitDataListener'
  async initHulibotCoreListeners () {
    const msgListener = new NodeIKernelMsgListener();

    // 在线文件/文件夹消息
    msgListener.onRecvOnlineFileMsg = (msgs: RawMessage[]) => {
      msgs.forEach(msg => this.context.logger.logMessage(msg, this.selfInfo));
    };

    msgListener.onKickedOffLine = (Info: KickedOffLineInfo) => {
      // 下线通知
      const tips = `[KickedOffLine] [${Info.tipsTitle}] ${Info.tipsDesc}`;
      this.context.logger.logError(tips);
      this.selfInfo.online = false;
      this.event.emit('KickedOffLine', tips);
    };
    msgListener.onRecvMsg = (msgs) => {
      this.lastRecvAt = Date.now();
      msgs.forEach(msg => this.context.logger.logMessage(msg, this.selfInfo));
    };
    msgListener.onAddSendMsg = (msg) => {
      this.context.logger.logMessage(msg, this.selfInfo);
    };
    this.context.session.getMsgService().addKernelMsgListener(
      proxiedListenerOf(msgListener, this.context.logger)
    );

    const profileListener = new NodeIKernelProfileListener();
    profileListener.onProfileDetailInfoChanged = (profile) => {
      if (profile.uid === this.selfInfo.uid) {
        Object.assign(this.selfInfo, profile);
      }
    };
    profileListener.onSelfStatusChanged = (Info: SelfStatusInfo) => {
      if (Info.status === 20) {
        // status=20 不代表真的掉线：切到隐身、手机端改状态、后台休眠都可能推这个值，
        // 实际消息仍在正常收发。先给一个宽限期，期间只要收到过消息就当作在线，
        // 避免把可用的会话误判成离线并把 Worker 重启掉。
        if (this.selfOfflineTimer) return;
        const changedAt = Date.now();
        this.selfOfflineTimer = setTimeout(() => {
          this.selfOfflineTimer = null;
          if (this.lastRecvAt > changedAt) return;
          const wasOnline = this.selfInfo.online === true;
          this.selfInfo.online = false;
          this.context.logger.log('账号状态变更为离线');
          if (wasOnline) {
            this.event.emit('SelfOffline', '[SelfOffline] 账号状态变更为离线（未收到 KickedOffLine 通知）');
          }
        }, OFFLINE_GRACE_MS);
      } else {
        if (this.selfOfflineTimer) {
          clearTimeout(this.selfOfflineTimer);
          this.selfOfflineTimer = null;
        }
        this.selfInfo.online = true;
      }
    };
    this.context.session.getProfileService().addKernelProfileListener(
      proxiedListenerOf(profileListener, this.context.logger)
    );
  }
}

export async function genSessionConfig (
  guid: string,
  QQVersionAppid: string,
  QQVersion: string,
  selfUin: string,
  selfUid: string,
  account_path: string
): Promise<WrapperSessionInitConfig> {
  const downloadPath = path.join(account_path, 'Hulibot', 'temp');
  fs.mkdirSync(downloadPath, { recursive: true });
  const platformMapping: Partial<Record<NodeJS.Platform, PlatformType>> = {
    win32: PlatformType.KWINDOWS,
    darwin: PlatformType.KMAC,
    linux: PlatformType.KLINUX,
  };
  const systemPlatform = platformMapping[os.platform()] ?? PlatformType.KWINDOWS;
  return {
    selfUin,
    selfUid,
    desktopPathConfig: {
      account_path, // 可以通过NodeQQNTWrapperUtil().getNTUserDataInfoConfig()获取
    },
    clientVer: QQVersion,
    a2: '',
    d2: '',
    d2Key: '',
    machineId: '',
    platform: systemPlatform,  // 3是Windows?
    platVer: systemVersion,  // 系统版本号, 应该可以固定
    appid: QQVersionAppid,
    rdeliveryConfig: {
      appKey: '',
      systemId: 0,
      appId: '',
      logicEnvironment: '',
      platform: systemPlatform,
      language: '',
      sdkVersion: '',
      userId: '',
      appVersion: '',
      osVersion: '',
      bundleId: '',
      serverUrl: '',
      fixedAfterHitKeys: [''],
    },
    defaultFileDownloadPath: downloadPath,
    deviceInfo: {
      guid,
      buildVer: QQVersion,
      localId: 2052,
      devName: deviceName,
      devType: systemName,
      vendorName: '',
      osVer: systemVersion,
      vendorOsName: systemName,
      setMute: false,
      vendorType: VendorType.KNOSETONIOS,
    },
    deviceConfig: '{"appearance":{"isSplitViewMode":true},"msg":{}}',
  };
}

export interface InstanceContext {
  readonly workingEnv: HulibotCoreWorkingEnv;
  readonly wrapper: WrapperNodeApi;
  readonly session: NodeIQQNTWrapperSession;
  readonly logger: LogWrapper;
  readonly basicInfoWrapper: QQBasicInfoWrapper;
  readonly pathWrapper: HulibotPathWrapper;
  readonly packetHandler: NativePacketHandler;
  readonly napi2nativeLoader: Napi2NativeLoader;
}

export interface StableNTApiWrapper {
  FileApi: NTQQFileApi,
  SystemApi: NTQQSystemApi,
  PacketApi: NTQQPacketApi,
  CollectionApi: NTQQCollectionApi,
  WebApi: NTQQWebApi,
  FriendApi: NTQQFriendApi,
  MsgApi: NTQQMsgApi,
  UserApi: NTQQUserApi,
  GroupApi: NTQQGroupApi;
  FlashApi: NTQQFlashApi,
  OnlineApi: NTQQOnlineApi,
  DatabaseApi: NTQQDatabaseApi,
  QzoneApi: NTQQQzoneApi,
  QzonePublicApi: NTQQQzonePublicApi,
}
