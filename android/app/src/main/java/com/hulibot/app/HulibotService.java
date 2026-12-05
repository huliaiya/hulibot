package com.hulibot.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;

import java.io.File;

/**
 * 前台服务：负责解压 rootfs（首次）、通过 proot 启动内置 Linux 环境并保持常驻。
 * 启动进度同时写入 {@link RuntimeLog}，供应用内控制台实时展示。
 */
public class HulibotService extends Service {

    private static final String CHANNEL_ID = "hulibot_runtime";
    private static final int NOTIFICATION_ID = 1001;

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
            if (!marker.exists()) {
                setStatus(this, "首次启动：正在解压内置环境（约 1-2 分钟）…");
                RootfsInstaller.install(this, rootfs);
                RuntimeLog.append(this, "[service] 内置环境解压完成");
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
                runtimeProcess = ProotLauncher.start(this, rootfs);
                setStatus(this, "运行中，面板端口 " + 1314);
                int code = runtimeProcess.waitFor();
                failures = 0;
                RuntimeLog.append(this, "[service] 运行环境进程退出，code=" + code);
                if (stopping) {
                    break;
                }
                status = "运行环境已退出（code=" + code + "），3 秒后自动重启…";
                updateNotification(status);
                sleepBeforeRestart(3000);
            } catch (Throwable t) {
                if (stopping) {
                    break;
                }
                failures++;
                long delay = Math.min(60000L, 3000L << Math.min(failures, 4));
                status = "启动失败：" + t.getMessage() + "，" + (delay / 1000) + " 秒后重试…";
                RuntimeLog.append(this, "[service] fatal: " + t);
                updateNotification(status);
                sleepBeforeRestart(delay);
            }
        }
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
        Process p = runtimeProcess;
        if (p != null) {
            p.destroy();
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
