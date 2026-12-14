import type { SelfInfo } from 'hulibot-core/index';

import { NodeIKernelLoginListener, NodeIKernelSessionListener } from 'hulibot-core/listeners';
import { NodeIDependsAdapter, NodeIDispatcherAdapter, NodeIGlobalAdapter } from 'hulibot-core/adapters';
import { HulibotPathWrapper } from 'hulibot-common/src/path';
import {
  genSessionConfig,
  InstanceContext,
  loadQQWrapper,
  HulibotCore,
  HulibotCoreWorkingEnv,
  NodeIQQNTStartupSessionWrapper,
  NodeIQQNTWrapperEngine,
  NodeIQQNTWrapperSession,
  PlatformType,
  WrapperNodeApi,
  WrapperSessionInitConfig,
} from 'hulibot-core';
import { deviceName, systemVersion } from 'hulibot-common/src/system';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { createHash } from 'node:crypto';
import { LoginListItem, NodeIKernelLoginService } from 'hulibot-core/services';
import qrcode from 'hulibot-qrcode/lib/main';
import { HulibotAdapterManager } from 'hulibot-adapter';
import { InitWebUi } from 'hulibot-webui-backend/index';
import { WebUiDataRuntime } from 'hulibot-webui-backend/src/helper/Data';
import { hulibotVersion } from 'hulibot-common/src/version';
import { NodeIO3MiscListener } from 'hulibot-core/listeners/NodeIO3MiscListener';
import { sleep } from 'hulibot-common/src/helper';
import { FFmpegService } from '@/hulibot-core/helper/ffmpeg/ffmpeg';
import { NativePacketHandler, hasPacketOffset } from 'hulibot-core/packet/handler/client';
import { Napi2NativeLoader } from 'hulibot-core/packet/handler/napi2nativeLoader';
import { NapProtoMsg } from 'hulibot-protobuf';
import { OidbSvcTrpcTcpBase, OidbSvcTrpcTcp0XCDE_2RespBody } from '@/hulibot-core/packet/transformer/proto';
import { loadHulibotConfig } from '@/hulibot-core/helper/config';
import { logSubscription, LogWrapper } from '@/hulibot-core/helper/log';
import { proxiedListenerOf } from '@/hulibot-core/helper/proxy-handler';
import { createOfflineRecovery } from '@/hulibot-core/helper/offline-recovery';
import { QQBasicInfoWrapper } from '@/hulibot-core/helper/qq-basic-info';
import { statusHelperSubscription } from '@/hulibot-core/helper/status';
import { applyPendingUpdates } from '@/hulibot-webui-backend/src/api/UpdateHulibot';
import { migrateLegacyGlobalPath } from './global-migrate';
import { getDataPaths } from './data-path';
import { connectToNamedPipe } from './pipe';

// hulibot Shell App ES 入口文件
async function handleUncaughtExceptions (logger: LogWrapper) {
  process.on('uncaughtException', (err) => {
    logger.logError('[hulibot] [Error] Unhandled Exception:', err);
  });
  process.on('unhandledRejection', (reason) => {
    logger.logError('[hulibot] [Error] unhandledRejection:', reason);
  });
}

function getPlatformType (): PlatformType {
  const platformMapping: Partial<Record<NodeJS.Platform, PlatformType>> = {
    win32: PlatformType.KWINDOWS,
    darwin: PlatformType.KMAC,
    linux: PlatformType.KLINUX,
  };
  return platformMapping[os.platform()] ?? PlatformType.KWINDOWS;
}

async function initializeEngine (
  engine: NodeIQQNTWrapperEngine,
  basicInfoWrapper: QQBasicInfoWrapper,
  dataPathGlobal: string,
  systemPlatform: PlatformType,
  systemVersion: string
) {
  engine.initWithDeskTopConfig(
    {
      base_path_prefix: '',
      platform_type: systemPlatform,
      app_type: 4,
      app_version: basicInfoWrapper.getFullQQVersion(),
      os_version: systemVersion,
      use_xlog: false,
      qua: basicInfoWrapper.QQVersionQua ?? '',
      global_path_config: {
        desktopGlobalPath: dataPathGlobal,
      },
      thumb_config: { maxSide: 324, minSide: 48, longLimit: 6, density: 2 },
    },
    new NodeIGlobalAdapter()
  );
}

async function initializeLoginService (
  loginService: NodeIKernelLoginService,
  basicInfoWrapper: QQBasicInfoWrapper,
  dataPathGlobal: string,
  systemVersion: string,
  hostname: string
) {
  loginService.initConfig({
    machineId: '',
    appid: basicInfoWrapper.QQVersionAppid ?? '',
    platVer: systemVersion,
    commonPath: dataPathGlobal,
    clientVer: basicInfoWrapper.getFullQQVersion(),
    hostName: hostname,
    externalVersion: false,
  });
}

