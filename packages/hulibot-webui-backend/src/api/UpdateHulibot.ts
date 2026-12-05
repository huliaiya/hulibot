import { RequestHandler } from 'express';
import { sendSuccess, sendError } from '@/hulibot-webui-backend/src/utils/response';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import compressing from 'compressing';
import { webUiPathWrapper, webUiLogger } from '../../index';
import { HulibotPathWrapper } from '@/hulibot-common/src/path';
import { WebUiDataRuntime } from '@/hulibot-webui-backend/src/helper/Data';
import { HulibotCoreWorkingEnv } from '@/hulibot-webui-backend/src/types';
import {
  getGitHubRelease,
  findAvailableDownloadUrl,
} from '@/hulibot-common/src/mirror';
import { ILogWrapper } from '@/hulibot-common/src/log-interface';
import { RequestUtil } from 'hulibot-common/src/request';
import { getUpdateAuthHeader } from '@/hulibot-webui-backend/src/helper/UpdateAuth';

// 更新请求体接口
interface UpdateRequestBody {
  /** 要更新到的版本 tag，如 "v4.9.9"，不传则更新到最新版本 */
  targetVersion?: string;
  /** 是否强制更新（即使是降级也更新） */
  force?: boolean;
  /** 指定使用的镜像 */
  mirror?: string;
}

// 更新配置文件接口
interface UpdateConfig {
  version: string;
  updateTime: string;
  files: Array<{
    sourcePath: string;
    targetPath: string;
    backupPath?: string;
  }>;
  changelog?: string;
}

// 需要跳过更新的文件
const SKIP_UPDATE_FILES = [
  'HulibotWinBootMain.exe',
  'HulibotWinBootHook.dll',
  'quickLoginExample.bat',
];

// 更新时若文件已存在则保留（不覆盖）的用户配置文件（使用相对路径精确匹配）
// 这些文件保存了用户的自定义设置，更新时应予以保留；
// 新增的配置项将在运行时通过 TypeBox schema 默认值自动填充，用户不会错过新配置选项。
const PRESERVE_USER_CONFIG_RELATIVE_PATHS = new Set([
  path.normalize('config/hulibot.json'),
  // WebUI 密码、访问令牌、通行密钥、授权码与插件启停状态，更新时必须保留。
  path.normalize('config/webui.json'),
  path.normalize('config/webui-runtime.json'),
  path.normalize('config/passkey.json'),
  path.normalize('config/update-auth.json'),
  path.normalize('config/plugins.json'),
  path.normalize('config/login-roster.json'),
]);

const HULIBOT_DEPLOY_MODE = (process.env['HULIBOT_DEPLOY_MODE'] || 'native').toLowerCase();
const HULIBOT_DATA_DIR = process.env['HULIBOT_WORKDIR'] || '/data';
const UPDATE_REQUEST_PATH = path.join(HULIBOT_DATA_DIR, 'update-request');
const UPDATE_STATUS_PATH = path.join(HULIBOT_DATA_DIR, 'update-status.json');

/**
 * 递归扫描目录中的所有文件
 */
function scanFilesRecursively (dirPath: string, basePath: string = dirPath): Array<{
  sourcePath: string;
  relativePath: string;
}> {
  const files: Array<{
    sourcePath: string;
    relativePath: string;
  }> = [];

  const items = fs.readdirSync(dirPath);

  for (const item of items) {
    const fullPath = path.join(dirPath, item);
    const relativePath = path.relative(basePath, fullPath);
    const stat = fs.lstatSync(fullPath);

    if (stat.isSymbolicLink()) {
      // 跳过符号链接，避免潜在的路径穿越风险
      continue;
    } else if (stat.isDirectory()) {
      // 递归扫描子目录
      files.push(...scanFilesRecursively(fullPath, basePath));
    } else if (stat.isFile()) {
      files.push({
        sourcePath: fullPath,
        relativePath,
      });
    }
  }

  return files;
}

