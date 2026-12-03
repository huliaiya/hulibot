package com.hulibot.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.net.HttpURLConnection;
import java.net.URL;

/**
 * 应用主界面。首次启动会先展示一个原生“控制台”页面（运行状态、实时日志终端、设置、
 * 保活权限），在 proot 内的 WebUI 就绪后再切换到 WebView 面板。
 *
 * 这样在下载 QQ 等耗时较长的首次启动阶段，用户可以看到进度、查看日志并设置保活，
 * 而不是只面对一个空白等待页。
 */
public class MainActivity extends Activity {

    private static final int WEBUI_PORT = 1314;
    private static final String PANEL_URL = "http://127.0.0.1:" + WEBUI_PORT + "/";
    private static final long TICK_MS = 1500L;
    private static final long MAX_WAIT_MS = 20L * 60L * 1000L;
    private static final int MAX_LOG_LINES = 400;

    private final Handler handler = new Handler(Looper.getMainLooper());

    private WebView webView;
    private View consoleView;
    private ScrollView logScroll;
    private TextView statusView;
    private TextView detailView;
    private TextView logView;
    private Button openButton;

    private long startedAt;
    private volatile boolean webLoaded;
    private boolean tickScheduled;
    private String lastLog = "";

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
        webView.setVisibility(View.GONE);
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        consoleView = buildConsole();
        root.addView(consoleView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);

        requestNotificationPermission();

