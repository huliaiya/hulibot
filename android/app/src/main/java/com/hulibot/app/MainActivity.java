package com.hulibot.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import java.net.HttpURLConnection;
import java.net.URL;

/**
 * 应用主界面：启动后台运行环境，等待本地 WebUI 就绪后用 WebView 展示。
 */
public class MainActivity extends Activity {

    private static final int WEBUI_PORT = 1314;
    private static final long POLL_INTERVAL_MS = 1500L;
    private static final long MAX_WAIT_MS = 20L * 60L * 1000L;

    private final Handler handler = new Handler(Looper.getMainLooper());

    private WebView webView;
    private TextView statusView;
    private long startedAt;
    private boolean webLoaded;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        webView.setWebViewClient(new WebViewClient());
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        statusView = new TextView(this);
        statusView.setText("正在启动内置运行环境，请稍候…");
        statusView.setTextSize(16f);
        statusView.setGravity(Gravity.CENTER);
        statusView.setPadding(48, 48, 48, 48);
        FrameLayout.LayoutParams statusLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        root.addView(statusView, statusLp);

        setContentView(root);

        requestNotificationPermission();

        startedAt = System.currentTimeMillis();
        startRuntimeService();
        handler.post(this::pollWebUi);
    }

    private void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
    }

    private void startRuntimeService() {
        Intent intent = new Intent(this, HulibotService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent);
        } else {
            startService(intent);
        }
    }

    private void pollWebUi() {
        if (webLoaded) {
            return;
        }
        new Thread(() -> {
            boolean ready = probeWebUi();
            handler.post(() -> {
                if (webLoaded) {
                    return;
                }
                if (ready) {
                    webLoaded = true;
                    statusView.setVisibility(View.GONE);
                    webView.setVisibility(View.VISIBLE);
                    webView.loadUrl("http://127.0.0.1:" + WEBUI_PORT + "/");
                    return;
                }
                long elapsed = System.currentTimeMillis() - startedAt;
                if (elapsed > MAX_WAIT_MS) {
                    statusView.setText("运行环境启动超时。请确认首次启动已完成 QQ 下载（需联网），或查看应用日志文件 hulibot.log 后重试。");
                    return;
                }
                statusView.setText("正在启动内置运行环境…已用 " + (elapsed / 1000) + " 秒\n首次启动需要下载 QQ，请保持联网，耐心等待。");
                handler.postDelayed(this::pollWebUi, POLL_INTERVAL_MS);
            });
        }).start();
    }

    private boolean probeWebUi() {
        HttpURLConnection conn = null;
        try {
            URL url = new URL("http://127.0.0.1:" + WEBUI_PORT + "/");
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(2000);
            conn.setReadTimeout(2000);
            conn.setRequestMethod("GET");
            int code = conn.getResponseCode();
            return code >= 200 && code < 500;
        } catch (Exception e) {
            return false;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