// 注：镜像配置已迁移到 @/hulibot-common/src/mirror 模块统一管理

/**
 * 下载文件（带进度和重试）
 * 私有仓库的 release 资产需要带 Authorization 头；GitHub 会重定向到临时签名地址，
 * 重定向后的域名（objects.githubusercontent.com）不能带 GitHub token，否则会 401。
 */
async function downloadFile (url: string, dest: string, authHeader?: string, redirects = 0): Promise<void> {
  if (redirects > 5) {
    throw new Error('下载重定向次数过多');
  }
  webUiLogger?.log('[Hulibot Update] Starting download from:', url);
  return await new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      try {
        if (fs.existsSync(dest)) fs.unlinkSync(dest);
      } catch {
        // 忽略清理失败
      }
    };
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const headers: Record<string, string> = { 'User-Agent': 'Hulibot-WebUI' };
    if (authHeader) {
      headers['Authorization'] = authHeader;
      // API 资产地址默认返回 JSON 元数据，必须显式要求二进制流
      headers['Accept'] = 'application/octet-stream';
    }

    const request = https.get(url, { headers }, (res) => {
      webUiLogger?.log('[Hulibot Update] Response status:', res.statusCode);
      webUiLogger?.log('[Hulibot Update] Content-Type:', res.headers['content-type']);

      if (res.statusCode === 302 || res.statusCode === 301 || res.statusCode === 307 || res.statusCode === 308) {
        const location = res.headers.location;
        res.resume();
        if (!location) {
          fail(new Error('重定向响应缺少 Location'));
          return;
        }
        webUiLogger?.log('[Hulibot Update] Following redirect to:', location);
        // 重定向后的地址是临时签名 URL，不能再携带 GitHub 认证头
        downloadFile(location, dest, undefined, redirects + 1).then(() => {
          if (!settled) {
            settled = true;
            resolve();
          }
        }, fail);
        return;
      }

      if (res.statusCode !== 200) {
        res.resume();
        fail(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
        return;
      }

      const file = fs.createWriteStream(dest);
      file.on('error', (error) => {
        file.destroy();
        fail(error);
      });
      res.on('error', fail);
      res.on('aborted', () => fail(new Error('下载连接中断')));
      file.on('finish', () => {
        if (settled) return;
        settled = true;
        file.close(() => resolve());
      });
      res.pipe(file);
    });

    request.on('error', fail);
    request.setTimeout(30_000, () => {
      request.destroy(new Error('下载超时'));
    });
  });
}

let updateInProgress = false;