async function handleLogin (
  loginService: NodeIKernelLoginService,
  logger: LogWrapper,
  pathWrapper: HulibotPathWrapper,
  quickLoginUin: string | undefined,
  historyLoginList: LoginListItem[]
): Promise<SelfInfo> {
  const context = { isLogined: false, loginFlowInitialized: false };
  let inner_resolve: (value: SelfInfo) => void;
  const selfInfo: Promise<SelfInfo> = new Promise((resolve) => {
    inner_resolve = resolve;
  });
  // 连接服务

  const loginListener = new NodeIKernelLoginListener();
  loginListener.onUserLoggedIn = (userid: string) => {
    const tips = `当前账号(${userid})已登录,无法重复登录`;
    logger.logError(tips);
    WebUiDataRuntime.setQQLoginError(tips);
  };
  loginListener.onQRCodeLoginSucceed = async (loginResult) => {
    context.isLogined = true;
    WebUiDataRuntime.setQQLoginStatus(true);
    WebUiDataRuntime.setQQLoginError('');
    const oneBotContext = WebUiDataRuntime.getOneBotContext();
    if (oneBotContext?.core?.selfInfo) {
      oneBotContext.core.selfInfo.online = true;
      WebUiDataRuntime.setQQLoginPhase('ready');
    } else {
      WebUiDataRuntime.setQQLoginPhase('initializing');
    }
    inner_resolve({
      uid: loginResult.uid,
      uin: loginResult.uin,
      nick: '',
      online: true,
    });
  };
  loginListener.onLoginDisConnected = () => {
    context.isLogined = false;
    WebUiDataRuntime.setQQLoginStatus(false);
    WebUiDataRuntime.setQQLoginPhase('offline');
    logger.logWarn('[Core] [Login] 登录服务已断开，将允许重新获取二维码');
  };
  loginListener.onLogoutSucceed = () => {
    context.isLogined = false;
    WebUiDataRuntime.setQQLoginStatus(false);
    WebUiDataRuntime.setQQLoginPhase('offline');
  };
  loginListener.onLoginConnected = () => {
    waitForNetworkConnection(loginService, logger).then(async () => {
      if (!context.loginFlowInitialized) {
        context.loginFlowInitialized = true;
        await handleLoginInner(context, logger, loginService, quickLoginUin, historyLoginList);
        return;
      }
      if (!context.isLogined) {
        WebUiDataRuntime.setQQLoginPhase('generating_qrcode');
        const requested = loginService.getQRCodePicture();
        logger.logWarn('[Core] [Login] 登录服务重连完成，正在获取二维码', { requested, msfStatus: loginService.getMsfStatus() });
      }
    }).catch(e => logger.logError(e));
  };
  loginListener.onQRCodeGetPicture = ({ pngBase64QrcodeData, qrcodeUrl }) => {
    WebUiDataRuntime.setQQLoginQrcodeURL(qrcodeUrl);
    WebUiDataRuntime.setQQLoginError('');
    WebUiDataRuntime.setQQLoginPhase('waiting_qrcode');

    const realBase64 = pngBase64QrcodeData.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(realBase64, 'base64');
    logger.logWarn('请扫描下面的二维码，然后在手Q上授权登录：');
    const qrcodePath = path.join(pathWrapper.cachePath, 'qrcode.png');
    qrcode.generate(qrcodeUrl, { small: true }, (res) => {
      logger.logWarn([
        '\n',
        res,
        '二维码解码URL: ' + qrcodeUrl,
        '如果控制台二维码无法扫码，可以复制解码url到二维码生成网站生成二维码再扫码，也可以打开下方的二维码路径图片进行扫码。',
      ].join('\n'));
      fs.writeFile(qrcodePath, buffer, {}, () => {
        logger.logWarn('二维码已保存到', qrcodePath);
      });
    });
  };

  loginListener.onQRCodeSessionUserScaned = () => {
    WebUiDataRuntime.setQQLoginPhase('qrcode_scanned');
    logger.log('[Core] [Login] 二维码已被扫描，等待确认...');
  };

  loginListener.onQRCodeSessionFailed = (errType: number, errCode: number) => {
    if (!context.isLogined) {
      logger.logError('[Core] [Login] Login Error,ErrType: ', errType, ' ErrCode:', errCode);
      if (errType === 1 && errCode === 3) {
        // 仅二维码过期时自动请求下一张二维码。账号被踢下线等其他错误
        // 需要由用户触发刷新，避免每两秒重复创建原生登录会话。
        WebUiDataRuntime.setQQLoginError('二维码已过期，请刷新');
        loginService.getQRCodePicture();
      }
    }
  };

  loginListener.onLoginFailed = (...args) => {
    const errInfo = JSON.stringify(args);
    logger.logError('[Core] [Login] Login Error , ErrInfo: ', errInfo);
    WebUiDataRuntime.setQQLoginError(`登录失败: ${errInfo}`);
  };

  loginService.addKernelLoginListener(proxiedListenerOf(loginListener, logger));
  loginService.connect();
  return await selfInfo;
}
async function handleLoginInner (context: { isLogined: boolean; loginFlowInitialized: boolean; }, logger: LogWrapper, loginService: NodeIKernelLoginService, quickLoginUin: string | undefined, historyLoginList: LoginListItem[]) {
  const resolveQuickPasswordMd5 = (): string | undefined => {
    const quickPasswordMd5 = process.env['HULIBOT_QUICK_PASSWORD_MD5']?.trim();
    if (quickPasswordMd5) {
      if (/^[a-fA-F0-9]{32}$/.test(quickPasswordMd5)) {
        return quickPasswordMd5.toLowerCase();
      }
      logger.logError('HULIBOT_QUICK_PASSWORD_MD5 格式无效（需为 32 位 MD5）');
    }

    const quickPassword = process.env['HULIBOT_QUICK_PASSWORD'];
    if (typeof quickPassword === 'string' && quickPassword.length > 0) {
      logger.log('检测到 HULIBOT_QUICK_PASSWORD，已在内存中计算 MD5 用于回退登录');
      return createHash('md5').update(quickPassword, 'utf8').digest('hex');
    }

    return undefined;
  };

  // 注册刷新二维码回调
  WebUiDataRuntime.setRefreshQRCodeCallback(async () => {
    context.isLogined = false;
    const msfStatus = loginService.getMsfStatus();
    if (msfStatus === 2) {
      // KickedOffLine 会在后台负责重启 Worker。这里不能重启：该回调由
      // RefreshQRcode HTTP 请求触发，重启会中断正在等待响应的请求。
      WebUiDataRuntime.setQQLoginPhase('reconnecting');
      throw new Error('QQ_LOGIN_SERVICE_RESTARTING');
    }
    const requested = loginService.getQRCodePicture();
    logger.logWarn('[Core] [Login] 请求刷新二维码', { requested, msfStatus });
    if (!requested) {
      throw new Error('QQ 未接受二维码刷新请求');
    }
  });

  WebUiDataRuntime.setQuickLoginCall(async (uin: string) => {
    return await new Promise((resolve) => {
      if (uin) {
        logger.log('正在快速登录 ', uin);
        loginService.quickLoginWithUin(uin).then(res => {
          const quickLoginSuccess = res.result === '0' && !res.loginErrorInfo?.errMsg;
          if (!quickLoginSuccess) {
            const errMsg = res.loginErrorInfo?.errMsg || `快速登录失败，错误码: ${res.result}`;
            WebUiDataRuntime.setQQLoginError(errMsg);
            loginService.getQRCodePicture();
            resolve({ result: false, message: errMsg });
          } else {
            WebUiDataRuntime.setQQLoginStatus(true);
            WebUiDataRuntime.setQQLoginError('');
            resolve({ result: true, message: '' });
          }
        }).catch((e) => {
          logger.logError(e);
          WebUiDataRuntime.setQQLoginError('快速登录发生错误');
          loginService.getQRCodePicture();
          resolve({ result: false, message: '快速登录发生错误' });
        });
      } else {
        resolve({ result: false, message: '快速登录失败' });
      }
    });
  });

  // 注册密码登录回调
  WebUiDataRuntime.setPasswordLoginCall(async (uin: string, passwordMd5: string) => {
    return await new Promise((resolve) => {
      if (uin && passwordMd5) {
        logger.log('正在密码登录 ', uin);
        loginService.passwordLogin({
          uin,
          passwordMd5,
          step: 0,
          newDeviceLoginSig: new Uint8Array(),
          proofWaterSig: new Uint8Array(),
          proofWaterRand: new Uint8Array(),
          proofWaterSid: new Uint8Array(),
          unusualDeviceCheckSig: new Uint8Array(),
        }).then(res => {
          if (res.result === '140022008') {
            const proofWaterUrl = res.loginErrorInfo?.proofWaterUrl || '';
            logger.log('需要验证码, proofWaterUrl: ', proofWaterUrl);
            resolve({
              result: false,
              message: '需要验证码',
              needCaptcha: true,
              proofWaterUrl,
            });
          } else if (res.result === '140022010') {
            const jumpUrl = res.loginErrorInfo?.jumpUrl || '';
            const newDevicePullQrCodeSig = res.loginErrorInfo?.newDevicePullQrCodeSig || '';
            logger.log('新设备需要扫码验证, jumpUrl: ', jumpUrl);
            resolve({
              result: false,
              message: '新设备需要扫码验证',
              needNewDevice: true,
              jumpUrl,
              newDevicePullQrCodeSig,
            });
          } else if (res.result === '140022011') {
            const jumpUrl = res.loginErrorInfo?.jumpUrl || '';
            const newDevicePullQrCodeSig = res.loginErrorInfo?.newDevicePullQrCodeSig || '';
            logger.log('异常设备需要验证, jumpUrl: ', jumpUrl);
            resolve({
              result: false,
              message: '异常设备需要验证',
              needNewDevice: true,
              jumpUrl,
              newDevicePullQrCodeSig,
            });
          } else if (res.result !== '0') {
            const errMsg = res.loginErrorInfo?.errMsg || '密码登录失败';
            WebUiDataRuntime.setQQLoginError(errMsg);
            loginService.getQRCodePicture();
            resolve({ result: false, message: errMsg });
          } else {
            WebUiDataRuntime.setQQLoginStatus(true);
            WebUiDataRuntime.setQQLoginError('');
            resolve({ result: true, message: '' });
          }
        }).catch((e) => {
          logger.logError(e);
          WebUiDataRuntime.setQQLoginError('密码登录发生错误');
          loginService.getQRCodePicture();
          resolve({ result: false, message: '密码登录发生错误' });
        });
      } else {
        resolve({ result: false, message: '密码登录失败：参数不完整' });
      }
    });
  });
  const tryPasswordFallbackLogin = async (uin: string): Promise<{ success: boolean, attempted: boolean; }> => {
    const quickPasswordMd5 = resolveQuickPasswordMd5();
    if (!quickPasswordMd5) {
      logger.log(`QQ ${uin} 未配置回退密码环境变量，建议优先使用 ACCOUNT + HULIBOT_QUICK_PASSWORD（HULIBOT_QUICK_PASSWORD_MD5 作为备用），将使用二维码登录方式`);
      return { success: false, attempted: false };
    }

    logger.log('正在尝试密码回退登录 ', uin);
    const fallbackResult = await WebUiDataRuntime.requestPasswordLogin(uin, quickPasswordMd5);
    if (fallbackResult.result) {
      logger.log('密码回退登录成功 ', uin);
      return { success: true, attempted: true };
    }
    if (fallbackResult.needCaptcha) {
      const captchaTip = fallbackResult.proofWaterUrl
        ? `密码回退需要验证码，请在 WebUi 中继续完成验证：${fallbackResult.proofWaterUrl}`
        : '密码回退需要验证码，请在 WebUi 中继续完成验证';
      logger.logWarn(captchaTip);
      WebUiDataRuntime.setQQLoginError('密码回退需要验证码，请在 WebUi 中继续完成验证');
      return { success: false, attempted: true };
    }
    if (fallbackResult.needNewDevice) {
      const newDeviceTip = fallbackResult.jumpUrl
        ? `密码回退需要新设备验证，请在 WebUi 中继续完成验证：${fallbackResult.jumpUrl}`
        : '密码回退需要新设备验证，请在 WebUi 中继续完成验证';
      logger.logWarn(newDeviceTip);
      WebUiDataRuntime.setQQLoginError('密码回退需要新设备验证，请在 WebUi 中继续完成验证');
      return { success: false, attempted: true };
    }
    logger.logError('密码回退登录失败：', fallbackResult.message);
    return { success: false, attempted: true };
  };

  // 注册验证码登录回调（密码登录需要验证码时的第二步）
  WebUiDataRuntime.setCaptchaLoginCall(async (uin: string, passwordMd5: string, ticket: string, randstr: string, sid: string) => {
    return await new Promise((resolve) => {
      if (uin && passwordMd5 && ticket) {
        logger.log('正在验证码登录 ', uin);
        loginService.passwordLogin({
          uin,
          passwordMd5,
          step: 1,
          newDeviceLoginSig: new Uint8Array(),
          proofWaterSig: new TextEncoder().encode(ticket),
          proofWaterRand: new TextEncoder().encode(randstr),
          proofWaterSid: new TextEncoder().encode(sid),
          unusualDeviceCheckSig: new Uint8Array(),
        }).then(res => {
          console.log('验证码登录结果: ', res);
          if (res.result === '140022010') {
            const jumpUrl = res.loginErrorInfo?.jumpUrl || '';
            const newDevicePullQrCodeSig = res.loginErrorInfo?.newDevicePullQrCodeSig || '';
            logger.log('验证码登录后需要新设备验证, jumpUrl: ', jumpUrl);
            resolve({
              result: false,
              message: '新设备需要扫码验证',
              needNewDevice: true,
              jumpUrl,
              newDevicePullQrCodeSig,
            });
          } else if (res.result === '140022011') {
            const jumpUrl = res.loginErrorInfo?.jumpUrl || '';
            const newDevicePullQrCodeSig = res.loginErrorInfo?.newDevicePullQrCodeSig || '';
            logger.log('验证码登录后需要异常设备验证, jumpUrl: ', jumpUrl);
            resolve({
              result: false,
              message: '异常设备需要验证',
              needNewDevice: true,
              jumpUrl,
              newDevicePullQrCodeSig,
            });
          } else if (res.result !== '0') {
            const errMsg = res.loginErrorInfo?.errMsg || '验证码登录失败';
            WebUiDataRuntime.setQQLoginError(errMsg);
            loginService.getQRCodePicture();
            resolve({ result: false, message: errMsg });
          } else {
            WebUiDataRuntime.setQQLoginStatus(true);
            WebUiDataRuntime.setQQLoginError('');
            resolve({ result: true, message: '' });
          }
        }).catch((e) => {
          logger.logError(e);
          WebUiDataRuntime.setQQLoginError('验证码登录发生错误');
          loginService.getQRCodePicture();
          resolve({ result: false, message: '验证码登录发生错误' });
        });
      } else {
        resolve({ result: false, message: '验证码登录失败：参数不完整' });
      }
    });
  });

  // 注册新设备登录回调（密码登录需要新设备验证时的第二步）
  WebUiDataRuntime.setNewDeviceLoginCall(async (uin: string, passwordMd5: string, newDevicePullQrCodeSig: string) => {
    return await new Promise((resolve) => {
      if (uin && passwordMd5 && newDevicePullQrCodeSig) {
        logger.log('正在新设备验证登录 ', uin);
        loginService.passwordLogin({
          uin,
          passwordMd5,
          step: 2,
          newDeviceLoginSig: new TextEncoder().encode(newDevicePullQrCodeSig),
          proofWaterSig: new Uint8Array(),
          proofWaterRand: new Uint8Array(),
          proofWaterSid: new Uint8Array(),
          unusualDeviceCheckSig: new Uint8Array(),
        }).then(res => {
          if (res.result === '140022011') {
            const jumpUrl = res.loginErrorInfo?.jumpUrl || '';
            const newDevicePullQrCodeSig = res.loginErrorInfo?.newDevicePullQrCodeSig || '';
            logger.log('新设备验证后需要异常设备验证, jumpUrl: ', jumpUrl);
            resolve({
              result: false,
              message: '异常设备需要验证',
              needNewDevice: true,
              jumpUrl,
              newDevicePullQrCodeSig,
            });
          } else if (res.result !== '0') {
            const errMsg = res.loginErrorInfo?.errMsg || '新设备验证登录失败';
            WebUiDataRuntime.setQQLoginError(errMsg);
            loginService.getQRCodePicture();
            resolve({ result: false, message: errMsg });
          } else {
            WebUiDataRuntime.setQQLoginStatus(true);
            WebUiDataRuntime.setQQLoginError('');
            resolve({ result: true, message: '' });
          }
        }).catch((e) => {
          logger.logError(e);
          WebUiDataRuntime.setQQLoginError('新设备验证登录发生错误');
          loginService.getQRCodePicture();
          resolve({ result: false, message: '新设备验证登录发生错误' });
        });
      } else {
        resolve({ result: false, message: '新设备验证登录失败：参数不完整' });
      }
    });
  });
  if (quickLoginUin) {
    if (historyLoginList.some(u => u.uin === quickLoginUin)) {
      logger.log('正在快速登录 ', quickLoginUin);
      loginService.quickLoginWithUin(quickLoginUin)
        .then(async result => {
          const quickLoginSuccess = result.result === '0' && !result.loginErrorInfo?.errMsg;
          if (!quickLoginSuccess) {
            const errMsg = result.loginErrorInfo?.errMsg || `快速登录失败，错误码: ${result.result}`;
            logger.logError('快速登录错误：', errMsg);
            WebUiDataRuntime.setQQLoginError(errMsg);
            const { success, attempted } = await tryPasswordFallbackLogin(quickLoginUin);
            if (!success && !attempted && !context.isLogined) loginService.getQRCodePicture();
          }
        })
        .catch(async (error) => {
          logger.logError('快速登录异常：', error);
          WebUiDataRuntime.setQQLoginError('快速登录发生错误');
          const { success, attempted } = await tryPasswordFallbackLogin(quickLoginUin);
          if (!success && !attempted && !context.isLogined) loginService.getQRCodePicture();
        });
    } else {
      logger.logError('快速登录失败，未找到该 QQ 历史登录记录，将尝试密码回退登录');
      const { success, attempted } = await tryPasswordFallbackLogin(quickLoginUin);
      if (!success && !attempted && !context.isLogined) loginService.getQRCodePicture();
    }
  } else {
    logger.log('没有 -q 指令指定快速登录，将优先尝试快速登录，再回退二维码');
    if (historyLoginList.length > 0) {
      logger.log(`可用于快速登录 of QQ：\n${historyLoginList
        .map((u, index) => `${index + 1}. ${u.uin} ${u.nickName}`)
        .join('\n')
        }`);
    }
    let hasAttemptedFallback = false;
    try {
      // 检查是否配置了自动登录账号，并尝试 WebUi 快速/密码回退登录。
      // 这可以避免在已经有自动登录配置的情况下过早输出二维码。
      const quickLoginList = WebUiDataRuntime.getQQQuickLoginList() || [];
      const hasAutoLogin = process.env['HULIBOT_QUICK_ACCOUNT'] || (quickLoginList.length > 0); // 假如有历史登录列表
      if (hasAutoLogin || process.env['HULIBOT_QUICK_PASSWORD'] || process.env['HULIBOT_QUICK_PASSWORD_MD5']) {
        hasAttemptedFallback = true;
      }
      await WebUiDataRuntime.runWebUiConfigQuickFunction();

      // 未配置自动登录账号时，QQ 本地登录列表里若只有一个可快速登录的
      // 账号，就直接用它快速登录。否则应用/运行环境重启后会白白退化成
      // 扫码登录，用户会感觉「快速登录掉了」。
      const quickCandidates = (historyLoginList || []).filter(
        (item) => item && item.isQuickLogin && /^\d{5,12}$/.test(String(item.uin))
      );
      const onlyQuickCandidate = quickCandidates.length === 1 ? quickCandidates[0] : undefined;
      if (!context.isLogined && !hasAttemptedFallback && onlyQuickCandidate) {
        const onlyUin = String(onlyQuickCandidate.uin);
        logger.log('检测到唯一可快速登录账号，正在快速登录 ', onlyUin);
        hasAttemptedFallback = true;
        const quick = await WebUiDataRuntime.requestQuickLogin(onlyUin);
        if (!quick.result) {
          logger.logWarn('快速登录未成功，将回退二维码：', quick.message || '未知错误');
        }
      }
    } catch (error) {
      logger.logError('WebUi 快速登录失败 执行失败', error);
    }
    if (!hasAttemptedFallback && !context.isLogined) {
      loginService.getQRCodePicture();
    }
  }

  loginService.getLoginList().then((res) => {
    // 遍历 res.LocalLoginInfoList[x].isQuickLogin是否可以 res.LocalLoginInfoList[x].uin 转为string 加入string[] 最后遍历完成调用WebUiDataRuntime.setQQQuickLoginList
    const list = res.LocalLoginInfoList.filter((item) => item.isQuickLogin);
    WebUiDataRuntime.setQQQuickLoginList(list.map((item) => item.uin.toString()));
    WebUiDataRuntime.setQQNewLoginList(list);
  });
}

