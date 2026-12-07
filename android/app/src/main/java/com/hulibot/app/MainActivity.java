package com.hulibot.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import com.hulibot.app.ui.BlurUtil;
import com.hulibot.app.ui.GlassNavBar;
import com.hulibot.app.ui.Miui;
import com.hulibot.app.ui.MiuiSwitch;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 应用主界面。底部为液态玻璃导航栏，四个页面：
 * 主页（运行状态 + 日志终端）、浏览器（内置 WebUI 面板）、终端（可执行命令的 PTY）、设置（保活与运行环境）。
 *
 * 首次启动阶段用户可以切到主页看进度与日志，避免面对空白等待页。
 * 权限申请从启动时的强制弹窗改为在「设置」页按需触发，减少打扰。
 */
public class MainActivity extends Activity {

    private static final int WEBUI_PORT = 1314;
    private static final String PANEL_URL = "http://127.0.0.1:" + WEBUI_PORT + "/webui/";
    private static final long TICK_MS = 1500L;
    private static final long MAX_WAIT_MS = 20L * 60L * 1000L;
    private static final int MAX_LOG_LINES = 400;
    private static final int REQ_NOTIFICATIONS = 1;
    private static final String PREFS = "hulibot_prefs";
    private static final String KEY_PERMISSIONS_ASKED = "permissions_asked";
    private static final String KEY_LIQUID_GLASS = "nav_liquid_glass";
    private static final int NAV_HEIGHT_DP = 104;

    private final Handler handler = new Handler(Looper.getMainLooper());

    private WebView webView;
    private WebView terminalWebView;
    private GlassNavBar nav;
    private FrameLayout content;
    private FrameLayout homePage;
    private FrameLayout browserPage;
    private FrameLayout terminalPage;
    private ScrollView settingsPage;
    private LinearLayout homeColumn;
    private LinearLayout settingsColumn;
    private LinearLayout browserPlaceholder;
    private LinearLayout terminalPlaceholder;

    private ScrollView logScroll;
    private TextView statusPill;
    private TextView statusValue;
    private TextView elapsedValue;
    private TextView logView;
    private TextView openButton;

    private TextView browserHint;
    private View browserReload;
    private TextView terminalHint;

    private TextView settingsStatus;
    private TextView settingsElapsed;
    private MiuiSwitch notifSwitch;
    private MiuiSwitch batterySwitch;
    private MiuiSwitch autoScrollSwitch;
    private MiuiSwitch liquidGlassSwitch;
    private boolean liquidGlass;
    private TextView privilegeStatus;

    private TextView updateStatus;
    private MiuiSwitch clashSwitch;
    private EditText clashSubInput;
    private TextView clashStatusView;
    private TextView clashNodeView;
    private MiuiSwitch clashRotateSwitch;
    private final ExecutorService clashExecutor = Executors.newSingleThreadExecutor();
    private volatile boolean clashBusy;
    private boolean killedForExternalProxy;
    private UpdateManager updateManager;
    private File pendingUpdateApk;
    private boolean waitingInstallPermission;

    private final Runnable navBackdropTask = new Runnable() {
        @Override
        public void run() {
            captureNavBackdropNow();
        }
    };

    private final Runnable vpnWatchdog = new Runnable() {
        @Override
        public void run() {
            refreshVpnBlock();
            handler.postDelayed(this, 1000L);
        }
    };

