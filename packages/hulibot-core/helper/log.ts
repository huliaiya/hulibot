import winston, { format, transports } from 'winston';
import { truncateString } from 'hulibot-common/src/helper';
import path from 'node:path';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import { NTMsgAtType, ChatType, ElementType, MessageElement, RawMessage, SelfInfo } from '@/hulibot-core/index';
import { ILogWrapper } from 'hulibot-common/src/log-interface';
import EventEmitter from 'node:events';

const ERROR_LOG_FILE_RE = /^error-\d{4}-\d{2}-\d{2}\.log$/;
const ERROR_MESSAGE_RE = /\b(?:error|exception|traceback|fatal|panic|crash|uncaught|unhandled|stack trace)\b/i;
const ERROR_MESSAGE_CJK_RE = /(?:错误|异常|失败|崩溃|报错)/;

function getDateKey (date: Date) {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getErrorLineTimestamp (date: Date) {
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const seconds = date.getSeconds().toString().padStart(2, '0');
  const milliseconds = date.getMilliseconds().toString().padStart(3, '0');
  return `${getDateKey(date)} ${hours}:${minutes}:${seconds}.${milliseconds}`;
}

export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  FATAL = 'fatal',
}

function getFormattedTimestamp () {
  const now = new Date();
  const year = now.getFullYear();
  const month = (now.getMonth() + 1).toString().padStart(2, '0');
  const day = now.getDate().toString().padStart(2, '0');
  const hours = now.getHours().toString().padStart(2, '0');
  const minutes = now.getMinutes().toString().padStart(2, '0');
  const seconds = now.getSeconds().toString().padStart(2, '0');
  const milliseconds = now.getMilliseconds().toString().padStart(3, '0');
  return `${year}-${month}-${day}_${hours}-${minutes}-${seconds}.${milliseconds}`;
}

const logEmitter = new EventEmitter();
export type LogListener = (msg: string) => void;
class Subscription {
  public static MAX_HISTORY = 100;
  public static history: string[] = [];

  subscribe (listener: LogListener) {
    for (const history of Subscription.history) {
      try {
        listener(history);
      } catch {
        // ignore
      }
    }
    logEmitter.on('log', listener);
  }

  unsubscribe (listener: LogListener) {
    logEmitter.off('log', listener);
  }

  notify (msg: string) {
    logEmitter.emit('log', msg);
    if (Subscription.history.length >= Subscription.MAX_HISTORY) {
      Subscription.history.shift();
    }
    Subscription.history.push(msg);
  }
}

export const logSubscription = new Subscription();

export class LogWrapper implements ILogWrapper {
  fileLogEnabled = false;
  consoleLogEnabled = true;
  logger: winston.Logger;

  private logPath: string;
  private fileTransportAdded = false;
  private fileLogLevel: string = LogLevel.DEBUG;
  private logDir: string;
  private errorLogEnabled = false;
  private errorLogRetentionDays = 7;
  private errorLogDateKey = '';

  constructor (logDir: string) {
    const filename = `${getFormattedTimestamp()}.log`;
    this.logDir = logDir;
    this.logPath = path.join(logDir, filename);

    this.logger = winston.createLogger({
      level: 'debug',
      format: format.combine(
        format.timestamp({ format: 'MM-DD HH:mm:ss' }),
        format.printf(({ timestamp, level, message, ...meta }) => {
          const userInfo = meta['userInfo'] ? `${meta['userInfo']} | ` : '';
          return `${timestamp} [${level}] ${userInfo}${message}`;
        })
      ),
      transports: [
        new transports.Console({
          format: format.combine(
            format.colorize(),
            format.printf(({ timestamp, level, message, ...meta }) => {
              const userInfo = meta['userInfo'] ? `${meta['userInfo']} | ` : '';
              return `${timestamp} [${level}] ${userInfo}${message}`;
            })
          ),
        }),
      ],
    });

    this.setLogSelfInfo({ nick: '', uid: '' });
    this.cleanOldLogs(logDir);
  }

