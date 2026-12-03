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
        try {
            File rootfs = new File(getFilesDir(), "rootfs");
            File marker = new File(rootfs, ".installed");
            if (!marker.exists()) {
                setStatus(this, "首次启动：正在解压内置环境（约 1-2 分钟）…");
                RootfsInstaller.install(this, rootfs);
                RuntimeLog.append(this, "[service] 内置环境解压完成");
            } else {
                RuntimeLog.append(this, "[service] 检测到已安装的内置环境");
            }
            setStatus(this, "正在启动 QQ 与 WebUI（首次需下载 QQ，请保持联网）…");
            runtimeProcess = ProotLauncher.start(this, rootfs);
            setStatus(this, "运行中，面板端口 " + 1314);
            int code = runtimeProcess.waitFor();
            RuntimeLog.append(this, "[service] 运行环境进程退出，code=" + code);
            status = "运行环境已退出（code=" + code + "）";
        } catch (Throwable t) {
            status = "启动失败：" + t.getMessage();
            RuntimeLog.append(this, "[service] fatal: " + t);
            for (StackTraceElement el : t.getStackTrace()) {
                RuntimeLog.append(this, "    at " + el);
            }
            updateNotification("启动失败：" + t.getMessage());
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
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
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
        Process p = runtimeProcess;
        if (p != null) {
            p.destroy();
        }
        status = "运行环境已停止";
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