async function initializeSession (
  session: NodeIQQNTWrapperSession,
  sessionConfig: WrapperSessionInitConfig,
  startupSession: NodeIQQNTStartupSessionWrapper | null
) {
  return new Promise<void>((resolve, reject) => {
    const sessionListener = new NodeIKernelSessionListener();
    sessionListener.onOpentelemetryInit = (info) => {
      if (info.is_init) {
        resolve();
      } else {
        reject(new Error('opentelemetry init failed'));
      }
    };
    session.init(
      sessionConfig,
      new NodeIDependsAdapter(),
      new NodeIDispatcherAdapter(),
      sessionListener
    );
    if (startupSession) {
      startupSession.start();
    } else {
      try {
        session.startNT(0);
      } catch {
        try {
          session.startNT();
        } catch (e: unknown) {
          reject(new Error('init failed ' + (e as Error).message));
        }
      }
    }
  });
}
async function handleProxy (session: NodeIQQNTWrapperSession, logger: LogWrapper) {
  if (process.env['HULIBOT_PROXY_PORT']) {
    session.getMSFService().setNetworkProxy({
      userName: '',
      userPwd: '',
      address: process.env['HULIBOT_PROXY_ADDRESS'] || '127.0.0.1',
      port: +process.env['HULIBOT_PROXY_PORT'],
      proxyType: 2,
      domain: '',
      isSocket: true,
    });
    logger.logWarn('已设置代理', process.env['HULIBOT_PROXY_ADDRESS'], process.env['HULIBOT_PROXY_PORT']);
  } else if (process.env['HULIBOT_PROXY_CLOSE']) {
    session.getMSFService().setNetworkProxy({
      userName: '',
      userPwd: '',
      address: '',
      port: 0,
      proxyType: 0,
      domain: '',
      isSocket: false,
    });
  }
}