  cleanOldLogs (logDir: string) {
    const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    fs.readdir(logDir).then((files) => {
      files.forEach((file) => {
        if (ERROR_LOG_FILE_RE.test(file)) {
          return;
        }
        const filePath = path.join(logDir, file);
        this.deleteOldLogFile(filePath, oneWeekAgo);
      });
    }).catch((err) => {
      this.logError('Failed to read log directory', err);
    });
  }

  private deleteOldLogFile (filePath: string, oneWeekAgo: number) {
    fs.stat(filePath).then((stats) => {
      if (stats.mtime.getTime() < oneWeekAgo) {
        fs.unlink(filePath).catch((err) => {
          if (err) {
            if (err.code === 'ENOENT') {
              this.logWarn(`File already deleted: ${filePath}`);
            } else {
              this.logError('Failed to delete old log file', err);
            }
          } else {
            this.log(`Deleted old log file: ${filePath}`);
          }
        });
      }
    }).catch((err) => {
      this.logError('Failed to get file stats', err);
    });
  }

  setFileAndConsoleLogLevel (fileLogLevel: LogLevel, consoleLogLevel: LogLevel) {
    this.fileLogLevel = fileLogLevel;
    this.logger.transports.forEach((transport) => {
      if (transport instanceof transports.File) {
        transport.level = fileLogLevel;
      } else if (transport instanceof transports.Console) {
        transport.level = consoleLogLevel;
      }
    });
  }

  setLogSelfInfo (selfInfo: { nick: string; uid: string; }) {
    const userInfo = `${selfInfo.nick}`;
    this.logger.defaultMeta = { userInfo };
  }

  setFileLogEnabled (isEnabled: boolean) {
    this.fileLogEnabled = isEnabled;
    if (isEnabled && !this.fileTransportAdded) {
      this.fileTransportAdded = true;
      this.logger.add(new transports.File({
        filename: this.logPath,
        level: this.fileLogLevel,
        maxsize: 5 * 1024 * 1024, // 5MB
        maxFiles: 5,
      }));
    }
    this.logger.transports.forEach((transport) => {
      if (transport instanceof transports.File) {
        transport.silent = !isEnabled;
      }
    });
  }

  setConsoleLogEnabled (isEnabled: boolean) {
    this.consoleLogEnabled = isEnabled;
    this.logger.transports.forEach((transport) => {
      if (transport instanceof transports.Console) {
        transport.silent = !isEnabled;
      }
    });
  }

  setErrorLogOptions (isEnabled: boolean, retentionDays: number) {
    this.errorLogEnabled = isEnabled;
    this.errorLogRetentionDays = Number.isFinite(retentionDays)
      ? Math.min(365, Math.max(1, Math.floor(retentionDays)))
      : 7;
    this.errorLogDateKey = '';
    if (this.errorLogEnabled) {
      this.cleanOldErrorLogs();
    }
  }

  private looksLikeError (message: string) {
    return ERROR_MESSAGE_RE.test(message) || ERROR_MESSAGE_CJK_RE.test(message);
  }

  private writeErrorLog (level: string, message: string) {
    if (!this.errorLogEnabled) {
      return;
    }
    try {
      const now = new Date();
      const dateKey = getDateKey(now);
      fsSync.mkdirSync(this.logDir, { recursive: true });
      if (dateKey !== this.errorLogDateKey) {
        this.errorLogDateKey = dateKey;
        this.cleanOldErrorLogs();
      }
      const filePath = path.join(this.logDir, `error-${dateKey}.log`);
      fsSync.appendFileSync(filePath, `${getErrorLineTimestamp(now)} [${level}] ${message}\n`, 'utf8');
    } catch {
      // 错误日志自身失败时不能再次写入日志，避免递归
    }
  }

