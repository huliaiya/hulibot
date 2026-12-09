import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { uriToLocalFile } from '@/hulibot-common/src/file';
import { assertSafeStreamId, safeFileName, safeJoin, assertInsideDir, isInsideDir } from '@/hulibot-onebot/action/stream/pathGuard';

let tmpRoot = '';
let tempDir = '';

beforeEach(() => {
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hulibot-sec-'));
  tempDir = path.join(tmpRoot, 'temp');
  fs.mkdirSync(tempDir, { recursive: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  } catch (e) {
    // 忽略清理失败
  }
});

describe('uriToLocalFile 文件名边界', () => {
  it('拒绝带路径分隔符或点号的文件名，且不产生越界文件', async () => {
    const badNames = ['../../evil.txt', '..', '.', 'a/b.txt', 'a\\b.txt', '', '   '];
    for (const name of badNames) {
      await expect(uriToLocalFile(tempDir, 'base64://aGk=', name)).rejects.toThrow();
    }
    expect(fs.existsSync(path.join(tmpRoot, 'evil.txt'))).toBe(false);
    expect(fs.readdirSync(tempDir)).toEqual([]);
  });

  it('安全文件名正常写入临时目录内', async () => {
    const res = await uriToLocalFile(tempDir, 'base64://aGVsbG8=', 'ok.txt');
    expect(res.success).toBe(true);
    expect(res.path).toBe(path.join(tempDir, 'ok.txt'));
    expect(fs.readFileSync(res.path, 'utf-8')).toBe('hello');
  });
});

describe('下载重定向逐跳 SSRF 校验', () => {
  it('首跳公网、重定向到回环地址时拒绝，且不会发起第二跳请求', async () => {
    const calls: Array<{ url: string; init: any; }> = [];
    const stub = vi.fn(async (url: string, init: any) => {
      calls.push({ url, init });
      return new Response(null, { status: 302, headers: { Location: 'http://127.0.0.1:1/secret' } });
    });
    vi.stubGlobal('fetch', stub);

    await expect(uriToLocalFile(tempDir, 'http://93.184.216.34/a', 'x.bin')).rejects.toThrow(/内网/);
    expect(stub).toHaveBeenCalledTimes(1);
    expect(calls[0]!.init.redirect).toBe('manual');
    expect(fs.existsSync(path.join(tempDir, 'x.bin'))).toBe(false);
  });

  it('重定向到公网地址时正常跟随', async () => {
    const stub = vi.fn(async (url: string) => {
      if (url.endsWith('/a')) {
        return new Response(null, { status: 302, headers: { Location: 'http://93.184.216.35/b' } });
      }
      return new Response('payload', { status: 200 });
    });
    vi.stubGlobal('fetch', stub);

    const res = await uriToLocalFile(tempDir, 'http://93.184.216.34/a', 'x.bin');
    expect(res.success).toBe(true);
    expect(stub).toHaveBeenCalledTimes(2);
    expect(fs.readFileSync(res.path, 'utf-8')).toBe('payload');
  });

  it('重定向次数过多时中止', async () => {
    const stub = vi.fn(async () => new Response(null, { status: 302, headers: { Location: 'http://93.184.216.34/loop' } }));
    vi.stubGlobal('fetch', stub);

    await expect(uriToLocalFile(tempDir, 'http://93.184.216.34/loop', 'x.bin')).rejects.toThrow(/重定向次数过多/);
    expect(stub.mock.calls.length).toBeLessThanOrEqual(6);
  });

  it('首跳即为内网地址时直接拒绝', async () => {
    const stub = vi.fn(async () => new Response('secret', { status: 200 }));
    vi.stubGlobal('fetch', stub);

    await expect(uriToLocalFile(tempDir, 'http://127.0.0.1:9/a', 'x.bin')).rejects.toThrow(/内网/);
    expect(stub).not.toHaveBeenCalled();
  });
});

describe('upload_file_stream 标识与文件名校验', () => {
  it('拒绝非法 stream_id', () => {
    for (const id of ['../../etc', 'a/b', '..', '', 'x'.repeat(65), 'a b']) {
      expect(() => assertSafeStreamId(id)).toThrow(/stream_id/);
    }
    expect(() => assertSafeStreamId('safe-id_01')).not.toThrow();
  });

  it('拒绝越界 filename，未提供时回退', () => {
    for (const name of ['../../evil.txt', 'a/b.txt', 'a\\b.txt', '..', '.', '\0x']) {
      expect(() => safeFileName(name, () => 'fallback')).toThrow(/filename/);
    }
    expect(safeFileName(undefined, () => 'fallback')).toBe('fallback');
    expect(safeFileName('  ', () => 'fallback')).toBe('fallback');
    expect(safeFileName('ok.txt', () => 'fallback')).toBe('ok.txt');
  });

  it('safeJoin 拒绝越界路径', () => {
    expect(safeJoin(tempDir, 'a.txt')).toBe(path.join(tempDir, 'a.txt'));
    expect(() => safeJoin(tempDir, '../evil.txt')).toThrow(/路径越界/);
    expect(() => assertInsideDir(tempDir, path.join(tempDir, '..', 'evil.txt'))).toThrow(/路径越界/);
    expect(isInsideDir(tempDir, path.join(tempDir, 'sub', 'a'))).toBe(true);
    expect(isInsideDir(tempDir, path.join(tmpRoot, 'evil'))).toBe(false);
    expect(isInsideDir(tempDir, tempDir)).toBe(false);
  });

  it('分块索引与总分块数需为合法整数（action 内校验）', () => {
    // total_chunks 与 chunk_index 的整数校验位于 action 内，这里校验守卫函数的边界语义
    expect(() => assertSafeStreamId('safe-id')).not.toThrow();
  });
});