async function waitForNetworkConnection (loginService: NodeIKernelLoginService, logger: LogWrapper) {
  let network_ok = false;
  let _tryCount = 0;
  while (!network_ok) {
    network_ok = loginService.getMsfStatus() !== 3;// win 11 0连接 1未连接
    logger.log('等待网络连接...');
    await sleep(500);
    _tryCount++;
  }
  logger.log('网络已连接');
  return network_ok;
}

export async function NCoreInitShell () {
  console.log('hulibot Shell App Loading...');
  const pathWrapper = new HulibotPathWrapper();
  const logger = new LogWrapper(pathWrapper.logsPath);
  const earlyHulibotConfig = loadHulibotConfig(pathWrapper.configPath);
  logger.setErrorLogOptions(earlyHulibotConfig.errorLog, earlyHulibotConfig.errorLogRetentionDays);
  if (process.env['HULIBOT_WORKER_PROCESS'] !== '1' && process.env['HULIBOT_DISABLE_MULTI_PROCESS'] !== '1' && process.env['HULIBOT_DISABLE_MULTIPROCESSING'] !== '1') {
    logger.setFileLogEnabled(false);
  }
  handleUncaughtExceptions(logger);
  await applyPendingUpdates(pathWrapper, logger);

  // LinuxQQ 协议端开关（hulibot.json qqEnabled=false 时由 start.sh 注入 HULIBOT_PANEL_ONLY=1）：
  // 跳过 QQ 原生模块加载与登录流程，只启动管理面板。
  // 面板本身自足：插件/工具（AstrBot、云崽）/终端/文件/日志均可正常使用，
  // 依赖 QQ 登录态的接口（登录、消息、OneBot 网络）会返回未就绪错误。
  if (process.env['HULIBOT_PANEL_ONLY'] === '1') {
    logger.log('[hulibot] [Core] hulibot.Core Version: ' + hulibotVersion);
    logger.log('[hulibot] LinuxQQ 协议端已关闭：仅启动管理面板（插件/工具/终端可用，QQ 登录与消息收发不可用）');
    WebUiDataRuntime.setWorkingEnv(HulibotCoreWorkingEnv.Shell);
    try {
      await InitWebUi(logger, pathWrapper, logSubscription, statusHelperSubscription);
    } catch (e) {
      // 面板启动失败时保持进程存活，让上层守护（Android 服务）能看到超时并留下日志，
      // 直接退出会触发反复重启，反而更难排查。
      logger.logError('[hulibot] 面板启动失败:', e);
    }
    // express 监听本身会维持事件循环；空定时器作为兜底，避免极端情况下进程提前退出。
    setInterval(() => {}, 1 << 30);
    return;
  }

  // 提前初始化 Native 模块（在登录前加载）
  const basicInfoWrapper = new QQBasicInfoWrapper({ logger });
  const nativePacketHandler = new NativePacketHandler({ logger });
  const napi2nativeLoader = new Napi2NativeLoader({ logger });

  // 初始化 FFmpeg 服务
  await FFmpegService.init(pathWrapper.binaryPath, logger);

  if (!(process.env['HULIBOT_DISABLE_PIPE'] === '1' || process.env['HULIBOT_WORKER_PROCESS'] === '1')) {
    await connectToNamedPipe(logger).catch(e => logger.logError('命名管道连接失败', e));
  }
  const wrapper = loadQQWrapper(basicInfoWrapper.QQMainPath, basicInfoWrapper.getFullQQVersion());
  // wrapper.node 加载后再初始化 hook，按 schema 读取配置
  const hulibotConfig = loadHulibotConfig(pathWrapper.configPath);
  await nativePacketHandler.init(basicInfoWrapper.getFullQQVersion(), hulibotConfig.o3HookMode === 1);

  // 登录前监听 OidbSvcTrpcTcp.0xcde_2 数据包，获取数据库 passphrase
  let dbPassphrase: string | undefined;
  nativePacketHandler.onCmd('OidbSvcTrpcTcp.0xcde_2', ({ type, hex_data }) => {
    if (type !== 1) return; // 仅处理接收方向
    try {
      const raw = Buffer.from(hex_data, 'hex');
      const base = new NapProtoMsg(OidbSvcTrpcTcpBase).decode(raw);
      if (base.body && base.body.length > 0) {
        const body = new NapProtoMsg(OidbSvcTrpcTcp0XCDE_2RespBody).decode(base.body);
        if (body.inner?.value) {
          dbPassphrase = body.inner.value;
          logger.log('[hulibot] 已启用数据库辅助支持能力');
        }
      }
    } catch (e) {
      logger.logError('[hulibot] [0xCDE_2] 解析失败:', e);
    }
  });

  if (process.env['HULIBOT_ENABLE_VERBOSE_LOG'] === '1') {
    napi2nativeLoader.nativeExports.setVerbose?.(true);
  }
  // wrapper.node 加载后立刻启用 Bypass（可通过环境变量禁用）
  // 当前 QQ 版本没有内置原生偏移数据时，启用会直接让原生层崩溃，
  // 所以这里跳过并把原因打出来，开关打开也不影响运行。
  if (process.env['HULIBOT_DISABLE_BYPASS'] !== '1') {
    const bypassOptions = hulibotConfig.bypass ?? {};
    const anyEnabled = Object.values(bypassOptions).some((v) => v === true);
    if (!anyEnabled) {
      // 全部关闭，不需要调用原生
    } else if (!hasPacketOffset(basicInfoWrapper.getFullQQVersion())) {
      logger.logWarn('[hulibot] 当前 QQ 版本缺少原生偏移数据，已跳过 bypass 启用（开关不生效，但不影响运行）');
    } else {
      napi2nativeLoader.nativeExports.enableAllBypasses?.(bypassOptions);
    }
  } else {
    logger.log('[hulibot] Napi2NativeLoader: Bypass已通过环境变量禁用');
  }

  const o3Service = wrapper.NodeIO3MiscService.get();
  o3Service.addO3MiscListener(new NodeIO3MiscListener());

  logger.log('[hulibot] [Core] hulibot.Core Version: ' + hulibotVersion);
  WebUiDataRuntime.setWorkingEnv(HulibotCoreWorkingEnv.Shell);
  // 面板由 start.sh 的独立 Node 进程常驻提供；QQ 进程只做协议端。
  // HULIBOT_NO_WEBUI=1 时跳过进程内 WebUI，避免与独立面板争用 1314 端口。
  if (process.env['HULIBOT_NO_WEBUI'] !== '1') {
    InitWebUi(logger, pathWrapper, logSubscription, statusHelperSubscription).then().catch(e => logger.logError(e));
  } else {
    logger.log('[hulibot] HULIBOT_NO_WEBUI=1：QQ 进程仅作协议端，管理面板由独立进程提供');
  }
  const engine = wrapper.NodeIQQNTWrapperEngine.get();
  const loginService = wrapper.NodeIKernelLoginService.get();
  let session: NodeIQQNTWrapperSession;
  let startupSession: NodeIQQNTStartupSessionWrapper | null = null;
  try {
    startupSession = wrapper.NodeIQQNTStartupSessionWrapper.create();
    session = wrapper.NodeIQQNTWrapperSession.getNTWrapperSession('nt_1');
  } catch (e: unknown) {
    try {
      session = wrapper.NodeIQQNTWrapperSession.create();
    } catch (error) {
      logger.logError('创建 StartupSession 失败', e);
      logger.logError('创建 Session 失败', error);
      throw error;
    }
  }
  const [dataPath, dataPathGlobal] = getDataPaths(wrapper);
  migrateLegacyGlobalPath(dataPath, dataPathGlobal, logger);
  WebUiDataRuntime.setQQDataPath(dataPath);
  const systemPlatform = getPlatformType();

  if (!basicInfoWrapper.QQVersionAppid || !basicInfoWrapper.QQVersionQua) throw new Error('QQVersionAppid or QQVersionQua  is not defined');

  await initializeEngine(engine, basicInfoWrapper, dataPathGlobal, systemPlatform, systemVersion);
  await initializeLoginService(loginService, basicInfoWrapper, dataPathGlobal, systemVersion, deviceName);
  handleProxy(session, logger);

  let quickLoginUin: string | undefined;
  try {
    const args = process.argv;
    const qIndex = args.findIndex(arg => arg === '-q' || arg === '--qq');
    if (qIndex !== -1 && qIndex + 1 < args.length) {
      quickLoginUin = args[qIndex + 1];
    }
  } catch (error) {
    logger.logWarn('解析命令行参数失败，无法使用快速登录功能', error);
  }

  const historyLoginList = (await loginService.getLoginList()).LocalLoginInfoList;

  // 扫码登录是在启动之后才完成的，QQ 到那时才把账号写入本地快捷登录记录。
  // 不主动刷新的话，这个列表会一直停在启动时的空快照，
  // 登录页的“快速登录”就永远是空的。定时刷新要放在登录之前启动，
  // 否则未登录时这段代码根本不会执行。
  // 登录成功的账号名单，供登录页在 QQ 清空快捷登录记录后仍能展示
  const writeLoginRoster = async (entries: Array<{ uin: string; nick?: string; faceUrl?: string; }>) => {
    if (!entries.length) return;
    try {
      const rosterPath = path.join(pathWrapper.configPath, 'login-roster.json');
      let roster: Record<string, unknown> = {};
      try {
        roster = JSON.parse(fs.readFileSync(rosterPath, 'utf-8')) || {};
      } catch (_e) {
        roster = {};
      }
      let changed = false;
      for (const entry of entries) {
        const key = String(entry.uin || '');
        if (!/^\d{5,12}$/.test(key)) continue;
        const prev = roster[key] as { nick?: string; faceUrl?: string; lastLoginAt?: number } | undefined;
        // 临时消息里的昵称/头像可能为空，不要用空值覆盖已有信息
        const nextNick = entry.nick || prev?.nick || '';
        const nextFace = entry.faceUrl || prev?.faceUrl || '';
        // 内容没变化就不重写文件，这个函数每 30 秒会被调一次
        if (!prev || prev.nick !== nextNick || prev.faceUrl !== nextFace) changed = true;
        roster[key] = {
          uin: key,
          nick: nextNick,
          faceUrl: nextFace,
          lastLoginAt: prev?.lastLoginAt || Date.now(),
        };
      }
      if (changed) {
        fs.writeFileSync(rosterPath, JSON.stringify(roster, null, 2), 'utf-8');
      }
    } catch (e) {
      logger.logWarn('[hulibot] 写入登录账号名单失败', e);
    }
  };

  const refreshQuickLoginList = async () => {
    try {
      const res = await loginService.getLoginList();
      const list = (res?.LocalLoginInfoList || []).filter((item) => item.isQuickLogin);
      WebUiDataRuntime.setQQQuickLoginList(list.map((item) => item.uin.toString()));
      WebUiDataRuntime.setQQNewLoginList(list);
      // 顺手把这些号写进本地名单，令牌失效后登录页仍能显示
      await writeLoginRoster(list.map((item) => ({
        uin: String(item.uin),
        nick: String(item.nickName || ''),
        faceUrl: String(item.faceUrl || ''),
      })));
    } catch (e) {
      logger.logWarn('刷新快速登录列表失败', e);
    }
  };
  setInterval(() => { refreshQuickLoginList(); }, 30000);

  const dataTimestape = new Date().getTime().toString();
  o3Service.reportAmgomWeather('login', 'a1', [dataTimestape, '0', '0']);

  const selfInfo = await handleLogin(loginService, logger, pathWrapper, quickLoginUin, historyLoginList);

  // 登录完成后再立即刷新一次，不必等下一个定时周期
  await refreshQuickLoginList();

  // 把登录成功的账号记一份本地名单。
  // QQ 在令牌失效后会把这个号从快捷登录列表里删掉，
  // 有了这份名单，登录页至少能把号显示出来，点一下再报具体失败原因。
  await writeLoginRoster([{
    uin: String(selfInfo.uin || ''),
    nick: String(selfInfo.nick || ''),
    faceUrl: String((selfInfo as unknown as { faceUrl?: string }).faceUrl || ''),
  }]);

  // 登录成功后通知 Master 进程（用于切换崩溃重试策略）
  if (typeof process.send === 'function') {
    process.send({ type: 'login-success' });
    logger.log('[hulibot] 已通知主进程登录成功');
  }

  const amgomDataPiece = 'eb1fd6ac257461580dc7438eb099f23aae04ca679f4d88f53072dc56e3bb1129';
  o3Service.setAmgomDataPiece(basicInfoWrapper.QQVersionAppid, new Uint8Array(Buffer.from(amgomDataPiece, 'hex')));

  let guid = loginService.getMachineGuid();
  guid = guid.slice(0, 8) + '-' + guid.slice(8, 12) + '-' + guid.slice(12, 16) + '-' + guid.slice(16, 20) + '-' + guid.slice(20);
  o3Service.reportAmgomWeather('login', 'a6', [dataTimestape, '184', '329']);

  const sessionConfig = await genSessionConfig(
    guid,
    basicInfoWrapper.QQVersionAppid,
    basicInfoWrapper.getFullQQVersion(),
    selfInfo.uin,
    selfInfo.uid,
    dataPath
  );

  await initializeSession(session, sessionConfig, startupSession);

  const accountDataPath = path.resolve(dataPath, './hulibot/data');
  // 判断dataPath是否为根目录 或者 D:/ 之类的盘目录
  if (dataPath !== '/' && /^[a-zA-Z]:\\$/.test(dataPath) === false) {
    try {
      fs.mkdirSync(accountDataPath, { recursive: true });
    } catch (error) {
      logger.logError('创建accountDataPath失败', error);
    }
  }

  logger.logDebug('本账号数据/缓存目录：', accountDataPath);

  const shell = new HulibotShell(
    wrapper,
    session,
    logger,
    selfInfo,
    basicInfoWrapper,
    pathWrapper,
    nativePacketHandler,
    napi2nativeLoader
  );
  // 将捕获的 passphrase 设置到 core 上，供 DatabaseApi 使用
  if (dbPassphrase) {
    shell.core.dbPassphrase = dbPassphrase;
  }
  await shell.InitHulibot();
}