  private cleanOldErrorLogs () {
    const cutoff = Date.now() - this.errorLogRetentionDays * 24 * 60 * 60 * 1000;
    try {
      for (const file of fsSync.readdirSync(this.logDir)) {
        if (!ERROR_LOG_FILE_RE.test(file)) {
          continue;
        }
        const filePath = path.join(this.logDir, file);
        try {
          if (fsSync.statSync(filePath).mtimeMs < cutoff) {
            fsSync.unlinkSync(filePath);
          }
        } catch {
          // 单个文件删除失败不影响其它文件
        }
      }
    } catch {
      // 日志目录不存在等情况下忽略
    }
  }

  formatMsg (msg: any[]) {
    return msg
      .map((msgItem) => {
        if (msgItem instanceof Error) {
          return msgItem.stack;
        } else if (typeof msgItem === 'object') {
          // 使用紧凑 JSON，避免 pretty-print 在高频日志路径上带来的额外开销
          return JSON.stringify(truncateString(JSON.parse(JSON.stringify(msgItem))));
        }
        return msgItem;
      })
      .join(' ');
  }

  /**
   * 判断某个级别是否会被任何未静默的传输通道输出。
   * 与 winston 的过滤规则保持一致：通道未显式设置级别时回退到 logger 自身的级别。
   */
  private isLevelEnabled (level: string): boolean {
    const order: Record<string, number> = {
      [LogLevel.DEBUG]: 0,
      [LogLevel.INFO]: 1,
      [LogLevel.WARN]: 2,
      [LogLevel.ERROR]: 3,
      [LogLevel.FATAL]: 4,
    };
    const target = order[level] ?? 1;
    const fallback = order[this.logger.level as string] ?? 1;
    for (const transport of this.logger.transports) {
      if (transport.silent) continue;
      const transportLevel = order[transport.level as string] ?? fallback;
      if (transportLevel <= target) return true;
    }
    return false;
  }

  _log (level: LogLevel, ...args: any[]) {
    const normalLogEnabled = this.consoleLogEnabled || this.fileLogEnabled;
    if (!normalLogEnabled && !this.errorLogEnabled) {
      return;
    }
    // DEBUG 级别在默认配置下不会输出，跳过序列化以避免高频日志路径的额外开销
    if (level === LogLevel.DEBUG && !this.isLevelEnabled(LogLevel.DEBUG)) {
      return;
    }
    // eslint-disable-next-line no-control-regex
    const message = this.formatMsg(args).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]|\x1B\[[0-?]*[ -/]*[@-~]|\x1B/g, '');
    const isErrorLevel = level === LogLevel.ERROR || level === LogLevel.FATAL;
    const shouldRecordError = this.errorLogEnabled &&
      (isErrorLevel || this.looksLikeError(message));
    if (normalLogEnabled) {
      this.logger.log(level, message);
    }
    if (shouldRecordError) {
      this.writeErrorLog(level, message);
    }
    if (normalLogEnabled || shouldRecordError) {
      logSubscription.notify(JSON.stringify({ level, message }));
    }
  }

  log (...args: any[]) {
    this._log(LogLevel.INFO, ...args);
  }

  logDebug (...args: any[]) {
    this._log(LogLevel.DEBUG, ...args);
  }

  logError (...args: any[]) {
    this._log(LogLevel.ERROR, ...args);
  }

  logWarn (...args: any[]) {
    this._log(LogLevel.WARN, ...args);
  }

  logFatal (...args: any[]) {
    this._log(LogLevel.FATAL, ...args);
  }

  logMessage (msg: RawMessage, selfInfo: SelfInfo) {
    const isSelfSent = msg.senderUin === selfInfo.uin;

    if (msg.elements[0]?.elementType === ElementType.GreyTip) {
      return;
    }

    this.log(`${isSelfSent ? '发送 ->' : '接收 <-'} ${rawMessageToText(msg)}`);
  }
}

