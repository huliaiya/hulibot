package com.hulibot.app;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Handler;
import android.os.Looper;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStreamReader;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import rikka.shizuku.Shizuku;

final class PrivilegeManager {

    static final int REQUEST_SHIZUKU = 0x5A12;

    private static final String PREFS = "hulibot_prefs";
    private static final String KEY_ROOT_GRANTED = "privilege_root_granted";
    private static final String KEY_MODE = "privilege_mode";
    private static final String KEY_MESSAGE = "privilege_message";
    private static final Object LISTENER_LOCK = new Object();
    private static final Object ROOT_LOCK = new Object();
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final String[] SU_CANDIDATES = {
            "su", "/system/bin/su", "/system/xbin/su", "/sbin/su", "/debug_ramdisk/su"
    };

    private static WeakReference<Callback> callbackRef = new WeakReference<>(null);
    private static Context appContext;
    private static boolean listenerRegistered;
    private static String workingSu;
    private static final AtomicBoolean ENABLING = new AtomicBoolean(false);

    enum Mode { NONE, SHIZUKU, ROOT }

    interface Callback {
        void onResult(Mode mode, String message);
    }

    private PrivilegeManager() {
    }

    static void init(Context context) {
        if (context == null) {
            return;
        }
        appContext = context.getApplicationContext();
        ensureListener();
    }

    private static void ensureListener() {
        synchronized (LISTENER_LOCK) {
            if (listenerRegistered) {
                return;
            }
            try {
                Shizuku.addRequestPermissionResultListener((requestCode, grantResult) -> {
                    if (requestCode != REQUEST_SHIZUKU) {
                        return;
                    }
                    Context context = appContext;
                    if (context == null) {
                        return;
                    }
                    if (grantResult == PackageManager.PERMISSION_GRANTED) {
                        new Thread(() -> applyCommands(context, false),
                                "hulibot-shizuku-apply").start();
                    } else {
                        // 某些设备回调返回值与实际授权状态不一致，这里复核一次再决定。
                        boolean granted = hasShizukuPermission();
                        RuntimeLog.append(context, "[privilege] Shizuku 授权回调 grantResult="
                                + grantResult + "，复核 checkSelfPermission=" + granted);
                        if (granted) {
                            new Thread(() -> applyCommands(context, false),
                                    "hulibot-shizuku-apply").start();
                        } else {
                            setResult(context, Mode.NONE,
                                    "Shizuku 权限被拒绝，请在 Shizuku 中允许本应用后重试");
                        }
                    }
                });
                listenerRegistered = true;
            } catch (Throwable ignored) {
            }
            try {
                Shizuku.addBinderReceivedListenerSticky(() -> {
                    Context context = appContext;
                    if (context == null) {
                        return;
                    }
                    if (context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                            .getBoolean(KEY_ROOT_GRANTED, false)) {
                        return;
                    }
                    if (hasShizukuPermission()) {
                        new Thread(() -> applyCommands(context, false),
                                "hulibot-shizuku-apply").start();
                    }
                });
            } catch (Throwable ignored) {
            }
        }
    }

    static void applyBestOnStart(Context context) {
        if (context == null) {
            return;
        }
        init(context);
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (prefs.getBoolean(KEY_ROOT_GRANTED, false)) {
            if (isRootUsable(15000)) {
                applyCommands(context, true);
                return;
            }
            prefs.edit().putBoolean(KEY_ROOT_GRANTED, false).apply();
        }
        if (hasShizukuPermission()) {
            applyCommands(context, false);
        } else {
            setResult(context, Mode.NONE, "未启用 Root / Shizuku，使用普通保活");
        }
    }

