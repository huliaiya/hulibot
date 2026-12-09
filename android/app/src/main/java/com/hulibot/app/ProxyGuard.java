package com.hulibot.app;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.provider.Settings;

import java.net.URI;

/**
 * 外部代理守卫。
 *
 * 应用只允许使用内置 Clash 代理：内置代理是本地 SOCKS5/HTTP 端口，不会创建系统 VPN，
 * 因此只要检测到系统级 VPN 或全局 HTTP 代理，就视为外部代理，必须立即停止全部进程。
 */
final class ProxyGuard {

    private ProxyGuard() {
    }

    static boolean isExternalProxyActive(Context context) {
        if (context == null) {
            return false;
        }
        if (hasVpnTransport(context)) {
            return true;
        }
        return hasForeignGlobalProxy(context);
    }

    private static boolean hasVpnTransport(Context context) {
        Object service = context.getSystemService(Context.CONNECTIVITY_SERVICE);
        if (!(service instanceof ConnectivityManager)) {
            // 个别 ROM 返回的实现类型不同，直接按“没有 VPN”处理，不让主线程崩掉。
            return false;
        }
        ConnectivityManager manager = (ConnectivityManager) service;
        Network active = manager.getActiveNetwork();
        if (isVpnNetwork(manager, active)) {
            return true;
        }
        Network[] networks = manager.getAllNetworks();
        if (networks != null) {
            for (Network network : networks) {
                if (isVpnNetwork(manager, network)) {
                    return true;
                }
            }
        }
        return false;
    }

    private static boolean isVpnNetwork(ConnectivityManager manager, Network network) {
        if (network == null) {
            return false;
        }
        NetworkCapabilities caps = manager.getNetworkCapabilities(network);
        return caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN);
    }

    private static boolean hasForeignGlobalProxy(Context context) {
        try {
            String proxy = Settings.Global.getString(
                    context.getContentResolver(), Settings.Global.HTTP_PROXY);
            if (proxy == null || proxy.trim().isEmpty()) {
                return false;
            }
            String value = proxy.trim().toLowerCase();
            if (value.equals(":0") || value.equals("0.0.0.0:0")
                    || value.equals("::0") || value.equals("null")) {
                return false;
            }
            String normalized = value.contains("://") ? value : "http://" + value;
            URI uri = new URI(normalized);
            String host = uri.getHost();
            int port = uri.getPort();
            boolean ours = port == ClashProxyManager.proxyPort()
                    && ("127.0.0.1".equals(host) || "localhost".equals(host) || "::1".equals(host));
            return !ours;
        } catch (Throwable ignored) {
            return false;
        }
    }
}
