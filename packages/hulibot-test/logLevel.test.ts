import { describe, expect, test, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LogLevel, LogWrapper } from '@/hulibot-core/helper/log';

const logDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hulibot-logtest-'));

function makeLogger () {
  return new LogWrapper(logDir);
}

describe('log level gating', () => {
  test('debug logs are skipped when no transport enables debug level', () => {
    const logger = makeLogger();
    logger.setFileAndConsoleLogLevel(LogLevel.DEBUG, LogLevel.INFO);
    const spy = vi.spyOn(logger.logger, 'log');
    logger.logDebug('should not be formatted', { big: 'x'.repeat(100) });
    expect(spy).not.toHaveBeenCalled();
  });

  test('debug logs are emitted when a transport enables debug level', () => {
    const logger = makeLogger();
    logger.setFileAndConsoleLogLevel(LogLevel.DEBUG, LogLevel.DEBUG);
    const spy = vi.spyOn(logger.logger, 'log');
    logger.logDebug('now visible');
    expect(spy).toHaveBeenCalled();
  });

  test('info logs still go through at info level', () => {
    const logger = makeLogger();
    logger.setFileAndConsoleLogLevel(LogLevel.DEBUG, LogLevel.INFO);
    const spy = vi.spyOn(logger.logger, 'log');
    logger.log('info message');
    expect(spy).toHaveBeenCalled();
  });
});