    static void enableBest(Activity activity, Callback callback) {
        if (activity == null) {
            return;
        }
        init(activity);
        callbackRef = new WeakReference<>(callback);
        // 连续点击会重复调用 requestPermission，后一次往往直接返回拒绝；
        // 用原子标记保证同一时刻只进行一次探测/授权。
        if (!ENABLING.compareAndSet(false, true)) {
            return;
        }
        Context context = activity.getApplicationContext();
        new Thread(() -> {
            try {
                if (isRootUsable(15000)) {
                    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                            .putBoolean(KEY_ROOT_GRANTED, true).apply();
                    applyCommands(context, true);
                    return;
                }
                if (hasShizukuBinder()) {
                    if (hasShizukuPermission()) {
                        applyCommands(context, false);
                    } else {
                        MAIN.post(() -> {
                            try {
                                Shizuku.requestPermission(REQUEST_SHIZUKU);
                            } catch (Throwable t) {
                                setResult(context, Mode.NONE, "请求 Shizuku 权限失败");
                            }
                        });
                    }
                    return;
                }
                setResult(context, Mode.NONE, "未检测到可用的 Root 或 Shizuku");
            } finally {
                ENABLING.set(false);
            }
        }, "hulibot-privilege-detect").start();
    }

    static String statusSummary(Context context) {
        if (context == null) {
            return "未检测到 Root / Shizuku";
        }
        init(context);
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String mode = prefs.getString(KEY_MODE, "");
        String message = prefs.getString(KEY_MESSAGE, "");
        if (Mode.ROOT.name().equals(mode)) {
            return message.isEmpty() ? "Root 已启用，后台与自启已加固" : message;
        }
        if (Mode.SHIZUKU.name().equals(mode)) {
            return message.isEmpty() ? "Shizuku 已启用，后台与自启已加固" : message;
        }
        if (hasShizukuBinder()) {
            return "检测到 Shizuku，点击授权启用保活";
        }
        return "未检测到 Root / Shizuku，点击检测";
    }

    private static void applyCommands(Context context, boolean root) {
        String pkg = context.getPackageName();
        String[] commands = {
                "cmd deviceidle whitelist +" + pkg,
                "cmd appops set " + pkg + " RUN_IN_BACKGROUND allow",
                "cmd appops set " + pkg + " RUN_ANY_IN_BACKGROUND allow",
                "cmd appops set " + pkg + " START_FOREGROUND allow",
                "am set-standby-bucket " + pkg + " active",
                "am set-inactive " + pkg + " false",
                "am start-foreground-service -n " + pkg + "/.HulibotService"
        };
        int successCount = 0;
        boolean coreOk = false;
        String lastError = "";
        for (int i = 0; i < commands.length; i++) {
            CommandResult result = run(root, "exec 2>&1; " + commands[i], root ? 8000 : 6000);
            if (result.exitCode == 0) {
                successCount++;
                if (i == 0 || i == 4) {
                    coreOk = true;
                }
            } else {
                lastError = summarize(result.output);
                RuntimeLog.append(context, "[privilege] 命令失败(" + (root ? "root" : "shizuku")
                        + "): " + commands[i] + " -> " + lastError);
            }
        }
        RuntimeLog.append(context, "[privilege] 加固命令完成 " + successCount + "/" + commands.length);
        if (coreOk || successCount >= 3) {
            setResult(context, root ? Mode.ROOT : Mode.SHIZUKU,
                    root ? "Root 已启用，后台与自启已加固"
                            : "Shizuku 已启用，后台与自启已加固");
        } else {
            String prefix = root ? "Root 执行失败：" : "Shizuku 执行失败：";
            setResult(context, Mode.NONE, prefix + (lastError.isEmpty() ? "核心命令未生效" : lastError));
        }
    }

    private static boolean isRootUsable(long timeoutMs) {
        synchronized (ROOT_LOCK) {
            // 逐路径探测会叠加耗时，单次探测限制在 4 秒内，避免无 Root 设备长时间卡住。
            long perAttempt = Math.min(timeoutMs, 4000L);
            CommandResult result = runRoot("id", perAttempt);
            return result.exitCode == 0 && result.output.contains("uid=0");
        }
    }