export class HulibotShell {
  readonly core: HulibotCore;
  readonly context: InstanceContext;

  constructor (
    wrapper: WrapperNodeApi,
    session: NodeIQQNTWrapperSession,
    logger: LogWrapper,
    selfInfo: SelfInfo,
    basicInfoWrapper: QQBasicInfoWrapper,
    pathWrapper: HulibotPathWrapper,
    packetHandler: NativePacketHandler,
    napi2nativeLoader: Napi2NativeLoader
  ) {
    this.context = {
      packetHandler,
      napi2nativeLoader,
      workingEnv: HulibotCoreWorkingEnv.Shell,
      wrapper,
      session,
      logger,
      basicInfoWrapper,
      pathWrapper,
    };
    this.core = new HulibotCore(this.context, selfInfo);
  }

  async InitHulibot () {
    await this.core.initCore();

    // // 测试 DatabaseApi
    // if (this.core.dbPassphrase) {
    //   const dbApi = this.core.apis.DatabaseApi;
    //   const sqliteOk = await dbApi.isSqliteAvailable();
    //   if (sqliteOk) {
    //     try {
    //       const result = dbApi.readDatabase('nt_msg.db');
    //       if (result) {
    //         this.context.logger.log('[hulibot] [Database] nt_msg.db:\n' + dbApi.formatResults([result]));
    //       }
    //     } catch (e) {
    //       this.context.logger.logError('[hulibot] [Database] 读取失败:', e);
    //     }
    //   }
    // }

    // 监听下线并同步到 WebUI
    // KickedOffLine：账号被踢下线；SelfOffline：静默离线（服务端会话语义失效但无通知）。
    // 两者复用同一条恢复链路：同步 WebUI -> 重启 Worker -> 快速登录。
    const handleOffline = createOfflineRecovery({
      isOnline: () => this.core.selfInfo.online === true,
      onOffline: (tips) => {
        WebUiDataRuntime.setQQLoginStatus(false);
        // 下线后的二维码已失效，绝不能继续交给页面展示或扫码。
        WebUiDataRuntime.setQQLoginQrcodeURL('');
        WebUiDataRuntime.setQQLoginError(tips);
        WebUiDataRuntime.setQQLoginPhase('reconnecting');
      },
      onRecovered: () => {
        WebUiDataRuntime.setQQLoginStatus(true);
        WebUiDataRuntime.setQQLoginError('');
        WebUiDataRuntime.setQQLoginPhase('ready');
      },
      restart: async (tips) => {
        try {
          const restartResult = await WebUiDataRuntime.requestRestartProcess();
          this.context.logger.logWarn('[Core] [Login] 账号已离线，正在重启 Worker 以重新创建 QQ 登录服务', restartResult);
          if (restartResult.result) return true;
          WebUiDataRuntime.setQQLoginPhase('offline');
          WebUiDataRuntime.setQQLoginError(`${tips}\n登录服务重启失败：${restartResult.message}`);
        } catch (error) {
          WebUiDataRuntime.setQQLoginPhase('offline');
          WebUiDataRuntime.setQQLoginError(`${tips}\n登录服务重启失败：${(error as Error).message}`);
        }
        return false;
      },
    });
    this.core.event.on('KickedOffLine', (tips: string) => handleOffline(tips, false));
    this.core.event.on('SelfOffline', (tips: string) => handleOffline(tips, true));
    // 使用 HulibotAdapterManager 统一管理协议适配器
    const adapterManager = new HulibotAdapterManager(this.core, this.context, this.context.pathWrapper);
    await adapterManager.initAdapters()
      .catch(e => this.context.logger.logError('初始化协议适配器失败', e));
    // 注册 OneBot 适配器到 WebUiDataRuntime，供调试功能使用
    const oneBotAdapter = adapterManager.getOneBotAdapter();
    if (oneBotAdapter) {
      WebUiDataRuntime.setOneBotContext(oneBotAdapter);
      if (WebUiDataRuntime.getQQLoginStatus()) {
        WebUiDataRuntime.setQQLoginPhase('ready');
      }
    }
  }
}
