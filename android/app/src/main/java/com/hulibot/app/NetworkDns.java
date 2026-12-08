package com.hulibot.app;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkProperties;
import android.net.Network;

import java.io.File;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 用手机当前网络的 DNS 重写 rootfs 内的 resolv.conf / hosts / gai.conf。
 * rootfs 镜像里的 1.1.1.1 在部分移动网络下不可达或高延迟，会让 proot 内的
 * QQ、AstrBot 与插件请求在解析阶段长期等待，表现为收发消息时快时慢。
 */
final class NetworkDns {

    private static final List<String> FALLBACK = Arrays.asList("223.5.5.5", "119.29.29.29");

    private NetworkDns() {
    }

    static void sync(Context context, File rootfs) {
        try {
            List<String> servers = systemServers(context);
            if (servers.isEmpty()) {
                servers = FALLBACK;
            } else if (!hasIpv4(servers)) {
                servers = new ArrayList<>(servers);
                servers.add("223.5.5.5");
            }
            File etc = new File(rootfs, "etc");
            if (!etc.exists() && !etc.mkdirs()) {
                return;
            }
            StringBuilder sb = new StringBuilder();
            for (String server : servers) {
                sb.append("nameserver ").append(server).append('\n');
            }
            writeAtomic(new File(etc, "resolv.conf"), sb.toString());

            File hosts = new File(etc, "hosts");
            String hostText = hosts.isFile()
                    ? new String(Files.readAllBytes(hosts.toPath()), StandardCharsets.UTF_8)
                    : "";
            if (!hostText.contains("localhost")) {
                writeAtomic(hosts, hostText + "127.0.0.1 localhost\n::1 localhost ip6-localhost\n");
            }

            File gai = new File(etc, "gai.conf");
            if (!gai.exists()) {
                writeAtomic(gai, "precedence ::ffff:0:0/96  100\n");
            }
            RuntimeLog.append(context, "[dns] rootfs 解析器: " + servers);
        } catch (Throwable t) {
            RuntimeLog.append(context, "[dns] 同步 rootfs DNS 失败: " + t.getMessage());
        }
    }

    private static List<String> systemServers(Context context) {
        Set<String> result = new LinkedHashSet<>();
        try {
            ConnectivityManager cm =
                    (ConnectivityManager) context.getSystemService(Context.CONNECTIVITY_SERVICE);
            Network network = cm == null ? null : cm.getActiveNetwork();
            LinkProperties lp = network == null ? null : cm.getLinkProperties(network);
            if (lp != null) {
                for (InetAddress address : lp.getDnsServers()) {
                    if (address == null) {
                        continue;
                    }
                    String ip = address.getHostAddress();
                    if (ip == null) {
                        continue;
                    }
                    int scope = ip.indexOf('%');
                    if (scope >= 0) {
                        ip = ip.substring(0, scope);
                    }
                    if (ip.isEmpty() || ip.startsWith("127.") || ip.equals("::1")
                            || ip.startsWith("169.254.") || ip.startsWith("fe80:")) {
                        continue;
                    }
                    result.add(ip);
                    if (result.size() >= 3) {
                        break;
                    }
                }
            }
        } catch (Throwable ignored) {
        }
        return new ArrayList<>(result);
    }

    private static boolean hasIpv4(List<String> servers) {
        for (String server : servers) {
            if (server.indexOf(':') < 0) {
                return true;
            }
        }
        return false;
    }

    private static void writeAtomic(File target, String content) throws Exception {
        if (Files.isSymbolicLink(target.toPath())) {
            Files.delete(target.toPath());
        }
        File tmp = new File(target.getParentFile(), target.getName() + ".hulibot.tmp");
        Files.write(tmp.toPath(), content.getBytes(StandardCharsets.UTF_8));
        if (!tmp.renameTo(target)) {
            Files.write(target.toPath(), content.getBytes(StandardCharsets.UTF_8));
            Files.deleteIfExists(tmp.toPath());
        }
    }
}