export const UpdateHulibotHandler: RequestHandler = async (req, res) => {
  try {
    // Docker 部署的应用目录是只读的，必须在宿主机重建镜像；直接覆盖文件会失败。
    if (HULIBOT_DEPLOY_MODE === 'docker') {
      sendError(res, 'Docker 部署请使用「Docker 更新」在宿主机重建容器，不能直接覆盖容器内文件');
      return;
    }
    if (updateInProgress) {
      sendError(res, '已有更新任务正在进行，请稍后重试');
      return;
    }
    updateInProgress = true;

    // 从请求体获取目标版本（可选）
    const { targetVersion, force, mirror } = req.body as UpdateRequestBody;

    // 确定要下载的文件名
    const ReleaseName = WebUiDataRuntime.getWorkingEnv() === HulibotCoreWorkingEnv.Framework ? 'Hulibot.Framework.zip' : 'Hulibot.Shell.zip';

    // 确定目标版本 tag
    // 如果指定了版本，使用指定版本；否则使用 'latest'
    const targetTag = targetVersion || 'latest';
    webUiLogger?.log(`[Hulibot Update] Target version: ${targetTag}`);

    // 检查是否是 action 临时版本
    const isActionVersion = targetTag.startsWith('action-');
    let downloadUrl: string;
    let actualVersion: string;
    // 私有仓库的资产下载地址走 API 接口，需要带认证头
    let isPrivateAsset = false;

    // 已授权时使用带认证的请求，私有仓库需要 token 才能读取 release
    const authHeader = getUpdateAuthHeader();

    if (isActionVersion) {
      // 处理 action 临时版本
      const runId = parseInt(targetTag.replace('action-', ''));
      if (isNaN(runId)) {
        throw new Error(`Invalid action version format: ${targetTag}`);
      }

      webUiLogger?.log(`[Hulibot Update] Downloading action artifact from run: ${runId}`);

      // 根据当前工作环境确定 artifact 名称
      const artifactName = ReleaseName.replace('.zip', ''); // hulibot.Framework 或 hulibot.Shell

      // Action artifacts 通过 nightly.link 下载
      // 格式：https://nightly.link/{owner}/{repo}/actions/runs/{run_id}/{artifact_name}.zip
      const baseUrl = `https://nightly.link/huliaiya/hulibot/actions/runs/${runId}/${artifactName}.zip`;
      actualVersion = targetTag;

      webUiLogger?.log(`[Hulibot Update] Action artifact URL: ${baseUrl}`);

      // 使用 mirror 模块查找可用的 nightly.link 镜像
      try {
        downloadUrl = await findAvailableDownloadUrl(baseUrl, {
          validateContent: true,
          minFileSize: 1024 * 1024,
          timeout: 10000,
          customMirror: mirror,
        });
        webUiLogger?.log(`[Hulibot Update] Using download URL: ${downloadUrl}`);
      } catch (_error) {
        // 如果镜像都不可用，直接使用原始 URL
        webUiLogger?.logWarn('[Hulibot Update] All nightly.link mirrors failed, using original URL');
        downloadUrl = baseUrl;
      }
    } else {
      // 处理标准 release 版本
      // 已授权（私有仓库）：通过 GitHub API 取 release 信息和真实资产下载地址
      if (authHeader) {
        webUiLogger?.log('[Hulibot Update] Authorized mode, resolving release via GitHub API');
        const apiTagPath = targetTag === 'latest' ? 'latest' : `tags/${targetTag}`;
        const apiUrl = `https://api.github.com/repos/huliaiya/hulibot/releases/${apiTagPath}`;
        const releaseInfo = await RequestUtil.HttpGetJson<{
          tag_name: string;
          assets: Array<{ name: string; url: string; browser_download_url: string; }>;
        }>(apiUrl, 'GET', undefined, {
          'User-Agent': 'Hulibot-WebUI',
          Accept: 'application/vnd.github+json',
          Authorization: authHeader,
        });

        const asset = (releaseInfo.assets || []).find(a => a.name === ReleaseName);
        if (!asset) {
          throw new Error(`未找到${ReleaseName}文件`);
        }

        actualVersion = releaseInfo.tag_name;
        // 私有仓库的 browser_download_url 无法匿名访问，用 API 资产接口
        downloadUrl = asset.url;
        isPrivateAsset = true;
        webUiLogger?.log(`[Hulibot Update] Private asset url: ${downloadUrl}`);
      } else {
        // 使用 mirror 模块获取 release 信息（不依赖 API）
        // 通过 assetNames 参数直接构建下载 URL，避免调用 GitHub API
        const release = await getGitHubRelease('huliaiya', 'hulibot', targetTag, {
          assetNames: [ReleaseName, 'Hulibot.Framework.zip', 'Hulibot.Shell.zip'],
          fetchChangelog: false, // 不需要 changelog，避免 API 调用
          mirror,
        });

        const shellZipAsset = release.assets.find(asset => asset.name === ReleaseName);
        if (!shellZipAsset) {
          throw new Error(`未找到${ReleaseName}文件`);
        }

        actualVersion = release.tag_name;

        // 使用 mirror 模块查找可用的下载 URL
        // 启用内容验证，确保返回的是有效文件而非错误页面
        downloadUrl = await findAvailableDownloadUrl(shellZipAsset.browser_download_url, {
          validateContent: true,           // 验证 Content-Type 和状态码
          minFileSize: 1024 * 1024,        // 最小 1MB，确保不是错误页面
          timeout: 10000,                  // 10秒超时
          customMirror: mirror,
        });
      }
    }

    // 检查是否需要强制更新（降级警告）
    const currentVersion = WebUiDataRuntime.GetHulibotVersion();
    webUiLogger?.log(`[Hulibot Update] Current version: ${currentVersion}, Target version: ${actualVersion}`);

    if (!force && currentVersion && !isActionVersion) {
      // 简单的版本比较（可选的降级保护）
      const parseVersion = (v: string): [number, number, number] => {
        const match = v.match(/^v?(\d+)\.(\d+)\.(\d+)/);
        if (!match) return [0, 0, 0];
        return [parseInt(match[1] || '0'), parseInt(match[2] || '0'), parseInt(match[3] || '0')];
      };
      const [currMajor, currMinor, currPatch] = parseVersion(currentVersion);
      const [targetMajor, targetMinor, targetPatch] = parseVersion(actualVersion);

      const isDowngrade =
        targetMajor < currMajor ||
        (targetMajor === currMajor && targetMinor < currMinor) ||
        (targetMajor === currMajor && targetMinor === currMinor && targetPatch < currPatch);

      if (isDowngrade) {
        webUiLogger?.log(`[Hulibot Update] Downgrade from ${currentVersion} to ${actualVersion}, force=${force}`);
        // 不阻止降级，只是记录日志
      }
    }

    webUiLogger?.log(`[Hulibot Update] Updating to version: ${actualVersion}`);

    // 创建临时目录
    const tempDir = path.join(webUiPathWrapper.binaryPath, './temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    webUiLogger?.log(`[Hulibot Update] Using download URL: ${downloadUrl}`);

    // 下载zip
    const zipPath = path.join(tempDir, 'hulibot-latest.zip');
    webUiLogger?.log('[Hulibot Update] Saving to:', zipPath);
    await downloadFile(downloadUrl, zipPath, isPrivateAsset ? authHeader : undefined);

    // 检查文件大小
    const stats = fs.statSync(zipPath);
    webUiLogger?.log('[Hulibot Update] Downloaded file size:', stats.size, 'bytes');

    // 解压到临时目录
    const extractPath = path.join(tempDir, 'hulibot-extract');
    webUiLogger?.log('[Hulibot Update] Extracting to:', extractPath);
    await compressing.zip.uncompress(zipPath, extractPath);

    // 获取解压后的实际内容目录（Hulibot.Shell.zip直接包含文件，无额外根目录）
    const sourcePath = extractPath;

    // 执行更新操作
    try {
      // 扫描需要更新的文件
      const allFiles = scanFilesRecursively(sourcePath);
      const failedFiles: Array<{
        sourcePath: string;
        targetPath: string;
      }> = [];

      // 先尝试直接替换文件
      const resolvedBinaryPath = path.resolve(webUiPathWrapper.binaryPath);
      for (const fileInfo of allFiles) {
        // 防止路径穿越攻击：确保目标路径严格位于 binaryPath 子目录内
        const targetFilePath = path.resolve(webUiPathWrapper.binaryPath, fileInfo.relativePath);
        if (!targetFilePath.startsWith(resolvedBinaryPath + path.sep)) {
          webUiLogger?.logWarn(`[Hulibot Update] Skipping suspicious path: ${fileInfo.relativePath}`);
          continue;
        }

        const normalizedRelativePath = path.normalize(fileInfo.relativePath);

        // 跳过指定的文件
        if (SKIP_UPDATE_FILES.includes(path.basename(fileInfo.relativePath))) {
          webUiLogger?.log(`[Hulibot Update] Skipping update for ${fileInfo.relativePath}`);
          continue;
        }

        // 保留已存在的用户配置文件，避免覆盖用户设置
        if (PRESERVE_USER_CONFIG_RELATIVE_PATHS.has(normalizedRelativePath) && fs.existsSync(targetFilePath)) {
          webUiLogger?.log(`[Hulibot Update] Preserving existing user config: ${fileInfo.relativePath}`);
          continue;
        }

        try {
          // 确保目标目录存在
          const targetDir = path.dirname(targetFilePath);
          if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
          }

          // 先写临时文件再重命名，避免复制中途失败导致旧文件被删、程序无法启动。
          const tempTarget = `${targetFilePath}.update-${process.pid}`;
          fs.copyFileSync(fileInfo.sourcePath, tempTarget);
          try {
            fs.renameSync(tempTarget, targetFilePath);
          } catch (renameError) {
            // Windows 下目标存在时 rename 可能失败，退回删除后重命名。
            if (fs.existsSync(targetFilePath)) {
              fs.unlinkSync(targetFilePath);
            }
            fs.renameSync(tempTarget, targetFilePath);
            webUiLogger?.logWarn('[Hulibot Update] Fallback replace after rename failure:', renameError);
          }
        } catch (error) {
          // 如果替换失败，添加到失败列表
          webUiLogger?.logError(`[Hulibot Update] Failed to update ${targetFilePath}, will retry on next startup:`, error);
          failedFiles.push({
            sourcePath: fileInfo.sourcePath,
            targetPath: targetFilePath,
          });
        }
      }

      // 如果有替换失败的文件，创建更新配置文件
      if (failedFiles.length > 0) {
        const updateConfig: UpdateConfig = {
          version: actualVersion,
          updateTime: new Date().toISOString(),
          files: failedFiles,
          changelog: '',
        };

        // 保存更新配置文件
        const configPath = path.join(webUiPathWrapper.configPath, 'hulibot-update.json');
        fs.writeFileSync(configPath, JSON.stringify(updateConfig, null, 2));
        webUiLogger?.log(`[Hulibot Update] Update config saved for ${failedFiles.length} failed files: ${configPath}`);
      }

      // 发送成功响应
      const message = failedFiles.length > 0
        ? `更新完成，重启应用以应用剩余${failedFiles.length}个文件的更新`
        : '更新完成';
      sendSuccess(res, {
        status: 'completed',
        message,
        newVersion: actualVersion,
        failedFilesCount: failedFiles.length,
      });
    } catch (error) {
      webUiLogger?.logError('[Hulibot Update] 更新失败:', error);
      sendError(res, '更新失败: ' + (error instanceof Error ? error.message : '未知错误'));
    }
  } catch (error: any) {
    webUiLogger?.logError('[Hulibot Update] 更新失败:', error);
    sendError(res, '更新失败: ' + error.message);
  } finally {
    updateInProgress = false;
  }
};

