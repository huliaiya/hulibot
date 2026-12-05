package com.hulibot.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;

import java.io.File;
import java.util.concurrent.TimeUnit;

/**
 * 前台服务：负责解压 rootfs（首次）、通过 proot 启动内置 Linux 环境并保持常驻。
 * 启动进度同时写入 {@link RuntimeLog}，供应用内控制台实时展示。
 */
public class HulibotService extends Service {

    private static final String CHANNEL_ID = "hulibot_runtime";
    private static final int NOTIFICATION_ID = 1001;
    private static final long STABLE_RUN_MS = 60_000L;
    private static final int MAX_AUTO_RESTARTS = 6;

    private static volatile String status = "正在准备运行环境…";

    private Thread worker;
    private volatile Process runtimeProcess;
    private volatile boolean stopping = false;

    static String getStatus() {
        return status;
    }

    private static void setStatus(HulibotService service, String text) {
        status = text;
        RuntimeLog.append(service, "[service] " + text);
        service.updateNotification(text);
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startForeground(NOTIFICATION_ID, buildNotification("正在准备运行环境…"));
        if (worker == null || !worker.isAlive()) {
            worker = new Thread(this::bootRuntime, "hulibot-runtime");
            worker.start();
        }
        return START_STICKY;
    }

    private void bootRuntime() {
        File rootfs = new File(getFilesDir(), "rootfs");
        try {
            File marker = new File(rootfs, ".installed");
            File versionFile = new File(rootfs, ".version");
            String installedVersion = "";
            if (versionFile.exists()) {
                try {
                    installedVersion = new String(java.nio.file.Files.readAllBytes(versionFile.toPath()),
                            java.nio.charset.StandardCharsets.UTF_8).trim();
                } catch (Exception ignored) {
                }
            }
            String expectedVersion = appVersionCode();
            if (!marker.exists() || !expectedVersion.equals(installedVersion)) {
                setStatus(this, marker.exists()
                        ? "正在更新内置环境…"
                        : "首次启动：正在解压内置环境（约 1-2 分钟）…");
                RootfsInstaller.install(this, rootfs);
                try {
                    java.nio.file.Files.write(versionFile.toPath(),
                            expectedVersion.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                } catch (Exception e) {
                    RuntimeLog.append(this, "[service] 写入环境版本失败: " + e.getMessage());
                }
                RuntimeLog.append(this, "[service] 内置环境解压完成，版本 " + expectedVersion);
            } else {
                RuntimeLog.append(this, "[service] 检测到已安装的内置环境");
            }
        } catch (Throwable t) {
            status = "启动失败：" + t.getMessage();
            RuntimeLog.append(this, "[service] fatal: " + t);
            for (StackTraceElement el : t.getStackTrace()) {
                RuntimeLog.append(this, "    at " + el);
            }
            updateNotification("启动失败：" + t.getMessage());
        }

        // 更新后完整重启依赖本循环重新拉起 proot 环境。
        int failures = 0;
        while (!stopping) {
            try {
                setStatus(this, "正在启动 QQ 与 WebUI（首次需下载 QQ，请保持联网）…");
                long startedAt = SystemClock.elapsedRealtime();
                runtimeProcess = ProotLauncher.start(this, rootfs);
                setStatus(this, "运行中，面板端口 " + 1314);
                int code = runtimeProcess.waitFor();
                long ranFor = SystemClock.elapsedRealtime() - startedAt;
                RuntimeLog.append(this, "[service] 运行环境进程退出，code=" + code + "，运行 "
                        + (ranFor / 1000) + " 秒");
                if (stopping) {
                    break;
                }
                // 只有稳定运行过一段时间才清零计数，避免启动即崩溃时 3 秒一轮热重启。
                failures = ranFor >= STABLE_RUN_MS ? 0 : failures + 1;
                if (failures > MAX_AUTO_RESTARTS) {
                    status = "多次启动失败，已暂停自动重启。请在设置中手动重启运行环境";
                    RuntimeLog.append(this, "[service] 连续失败 " + failures + " 次，暂停自动重启");
                    updateNotification(status);
                    break;
                }
                long delay = restartDelay(failures);
                status = "运行环境已退出（code=" + code + "），" + (delay / 1000) + " 秒后自动重启…";
                updateNotification(status);
                sleepBeforeRestart(delay);
            } catch (Throwable t) {
                if (stopping) {
                    break;
                }
                failures++;
                if (failures > MAX_AUTO_RESTARTS) {
                    status = "启动失败：" + t.getMessage() + "。已暂停自动重启，请在设置中手动重试";
                    RuntimeLog.append(this, "[service] 连续失败 " + failures + " 次，暂停自动重启");
                    updateNotification(status);
                    break;
                }
                long delay = restartDelay(failures);
                status = "启动失败：" + t.getMessage() + "，" + (delay / 1000) + " 秒后重试…";
                RuntimeLog.append(this, "[service] fatal: " + t);
                updateNotification(status);
                sleepBeforeRestart(delay);
            }
        }
    }

    private String appVersionCode() {
        try {
            android.content.pm.PackageInfo info = getPackageManager()
                    .getPackageInfo(getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return String.valueOf(info.getLongVersionCode());
            }
            return String.valueOf(info.versionCode);
        } catch (Exception e) {
            return "";
        }
    }

    private static long restartDelay(int failures) {
        int shift = Math.min(Math.max(failures - 1, 0), 5);
        return Math.min(60_000L, 3_000L << shift);
    }

    private void sleepBeforeRestart(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        }
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, getString(R.string.notif_channel), NotificationManager.IMPORTANCE_LOW);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String text) {
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            builder = new Notification.Builder(this, CHANNEL_ID);
        } else {
            builder = new Notification.Builder(this);
        }
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pending = PendingIntent.getActivity(this, 0, open, flags);
        return builder
                .setContentTitle(getString(R.string.notif_title))
                .setContentText(text)
                .setSmallIcon(R.drawable.ic_stat_hulibot)
                .setContentIntent(pending)
                .setOngoing(true)
                .build();
    }

    private void updateNotification(String text) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(NOTIFICATION_ID, buildNotification(text));
        }
    }

    @Override
    public void onDestroy() {
        stopping = true;
        final Process p = runtimeProcess;
        if (p != null) {
            p.destroy();
            // proot 需要一点时间清理子进程；超时后强制结束，避免服务退出后残留。
            Thread reaper = new Thread(() -> {
                try {
                    if (!p.waitFor(2, TimeUnit.SECONDS)) {
                        p.destroyForcibly();
                    }
                } catch (InterruptedException ignored) {
                    p.destroyForcibly();
                }
            }, "hulibot-proot-reaper");
            reaper.setDaemon(true);
            reaper.start();
        }
        Thread t = worker;
        if (t != null) {
            t.interrupt();
        }
        status = "运行环境已停止";
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
