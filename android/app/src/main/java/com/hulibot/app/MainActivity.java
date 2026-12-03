package com.hulibot.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import com.hulibot.app.ui.Miui;
import com.hulibot.app.ui.MiuiSwitch;

/**
 * 应用主界面，MIUI 风格：首启先显示控制台页（大标题 + 分组卡片 + 日志终端），
 * 内置环境就绪后可切换到 WebView 面板。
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
    private TextView statusPill;
    private TextView statusValue;
    private TextView elapsedValue;
    private TextView logView;
    private TextView openButton;

    private long startedAt;
    private volatile boolean webLoaded;
    private boolean tickScheduled;
    private String lastLog = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Miui.BACKGROUND);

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
        ScrollView page = new ScrollView(this);
        page.setFillViewport(true);
        page.setBackgroundColor(Miui.BACKGROUND);
        page.setClipToPadding(false);

        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(this, 16);
        column.setPadding(pad, Miui.dp(this, 20), pad, Miui.dp(this, 28));
        page.addView(column, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // 大标题
        TextView title = Miui.text(this, getString(R.string.app_name), 30, Miui.TEXT_PRIMARY, true);
        column.addView(title);
        TextView subtitle = Miui.text(this, "内置运行环境控制台", 13, Miui.TEXT_SECONDARY, false);
        LinearLayout.LayoutParams subtitleParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        subtitleParams.topMargin = Miui.dp(this, 4);
        column.addView(subtitle, subtitleParams);

        // 状态胶囊
        statusPill = Miui.text(this, "启动中", 12, Miui.ACCENT, false);
        statusPill.setPadding(Miui.dp(this, 12), Miui.dp(this, 5), Miui.dp(this, 12), Miui.dp(this, 5));
        statusPill.setBackground(Miui.rounded(Miui.ACCENT_LIGHT, Miui.dp(this, 999)));
        LinearLayout.LayoutParams pillParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pillParams.topMargin = Miui.dp(this, 14);
        column.addView(statusPill, pillParams);

        // 运行状态
        column.addView(Miui.sectionTitle(this, "运行状态"));
        LinearLayout statusCard = Miui.card(this);
        statusValue = Miui.text(this, "正在启动内置环境…", 14, Miui.TEXT_SECONDARY, false);
        statusCard.addView(Miui.valueRow(this, "运行环境", statusValue));
        statusCard.addView(Miui.divider(this));
        elapsedValue = Miui.text(this, "00:00", 14, Miui.TEXT_SECONDARY, false);
        statusCard.addView(Miui.valueRow(this, "已运行时长", elapsedValue));
        statusCard.addView(Miui.divider(this));
        statusCard.addView(Miui.valueRow(this, "面板地址",
                Miui.text(this, "127.0.0.1:" + WEBUI_PORT, 14, Miui.TEXT_SECONDARY, false)));
        column.addView(statusCard);

        openButton = Miui.pillButton(this, "打开面板", true, v -> openPanel());
        openButton.setEnabled(false);
        openButton.setAlpha(0.45f);
        LinearLayout.LayoutParams openParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        openParams.topMargin = Miui.dp(this, 14);
        openParams.bottomMargin = Miui.dp(this, 2);
        column.addView(openButton, openParams);

        // 功能
        column.addView(Miui.sectionTitle(this, "功能"));
        LinearLayout actionCard = Miui.card(this);
        actionCard.addView(Miui.actionRow(this, android.R.drawable.ic_lock_idle_alarm, Miui.ACCENT,
                "保活设置", "通知权限 / 电池优化 / 自启动", true, v -> showKeepAliveDialog()));
        actionCard.addView(Miui.divider(this));
        actionCard.addView(Miui.actionRow(this, android.R.drawable.ic_menu_preferences, 0xFF7C4DFF,
                "运行环境设置", "重启环境 / 日志位置 / 运行环境", true, v -> showSettingsDialog()));
        actionCard.addView(Miui.divider(this));
        actionCard.addView(Miui.actionRow(this, android.R.drawable.ic_menu_rotate, 0xFF00B85C,
                "刷新日志", "重新读取运行环境输出", true, v -> {
                    lastLog = "";
                    tick();
                }));
        column.addView(actionCard);

        // 日志终端
        column.addView(Miui.sectionTitle(this, "运行环境日志"));
        LinearLayout logCard = Miui.card(this);

        LinearLayout logHeader = new LinearLayout(this);
        logHeader.setOrientation(LinearLayout.HORIZONTAL);
        logHeader.setGravity(Gravity.CENTER_VERTICAL);
        logHeader.setPadding(Miui.dp(this, 16), Miui.dp(this, 10), Miui.dp(this, 8), Miui.dp(this, 8));
        TextView logTitle = Miui.text(this, "实时输出", 14, Miui.TEXT_PRIMARY, false);
        logHeader.addView(logTitle);
        TextView clearLog = Miui.text(this, "清空", 13, Miui.ACCENT, false);
        clearLog.setPadding(Miui.dp(this, 12), Miui.dp(this, 4), Miui.dp(this, 12), Miui.dp(this, 4));
        clearLog.setBackground(Miui.unboundedRipple(0x1F3482FF));
        clearLog.setOnClickListener(v -> {
            RuntimeLog.clear(this);
            lastLog = "";
            tick();
            Toast.makeText(this, "日志已清空", Toast.LENGTH_SHORT).show();
        });
        logHeader.addView(clearLog);
        logCard.addView(logHeader);

        logScroll = new ScrollView(this);
        logScroll.setBackground(Miui.rounded(Miui.TERMINAL_BG, Miui.dp(this, 14)));
        logScroll.setPadding(Miui.dp(this, 12), Miui.dp(this, 12), Miui.dp(this, 12), Miui.dp(this, 12));
        logScroll.setClipToPadding(false);

        logView = new TextView(this);
        logView.setTypeface(android.graphics.Typeface.MONOSPACE);
        logView.setTextSize(11f);
        logView.setTextColor(Miui.TERMINAL_TEXT);
        logView.setTextIsSelectable(true);
        logScroll.addView(logView);

        LinearLayout.LayoutParams terminalParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, terminalHeight());
        terminalParams.leftMargin = Miui.dp(this, 10);
        terminalParams.rightMargin = Miui.dp(this, 10);
        terminalParams.bottomMargin = Miui.dp(this, 10);
        logCard.addView(logScroll, terminalParams);
        column.addView(logCard);

        return page;
    }

    private int terminalHeight() {
        int screenHeight = getResources().getDisplayMetrics().heightPixels;
        return Math.max(Miui.dp(this, 190), Math.min(Miui.dp(this, 320), screenHeight / 3));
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
        String service = HulibotService.getStatus();

        if (webLoaded) {
            setPill("运行中", Miui.SUCCESS, Miui.SUCCESS_LIGHT);
            statusValue.setText("运行中，面板已就绪");
        } else if (elapsed * 1000L > MAX_WAIT_MS) {
            setPill("启动超时", Miui.DANGER, Miui.DANGER_LIGHT);
            statusValue.setText("启动超时，请查看下方日志排查");
        } else if (service != null && !service.isEmpty()) {
            setPill("启动中", Miui.ACCENT, Miui.ACCENT_LIGHT);
            statusValue.setText(service);
        } else {
            setPill("启动中", Miui.ACCENT, Miui.ACCENT_LIGHT);
            statusValue.setText("正在启动内置环境…");
        }

        elapsedValue.setText(formatDuration(elapsed));
        openButton.setEnabled(webLoaded);
        openButton.setAlpha(webLoaded ? 1f : 0.45f);
    }

    private void setPill(String label, int textColor, int backgroundColor) {
        statusPill.setText(label);
        statusPill.setTextColor(textColor);
        statusPill.setBackground(Miui.rounded(backgroundColor, Miui.dp(this, 999)));
    }

    private static String formatDuration(long seconds) {
        long hours = seconds / 3600L;
        long minutes = (seconds % 3600L) / 60L;
        long secs = seconds % 60L;
        if (hours > 0) {
            return String.format("%02d:%02d:%02d", hours, minutes, secs);
        }
        return String.format("%02d:%02d", minutes, secs);
    }

    private boolean probeWebUi() {
        java.net.HttpURLConnection conn = null;
        try {
            java.net.URL url = new java.net.URL(PANEL_URL);
            conn = (java.net.HttpURLConnection) url.openConnection();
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
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(Miui.dp(this, 20), Miui.dp(this, 12), Miui.dp(this, 20), 0);

        LinearLayout card = Miui.card(this);
        card.addView(Miui.valueRow(this, "运行状态", Miui.text(this,
                service == null || service.isEmpty() ? "启动中" : service, 14, Miui.TEXT_SECONDARY, false)));
        card.addView(Miui.divider(this));
        card.addView(Miui.valueRow(this, "日志文件", Miui.text(this,
                RuntimeLog.file(this).getAbsolutePath(), 13, Miui.TEXT_SECONDARY, false)));
        card.addView(Miui.divider(this));
        card.addView(Miui.valueRow(this, "运行环境", Miui.text(this,
                "Android arm64（内置 Debian + proot）", 14, Miui.TEXT_SECONDARY, false)));
        content.addView(card);

        new AlertDialog.Builder(this)
                .setTitle("设置")
                .setView(content)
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

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(Miui.dp(this, 20), Miui.dp(this, 12), Miui.dp(this, 20), 0);

        LinearLayout card = Miui.card(this);
        card.addView(switchRow("通知权限", notifGranted, v -> requestNotificationPermission()));
        card.addView(Miui.divider(this));
        card.addView(switchRow("忽略电池优化", ignoringBattery, v -> requestIgnoreBatteryOptimizations()));
        content.addView(card);

        TextView hint = Miui.text(this,
                "建议在系统设置中允许自启动，避免运行环境被系统清理。", 12, Miui.TEXT_SECONDARY, false);
        hint.setPadding(0, Miui.dp(this, 14), 0, 0);
        content.addView(hint);

        new AlertDialog.Builder(this)
                .setTitle("保活设置")
                .setView(content)
                .setPositiveButton("打开应用详情", (d, w) -> openAppSettings())
                .setNegativeButton("关闭", null)
                .show();
    }

    private LinearLayout switchRow(String label, boolean checked, View.OnClickListener onToggle) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(Miui.dp(this, 16), Miui.dp(this, 12), Miui.dp(this, 12), Miui.dp(this, 12));

        TextView title = Miui.text(this, label, 15, Miui.TEXT_PRIMARY, false);
        row.addView(title, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        MiuiSwitch toggle = new MiuiSwitch(this);
        toggle.setChecked(checked, false);
        toggle.setOnCheckedChangeListener((view, isChecked) -> onToggle.onClick(view));
        row.addView(toggle);
        return row;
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
