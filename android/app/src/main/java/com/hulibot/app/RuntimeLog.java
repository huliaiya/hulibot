package com.hulibot.app;

import android.content.Context;

import java.io.File;
import java.io.FileWriter;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * 运行环境日志：原生侧（解压/启动/权限）与 proot 内的输出都写到同一个文件，
 * 供应用内的“终端”页面实时查看。
 */
final class RuntimeLog {

    static final String FILE_NAME = "hulibot.log";
    private static final long TAIL_BYTES = 64 * 1024;
    private static final long MAX_BYTES = 4 * 1024 * 1024;

    private RuntimeLog() {
    }

    static File file(Context context) {
        return new File(context.getFilesDir(), FILE_NAME);
    }

    static synchronized void append(Context context, String message) {
        File f = file(context);
        rotateIfNeeded(f);
        try (FileWriter fw = new FileWriter(f, true)) {
            String ts = new SimpleDateFormat("HH:mm:ss", Locale.US).format(new Date());
            fw.write("[" + ts + "] " + message + "\n");
        } catch (Exception ignored) {
        }
    }

    /**
     * 异步写日志用的单线程执行器。
     *
     * 用固定线程池而不是每次 new Thread：append() 是类级同步方法，
     * 每次调用都新建线程会在高频调用时堆积大量等待锁的线程。
 */
private static final java.util.concurrent.ExecutorService ASYNC_LOG =
            java.util.concurrent.Executors.newSingleThreadExecutor(runnable -> {
                Thread thread = new Thread(runnable, "hulibot-log");
                thread.setDaemon(true);
                return thread;
            });

    /**
     * 异步写日志：把磁盘写操作挪到后台线程，避免在主线程造成卡顿。
     *
     * 适合在按钮回调这类主线程路径上使用。崩溃记录这类必须保证落盘的场景
     * 仍然使用同步的 append()。
     */
    static void appendAsync(Context context, String message) {
        final Context appContext = context.getApplicationContext();
        try {
            ASYNC_LOG.execute(() -> append(appContext, message));
        } catch (RuntimeException ignored) {
            // 执行器已关闭：退化成同步写，保证日志不丢。
            append(appContext, message);
        }
    }

    /**
     * 异步清空日志：删除与重写文件放到后台线程，避免主线程阻塞。
     */
    static void clearAsync(Context context) {
        final Context appContext = context.getApplicationContext();
        try {
            ASYNC_LOG.execute(() -> clear(appContext));
        } catch (RuntimeException ignored) {
            clear(appContext);
        }
    }

    private static void rotateIfNeeded(File file) {
        if (file.length() <= MAX_BYTES) {
            return;
        }
        File old = new File(file.getParentFile(), FILE_NAME + ".1");
        if (old.exists()) {
            old.delete();
        }
        if (!file.renameTo(old)) {
            try (FileWriter fw = new FileWriter(file, false)) {
                fw.write("");
            } catch (Exception ignored) {
            }
        }
    }

    static synchronized void clear(Context context) {
        File f = file(context);
        if (f.exists() && !f.delete()) {
            try (FileWriter fw = new FileWriter(f, false)) {
                fw.write("");
            } catch (Exception ignored) {
            }
        }
        File old = new File(f.getParentFile(), FILE_NAME + ".1");
        if (old.exists()) {
            old.delete();
        }
    }

    /**
     * 读取日志末尾内容，最多返回 maxLines 行。
     */
    static String tail(Context context, int maxLines) {
        File f = file(context);
        if (!f.exists()) {
            return "";
        }
        try (RandomAccessFile raf = new RandomAccessFile(f, "r")) {
            long length = raf.length();
            long start = Math.max(0, length - TAIL_BYTES);
            raf.seek(start);
            byte[] buffer = new byte[(int) (length - start)];
            raf.readFully(buffer);
            String text = new String(buffer, StandardCharsets.UTF_8);
            if (start > 0) {
                int nl = text.indexOf('\n');
                if (nl >= 0) {
                    text = text.substring(nl + 1);
                }
            }
            String[] lines = text.split("\n", -1);
            if (lines.length <= maxLines) {
                return text;
            }
            StringBuilder sb = new StringBuilder();
            for (int i = lines.length - maxLines; i < lines.length; i++) {
                if (i > lines.length - maxLines) {
                    sb.append('\n');
                }
                sb.append(lines[i]);
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }
}