// 注：getLatestRelease 已移除，现在使用 mirror 模块的 getGitHubRelease

/**
 * 应用待处理的更新（在应用启动时调用）
 */
export async function applyPendingUpdates (webUiPathWrapper: HulibotPathWrapper, logger: ILogWrapper): Promise<void> {
  const configPath = path.join(webUiPathWrapper.configPath, 'hulibot-update.json');

  if (!fs.existsSync(configPath)) {
    // logger.log('[Hulibot Update] No pending updates found');
    return;
  }

  try {
    logger.log('[Hulibot Update] Applying pending updates...');
    const updateConfig: UpdateConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

    const remainingFiles: Array<{
      sourcePath: string;
      targetPath: string;
    }> = [];

    for (const file of updateConfig.files) {
      try {
        // 检查源文件是否存在
        if (!fs.existsSync(file.sourcePath)) {
          logger.logWarn(`[Hulibot Update] Source file not found: ${file.sourcePath}`);
          continue;
        }

        // 确保目标目录存在
        const targetDir = path.dirname(file.targetPath);
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }

        // 尝试替换文件
        if (fs.existsSync(file.targetPath)) {
          fs.unlinkSync(file.targetPath); // 删除旧文件
        }
        fs.copyFileSync(file.sourcePath, file.targetPath);
        logger.log(`[Hulibot Update] Updated ${path.basename(file.targetPath)} on startup`);
      } catch (error) {
        logger.logError(`[Hulibot Update] Failed to update ${file.targetPath} on startup:`, error);
        // 如果仍然失败，保留在列表中
        remainingFiles.push(file);
      }
    }

    // 如果还有失败的文件，更新配置文件
    if (remainingFiles.length > 0) {
      const updatedConfig: UpdateConfig = {
        ...updateConfig,
        files: remainingFiles,
      };
      fs.writeFileSync(configPath, JSON.stringify(updatedConfig, null, 2));
      logger.log(`[Hulibot Update] ${remainingFiles.length} files still pending update`);
    } else {
      // 所有文件都成功更新，删除配置文件
      fs.unlinkSync(configPath);
      logger.log('[Hulibot Update] All pending updates applied successfully');
    }
  } catch (error) {
    logger.logError('[Hulibot Update] Failed to apply pending updates:', error);
  }
}

