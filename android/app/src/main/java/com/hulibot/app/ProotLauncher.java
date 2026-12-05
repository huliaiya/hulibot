package com.hulibot.app;

import android.content.Context;

import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * 以 proot 方式进入内置 arm64 Debian rootfs，并执行 /start.sh。
 * proot / loader 以 lib*.so 形式放在 nativeLibraryDir，可直接执行。
 */
final class ProotLauncher {

    private ProotLauncher() {
    }

    static Process start(Context context, File rootfs) throws IOException {
        String nativeDir = context.getApplicationInfo().nativeLibraryDir;
        File proot = new File(nativeDir, "libproot.so");
        File loader = new File(nativeDir, "libproot-loader.so");
        if (!proot.exists()) {
            throw new IOException("proot 缺失: " + proot.getAbsolutePath());
        }
        if (!loader.exists()) {
            throw new IOException("proot loader 缺失: " + loader.getAbsolutePath());
        }

        File prootTmp = new File(context.getFilesDir(), "proot-tmp");
        if (!prootTmp.exists() && !prootTmp.mkdirs()) {
            throw new IOException("无法创建 proot 临时目录");
        }
        File shm = new File(rootfs, "tmp");
        if (!shm.exists() && !shm.mkdirs()) {
            throw new IOException("无法创建 rootfs/tmp");
        }

        List<String> cmd = new ArrayList<>();
        cmd.add(proot.getAbsolutePath());
        cmd.add("--kill-on-exit");
        cmd.add("--link2symlink");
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
        cmd.add("-w");
        cmd.add("/root");
        cmd.add("/usr/bin/env");
        cmd.add("-i");
        cmd.add("HOME=/root");
        cmd.add("PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin");
        cmd.add("TERM=xterm-256color");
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
        cmd.add("/bin/sh");
        cmd.add("/start.sh");

        ProcessBuilder pb = new ProcessBuilder(cmd);
        Map<String, String> env = pb.environment();
        env.put("PROOT_LOADER", loader.getAbsolutePath());
        env.put("PROOT_TMP_DIR", prootTmp.getAbsolutePath());
        env.put("PROOT_NO_SECCOMP", "1");
        env.put("LD_LIBRARY_PATH", nativeDir);
        pb.directory(context.getFilesDir());
        pb.redirectErrorStream(true);
        Process process = pb.start();
        // 由 RuntimeLog 统一写入并轮转，避免重定向句柄导致日志无限增长。
        Thread pump = new Thread(() -> {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                    process.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    RuntimeLog.append(context, line);
                }
            } catch (Exception ignored) {
            }
        }, "hulibot-proot-log");
        pump.setDaemon(true);
        pump.start();
        return process;
    }
}
