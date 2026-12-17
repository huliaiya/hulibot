package com.hulibot.app;

import android.content.Context;
import android.os.Environment;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * 以 proot 方式进入内置 arm64 Debian rootfs。
 * proot / loader 以 lib*.so 形式放在 nativeLibraryDir，可直接执行。
 */
final class ProotLauncher {

    private ProotLauncher() {
    }

    /** 启动 hulibot 运行环境：执行 rootfs 内的 /start.sh。 */
    static Process start(Context context, File rootfs) throws IOException {
        // 日志泵线程是守护线程，生命周期与进程一致。这里必须用 Application 上下文，
        // 否则会一直持有调用方（可能是 Activity），造成 Activity 泄漏。
        final Context logContext = context.getApplicationContext();
        List<String> cmd = buildCommand(context, rootfs, "/root", "xterm-256color",
                Arrays.asList("/bin/sh", "/start.sh"));
        Process process = startProcess(context, cmd);
        // 由 RuntimeLog 统一写入并轮转，避免重定向句柄导致日志无限增长。
        Thread pump = new Thread(() -> {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                    process.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    RuntimeLog.append(logContext, line);
                }
            } catch (Exception ignored) {
            }
        }, "hulibot-proot-log");
        pump.setDaemon(true);
        pump.start();
        return process;
    }

    /**
     * 在 rootfs 内启动一个可交互的 bash。通过 util-linux 的 script 分配伪终端，
     * 这样 readline、Ctrl+C、颜色输出等行为与真实终端一致。
     */
    static Process startShell(Context context, File rootfs) throws IOException {
        List<String> cmd = buildCommand(context, rootfs, "/", "dumb",
                Arrays.asList("/usr/bin/script", "-qefc", "/bin/bash -i", "/dev/null"));
        return startProcess(context, cmd);
    }

    /**
     * 在云崽目录启动一个可交互的 bash（带 PTY），同时后台跟随 logs/trss.log：
     * 无论云崽是从设置页启动还是终端里输入 node . 启动，都能看到运行日志，
     * 并保留输入命令的能力。
     */
    static Process startTrssShell(Context context, File rootfs) throws IOException {
        String command = "cd /data/tools/trss-yunzai && mkdir -p logs && touch logs/trss.log"
                + " && (tail -n 80 -F --pid=$$ logs/trss.log 2>/dev/null &) ; exec /bin/bash -i";
        List<String> cmd = buildCommand(context, rootfs, "/data/tools/trss-yunzai", "xterm-256color",
                Arrays.asList("/usr/bin/script", "-qefc", command, "/dev/null"));
        return startProcess(context, cmd);
    }

    /**
     * 在早柚核心目录启动带日志跟随的可交互 bash：直接显示 service.log，
     * 同时保留 stdin，可在日志界面中继续输入命令。
     */
    static Process startGsCoreShell(Context context, File rootfs) throws IOException {
        String command = "cd /data/tools/gsuid-core && mkdir -p data/logs && touch data/logs/service.log"
                + " && (tail -n 80 -F --pid=$$ data/logs/service.log 2>/dev/null &) ; exec /bin/bash -i";
        List<String> cmd = buildCommand(context, rootfs, "/data/tools/gsuid-core", "xterm-256color",
                Arrays.asList("/usr/bin/script", "-qefc", command, "/dev/null"));
        return startProcess(context, cmd);
    }

    /** 当伪终端不可用时的降级方案：直接使用管道连接 bash。 */
    static Process startShellFallback(Context context, File rootfs) throws IOException {
        List<String> cmd = buildCommand(context, rootfs, "/", "dumb",
                Arrays.asList("/bin/bash", "-i"));
        return startProcess(context, cmd);
    }

    private static Process startProcess(Context context, List<String> cmd) throws IOException {
        String nativeDir = context.getApplicationInfo().nativeLibraryDir;
        File loader = new File(nativeDir, "libproot-loader.so");
        if (!loader.exists()) {
            throw new IOException("proot loader 缺失: " + loader.getAbsolutePath());
        }
        File prootTmp = new File(context.getFilesDir(), "proot-tmp");
        if (!prootTmp.exists() && !prootTmp.mkdirs()) {
            throw new IOException("无法创建 proot 临时目录");
        }

        ProcessBuilder pb = new ProcessBuilder(cmd);
        Map<String, String> env = pb.environment();
        env.put("PROOT_LOADER", loader.getAbsolutePath());
        env.put("PROOT_TMP_DIR", prootTmp.getAbsolutePath());
        env.put("PROOT_NO_SECCOMP", "1");
        env.put("LD_LIBRARY_PATH", nativeDir);
        pb.directory(context.getFilesDir());
        pb.redirectErrorStream(true);
        return pb.start();
    }

    private static List<String> buildCommand(Context context, File rootfs, String workDir,
                                             String term, List<String> exec) throws IOException {
        String nativeDir = context.getApplicationInfo().nativeLibraryDir;
        File proot = new File(nativeDir, "libproot.so");
        if (!proot.exists()) {
            throw new IOException("proot 缺失: " + proot.getAbsolutePath());
        }
        File loader = new File(nativeDir, "libproot-loader.so");
        if (!loader.exists()) {
            throw new IOException("proot loader 缺失: " + loader.getAbsolutePath());
        }
        File shm = new File(rootfs, "tmp");
        if (!shm.exists() && !shm.mkdirs()) {
            throw new IOException("无法创建 rootfs/tmp");
        }
        // 让 /dev/shm 绑定目标在 rootfs 中存在，避免部分 proot 版本把它解析到
        // 宿主只读的 /dev/shm，导致 Python multiprocessing 创建信号量报 Permission denied。
        File guestShm = new File(rootfs, "dev/shm");
        if (!guestShm.isDirectory()) {
            guestShm.mkdirs();
        }

        List<String> cmd = new ArrayList<>();
        cmd.add(proot.getAbsolutePath());
        cmd.add("--kill-on-exit");
        // 不加 --link2symlink：rootfs 里的硬链接在 RootfsInstaller 解压时已经用 Files.copy
        // 展开成独立文件，设备上不存在硬链接。该参数会让 proot 给每次路径解析加一层
        // 符号链接翻译，纯属额外开销，去掉后 open/stat 更快。
        cmd.add("-0");
        cmd.add("-r");
        cmd.add(rootfs.getAbsolutePath());
        cmd.add("-b");
        cmd.add("/dev");
        cmd.add("-b");
        cmd.add("/proc");
        cmd.add("-b");
        cmd.add("/sys");
        cmd.add("-b");
        cmd.add(shm.getAbsolutePath() + ":/dev/shm");
        // 外置共享目录：宿主机 /sdcard/Download/hulibot 挂到 rootfs 内 /mnt/share，
        // 手机端（MT 管理器等）和 Debian 环境可双向读写、互传文件。
        File hostShare = new File(Environment.getExternalStorageDirectory(), "Download/hulibot");
        try {
            if (!hostShare.isDirectory()) {
                hostShare.mkdirs();
            }
            // 仅在宿主机目录确实存在时才绑定，否则 proot 会打印
            // "can't sanitize binding ... No such file or directory" 警告到终端输出。
            if (hostShare.isDirectory()) {
                File guestShare = new File(rootfs, "mnt/share");
                if (!guestShare.isDirectory()) {
                    guestShare.mkdirs();
                }
                cmd.add("-b");
                cmd.add(hostShare.getAbsolutePath() + ":/mnt/share");
            }
        } catch (Throwable ignored) {
            // 公共存储不可写时不挂载，避免整个 proot 启动失败。
        }
        cmd.add("-w");
        cmd.add(workDir);
        cmd.add("/usr/bin/env");
        cmd.add("-i");
        cmd.add("HOME=/root");
        cmd.add("PATH=/root/.local/bin:/data/tools/node/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin");
        cmd.add("TERM=" + term);
        cmd.add("LANG=C.UTF-8");
        cmd.add("LC_ALL=C.UTF-8");
        cmd.add("TZ=Asia/Shanghai");
        cmd.add("DISPLAY=:99");
        cmd.add("HULIBOT_WORKDIR=/data");
        cmd.add("HULIBOT_DEPLOY_MODE=android");
        cmd.add("HULIBOT_SUPERVISED=1");
        cmd.add("HULIBOT_MAIN_PATH=/opt/QQ/resources/app/app_launcher/hulibot/hulibot.mjs");
        if (ClashProxyManager.isActive()) {
            String proxy = "127.0.0.1:" + ClashProxyManager.proxyPort();
            cmd.add("HULIBOT_PROXY_ADDRESS=127.0.0.1");
            cmd.add("HULIBOT_PROXY_PORT=" + ClashProxyManager.proxyPort());
            cmd.add("HTTP_PROXY=http://" + proxy);
            cmd.add("HTTPS_PROXY=http://" + proxy);
            cmd.add("ALL_PROXY=socks5h://" + proxy);
            cmd.add("http_proxy=http://" + proxy);
            cmd.add("https_proxy=http://" + proxy);
            cmd.add("all_proxy=socks5h://" + proxy);
        }
        cmd.addAll(exec);
        return cmd;
    }
}
