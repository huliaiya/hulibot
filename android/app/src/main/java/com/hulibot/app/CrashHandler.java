package com.hulibot.app;

import android.content.Context;
import android.os.Build;

import java.io.PrintWriter;
import java.io.StringWriter;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 全局未捕获异常处理器。
 *
 * 目的是把未捕获异常的完整堆栈写进运行日志：用户能在终端页看到崩溃原因，
 * 而不是应用直接闪退且没有任何线索。处理完仍然交给系统默认处理器，
 * 保持原有的崩溃表现。
 */
final class CrashHandler implements Thread.UncaughtExceptionHandler {

    private static final String TAG = "HulibotCrash";
    private static final AtomicBoolean INSTALLED = new AtomicBoolean(false);

    private final Context context;
    private final Thread.UncaughtExceptionHandler previous;

    private CrashHandler(Context context, Thread.UncaughtExceptionHandler previous) {
        this.context = context.getApplicationContext();
        this.previous = previous;
    }

    static void install(Context context) {
        if (!INSTALLED.compareAndSet(false, true)) {
            return;
        }
        Thread.UncaughtExceptionHandler previous = Thread.getDefaultUncaughtExceptionHandler();
        if (previous instanceof CrashHandler) {
            return;
        }
        Thread.setDefaultUncaughtExceptionHandler(new CrashHandler(context, previous));
    }

    @Override
    public void uncaughtException(Thread thread, Throwable throwable) {
        try {
            RuntimeLog.append(context, "[crash] 线程 " + thread.getName() + " 未捕获异常：\n"
                    + describe(throwable));
        } catch (Throwable ignored) {
            // 记录日志本身失败时不能再抛
        }
        // 交给系统默认处理器，保持原有的崩溃表现（进程被杀、弹窗提示）。
        if (previous != null) {
            previous.uncaughtException(thread, throwable);
        } else {
            android.os.Process.killProcess(android.os.Process.myPid());
        }
    }

    /**
     * 生成可读的堆栈描述，带上设备与系统信息，方便定位问题。
     */
    static String describe(Throwable throwable) {
        return describe(throwable, 0);
    }

    private static String describe(Throwable throwable, int depth) {
        if (throwable == null) {
            return "(无异常信息)";
        }
        StringWriter writer = new StringWriter();
        try (PrintWriter printer = new PrintWriter(writer)) {
            throwable.printStackTrace(printer);
        }
        StringBuilder sb = new StringBuilder();
        if (depth == 0) {
            sb.append("设备: ").append(Build.MANUFACTURER).append(' ')
                    .append(Build.MODEL).append(" / Android ").append(Build.VERSION.RELEASE)
                    .append(" (API ").append(Build.VERSION.SDK_INT).append(")\n");
        }
        sb.append("堆栈:\n").append(writer.toString());
        // 限制递归深度：崩溃处理器自身不能再抛 StackOverflowError。
        if (depth < 4) {
            Throwable cause = throwable.getCause();
            if (cause != null && cause != throwable) {
                sb.append("根因:\n").append(describe(cause, depth + 1));
            }
        }
        return sb.toString();
    }
}
