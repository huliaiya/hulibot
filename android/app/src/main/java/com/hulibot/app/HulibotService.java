package com.hulibot.app;

import android.app.ActivityManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;

import java.io.File;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * 前台服务：负责解压 rootfs（首次）、通过 proot 启动内置 Linux 环境并保持常驻。
 * 启动进度同时写入 {@link RuntimeLog}，供应用内控制台实时展示。
 */
public class HulibotService extends Service {

    private static final String CHANNEL_ID = "hulibot_runtime";
    public static final String EXTRA_INSTALL_ONLY = "hulibot.install_only";
    private static final int NOTIFICATION_ID = 1001;
    private static final int WEBUI_PORT = 1314;
    /**
     * 基础 rootfs 版本（Debian 系统与内置二进制）。只有此值变化时才重解压完整 rootfs；
     * 普通应用更新只做面板/插件等动态组件的快速覆盖，不重装整个运行环境。
     */
    private static final String ROOTFS_BASE_VERSION = "2";
    /** v1.0.43 之前安装的 rootfs 没有 .base-version 标记，其基础版本按 1 处理。 */
    private static final String LEGACY_ROOTFS_BASE_VERSION = "1";
    private static final long STABLE_RUN_MS = 60_000L;
    private static final long HEALTH_INTERVAL_MS = 60_000L;
    private static final long HEALTH_STARTUP_GRACE_MS = 15 * 60_000L;
    private static final int HEALTH_FAIL_THRESHOLD = 2;
    private static final int MAX_AUTO_RESTARTS = 6;

    private static volatile String status = "正在准备运行环境…";
    private static volatile HulibotService instance;

