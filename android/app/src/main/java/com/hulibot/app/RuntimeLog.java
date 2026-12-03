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

    private RuntimeLog() {
    }

    static File file(Context context) {
        return new File(context.getFilesDir(), FILE_NAME);
    }

    static synchronized void append(Context context, String message) {
        try (FileWriter fw = new FileWriter(file(context), true)) {
            String ts = new SimpleDateFormat("HH:mm:ss", Locale.US).format(new Date());
            fw.write("[" + ts + "] " + message + "\n");
        } catch (Exception ignored) {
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