    private static boolean hasShizukuBinder() {
        try {
            return Shizuku.pingBinder();
        } catch (Throwable t) {
            return false;
        }
    }

    private static boolean hasShizukuPermission() {
        try {
            return Shizuku.pingBinder()
                    && Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED;
        } catch (Throwable t) {
            return false;
        }
    }

    private static void setResult(Context context, Mode mode, String message) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        SharedPreferences.Editor editor = prefs.edit()
                .putString(KEY_MODE, mode.name())
                .putString(KEY_MESSAGE, message);
        if (mode != Mode.ROOT) {
            editor.putBoolean(KEY_ROOT_GRANTED, false);
        }
        editor.apply();
        RuntimeLog.append(context, "[privilege] " + message);
        Callback callback = callbackRef.get();
        if (callback != null) {
            MAIN.post(() -> callback.onResult(mode, message));
        }
    }

    private static CommandResult runRoot(String command, long timeoutMs) {
        if (workingSu != null) {
            CommandResult cached = execSu(workingSu, command, timeoutMs);
            if (cached.exitCode == 0) {
                return cached;
            }
        }
        CommandResult last = new CommandResult(-1, "未找到可用的 su");
        for (String su : SU_CANDIDATES) {
            if (su.startsWith("/") && !new File(su).exists()) {
                continue;
            }
            CommandResult result = execSu(su, command, timeoutMs);
            if (result.exitCode == 0 && !result.output.contains("Permission denied")) {
                workingSu = su;
                return result;
            }
            last = result;
        }
        return last;
    }

    private static CommandResult execSu(String su, String command, long timeoutMs) {
        try {
            Process process = new ProcessBuilder(su, "-c", command)
                    .redirectErrorStream(true).start();
            return collect(process, timeoutMs);
        } catch (Throwable t) {
            return new CommandResult(-1, t.toString());
        }
    }

    private static CommandResult run(boolean root, String command, long timeoutMs) {
        if (root) {
            return runRoot(command, timeoutMs);
        }
        try {
            Process process = Shizuku.newProcess(
                    new String[]{"/system/bin/sh", "-c", command},
                    new String[]{"PATH=/system/bin:/system/xbin:/sbin"},
                    null);
            return collect(process, timeoutMs);
        } catch (Throwable t) {
            return new CommandResult(-1, t.toString());
        }
    }

    private static CommandResult collect(Process process, long timeoutMs) {
        StringBuilder output = new StringBuilder();
        Thread reader = new Thread(() -> {
            try (BufferedReader bufferedReader = new BufferedReader(
                    new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = bufferedReader.readLine()) != null) {
                    synchronized (output) {
                        if (output.length() < 4096) {
                            output.append(line).append('\n');
                        }
                    }
                }
            } catch (Throwable ignored) {
            }
        }, "hulibot-privilege-reader");
        reader.start();
        boolean finished = false;
        try {
            finished = process.waitFor(timeoutMs, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Throwable ignored) {
        }
        if (!finished) {
            try {
                process.destroy();
            } catch (Throwable ignored) {
            }
        }
        try {
            reader.join(500);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        int exitCode = -1;
        if (finished) {
            try {
                exitCode = process.exitValue();
            } catch (Throwable ignored) {
            }
        }
        String text;
        synchronized (output) {
            text = output.toString();
        }
        return new CommandResult(exitCode, text);
    }

    private static String summarize(String output) {
        if (output == null) {
            return "未知错误";
        }
        String text = output.trim().replace('\n', ' ');
        if (text.isEmpty()) {
            return "未知错误";
        }
        return text.length() > 120 ? text.substring(0, 120) : text;
    }

    private static final class CommandResult {
        final int exitCode;
        final String output;

        CommandResult(int exitCode, String output) {
            this.exitCode = exitCode;
            this.output = output;
        }
    }
}