        startedAt = System.currentTimeMillis();
        startRuntimeService();
        tick();
    }

    private View buildConsole() {
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(16);
        column.setPadding(pad, dp(24), pad, dp(12));

        statusView = new TextView(this);
        statusView.setTextSize(18f);
        statusView.setTypeface(Typeface.DEFAULT_BOLD);
        statusView.setText("正在启动内置运行环境…");
        column.addView(statusView);

        detailView = new TextView(this);
        detailView.setTextSize(13f);
        detailView.setPadding(0, dp(6), 0, dp(8));
        detailView.setText("首次启动需要下载 QQ（文件较大），请保持联网并耐心等待；下方可查看实时进度。");
        column.addView(detailView);

        openButton = makeButton("打开面板", v -> openPanel());
        openButton.setEnabled(false);
        column.addView(row(openButton, makeButton("保活设置", v -> showKeepAliveDialog())));
        column.addView(row(makeButton("设置", v -> showSettingsDialog()),
                makeButton("刷新日志", v -> {
                    lastLog = "";
                    tick();
                })));

        logScroll = new ScrollView(this);
        logScroll.setBackgroundColor(Color.parseColor("#101418"));
        logScroll.setPadding(dp(8), dp(8), dp(8), dp(8));

        logView = new TextView(this);
        logView.setTypeface(Typeface.MONOSPACE);
        logView.setTextSize(11f);
        logView.setTextColor(Color.parseColor("#D6E2EA"));
        logView.setTextIsSelectable(true);
        logScroll.addView(logView);

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
        lp.topMargin = dp(8);
        column.addView(logScroll, lp);

        return column;
    }

    private Button makeButton(String text, View.OnClickListener listener) {
        Button button = new Button(this);
        button.setText(text);
        button.setAllCaps(false);
        button.setOnClickListener(listener);
        return button;
    }

    private LinearLayout row(Button left, Button right) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams lpLeft = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        lpLeft.rightMargin = dp(8);
        row.addView(left, lpLeft);
        LinearLayout.LayoutParams lpRight = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        row.addView(right, lpRight);
        return row;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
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

    private void tick() {
        tickScheduled = false;
        if (consoleView.getVisibility() != View.VISIBLE) {
            return;
        }
        new Thread(() -> {
            boolean ready = probeWebUi();
            String log = RuntimeLog.tail(this, MAX_LOG_LINES);
            handler.post(() -> {
                applyLog(log);
                if (ready) {
                    webLoaded = true;
                    openButton.setEnabled(true);
                }
                updateStatus();
                if (consoleView.getVisibility() == View.VISIBLE) {
                    scheduleTick();
                }
            });
        }).start();
    }

    private void scheduleTick() {
        if (!tickScheduled) {
            tickScheduled = true;
            handler.postDelayed(this::tick, TICK_MS);
        }
    }

    private void applyLog(String log) {
        if (log == null || log.equals(lastLog)) {
            return;
        }
        lastLog = log;
        logView.setText(log);
        logScroll.post(() -> logScroll.fullScroll(View.FOCUS_DOWN));
    }

    private void updateStatus() {
        long elapsed = (System.currentTimeMillis() - startedAt) / 1000L;
        String main;
        if (webLoaded) {
            main = "运行环境已就绪";
        } else if (elapsed * 1000L > MAX_WAIT_MS) {
            main = "启动超时，请查看下方日志排查";
        } else {
            main = "正在启动内置运行环境… 已用 " + elapsed + " 秒";
        }
        String service = HulibotService.getStatus();
        if (!webLoaded && service != null && !service.isEmpty()) {
            main = main + "\n" + service;
        }
        statusView.setText(main);
    }

    private boolean probeWebUi() {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(PANEL_URL);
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

    private void openPanel() {
        if (!webLoaded) {
            Toast.makeText(this, "运行环境尚未就绪，请稍候", Toast.LENGTH_SHORT).show();
            return;
        }
        consoleView.setVisibility(View.GONE);
        webView.setVisibility(View.VISIBLE);
        if (webView.getUrl() == null) {
            webView.loadUrl(PANEL_URL);
        }
    }

    private void showConsole() {
        webView.setVisibility(View.GONE);
        consoleView.setVisibility(View.VISIBLE);
        lastLog = "";
        tick();
    }

    private void showSettingsDialog() {
        String service = HulibotService.getStatus();
        String message = "面板地址：" + PANEL_URL
                + "\n运行状态：" + (service == null || service.isEmpty() ? "启动中" : service)
                + "\n日志文件：" + RuntimeLog.file(this).getAbsolutePath()
                + "\n适用平台：Android arm64（内置 Debian + proot）";
        new AlertDialog.Builder(this)
                .setTitle("设置")
                .setMessage(message)
                .setPositiveButton("重启环境", (d, w) -> restartRuntime())
                .setNeutralButton("清空日志", (d, w) -> {
                    RuntimeLog.clear(this);
                    lastLog = "";
                    tick();
                    Toast.makeText(this, "日志已清空", Toast.LENGTH_SHORT).show();
                })
                .setNegativeButton("关闭", null)
                .show();
    }

    private void restartRuntime() {
        RuntimeLog.append(this, "[app] 用户请求重启运行环境");
        stopService(new Intent(this, HulibotService.class));
        webLoaded = false;
        openButton.setEnabled(false);
        startedAt = System.currentTimeMillis();
        webView.loadUrl("about:blank");
        webView.setVisibility(View.GONE);
        consoleView.setVisibility(View.VISIBLE);
        lastLog = "";
        startRuntimeService();
        tick();
        Toast.makeText(this, "正在重启运行环境…", Toast.LENGTH_SHORT).show();
    }

    private void showKeepAliveDialog() {
        boolean notifGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        boolean ignoringBattery = isIgnoringBatteryOptimizations();

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(16);
        box.setPadding(pad, dp(8), pad, 0);

        TextView state = new TextView(this);
        state.setText("通知权限：" + (notifGranted ? "已授权" : "未授权")
                + "\n电池优化：" + (ignoringBattery ? "已豁免" : "未豁免（可能被后台清理）")
                + "\n\n建议：允许通知、关闭电池优化，并在系统设置中允许自启动，避免运行环境被系统杀掉。");
        box.addView(state);

        Button notif = makeButton("申请通知权限", v -> requestNotificationPermission());
        box.addView(notif);

        Button battery = makeButton("忽略电池优化", v -> requestIgnoreBatteryOptimizations());
        box.addView(battery);

        Button detail = makeButton("打开应用详情（自启动/后台）", v -> openAppSettings());
        box.addView(detail);

        new AlertDialog.Builder(this)
                .setTitle("保活设置")
                .setView(box)
                .setNegativeButton("关闭", null)
                .show();
    }

    private boolean isIgnoringBatteryOptimizations() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return true;
        }
        PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
    }

    private void requestIgnoreBatteryOptimizations() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return;
        }
        if (isIgnoringBatteryOptimizations()) {
            Toast.makeText(this, "已豁免电池优化", Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + getPackageName()));
            startActivity(intent);
        } catch (Exception e) {
            openAppSettings();
        }
    }

    private void openAppSettings() {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + getPackageName()));
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "无法打开系统设置", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (consoleView != null && consoleView.getVisibility() == View.VISIBLE) {
            tick();
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.getVisibility() == View.VISIBLE) {
            if (webView.canGoBack()) {
                webView.goBack();
            } else {
                showConsole();
            }
        } else {
            super.onBackPressed();
        }
    }
}
