package com.hulibot.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;

import java.io.File;

/**
 * 前台服务：负责解压 rootfs（首次）、通过 proot 启动内置 Linux 环境并保持常驻。
 */
public class HulibotService extends Service {

    private static final String CHANNEL_ID = "hulibot_runtime";
    private static final int NOTIFICATION_ID = 1001;

    private Thread worker;
    private volatile Process runtimeProcess;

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
        try {
            File rootfs = new File(getFilesDir(), "rootfs");
            File marker = new File(rootfs, ".installed");
            if (!marker.exists()) {
                updateNotification("首次启动：正在解压内置环境…");
                RootfsInstaller.install(this, rootfs);
            }
            updateNotification("正在启动 QQ 与 WebUI…");
            runtimeProcess = ProotLauncher.start(this, rootfs);
            updateNotification("运行中，端口 " + 1314);
            runtimeProcess.waitFor();
        } catch (Throwable t) {
            updateNotification("启动失败：" + t.getMessage());
            appendError(t);
        }
    }

    private void appendError(Throwable t) {
        try {
            File log = new File(getFilesDir(), "hulibot.log");
            try (java.io.FileWriter fw = new java.io.FileWriter(log, true)) {
                fw.write("\n[service] fatal: " + t + "\n");
                for (StackTraceElement el : t.getStackTrace()) {
                    fw.write("    at " + el + "\n");
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID, "Hulibot 运行环境", NotificationManager.IMPORTANCE_LOW);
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
        return builder
                .setContentTitle("Hulibot")
                .setContentText(text)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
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
        Process p = runtimeProcess;
        if (p != null) {
            p.destroy();
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