// ==================== Docker 宿主机更新 ====================

interface DockerUpdateStatus {
  state: 'idle' | 'running' | 'success' | 'failed';
  message?: string;
  mode?: 'pull' | 'no-pull';
  updatedAt?: string;
}

export const RequestDockerUpdateHandler: RequestHandler = (req, res) => {
  try {
    if (HULIBOT_DEPLOY_MODE !== 'docker') {
      sendError(res, '当前不是 Docker 部署，无法使用宿主机更新');
      return;
    }

    if (fs.existsSync(UPDATE_STATUS_PATH)) {
      try {
        const current = JSON.parse(fs.readFileSync(UPDATE_STATUS_PATH, 'utf8')) as DockerUpdateStatus;
        const updatedAt = current.updatedAt ? Date.parse(current.updatedAt) : NaN;
        const stale = !Number.isFinite(updatedAt) || Date.now() - updatedAt > 30 * 60 * 1000;
        if (current.state === 'running' && !stale) {
          sendError(res, '已有更新任务正在进行');
          return;
        }
      } catch {
        // 状态文件损坏时忽略，继续提交新任务
      }
    }

    const requestedMode = req.body?.mode === 'no-pull' ? 'no-pull' : 'pull';
    fs.mkdirSync(HULIBOT_DATA_DIR, { recursive: true });
    // 先写入 running 状态，避免页面在宿主机接手前读到上一次的成功状态。
    fs.writeFileSync(UPDATE_STATUS_PATH, JSON.stringify({
      state: 'running',
      message: '更新任务已提交，等待宿主机处理',
      mode: requestedMode,
      updatedAt: new Date().toISOString(),
    }), 'utf8');
    fs.writeFileSync(UPDATE_REQUEST_PATH, requestedMode + '\n', 'utf8');
    webUiLogger?.log('[Hulibot Update] Docker update requested: ' + requestedMode);
    sendSuccess(res, {
      mode: requestedMode,
      requestedAt: new Date().toISOString(),
    });
  } catch (error) {
    // 提交失败时清理可能已写入的 running 状态，避免页面长时间停留在“更新中”。
    try {
      fs.writeFileSync(UPDATE_STATUS_PATH, JSON.stringify({
        state: 'failed',
        message: '提交更新任务失败: ' + (error as Error).message,
        updatedAt: new Date().toISOString(),
      }), 'utf8');
    } catch {
      // 忽略清理失败
    }
    sendError(res, '提交更新任务失败: ' + (error as Error).message);
  }
};

export const GetDockerUpdateStatusHandler: RequestHandler = (_req, res) => {
  try {
    if (!fs.existsSync(UPDATE_STATUS_PATH)) {
      sendSuccess(res, {
        state: 'idle',
        message: '暂无更新任务',
      } as DockerUpdateStatus);
      return;
    }

    const status = JSON.parse(fs.readFileSync(UPDATE_STATUS_PATH, 'utf8')) as DockerUpdateStatus;
    sendSuccess(res, status);
  } catch (error) {
    sendError(res, '读取更新状态失败: ' + (error as Error).message);
  }
};