export function rawMessageToText (msg: RawMessage, recursiveLevel = 0): string {
  if (recursiveLevel > 2) {
    return '...';
  }

  const tokens: string[] = [];

  if (msg.chatType === ChatType.KCHATTYPEC2C) {
    tokens.push(`私聊 (${msg.peerUin})`);
  } else if (msg.chatType === ChatType.KCHATTYPEGROUP) {
    if (recursiveLevel < 1) {
      tokens.push(`群聊 [${msg.peerName}(${msg.peerUin})]`);
    }
    if (msg.senderUin !== '0') {
      tokens.push(`[${msg.sendMemberName || msg.sendRemarkName || msg.sendNickName}(${msg.senderUin})]`);
    }
  } else if (msg.chatType === ChatType.KCHATTYPEDATALINE) {
    tokens.push('移动设备');
  } else {
    tokens.push(`临时消息 (${msg.peerUin})`);
  }

  for (const element of msg.elements) {
    tokens.push(msgElementToText(element, msg, recursiveLevel));
  }

  return tokens.join(' ');
}

function msgElementToText (element: MessageElement, msg: RawMessage, recursiveLevel: number): string {
  if (element.textElement) {
    return textElementToText(element.textElement);
  }

  if (element.replyElement) {
    return replyElementToText(element.replyElement, msg, recursiveLevel);
  }

  if (element.picElement) {
    return '[图片]';
  }

  if (element.fileElement) {
    if (element.fileElement.fileUuid) {
      return `[文件 ${element.fileElement.fileName}]`;
    } else if (element.elementType === ElementType.TOFURECORD) {
      return `[在线文件 ${element.fileElement.fileName}]`;
    } else if (element.elementType === ElementType.ONLINEFOLDER) {
      return `[在线文件夹 ${element.fileElement.fileName}/]`;
    }
  }

  if (element.videoElement) {
    return '[视频]';
  }

  if (element.pttElement) {
    return `[语音 ${element.pttElement.duration}s]`;
  }

  if (element.arkElement) {
    return '[卡片消息]';
  }

  if (element.faceElement) {
    return `[表情 ${element.faceElement.faceText ?? ''}]`;
  }

  if (element.marketFaceElement) {
    return element.marketFaceElement.faceName;
  }

  if (element.markdownElement) {
    if (element.markdownElement?.mdSummary) {
      return element.markdownElement.mdSummary;
    } else {
      return '[Markdown 消息]';
    }
  }

  if (element.multiForwardMsgElement) {
    return '[转发消息]';
  }

  if (element.elementType === ElementType.GreyTip) {
    return '[灰条消息]';
  } else if (element.elementType === ElementType.FILE) {
    return '[文件发送中]';
  }

  return `[未实现 (ElementType = ${element.elementType})]`;
}

function textElementToText (textElement: any): string {
  if (textElement.atType === NTMsgAtType.ATTYPEUNKNOWN) {
    const originalContentLines = textElement.content.split('\n');
    return `${originalContentLines[0]}${originalContentLines.length > 1 ? ' ...' : ''}`;
  } else if (textElement.atType === NTMsgAtType.ATTYPEALL) {
    return '@全体成员';
  } else if (textElement.atType === NTMsgAtType.ATTYPEONE) {
    return `${textElement.content} (${textElement.atUid})`;
  }
  return '';
}

function replyElementToText (replyElement: any, msg: RawMessage, recursiveLevel: number): string {
  const recordMsgOrNull = msg.records.find((record) => replyElement.sourceMsgIdInRecords === record.msgId);
  return `[回复消息 ${recordMsgOrNull && recordMsgOrNull.peerUin !== '284840486' && recordMsgOrNull.peerUin !== '1094950020'
    ? rawMessageToText(recordMsgOrNull, recursiveLevel + 1)
    : `未找到消息记录 (MsgId = ${replyElement.sourceMsgIdInRecords})`
    }]`;
}