    private Thread worker;
    private volatile Process runtimeProcess;
    private volatile boolean stopping = false;
    private volatile boolean runtimeExpected = false;
    private volatile boolean runtimePaused = false;
    private volatile boolean webUiReady = false;
    private volatile boolean privilegeApplied = false;
    private volatile long runtimeStartedAt = 0L;
    private volatile int healthFailures = 0;
    private ScheduledExecutorService healthExecutor;
    private PowerManager.WakeLock wakeLock;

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
        instance = this;
        PrivilegeManager.init(this);
        createChannel();
        acquireWakeLock();
    }

    /** 停止运行环境、内置代理并结束服务（保留给需要主动关闭的场景）。 */
    static void shutdownAll(android.content.Context context) {
        HulibotService service = instance;
        if (service != null) {
            service.shutdownNow();
        }
        if (context != null) {
            try {
                context.stopService(new Intent(context, HulibotService.class));
            } catch (Throwable ignored) {
            }
        }
    }

    private void shutdownNow() {
        stopping = true;
        runtimeExpected = false;
        runtimeStartedAt = 0L;
        webUiReady = false;
        ClashProxyManager.stop(this);
        Process p = runtimeProcess;
        runtimeProcess = null;
        if (p != null) {
            p.destroyForcibly();
        }
        Thread t = worker;
        worker = null;
        if (t != null) {
            t.interrupt();
        }
        if (healthExecutor != null) {
            healthExecutor.shutdownNow();
            healthExecutor = null;
        }
        status = "运行环境已停止";
        stopForeground(true);
        stopSelf();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startForeground(NOTIFICATION_ID, buildNotification("正在准备运行环境…"));
        acquireWakeLock();
        startHealthMonitor();
        startPrivilegeHardening();
        runtimePaused = false;
        boolean installOnly = intent != null && intent.getBooleanExtra(EXTRA_INSTALL_ONLY, false);
        startWorker(installOnly);
        return START_STICKY;
    }

    private void startPrivilegeHardening() {
        if (privilegeApplied) {
            return;
        }
        privilegeApplied = true;
        new Thread(() -> PrivilegeManager.applyBestOnStart(this),
                "hulibot-privilege").start();
    }

    private void startWorker(final boolean installOnly) {
        if (worker != null && worker.isAlive()) {
            return;
        }
        worker = new Thread(() -> bootRuntime(installOnly), "hulibot-runtime");
        worker.start();
    }

    private void bootRuntime(final boolean installOnly) {
        File rootfs = new File(getFilesDir(), "rootfs");
        boolean installFailed = false;
        try {
            File marker = new File(rootfs, ".installed");
            File versionFile = new File(rootfs, ".version");
            File baseVersionFile = new File(rootfs, ".base-version");
            String installedVersion = readTextFile(versionFile);
            String installedBaseVersion = readTextFile(baseVersionFile);
            String expectedVersion = appVersionCode();
            String expectedBaseVersion = ROOTFS_BASE_VERSION;
            String effectiveInstalledBase = installedBaseVersion.isEmpty()
                    ? LEGACY_ROOTFS_BASE_VERSION : installedBaseVersion;

            if (!marker.exists()) {
                setStatus(this, "首次启动：正在解压内置环境（约 1-2 分钟）…");
                RootfsInstaller.install(this, rootfs);
                writeTextFile(versionFile, expectedVersion);
                writeTextFile(baseVersionFile, expectedBaseVersion);
                RuntimeLog.append(this, "[service] 内置环境解压完成，版本 " + expectedVersion);
            } else if (!expectedBaseVersion.equals(effectiveInstalledBase)) {
                setStatus(this, "正在更新运行环境基础组件…");
                RootfsInstaller.install(this, rootfs);
                writeTextFile(versionFile, expectedVersion);
                writeTextFile(baseVersionFile, expectedBaseVersion);
                RuntimeLog.append(this, "[service] 运行环境基础组件更新完成，版本 " + expectedVersion);
            } else if (!expectedVersion.equals(installedVersion)) {
                setStatus(this, "正在快速更新面板与内置插件（无需重装运行环境）…");
                boolean overlayUpdated = false;
                try {
                    RootfsInstaller.installOverlay(this, rootfs);
                    overlayUpdated = true;
                } catch (Throwable overlayError) {
                    RuntimeLog.append(this, "[service] 快速更新组件失败，回退为完整解压："
                            + overlayError.getMessage());
                }
                if (!overlayUpdated) {
                    RootfsInstaller.install(this, rootfs);
                }
                writeTextFile(versionFile, expectedVersion);
                writeTextFile(baseVersionFile, expectedBaseVersion);
                RuntimeLog.append(this, overlayUpdated
                        ? "[service] 面板与内置插件快速更新完成，版本 " + expectedVersion
                        : "[service] 完整更新完成，版本 " + expectedVersion);
            } else {
                if (installedBaseVersion.isEmpty()) {
                    writeTextFile(baseVersionFile, expectedBaseVersion);
                }
                RuntimeLog.append(this, "[service] 检测到已安装的内置环境");
            }
        } catch (Throwable t) {
            installFailed = true;
            status = "启动失败：" + t.getMessage();
            RuntimeLog.append(this, "[service] fatal: " + t);
            for (StackTraceElement el : t.getStackTrace()) {
                RuntimeLog.append(this, "    at " + el);
            }
            updateNotification("启动失败：" + t.getMessage());
        }

        // 首次进入的"仅安装模式"：只解压运行环境，不拉 proot、不启动面板、
        // 不安装 QQ 协议端。面板由用户点首页"打开面板"时按需拉起。
        if (installOnly) {
            if (!installFailed) {
                setStatus(this, "运行环境已安装，可在首页点击「打开面板」启动");
                RuntimeLog.append(this, "[service] 仅安装模式完成：运行环境已就绪，面板未启动");
                updateNotification("运行环境已安装");
            } else {
                RuntimeLog.append(this, "[service] 仅安装模式失败：未写入成功状态");
                updateNotification("运行环境安装失败");
            }
            shutdownNow();
            return;
        }

        // 更新后完整重启依赖本循环重新拉起 proot 环境。
        int failures = 0;
        while (!stopping) {
            try {
                setStatus(this, "正在启动运行环境与管理面板…");
                long startedAt = SystemClock.elapsedRealtime();
                runtimeExpected = true;
                webUiReady = false;
                healthFailures = 0;
                runtimeStartedAt = startedAt;
                if (ClashProxyManager.isEnabled(this) && !ClashProxyManager.isActive()) {
                    setStatus(this, "正在启动内置 Clash 代理…");
                    ClashProxyManager.start(this);
                    RuntimeLog.append(this, "[clash] " + ClashProxyManager.status());
                }
                NetworkDns.sync(this, rootfs);
                runtimeProcess = ProotLauncher.start(this, rootfs);
                // 用局部变量持有进程：shutdownNow() 会把共享字段置空，
                // 直接用字段 waitFor() 会在竞态下抛空指针。
                Process started = runtimeProcess;
                setStatus(this, "环境进程已启动，等待面板端口 " + WEBUI_PORT + "…");
                int code = started.waitFor();
                runtimeExpected = false;
                webUiReady = false;
                runtimeStartedAt = 0L;
                long ranFor = SystemClock.elapsedRealtime() - startedAt;
                RuntimeLog.append(this, "[service] 运行环境进程退出，code=" + code + "，运行 "
                        + (ranFor / 1000) + " 秒");
                if (stopping) {
                    break;
                }
                // 只有稳定运行过一段时间才清零计数，避免启动即崩溃时 3 秒一轮热重启。
                failures = ranFor >= STABLE_RUN_MS ? 0 : failures + 1;
                if (failures > MAX_AUTO_RESTARTS) {
                    runtimePaused = true;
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
                    runtimePaused = true;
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

    private static String readTextFile(File file) {
        if (file == null || !file.exists()) {
            return "";
        }
        try {
            return new String(java.nio.file.Files.readAllBytes(file.toPath()),
                    java.nio.charset.StandardCharsets.UTF_8).trim();
        } catch (Exception e) {
            return "";
        }
    }

    private void writeTextFile(File file, String value) {
        try {
            java.nio.file.Files.write(file.toPath(),
                    value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        } catch (Exception e) {
            RuntimeLog.append(this, "[service] 写入 " + file.getName() + " 失败: " + e.getMessage());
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

    private void startHealthMonitor() {
        if (healthExecutor != null && !healthExecutor.isShutdown()) {
            return;
        }
        healthExecutor = Executors.newSingleThreadScheduledExecutor(runnable -> {
            Thread thread = new Thread(runnable, "hulibot-health");
            thread.setDaemon(true);
            return thread;
        });
        healthExecutor.scheduleWithFixedDelay(
                this::runHealthCheck,
                HEALTH_INTERVAL_MS,
                HEALTH_INTERVAL_MS,
                TimeUnit.MILLISECONDS);
    }

    private void runHealthCheck() {
        if (stopping) {
            return;
        }
        try {
            doHealthCheck();
        } catch (Throwable t) {
            RuntimeLog.append(this, "[service] 健康检查异常: " + t);
        }
    }

    private void doHealthCheck() {
        Process process = runtimeProcess;
        boolean processAlive = process != null && process.isAlive();
        boolean portReady = canConnectWebUi();
        long uptime = runtimeStartedAt > 0L
                ? SystemClock.elapsedRealtime() - runtimeStartedAt
                : 0L;

        if (processAlive && portReady) {
            healthFailures = 0;
            if (!webUiReady) {
                webUiReady = true;
                setStatus(this, "运行中，面板端口 " + WEBUI_PORT + " 正常");
            }
        } else {
            if (webUiReady) {
                webUiReady = false;
                RuntimeLog.append(this, "[service] 健康检查：面板端口失联");
            }
            Thread currentWorker = worker;
            boolean workerAlive = currentWorker != null && currentWorker.isAlive();
            if (!runtimePaused && !workerAlive && !processAlive) {
                RuntimeLog.append(this, "[service] 健康检查：运行环境未运行，重新拉起");
                runtimeExpected = false;
                runtimeStartedAt = 0L;
                setStatus(this, "运行环境未运行，正在重新拉起…");
                startWorker(false);
            } else if (runtimeExpected && processAlive && uptime >= HEALTH_STARTUP_GRACE_MS) {
                healthFailures++;
                if (healthFailures >= HEALTH_FAIL_THRESHOLD) {
                    restartForHealthFailure(process);
                }
            }
        }

        String text = buildHealthText(processAlive, portReady, uptime);
        updateNotification(text);
    }

    private String buildHealthText(boolean processAlive, boolean portReady, long uptime) {
        boolean preparing = runtimeStartedAt == 0L && worker != null && worker.isAlive();
        String processText = processAlive
                ? "存活"
                : (runtimeExpected ? "未运行" : (preparing ? "准备中" : "已停止"));
        String portText = portReady
                ? "端口 " + WEBUI_PORT + " 正常"
                : (runtimeExpected ? "端口等待中" : (preparing ? "端口未启动" : "端口未监听"));
        String checkedAt = new SimpleDateFormat("HH:mm:ss", Locale.US).format(new Date());
        return "状态：" + status
                + "\n进程：" + processText + " · " + portText
                + "\n运行：" + formatDuration(uptime) + " · 可用内存：" + availableMemory()
                + "\n检查：" + checkedAt + "（每分钟更新）";
    }

    private void restartForHealthFailure(Process process) {
        healthFailures = 0;
        runtimeExpected = false;
        runtimeStartedAt = 0L;
        webUiReady = false;
        setStatus(this, "健康检查发现面板端口无响应，正在重启运行环境…");
        RuntimeLog.append(this, "[service] 健康检查触发重启：进程存活但 WebUI 端口长时间无响应");
        process.destroy();
        Thread reaper = new Thread(() -> {
            try {
                if (!process.waitFor(5, TimeUnit.SECONDS)) {
                    process.destroyForcibly();
                }
            } catch (InterruptedException ignored) {
                process.destroyForcibly();
                Thread.currentThread().interrupt();
            }
        }, "hulibot-health-reaper");
        reaper.setDaemon(true);
        reaper.start();
    }

    private boolean canConnectWebUi() {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress("127.0.0.1", WEBUI_PORT), 1500);
            return true;
        } catch (IOException ignored) {
            return false;
        }
    }

    private String availableMemory() {
        ActivityManager manager = (ActivityManager) getSystemService(ACTIVITY_SERVICE);
        if (manager == null) {
            return "未知";
        }
        ActivityManager.MemoryInfo info = new ActivityManager.MemoryInfo();
        manager.getMemoryInfo(info);
        return String.format(Locale.US, "%.1f GB", info.availMem / 1073741824.0);
    }

    private static String formatDuration(long millis) {
        if (millis <= 0L) {
            return "--";
        }
        long totalSeconds = millis / 1000L;
        long hours = totalSeconds / 3600L;
        long minutes = (totalSeconds % 3600L) / 60L;
        long seconds = totalSeconds % 60L;
        if (hours > 0L) {
            return hours + "小时" + minutes + "分";
        }
        if (minutes > 0L) {
            return minutes + "分" + seconds + "秒";
        }
        return seconds + "秒";
    }

    private void acquireWakeLock() {
        if (wakeLock == null) {
            PowerManager manager = (PowerManager) getSystemService(POWER_SERVICE);
            if (manager == null) {
                return;
            }
            wakeLock = manager.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK,
                    getPackageName() + ":runtime");
            wakeLock.setReferenceCounted(false);
        }
        if (!wakeLock.isHeld()) {
            wakeLock.acquire();
            RuntimeLog.append(this, "[service] 已持有 CPU 唤醒锁");
        }
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            wakeLock.release();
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
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setSmallIcon(R.drawable.ic_stat_hulibot)
                .setContentIntent(pending)
                .setOnlyAlertOnce(true)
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
        if (instance == this) {
            instance = null;
        }
        ClashProxyManager.stop(this);
        runtimeExpected = false;
        runtimeStartedAt = 0L;
        if (healthExecutor != null) {
            healthExecutor.shutdownNow();
            healthExecutor = null;
        }
        releaseWakeLock();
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
    public void onTaskRemoved(Intent rootIntent) {
        RuntimeLog.append(this, "[service] 应用任务已从最近任务移除，前台服务继续运行");
        if (!runtimePaused) {
            startWorker(false);
        }
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