    private long startedAt;
    private volatile boolean webLoaded;
    private boolean tickScheduled;
    private boolean ticking;
    private volatile boolean destroyed;
    private boolean autoScroll = true;
    private int currentTab = -1;
    private String lastLog = "";
    private String webuiToken = "";
    private boolean panelLoaded = false;
    private boolean terminalLoaded = false;
    private boolean firstLaunchPermissionFlow = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        updateManager = new UpdateManager(this);
        liquidGlass = getSharedPreferences(PREFS, MODE_PRIVATE).getBoolean(KEY_LIQUID_GLASS, false);
        PrivilegeManager.init(this);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Miui.BACKGROUND);

        content = new FrameLayout(this);
        root.addView(content, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        homePage = buildHomePage();
        browserPage = buildBrowserPage();
        terminalPage = buildTerminalPage();
        settingsPage = buildSettingsPage();
        content.addView(homePage);
        content.addView(browserPage);
        content.addView(terminalPage);
        content.addView(settingsPage);

        nav = new GlassNavBar(this);
        nav.setLiquidGlassEnabled(liquidGlass);
        FrameLayout.LayoutParams navParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        navParams.gravity = Gravity.BOTTOM;
        navParams.leftMargin = Miui.dp(this, 16);
        navParams.rightMargin = Miui.dp(this, 16);
        navParams.bottomMargin = Miui.dp(this, 16);
        root.addView(nav, navParams);

        setContentView(root);

        startedAt = System.currentTimeMillis();

        nav.setOnTabSelectedListener(this::onTabSelected);
        nav.addOnLayoutChangeListener((view, left, top, right, bottom,
                                       oldLeft, oldTop, oldRight, oldBottom) -> nav.post(this::applyNavInsets));
        content.getViewTreeObserver().addOnScrollChangedListener(this::refreshNavBackdrop);
        applyTab(0);
        nav.select(0, false);

        if (ProxyGuard.isExternalProxyActive(this)) {
            shutdownForExternalProxy();
            return;
        }
        startRuntimeService();
        tick();
        maybeRequestPermissionsOnFirstLaunch();
        refreshVpnBlock();
        handler.postDelayed(vpnWatchdog, 1000L);
        handler.postDelayed(this::checkForUpdates, 5000L);
    }

    private void refreshVpnBlock() {
        if (killedForExternalProxy || destroyed) {
            return;
        }
        if (ProxyGuard.isExternalProxyActive(this)) {
            shutdownForExternalProxy();
        }
    }

    /**
     * 外部代理/VPN 一律禁止：停止运行环境、内置 Clash 与所有子进程，然后结束应用进程。
     */
    private void shutdownForExternalProxy() {
        if (killedForExternalProxy) {
            return;
        }
        killedForExternalProxy = true;
        RuntimeLog.append(this, "[guard] 检测到外部代理/VPN，停止所有进程并退出应用");
        try {
            HulibotService.shutdownAll(this);
            ClashProxyManager.stop(this);
        } catch (Throwable ignored) {
        }
        handler.removeCallbacksAndMessages(null);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                finishAndRemoveTask();
            } else {
                finish();
            }
        } catch (Throwable ignored) {
        }
        new Thread(() -> {
            try {
                Thread.sleep(300L);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
            android.os.Process.killProcess(android.os.Process.myPid());
        }, "hulibot-exit").start();
    }

    @Override
    protected void onDestroy() {
        destroyed = true;
        clashExecutor.shutdownNow();
        handler.removeCallbacks(vpnWatchdog);
        handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private void checkForUpdates() {
        if (destroyed || updateManager == null || updateManager.isRunning()) {
            return;
        }
        updateManager.checkAndUpdate(new UpdateManager.Callback() {
            @Override
            public void onStatus(String status) {
                setUpdateStatus(status);
            }

            @Override
            public void onProgress(int percent) {
                setUpdateStatus("正在下载更新 " + percent + "%");
            }

            @Override
            public void onUpdateReady(File apk) {
                pendingUpdateApk = apk;
                setUpdateStatus("下载完成，覆盖安装会保留配置与 QQ 登录状态…");
                attemptInstallUpdate();
            }

            @Override
            public void onNoUpdate(String currentVersion, String latestVersion) {
                setUpdateStatus("已是最新版本 v" + currentVersion);
            }

            @Override
            public void onError(String message) {
                setUpdateStatus(message);
            }
        });
    }

    private void setUpdateStatus(String text) {
        if (updateStatus != null) {
            updateStatus.setText(text);
        }
    }

    private void attemptInstallUpdate() {
        if (pendingUpdateApk == null) {
            return;
        }
        if (!UpdateManager.canInstall(this)) {
            if (!waitingInstallPermission) {
                waitingInstallPermission = true;
                setUpdateStatus("请允许安装未知应用，返回后自动继续");
                UpdateManager.openInstallPermission(this);
            }
            return;
        }
        waitingInstallPermission = false;
        File apk = pendingUpdateApk;
        pendingUpdateApk = null;
        if (!updateManager.install(this, apk)) {
            pendingUpdateApk = apk;
            setUpdateStatus("无法打开安装器，请稍后重试");
        }
    }

    /**
     * 首次进入时一次性申请全部必要权限：通知权限（运行时）→ 忽略电池优化（系统弹窗）。
     * 自启动等机型相关权限只能跳转系统设置，在「设置」页提供入口。
     * 只自动执行一次，之后可在「设置」页查看状态并手动开启。
     */
    private void maybeRequestPermissionsOnFirstLaunch() {
        SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (prefs.getBoolean(KEY_PERMISSIONS_ASKED, false)) {
            return;
        }
        prefs.edit().putBoolean(KEY_PERMISSIONS_ASKED, true).apply();
        handler.postDelayed(this::startPermissionFlow, 700);
    }

    private void startPermissionFlow() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !notificationsGranted()) {
            firstLaunchPermissionFlow = true;
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFICATIONS);
        } else {
            firstLaunchPermissionFlow = false;
            requestBatteryExemptionInFlow();
        }
    }

    private void requestBatteryExemptionInFlow() {
        if (isIgnoringBatteryOptimizations()) {
            return;
        }
        try {
            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
            intent.setData(Uri.parse("package:" + getPackageName()));
            startActivity(intent);
        } catch (Exception ignored) {
            // 部分 ROM 无此系统页，忽略；设置页仍可手动前往。
        }
    }

    private void onTabSelected(int index) {
        applyTab(index);
    }

    private void applyTab(int index) {
        if (currentTab == index) {
            return;
        }
        currentTab = index;
        homePage.setVisibility(index == 0 ? View.VISIBLE : View.GONE);
        browserPage.setVisibility(index == 1 ? View.VISIBLE : View.GONE);
        terminalPage.setVisibility(index == 2 ? View.VISIBLE : View.GONE);
        settingsPage.setVisibility(index == 3 ? View.VISIBLE : View.GONE);

        View shown = index == 0 ? homePage
                : index == 1 ? browserPage
                : index == 2 ? terminalPage : settingsPage;
        shown.setAlpha(0f);
        shown.animate().alpha(1f).setDuration(220).start();

        if (index == 0) {
            lastLog = "";
            tick();
        } else if (index == 1) {
            openBrowser();
            tick();
        } else if (index == 2) {
            openTerminal();
            tick();
        } else {
            refreshSettings();
            tick();
        }
        if (liquidGlass) {
            handler.removeCallbacks(navBackdropTask);
            handler.postDelayed(navBackdropTask, 260L);
        }
    }

    private void refreshNavBackdrop() {
        if (!liquidGlass || nav == null) {
            return;
        }
        handler.removeCallbacks(navBackdropTask);
        handler.postDelayed(navBackdropTask, 90L);
    }

    /**
     * 把导航栏正后方的页面内容截成小图，交给 GlassNavBar 做 GPU 模糊 / 放大柔化。
     * 只截取导航栏大小并降采样，避免每次滚动都全屏截图。
     */
    private void captureNavBackdropNow() {
        if (destroyed || nav == null || content == null) {
            return;
        }
        if (!liquidGlass) {
            nav.setBackdrop(null);
            return;
        }
        View page = currentTab == 0 ? homePage
                : currentTab == 1 ? browserPage
                : currentTab == 2 ? terminalPage
                : currentTab == 3 ? settingsPage : null;
        if (page != null && page.getAlpha() < 0.98f) {
            handler.removeCallbacks(navBackdropTask);
            handler.postDelayed(navBackdropTask, 120L);
            return;
        }
        int width = nav.getWidth();
        int height = nav.getHeight();
        if (width <= 0 || height <= 0) {
            return;
        }
        Bitmap shot = BlurUtil.captureRegion(content, nav.getLeft(), nav.getTop(),
                width, height, 4);
        if (shot != null) {
            nav.setBackdrop(shot);
        }
    }

    /**
     * 底部导航栏是浮层，高度会随系统字体缩放变化。布局完成后按真实高度回写
     * WebView 底部留白和页面底部内边距：内容能一直排到导航栏上方，又不会被导航栏遮住按钮。
     */
    private void applyNavInsets() {
        if (nav == null) {
            return;
        }
        int navHeight = nav.getHeight();
        if (navHeight <= 0) {
            return;
        }
        int inset = navHeight + Miui.dp(this, 16);
        if (webView != null) {
            FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) webView.getLayoutParams();
            if (params.bottomMargin != inset) {
                params.bottomMargin = inset;
                webView.setLayoutParams(params);
            }
        }
        if (terminalWebView != null) {
            FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) terminalWebView.getLayoutParams();
            if (params.bottomMargin != inset) {
                params.bottomMargin = inset;
                terminalWebView.setLayoutParams(params);
            }
        }
        int bottom = inset + Miui.dp(this, 8);
        applyColumnBottomPadding(homeColumn, bottom);
        applyColumnBottomPadding(settingsColumn, bottom);
    }

    private void applyColumnBottomPadding(LinearLayout column, int bottom) {
        if (column != null && column.getPaddingBottom() != bottom) {
            column.setPadding(column.getPaddingLeft(), column.getPaddingTop(),
                    column.getPaddingRight(), bottom);
        }
    }

    // ------------------------------------------------------------------
    // 主页
    // ------------------------------------------------------------------
    private FrameLayout buildHomePage() {
        FrameLayout frame = new FrameLayout(this);

        ScrollView page = new ScrollView(this);
        page.setFillViewport(true);
        page.setBackgroundColor(Miui.BACKGROUND);
        page.setClipToPadding(false);

        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(this, 16);
        column.setPadding(pad, Miui.dp(this, 20), pad, Miui.dp(this, NAV_HEIGHT_DP));
        page.addView(column, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        homeColumn = column;

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        android.widget.ImageView avatar = new android.widget.ImageView(this);
        avatar.setImageResource(R.drawable.ic_brand);
        avatar.setAdjustViewBounds(true);
        avatar.setScaleType(android.widget.ImageView.ScaleType.FIT_CENTER);
        LinearLayout.LayoutParams avatarParams = new LinearLayout.LayoutParams(
                Miui.dp(this, 48), Miui.dp(this, 48));
        avatarParams.rightMargin = Miui.dp(this, 12);
        header.addView(avatar, avatarParams);

        LinearLayout headerText = new LinearLayout(this);
        headerText.setOrientation(LinearLayout.VERTICAL);
        TextView title = Miui.text(this, getString(R.string.app_name), 26, Miui.TEXT_PRIMARY, true);
        headerText.addView(title);
        TextView subtitle = Miui.text(this, "内置运行环境控制台", 13, Miui.TEXT_SECONDARY, false);
        LinearLayout.LayoutParams subtitleParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        subtitleParams.topMargin = Miui.dp(this, 3);
        headerText.addView(subtitle, subtitleParams);
        header.addView(headerText, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        statusPill = Miui.text(this, "启动中", 12, Miui.ACCENT, false);
        statusPill.setPadding(Miui.dp(this, 12), Miui.dp(this, 5), Miui.dp(this, 12), Miui.dp(this, 5));
        statusPill.setBackground(Miui.rounded(Miui.ACCENT_LIGHT, Miui.dp(this, 999)));
        LinearLayout.LayoutParams pillParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pillParams.leftMargin = Miui.dp(this, 12);
        header.addView(statusPill, pillParams);
        column.addView(header);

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

        column.addView(Miui.sectionTitle(this, "运行环境日志"));

        // 日志卡片的所有层级都使用确定性的固定高度。
        // 之前卡片使用 WRAP_CONTENT，在部分机型上会被外层 ScrollView 拉伸到
        // 剩余高度，导致固定高度的终端被挤出卡片并被裁剪（日志区整块空白）。
        int headerHeight = Miui.dp(this, 44);
        int terminalHeight = terminalHeight();
        int cardHeight = headerHeight + terminalHeight + Miui.dp(this, 12);

        LinearLayout logCard = Miui.card(this);
        logCard.setGravity(Gravity.TOP);
        logCard.setClipToOutline(false);

        // 标题栏用 FrameLayout 定位两端，避免使用 weight 占位 View。
        FrameLayout logHeader = new FrameLayout(this);

        LinearLayout headerLeft = new LinearLayout(this);
        headerLeft.setOrientation(LinearLayout.HORIZONTAL);
        headerLeft.setGravity(Gravity.CENTER_VERTICAL);
        headerLeft.addView(Miui.text(this, "实时输出", 14, Miui.TEXT_PRIMARY, false));

        TextView autoLabel = Miui.text(this, "自动滚动", 12, Miui.TEXT_SECONDARY, false);
        LinearLayout.LayoutParams autoLabelParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        autoLabelParams.leftMargin = Miui.dp(this, 8);
        headerLeft.addView(autoLabel, autoLabelParams);

        autoScrollSwitch = new MiuiSwitch(this);
        autoScrollSwitch.setChecked(autoScroll, false);
        autoScrollSwitch.setOnCheckedChangeListener((view, checked) -> {
            autoScroll = checked;
            if (checked) {
                scrollLogToBottom();
            }
        });
        LinearLayout.LayoutParams autoSwitchParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        autoSwitchParams.leftMargin = Miui.dp(this, 6);
        headerLeft.addView(autoScrollSwitch, autoSwitchParams);

        FrameLayout.LayoutParams headerLeftParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.START | Gravity.CENTER_VERTICAL);
        headerLeftParams.leftMargin = Miui.dp(this, 16);
        logHeader.addView(headerLeft, headerLeftParams);

        TextView clearLog = Miui.text(this, "清空", 13, Miui.ACCENT, false);
        clearLog.setPadding(Miui.dp(this, 12), Miui.dp(this, 4), Miui.dp(this, 12), Miui.dp(this, 4));
        clearLog.setBackground(Miui.unboundedRipple(0x1F3482FF));
        clearLog.setOnClickListener(v -> clearLogs());
        FrameLayout.LayoutParams clearParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.END | Gravity.CENTER_VERTICAL);
        clearParams.rightMargin = Miui.dp(this, 8);
        logHeader.addView(clearLog, clearParams);

        logCard.addView(logHeader, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, headerHeight));

        logScroll = new ScrollView(this);
        logScroll.setBackground(Miui.rounded(Miui.TERMINAL_BG, Miui.dp(this, 14)));
        logScroll.setPadding(Miui.dp(this, 12), Miui.dp(this, 10), Miui.dp(this, 12), Miui.dp(this, 10));
        logScroll.setClipToPadding(false);

        logView = new TextView(this);
        // 使用内置 MiSans：设备自带中文回退字体会给中文加拼音注音，终端内的中文提示同样受影响。
        logView.setTypeface(Miui.typeface(this, false));
        logView.setTextSize(11f);
        logView.setTextColor(Miui.TERMINAL_TEXT);
        logView.setTextIsSelectable(true);
        logView.setLineSpacing(0f, 1.12f);
        logScroll.addView(logView);

        LinearLayout.LayoutParams terminalParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, terminalHeight);
        terminalParams.leftMargin = Miui.dp(this, 10);
        terminalParams.rightMargin = Miui.dp(this, 10);
        terminalParams.bottomMargin = Miui.dp(this, 12);
        logCard.addView(logScroll, terminalParams);

        column.addView(logCard, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, cardHeight));

        frame.addView(page, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        return frame;
    }

    private int terminalHeight() {
        int screenHeight = getResources().getDisplayMetrics().heightPixels;
        // 日志是这一页的核心信息，给足可视高度：下限 320dp，上限 520dp，
        // 常规屏幕取 45% 屏高。卡片本身在 ScrollView 内，超出可滚动查看。
        return Math.max(Miui.dp(this, 320),
                Math.min(Miui.dp(this, 520), Math.round(screenHeight * 0.45f)));
    }

    // ------------------------------------------------------------------
    // 浏览器
    // ------------------------------------------------------------------
    private FrameLayout buildBrowserPage() {
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Miui.BACKGROUND);

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        webView.setBackgroundColor(Miui.BACKGROUND);
        webView.setVisibility(View.GONE);
        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new android.webkit.WebChromeClient());
        // 底部预留导航栏高度：面板页面底部的按钮不能被浮层导航栏遮住。
        FrameLayout.LayoutParams webParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        webParams.bottomMargin = Miui.dp(this, NAV_HEIGHT_DP);
        frame.addView(webView, webParams);

        LinearLayout placeholder = new LinearLayout(this);
        placeholder.setOrientation(LinearLayout.VERTICAL);
        placeholder.setGravity(Gravity.CENTER);
        placeholder.setPadding(Miui.dp(this, 32), 0, Miui.dp(this, 32), Miui.dp(this, 120));
        browserPlaceholder = placeholder;

        browserHint = Miui.text(this, "运行环境尚未就绪", 16, Miui.TEXT_SECONDARY, false);
        browserHint.setGravity(Gravity.CENTER);
        placeholder.addView(browserHint);

        TextView reload = Miui.text(this, "重新检测", 14, Miui.ACCENT, false);
        reload.setPadding(Miui.dp(this, 18), Miui.dp(this, 10), Miui.dp(this, 18), Miui.dp(this, 10));
        reload.setBackground(Miui.rounded(Miui.ACCENT_LIGHT, Miui.dp(this, 999)));
        LinearLayout.LayoutParams reloadParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        reloadParams.topMargin = Miui.dp(this, 14);
        reload.setOnClickListener(v -> {
            tick();
            openBrowser();
        });
        placeholder.addView(reload, reloadParams);
        browserReload = reload;

        frame.addView(placeholder, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        return frame;
    }

    // ------------------------------------------------------------------
    // 终端
    // ------------------------------------------------------------------
    private FrameLayout buildTerminalPage() {
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Miui.BACKGROUND);

        terminalWebView = new WebView(this);
        WebSettings settings = terminalWebView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        terminalWebView.setBackgroundColor(Miui.TERMINAL_BG);
        terminalWebView.setVisibility(View.GONE);
        terminalWebView.setWebViewClient(new WebViewClient());
        terminalWebView.setWebChromeClient(new android.webkit.WebChromeClient());
        FrameLayout.LayoutParams webParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        webParams.bottomMargin = Miui.dp(this, NAV_HEIGHT_DP);
        frame.addView(terminalWebView, webParams);

        LinearLayout placeholder = new LinearLayout(this);
        placeholder.setOrientation(LinearLayout.VERTICAL);
        placeholder.setGravity(Gravity.CENTER);
        placeholder.setPadding(Miui.dp(this, 32), 0, Miui.dp(this, 32), Miui.dp(this, 120));
        terminalPlaceholder = placeholder;

        terminalHint = Miui.text(this, "终端等待运行环境就绪", 15, Miui.TEXT_SECONDARY, false);
        terminalHint.setGravity(Gravity.CENTER);
        placeholder.addView(terminalHint);

        TextView reload = Miui.text(this, "重新检测", 14, Miui.ACCENT, false);
        reload.setPadding(Miui.dp(this, 18), Miui.dp(this, 10), Miui.dp(this, 18), Miui.dp(this, 10));
        reload.setBackground(Miui.rounded(Miui.ACCENT_LIGHT, Miui.dp(this, 999)));
        LinearLayout.LayoutParams reloadParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        reloadParams.topMargin = Miui.dp(this, 14);
        reload.setOnClickListener(v -> {
            tick();
            openTerminal();
        });
        placeholder.addView(reload, reloadParams);

        frame.addView(placeholder, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        return frame;
    }

    private void openTerminal() {
        if (terminalHint == null) {
            return;
        }
        if (!webLoaded) {
            terminalWebView.setVisibility(View.GONE);
            if (terminalPlaceholder != null) {
                terminalPlaceholder.setVisibility(View.VISIBLE);
            }
            terminalHint.setText("运行环境尚未就绪，正在后台启动…");
            return;
        }
        if (terminalPlaceholder != null) {
            terminalPlaceholder.setVisibility(View.GONE);
        }
        if (!terminalLoaded) {
            loadTerminalWithToken();
        }
        terminalWebView.setVisibility(View.VISIBLE);
    }

    /** 终端页同样带 token 自动登录，登录后由前端跳回 /terminal。 */
    private void loadTerminalWithToken() {
        String token = resolveWebuiToken();
        String url = PANEL_URL + "terminal";
        if (token != null && !token.isEmpty()) {
            url = url + "?token=" + Uri.encode(token);
        }
        terminalLoaded = true;
        terminalWebView.loadUrl(url);
    }

    private void openBrowser() {
        if (browserHint == null) {
            return;
        }
        if (!webLoaded) {
            webView.setVisibility(View.GONE);
            if (browserPlaceholder != null) {
                browserPlaceholder.setVisibility(View.VISIBLE);
            }
            browserHint.setVisibility(View.VISIBLE);
            browserReload.setVisibility(View.VISIBLE);
            browserHint.setText("运行环境尚未就绪，正在后台启动…");
            return;
        }
        // 就绪后隐藏整个占位层，避免透明占位层留在 WebView 上方拦截触摸、遮挡按钮。
        if (browserPlaceholder != null) {
            browserPlaceholder.setVisibility(View.GONE);
        }
        browserHint.setVisibility(View.GONE);
        browserReload.setVisibility(View.GONE);
        if (!panelLoaded) {
            loadPanelWithToken();
        }
        webView.setVisibility(View.VISIBLE);
    }

    /** 打开面板并带上 token 自动登录。 */
    private void loadPanelWithToken() {
        String token = resolveWebuiToken();
        String url = PANEL_URL;
        if (token != null && !token.isEmpty()) {
            url = PANEL_URL + "?token=" + Uri.encode(token);
        }
        panelLoaded = true;
        webView.loadUrl(url);
    }

    /**
     * 读取 WebUI 明文 token：优先从 rootfs 内的 config/webui.json 读取，
     * 失败则回退解析运行日志中的 Token 行。仅用于本机 WebView 自动登录。
     */
    private String resolveWebuiToken() {
        if (webuiToken != null && !webuiToken.isEmpty()) {
            return webuiToken;
        }
        File configFile = new File(new File(getFilesDir(), "rootfs"),
                "data/config/webui.json");
        String fromFile = readTokenFromConfig(configFile);
        if (fromFile != null && !fromFile.isEmpty()) {
            webuiToken = fromFile;
            return webuiToken;
        }
        String fromLog = readTokenFromLog();
        if (fromLog != null && !fromLog.isEmpty()) {
            webuiToken = fromLog;
            return webuiToken;
        }
        return "";
    }

    private static String readTokenFromConfig(File file) {
        if (file == null || !file.isFile()) {
            return null;
        }
        try (FileInputStream in = new FileInputStream(file)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
            JSONObject json = new JSONObject(out.toString(StandardCharsets.UTF_8.name()));
            return json.optString("token", "");
        } catch (Throwable t) {
            return null;
        }
    }

    private String readTokenFromLog() {
        String log = RuntimeLog.tail(this, 4000);
        if (log == null || log.isEmpty()) {
            return null;
        }
        String marker = "WebUi Token:";
        int idx = log.lastIndexOf(marker);
        if (idx < 0) {
            return null;
        }
        int start = idx + marker.length();
        int end = start;
        while (end < log.length()) {
            char c = log.charAt(end);
            if (c == '\n' || c == '\r' || c == ' ') {
                break;
            }
            end++;
        }
        return log.substring(start, end).trim();
    }

    private void openPanel() {
        if (!webLoaded) {
            Toast.makeText(this, "运行环境尚未就绪，请稍候", Toast.LENGTH_SHORT).show();
            return;
        }
        switchToBrowser();
    }

    private void switchToBrowser() {
        if (currentTab == 1) {
            openBrowser();
            return;
        }
        if (nav != null) {
            nav.select(1, true);
        } else {
            applyTab(1);
        }
    }

    // ------------------------------------------------------------------
    // 设置
    // ------------------------------------------------------------------
    private ScrollView buildSettingsPage() {
        ScrollView page = new ScrollView(this);
        page.setFillViewport(true);
        page.setBackgroundColor(Miui.BACKGROUND);
        page.setClipToPadding(false);

        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(this, 16);
        column.setPadding(pad, Miui.dp(this, 20), pad, Miui.dp(this, NAV_HEIGHT_DP));
        page.addView(column, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        settingsColumn = column;

        TextView title = Miui.text(this, "设置", 30, Miui.TEXT_PRIMARY, true);
        column.addView(title);

        // 界面
        column.addView(Miui.sectionTitle(this, "界面"));
        LinearLayout glassCard = Miui.card(this);
        liquidGlassSwitch = addSwitchRow(glassCard, "液态玻璃导航栏",
                "实时模糊导航栏背后的内容（Android 12+ 为 GPU 模糊）", (view, checked) -> {
                    liquidGlass = checked;
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                            .putBoolean(KEY_LIQUID_GLASS, checked).apply();
                    nav.setLiquidGlassEnabled(checked);
                    if (checked) {
                        refreshNavBackdrop();
                    } else {
                        nav.setBackdrop(null);
                    }
                });
        column.addView(glassCard);

        // 保活 / 权限
        column.addView(Miui.sectionTitle(this, "保活与权限"));
        LinearLayout keepCard = Miui.card(this);
        notifSwitch = addSwitchRow(keepCard, "通知权限", "前台服务常驻通知所需", (view, checked) -> {
            if (checked) {
                requestNotificationPermission();
            } else {
                openAppSettings();
            }
        });
        keepCard.addView(Miui.divider(this));
        batterySwitch = addSwitchRow(keepCard, "忽略电池优化", "防止后台被系统休眠", (view, checked) -> {
            if (checked) {
                requestIgnoreBatteryOptimizations();
            } else {
                openAppSettings();
            }
        });
        keepCard.addView(Miui.divider(this));
        keepCard.addView(Miui.actionRow(this, android.R.drawable.ic_menu_manage, 0xFF7C4DFF,
                "自启动 / 后台运行", "机型相关的系统设置，需手动开启", true, v -> openAppSettings()));
        keepCard.addView(Miui.divider(this));
        privilegeStatus = Miui.text(this, "检测中…", 14, Miui.TEXT_SECONDARY, false);
        LinearLayout privilegeRow = Miui.valueRow(this, "Root / Shizuku 保活", privilegeStatus);
        privilegeRow.setClickable(true);
        privilegeRow.setOnClickListener(v -> requestPrivilege());
        keepCard.addView(privilegeRow);
        column.addView(keepCard);

        TextView hint = Miui.text(this,
                "首次进入已自动申请通知与电池优化权限。Root 或 Shizuku 可用时点击上方一行自动加固后台与自启动；两者同时存在时优先选择 Root。",
                12, Miui.TEXT_SECONDARY, false);
        hint.setPadding(Miui.dp(this, 4), Miui.dp(this, 10), Miui.dp(this, 4), 0);
        column.addView(hint);

        // 应用更新
        column.addView(Miui.sectionTitle(this, "应用更新"));
        LinearLayout updateCard = Miui.card(this);
        updateCard.addView(Miui.valueRow(this, "当前版本",
                Miui.text(this, updateManager.currentVersion(), 14, Miui.TEXT_SECONDARY, false)));
        updateCard.addView(Miui.divider(this));
        updateStatus = Miui.text(this, "启动后会自动检查更新", 12, Miui.TEXT_SECONDARY, false);
        updateStatus.setPadding(Miui.dp(this, 18), Miui.dp(this, 12),
                Miui.dp(this, 18), Miui.dp(this, 12));
        updateCard.addView(updateStatus);
        updateCard.addView(Miui.divider(this));
        updateCard.addView(Miui.actionRow(this, android.R.drawable.stat_sys_download, 0xFF3482FF,
                "检查更新", "发现新版本后自动下载并打开安装器，覆盖安装不会清除配置与 QQ 登录状态", true, v -> checkForUpdates()));
        column.addView(updateCard);

        // 运行环境
        column.addView(Miui.sectionTitle(this, "运行环境"));
        LinearLayout runtimeCard = Miui.card(this);
        settingsStatus = Miui.text(this, "启动中", 14, Miui.TEXT_SECONDARY, false);
        runtimeCard.addView(Miui.valueRow(this, "运行状态", settingsStatus));
        runtimeCard.addView(Miui.divider(this));
        settingsElapsed = Miui.text(this, "00:00", 14, Miui.TEXT_SECONDARY, false);
        runtimeCard.addView(Miui.valueRow(this, "已运行时长", settingsElapsed));
        runtimeCard.addView(Miui.divider(this));
        runtimeCard.addView(Miui.valueRow(this, "面板地址",
                Miui.text(this, "127.0.0.1:" + WEBUI_PORT, 14, Miui.TEXT_SECONDARY, false)));
        runtimeCard.addView(Miui.divider(this));
        runtimeCard.addView(Miui.valueRow(this, "运行环境",
                Miui.text(this, "Android arm64（Debian + proot）", 14, Miui.TEXT_SECONDARY, false)));
        runtimeCard.addView(Miui.divider(this));
        runtimeCard.addView(Miui.valueRow(this, "日志文件",
                Miui.text(this, "hulibot.log", 14, Miui.TEXT_SECONDARY, false)));
        column.addView(runtimeCard);

        // 内置代理（Clash）
        column.addView(Miui.sectionTitle(this, "内置代理（Clash）"));
        LinearLayout clashCard = Miui.card(this);
        clashSwitch = addSwitchRow(clashCard, "启用内置代理",
                "仅允许内置 Clash 内核，检测到外部代理会立即退出", (view, checked) -> {
                    boolean wasEnabled = ClashProxyManager.isEnabled(this);
                    ClashProxyManager.setEnabled(this, checked);
                    if (checked) {
                        setClashStatus("正在启动内置代理…");
                        clashExecutor.execute(() -> {
                            ClashProxyManager.restart(this);
                            runOnUiThread(() -> {
                                refreshClashUi();
                                if (!wasEnabled) {
                                    restartRuntime();
                                }
                            });
                        });
                    } else {
                        clashExecutor.execute(() -> {
                            ClashProxyManager.stop(this);
                            runOnUiThread(() -> {
                                refreshClashUi();
                                if (wasEnabled) {
                                    restartRuntime();
                                }
                            });
                        });
                    }
                });
        clashCard.addView(Miui.divider(this));

        LinearLayout subBox = new LinearLayout(this);
        subBox.setOrientation(LinearLayout.VERTICAL);
        subBox.setPadding(Miui.dp(this, 18), Miui.dp(this, 14),
                Miui.dp(this, 18), Miui.dp(this, 14));
        subBox.addView(Miui.text(this, "Clash 订阅链接", 15, Miui.TEXT_PRIMARY, false));
        TextView subHint = Miui.text(this,
                "仅支持 Clash YAML（proxies:），其他内核格式会被拒绝",
                12, Miui.TEXT_SECONDARY, false);
        subHint.setPadding(0, Miui.dp(this, 3), 0, Miui.dp(this, 8));
        subBox.addView(subHint);
        clashSubInput = Miui.input(this, "https://example.com/clash.yaml");
        clashSubInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        clashSubInput.setText(ClashProxyManager.getSubscription(this));
        subBox.addView(clashSubInput, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        clashCard.addView(subBox);
        clashCard.addView(Miui.divider(this));

        clashCard.addView(Miui.actionRow(this, android.R.drawable.stat_sys_download_done,
                0xFF00A24A, "保存订阅并重启代理", "下载并校验 Clash YAML，然后应用所选节点",
                true, v -> saveClashSubscription()));
        clashCard.addView(Miui.divider(this));

        clashNodeView = Miui.text(this, "未选择", 14, Miui.TEXT_SECONDARY, false);
        clashCard.addView(Miui.valueRow(this, "当前节点", clashNodeView));
        clashCard.addView(Miui.divider(this));
        clashCard.addView(Miui.actionRow(this, android.R.drawable.ic_menu_sort_by_size,
                0xFF3482FF, "选择订阅节点", "手动指定出口节点，立即切换 IP",
                true, v -> showClashNodePicker()));
        clashCard.addView(Miui.divider(this));
        clashRotateSwitch = addSwitchRow(clashCard, "节点自动轮换",
                "每 10 分钟随机切换，降低出口 IP 固定风险",
                (view, checked) -> ClashProxyManager.setAutoRotate(this, checked));
        clashStatusView = Miui.text(this, "未启用", 12, Miui.TEXT_SECONDARY, false);
        clashStatusView.setPadding(Miui.dp(this, 18), Miui.dp(this, 12),
                Miui.dp(this, 18), Miui.dp(this, 12));
        clashCard.addView(clashStatusView);
        column.addView(clashCard);

        TextView clashHint = Miui.text(this,
                "内置代理只把 QQ 与运行环境流量转发到本地 Clash 内核；不会创建系统 VPN。"
                        + "检测到外部 VPN 或全局代理时，应用会立即停止全部进程并退出。",
                12, Miui.TEXT_SECONDARY, false);
        clashHint.setPadding(Miui.dp(this, 4), Miui.dp(this, 10), Miui.dp(this, 4), 0);
        column.addView(clashHint);

        TextView restart = Miui.pillButton(this, "重启运行环境", false, v -> restartRuntime());
        LinearLayout.LayoutParams restartParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        restartParams.topMargin = Miui.dp(this, 14);
        column.addView(restart, restartParams);

        TextView clear = Miui.pillButton(this, "清空日志", false, v -> clearLogs());
        LinearLayout.LayoutParams clearParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        clearParams.topMargin = Miui.dp(this, 10);
        column.addView(clear, clearParams);

        return page;
    }

    private void setClashStatus(String text) {
        if (clashStatusView != null) {
            clashStatusView.setText(text);
        }
    }

    private void refreshClashUi() {
        if (clashSwitch != null) {
            clashSwitch.setChecked(ClashProxyManager.isEnabled(this), false);
        }
        if (clashSubInput != null && !clashSubInput.hasFocus()) {
            clashSubInput.setText(ClashProxyManager.getSubscription(this));
        }
        if (clashRotateSwitch != null) {
            clashRotateSwitch.setChecked(ClashProxyManager.isAutoRotate(this), false);
        }
        if (clashNodeView != null) {
            String node = ClashProxyManager.getSelectedNode(this);
            clashNodeView.setText(node == null || node.isEmpty() ? "未选择" : node);
        }
        if (clashStatusView != null) {
            clashStatusView.setText(ClashProxyManager.status());
        }
    }

    private void saveClashSubscription() {
        if (clashBusy) {
            return;
        }
        String url = clashSubInput == null ? "" : clashSubInput.getText().toString().trim();
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            setClashStatus("订阅地址必须以 http:// 或 https:// 开头");
            return;
        }
        clashBusy = true;
        final boolean wasEnabled = ClashProxyManager.isEnabled(this);
        setClashStatus("正在下载并校验 Clash 订阅…");
        clashExecutor.execute(() -> {
            try {
                ClashProxyManager.updateSubscription(this, url);
                ClashProxyManager.setSubscription(this, url);
                ClashProxyManager.setEnabled(this, true);
                ClashProxyManager.restart(this);
                String result = ClashProxyManager.status();
                List<String> nodes = ClashProxyManager.listNodes(this);
                runOnUiThread(() -> {
                    clashBusy = false;
                    refreshClashUi();
                    setClashStatus(result + (nodes.isEmpty() ? " · 未读取到节点" : " · 节点 " + nodes.size() + " 个"));
                    Toast.makeText(this, "Clash 订阅已更新", Toast.LENGTH_SHORT).show();
                    if (!wasEnabled) {
                        restartRuntime();
                    }
                });
            } catch (Exception e) {
                runOnUiThread(() -> {
                    clashBusy = false;
                    setClashStatus("订阅失败：" + e.getMessage());
                    Toast.makeText(this, "订阅失败：" + e.getMessage(), Toast.LENGTH_LONG).show();
                });
            }
        });
    }

    private void showClashNodePicker() {
        if (clashBusy) {
            return;
        }
        if (!ClashProxyManager.isActive()) {
            setClashStatus("内置代理未运行，请先启用并保存订阅");
            return;
        }
        clashBusy = true;
        setClashStatus("正在读取订阅节点…");
        clashExecutor.execute(() -> {
            List<String> nodes = ClashProxyManager.listNodes(this);
            String current = ClashProxyManager.currentNode(this);
            runOnUiThread(() -> {
                clashBusy = false;
                if (nodes.isEmpty()) {
                    setClashStatus("未读取到节点，请检查订阅或稍后重试");
                    return;
                }
                setClashStatus(ClashProxyManager.status());
                String[] items = nodes.toArray(new String[0]);
                int checked = -1;
                for (int i = 0; i < items.length; i++) {
                    if (items[i].equals(current)) {
                        checked = i;
                        break;
                    }
                }
                new AlertDialog.Builder(this)
                        .setTitle("选择 Clash 节点")
                        .setSingleChoiceItems(items, checked, (dialog, which) -> {
                            String node = items[which];
                            dialog.dismiss();
                            setClashStatus("正在切换到 " + node + "…");
                            clashExecutor.execute(() -> {
                                boolean ok = ClashProxyManager.selectNode(this, node);
                                runOnUiThread(() -> {
                                    refreshClashUi();
                                    setClashStatus(ok ? "已切换节点：" + node : "切换节点失败，请重试");
                                });
                            });
                        })
                        .setNegativeButton("取消", null)
                        .show();
            });
        });
    }

    private MiuiSwitch addSwitchRow(LinearLayout card, String label, String subtitle,
                                    MiuiSwitch.OnCheckedChangeListener listener) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(Miui.dp(this, 18), Miui.dp(this, 14), Miui.dp(this, 18), Miui.dp(this, 14));

        LinearLayout texts = new LinearLayout(this);
        texts.setOrientation(LinearLayout.VERTICAL);
        TextView title = Miui.text(this, label, 15, Miui.TEXT_PRIMARY, false);
        texts.addView(title);
        if (subtitle != null && !subtitle.isEmpty()) {
            TextView sub = Miui.text(this, subtitle, 12, Miui.TEXT_SECONDARY, false);
            LinearLayout.LayoutParams subParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            subParams.topMargin = Miui.dp(this, 3);
            texts.addView(sub, subParams);
        }
        LinearLayout.LayoutParams textsParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        textsParams.rightMargin = Miui.dp(this, 12);
        row.addView(texts, textsParams);

        MiuiSwitch toggle = new MiuiSwitch(this);
        toggle.setChecked(false, false);
        toggle.setOnCheckedChangeListener(listener);
        row.addView(toggle);
        card.addView(row);
        return toggle;
    }

    private void refreshSettings() {
        if (notifSwitch != null) {
            notifSwitch.setChecked(notificationsGranted(), false);
        }
        if (batterySwitch != null) {
            batterySwitch.setChecked(isIgnoringBatteryOptimizations(), false);
        }
        if (liquidGlassSwitch != null) {
            liquidGlassSwitch.setChecked(liquidGlass, false);
        }
        if (privilegeStatus != null) {
            privilegeStatus.setText(PrivilegeManager.statusSummary(this));
        }
        refreshClashUi();
        if (settingsStatus != null) {
            String service = HulibotService.getStatus();
            if (webLoaded) {
                settingsStatus.setText("运行中，面板已就绪");
            } else if (service == null || service.isEmpty()) {
                settingsStatus.setText("启动中");
            } else {
                settingsStatus.setText(service);
            }
            long elapsed = (System.currentTimeMillis() - startedAt) / 1000L;
            settingsElapsed.setText(formatDuration(elapsed));
        }
    }

    private void clearLogs() {
        RuntimeLog.clear(this);
        lastLog = "";
        tick();
        Toast.makeText(this, "日志已清空", Toast.LENGTH_SHORT).show();
    }

    // ------------------------------------------------------------------
    // 运行环境状态
    // ------------------------------------------------------------------
    private void startRuntimeService() {
        Intent intent = new Intent(this, HulibotService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent);
        } else {
            startService(intent);
        }
    }

    private void tick() {
        if (destroyed) {
            return;
        }
        tickScheduled = false;
        if (currentTab < 0) {
            return;
        }
        if (currentTab == 3) {
            refreshSettings();
            refreshNavBackdrop();
            scheduleTick();
            return;
        }
        if (ticking) {
            return;
        }
        ticking = true;
        final boolean onHome = currentTab == 0;
        new Thread(() -> {
            boolean ready = probeWebUi();
            String log = RuntimeLog.tail(this, MAX_LOG_LINES);
            handler.post(() -> {
                ticking = false;
                if (onHome) {
                    applyLog(log);
                }
                if (ready) {
                    webLoaded = true;
                }
                updateStatus();
                if (currentTab == 1) {
                    openBrowser();
                } else if (currentTab == 2) {
                    openTerminal();
                }
                refreshNavBackdrop();
                if (currentTab == 0 || currentTab == 1 || currentTab == 2) {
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
        String text = (log == null || log.trim().isEmpty()) ? "等待运行环境输出…" : log;
        if (text.equals(lastLog)) {
            return;
        }
        lastLog = text;
        if (autoScroll) {
            logView.setText(text);
            scrollLogToBottom();
        } else {
            int keep = logScroll.getScrollY();
            logView.setText(text);
            logScroll.post(() -> logScroll.scrollTo(0, keep));
        }
    }

    private void scrollLogToBottom() {
        logScroll.post(() -> {
            int max = Math.max(0, logView.getBottom() + logScroll.getPaddingBottom()
                    - logScroll.getHeight());
            logScroll.scrollTo(0, max);
        });
    }

    private void updateStatus() {
        long elapsed = (System.currentTimeMillis() - startedAt) / 1000L;
        String service = HulibotService.getStatus();

        if (webLoaded) {
            setPill("运行中", Miui.SUCCESS, Miui.SUCCESS_LIGHT);
            statusValue.setText("运行中，面板已就绪");
        } else if (service != null && (service.startsWith("启动失败") || service.startsWith("运行环境已退出"))) {
            setPill("启动失败", Miui.DANGER, Miui.DANGER_LIGHT);
            statusValue.setText(service);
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

        if (settingsStatus != null) {
            refreshSettings();
        }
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

    private void restartRuntime() {
        RuntimeLog.append(this, "[app] 用户请求重启运行环境");
        stopService(new Intent(this, HulibotService.class));
        webLoaded = false;
        panelLoaded = false;
        terminalLoaded = false;
        webuiToken = "";
        startedAt = System.currentTimeMillis();
        webView.loadUrl("about:blank");
        webView.setVisibility(View.GONE);
        if (terminalWebView != null) {
            terminalWebView.loadUrl("about:blank");
            terminalWebView.setVisibility(View.GONE);
        }
        lastLog = "";
        startRuntimeService();
        tick();
        Toast.makeText(this, "正在重启运行环境…", Toast.LENGTH_SHORT).show();
    }

    // ------------------------------------------------------------------
    // 权限
    // ------------------------------------------------------------------
    private boolean notificationsGranted() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private void requestNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !notificationsGranted()) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFICATIONS);
        } else {
            Toast.makeText(this, "通知权限已授予", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_NOTIFICATIONS) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (notifSwitch != null) {
                notifSwitch.setChecked(granted, true);
            }
            // 首次进入的权限流程：通知处理完紧接着申请电池优化豁免。
            if (firstLaunchPermissionFlow) {
                firstLaunchPermissionFlow = false;
                handler.postDelayed(this::requestBatteryExemptionInFlow, 300);
            }
        }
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

    private void requestPrivilege() {
        if (destroyed) {
            return;
        }
        Toast.makeText(this, "正在检测 Root / Shizuku…", Toast.LENGTH_SHORT).show();
        PrivilegeManager.enableBest(this, (mode, message) -> {
            if (destroyed) {
                return;
            }
            refreshSettings();
            Toast.makeText(this, message, Toast.LENGTH_LONG).show();
        });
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
        refreshSettings();
        if (pendingUpdateApk != null && UpdateManager.canInstall(this)) {
            attemptInstallUpdate();
        }
        if (currentTab == 0 || currentTab == 1 || currentTab == 2) {
            tick();
        }
    }

    @Override
    public void onBackPressed() {
        if (currentTab == 1 && webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }
        if (currentTab == 2 && terminalWebView != null && terminalWebView.canGoBack()) {
            terminalWebView.goBack();
            return;
        }
        if (currentTab != 0) {
            if (nav != null) {
                nav.select(0, true);
            } else {
                applyTab(0);
            }
            return;
        }
        super.onBackPressed();
    }
}
