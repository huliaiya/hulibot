import { basename, join as joinPath, resolve as resolvePath, sep } from 'node:path';

// stream_id 只允许安全字符，直接用于拼接临时目录名
const SAFE_STREAM_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** 校验 stream_id，防止通过 ../ 逃出临时目录 */
export function assertSafeStreamId (streamId: unknown): asserts streamId is string {
  if (typeof streamId !== 'string' || !SAFE_STREAM_ID.test(streamId)) {
    throw new Error('stream_id 非法：仅允许字母、数字、下划线、连字符，长度 1-64');
  }
}

/** 把文件名收敛为单层 basename，并拒绝空名/点号/分隔符 */
export function safeFileName (name: unknown, fallback: () => string): string {
  if (typeof name !== 'string' || !name.trim()) return fallback();
  const trimmed = name.trim();
  if (trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('\0')) {
    throw new Error('filename 非法：不允许包含路径分隔符');
  }
  const base = basename(trimmed);
  if (!base || base === '.' || base === '..') {
    throw new Error('filename 非法');
  }
  return base;
}

/** 断言目标路径严格位于 baseDir 内（防拼接/符号链接逃逸） */
export function assertInsideDir (baseDir: string, target: string): string {
  const base = resolvePath(baseDir);
  const resolved = resolvePath(target);
  if (resolved !== base && !resolved.startsWith(base + sep)) {
    throw new Error('路径越界: ' + target);
  }
  return resolved;
}

/** 判断目标路径是否严格位于 baseDir 内（用于删除前的二次确认） */
export function isInsideDir (baseDir: string, target: string): boolean {
  const base = resolvePath(baseDir);
  const resolved = resolvePath(target);
  return resolved.startsWith(base + sep);
}

/** 拼接 baseDir 与单层文件名，并做边界校验 */
export function safeJoin (baseDir: string, name: string): string {
  return assertInsideDir(baseDir, joinPath(baseDir, name));
}
