package com.hulibot.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.Editable;
import android.text.InputType;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.inputmethod.EditorInfo;
import android.webkit.CookieManager;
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

import com.hulibot.app.ui.GlassBackdrop;
import com.hulibot.app.ui.GlassNavBar;
import com.hulibot.app.ui.Miui;
import com.hulibot.app.ui.MiuiSwitch;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.regex.Pattern;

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
    private static final String ASTRBOT_URL = "http://127.0.0.1:" + WEBUI_PORT + "/astrbot/";
    private static final String ASTRBOT_DIRECT_URL = "http://127.0.0.1:6185/";
    private static final long TICK_MS = 1500L;
    private static final long HEALTH_PROBE_INTERVAL_MS = 15000L;
    private static final int HEALTH_PROBE_MAX_FAILURES = 3;
    private static final long MAX_WAIT_MS = 20L * 60L * 1000L;
    private static final int MAX_LOG_LINES = 400;
    private static final int REQ_NOTIFICATIONS = 1;
    private static final int REQ_STORAGE = 2;
    static final String PREFS = "hulibot_prefs";
    private static final String KEY_PERMISSIONS_ASKED = "permissions_asked";
    private static final String KEY_LAST_UI_VERSION = "last_ui_version";
    private static final String KEY_ASTRBOT_AUTOSTART = "astrbot_autostart";
    private static final String KEY_TRSS_AUTOSTART = "trss_autostart";
    private static final String KEY_GSUID_AUTOSTART = "gsuid_autostart";
    static final String KEY_RUNTIME_AUTOSTART = "runtime_autostart";
    private static final String KEY_TERMINAL_THEME = "terminal_theme";
    private static final String[] TERMINAL_THEME_NAMES = {"深灰", "纯黑", "深蓝", "护眼绿"};
    private static final int[] TERMINAL_THEME_BG = {0xFF17181C, 0xFF000000, 0xFF0D1B2A, 0xFF0F1A12};
    private static final int[] TERMINAL_THEME_FG = {0xFFD6E2EA, 0xFFEDEDED, 0xFFCFE3FF, 0xFF9BE39B};
    private static final Pattern ANSI_PATTERN =
            Pattern.compile("\\x1B\\[[0-9;?]*[ -/]*[@-~]");
    private static final int NAV_HEIGHT_DP = 104;

    private final Handler handler = new Handler(Looper.getMainLooper());

    private WebView webView;
    /**
     * WebView 是否已经释放。释放后不能再对实例做任何调用。
     */
    private boolean webViewReleased;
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
    private LinearLayout terminalMain;
    private TextView terminalStatusView;
    private ScrollView terminalScroll;
    private TextView terminalOutputView;
    private EditText terminalInput;

    private ScrollView logScroll;
    private TextView statusPill;
    private TextView statusValue;
    private TextView elapsedValue;
    private TextView logView;
    private TextView openButton;

    private TextView browserHint;
    private View browserReload;
    private ScrollView browserChooser;
    private LinearLayout browserChooserList;
    private TextView browserSwitchButton;
    private NativePanel nativePanel;
    private View nativePanelView;
    private boolean browserInChooser;
    private boolean browserUserPicked;
    private String currentWebUi = "";
    private String pendingAstrbotToken = "";
    private String pendingAstrbotUser = "";
    private boolean astrbotTokenInjected;
    /**
     * 原生面板跳到 WebUI 网页页时待注入的登录凭证。
     * WebUI 前端从 localStorage 的 token 键读凭证，注入后需要重载一次页面。
     */
    private String pendingWebPanelCredential = "";
    private TextView terminalHint;

    private Process terminalProcess;
    private OutputStream terminalStdin;
    private Thread terminalReader;
    private String pendingTerminalCommand;
    private final TerminalSanitizer terminalSanitizer = new TerminalSanitizer();
    private volatile boolean terminalFlushScheduled;
    private volatile boolean terminalStarting;
    // 终端启动代次：切换标签/停止会话时递增，避免旧的后台启动线程把已废弃进程
    // 重新挂到 terminalProcess 上造成双进程与输出串台。
    private volatile int terminalStartSeq;

    private static final int TERM_MODE_SHELL = 0;
    private static final int TERM_MODE_ASTRBOT = 1;
    private static final int TERM_MODE_TRSS = 2;
    private static final int TERM_MODE_GSUID = 3;

    private TextView terminalShellTab;
    private TextView terminalAstrbotTab;
    private TextView terminalTrssTab;
    private TextView terminalGsCoreTab;
    private View terminalInputRow;
    private View terminalQuickRow;
    private int terminalMode = TERM_MODE_SHELL;
    private final StringBuilder astrbotLogBuffer = new StringBuilder();
    private volatile int astrbotLogOffset;
    private String astrbotInstallJobId = "";
    private boolean astrbotLogPolling;
    private boolean astrbotJobFinished = true;
    private final StringBuilder trssLogBuffer = new StringBuilder();
    private volatile int trssLogOffset;
    private boolean trssLogPolling;
    private final StringBuilder gsuidLogBuffer = new StringBuilder();
    private volatile int gsuidLogOffset;
    private boolean gsuidLogPolling;
    private int terminalTheme;
    private int terminalBg = Miui.TERMINAL_BG;
    private int terminalFg = Miui.TERMINAL_TEXT;
    // 终端渲染状态：记录当前显示文本与渲染键（模式 + 配色），用于增量更新，
    // 避免每次轮询都全量 setText 导致滚动位置在顶部和底部之间反复跳动。
    private String terminalRenderedText = "";
    private String terminalRenderedKey = "";
    private boolean terminalStickPending;

    private TextView astrbotStatusView;
    private TextView astrbotLogView;
    private TextView astrbotStartButton;
    private TextView astrbotStopButton;
    private TextView astrbotInstallButton;
    private TextView astrbotUninstallButton;
    private MiuiSwitch astrbotAutoStartSwitch;
    private final ExecutorService toolsExecutor = Executors.newSingleThreadExecutor();
    private volatile boolean toolsBusy;
    private boolean astrbotAutoStart;
    private boolean astrbotAutoStarted;
    private boolean astrbotInstalled;
    private boolean astrbotRunning;
    private TextView trssStatusView;
    private TextView trssLogView;
    private TextView trssStartButton;
    private TextView trssStopButton;
    private TextView trssInstallButton;
    private TextView trssUninstallButton;
    private boolean trssInstalled;
    private boolean trssRunning;
    private boolean trssAutoStart;
    private boolean trssAutoStarted;
    private MiuiSwitch trssAutoStartSwitch;
    private TextView gsuidStatusView;
    private TextView gsuidLogView;
    private TextView gsuidStartButton;
    private TextView gsuidStopButton;
    private TextView gsuidInstallButton;
    private TextView gsuidUninstallButton;
    private boolean gsuidInstalled;
    private boolean gsuidRunning;
    private boolean gsuidAutoStart;
    private boolean gsuidAutoStarted;
    private MiuiSwitch gsuidAutoStartSwitch;
    // 面板就绪后要自动执行的工具动作（安装 AstrBot / 云崽 / 早柚核心），首次解压后点击安装时使用。
    private static final int PENDING_TOOL_NONE = 0;
    private static final int PENDING_TOOL_ASTRBOT_INSTALL = 1;
    private static final int PENDING_TOOL_TRSS_INSTALL = 2;
    private static final int PENDING_TOOL_GSUID_INSTALL = 3;
    private int pendingToolAction = PENDING_TOOL_NONE;
    // “只重启运行环境”后一段时间内抑制工具自启，覆盖面板启动/波动窗口。
    private long suppressToolAutoStartUntil;
    private long lastToolsRefresh;
    private MiuiSwitch qqProtocolSwitch;
    private Boolean qqProtocolEnabled;
    private boolean qqInstalled;
    private TextView qqInstallButton;
    private TextView qqCancelButton;
    private TextView qqLogView;
    private boolean qqInstallRunning;
    private String qqInstallJobId = "";

    private boolean runtimeAutoStart = true;
    private boolean runtimeRequested;
    private final StringBuilder botLogBuffer = new StringBuilder();
    private SseClient.Subscription botLogSubscription;
    private boolean botLogHistoryLoaded;
    private String botLogToken = "";
    private long lastBotLogSubscribeAt;
    private MiuiSwitch runtimeAutoStartSwitch;

    private TextView settingsStatus;
    private TextView settingsElapsed;
    private MiuiSwitch notifSwitch;
    private MiuiSwitch batterySwitch;
    private MiuiSwitch autoScrollSwitch;
    private TextView privilegeStatus;
    private TextView permissionCheckStatus;

    private TextView updateStatus;
    private MiuiSwitch clashSwitch;
    private EditText clashSubInput;
    private TextView clashStatusView;
    private TextView clashNodeView;
    private MiuiSwitch clashRotateSwitch;
    private final ExecutorService clashExecutor = Executors.newSingleThreadExecutor();
    private volatile boolean clashBusy;
    private UpdateManager updateManager;
    private File pendingUpdateApk;
    private boolean waitingInstallPermission;

    private long startedAt;
    private volatile boolean webLoaded;
    private boolean tickScheduled;
    private boolean ticking;
    private boolean settingsProbeRunning;
    private volatile boolean destroyed;
    private boolean autoScroll = true;
    private int currentTab = -1;
    private String lastLog = "";
    private String webuiToken = "";
    private boolean firstLaunchPermissionFlow = false;
    private boolean pendingContinuePermissionFlow = false;
    private long lastHealthProbeAt = 0L;
    private int healthProbeFailures = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // 先装全局异常处理器：后续任何初始化阶段的崩溃都要留下堆栈。
        CrashHandler.install(this);
        updateManager = new UpdateManager(this);
        pendingUpdateApk = UpdateManager.consumePendingApk(this);
        astrbotAutoStart = getSharedPreferences(PREFS, MODE_PRIVATE)
                .getBoolean(KEY_ASTRBOT_AUTOSTART, true);
        trssAutoStart = getSharedPreferences(PREFS, MODE_PRIVATE)
                .getBoolean(KEY_TRSS_AUTOSTART, false);
        gsuidAutoStart = getSharedPreferences(PREFS, MODE_PRIVATE)
                .getBoolean(KEY_GSUID_AUTOSTART, false);
        runtimeAutoStart = getSharedPreferences(PREFS, MODE_PRIVATE)
                .getBoolean(KEY_RUNTIME_AUTOSTART, true);
        terminalTheme = getSharedPreferences(PREFS, MODE_PRIVATE)
                .getInt(KEY_TERMINAL_THEME, 0);
        if (terminalTheme < 0 || terminalTheme >= TERMINAL_THEME_BG.length) {
            terminalTheme = 0;
        }
        terminalBg = TERMINAL_THEME_BG[terminalTheme];
        terminalFg = TERMINAL_THEME_FG[terminalTheme];
        PrivilegeManager.init(this);

        FrameLayout root = new FrameLayout(this);
        root.setBackground(GlassBackdrop.drawable(this));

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
        applyTab(0);
        nav.select(0, false);

        if (!runtimeInstalled()) {
            // 首次进入：只解压安装运行环境，不拉 proot、不启动面板、不安装 QQ。
            // 面板由用户点首页「打开面板」时按需启动。
            RuntimeLog.append(this, "[app] 首次进入：仅安装运行环境，面板将在点击「打开面板」时启动");
            startRuntimeInstallOnly();
        } else if (runtimeAutoStart) {
            startRuntimeService();
        } else {
            RuntimeLog.append(this, "[app] 运行环境自动启动已关闭，需要时可在设置页手动启动");
        }
        tick();
        maybeRequestPermissionsOnFirstLaunch();
        handler.postDelayed(this::checkForUpdates, 5000L);
    }

    @Override
    protected void onDestroy() {
        destroyed = true;
        // 先停掉所有自续的轮询链，避免它们在 Activity 销毁后继续向已关闭的线程池提交任务。
        astrbotLogPolling = false;
        trssLogPolling = false;
        gsuidLogPolling = false;
        astrbotJobFinished = true;
        stopBotLogSubscription();
        stopTerminalSession();
        clashExecutor.shutdownNow();
        toolsExecutor.shutdownNow();
        handler.removeCallbacksAndMessages(null);
        if (updateManager != null) {
            updateManager.cancel();
        }
        if (nativePanel != null) {
            nativePanel.release();
        }
        releaseWebView();
        super.onDestroy();
    }

    /**
     * 安全地向线程池提交任务。
     *
     * Activity 销毁后线程池会被关闭，此时 submit 会抛 RejectedExecutionException，
     * 直接把主线程带崩。这里统一吞掉并丢弃过期任务。
     */
    private void submitTools(Runnable task) {
        if (destroyed || toolsExecutor.isShutdown()) {
            return;
        }
        try {
            toolsExecutor.execute(task);
        } catch (RejectedExecutionException ignored) {
            // 销毁竞态：线程池刚关闭，任务直接丢弃。
        }
    }

    private void submitClash(Runnable task) {
        if (destroyed || clashExecutor.isShutdown()) {
            return;
        }
        try {
            clashExecutor.execute(task);
        } catch (RejectedExecutionException ignored) {
            // 销毁竞态：线程池刚关闭，任务直接丢弃。
        }
    }

/**
     * 释放 WebView：先从视图树摘掉，再停止加载并销毁，避免 Activity 与渲染进程泄漏。
 *
     * 释放后字段仍指向已销毁的实例，只靠 null 判断挡不住"用已销毁对象"的问题：
     * onDestroy 之后仍可能有异步回调碰到它，而已销毁的 WebView 上调用
 * loadUrl / setVisibility / canGoBack 会抛异常或行为异常。
 * 因此用 released 标记，所有使用点都要先判断它。
 */
    private void releaseWebView() {
        if (webViewReleased) {
            return;
        }
        webViewReleased = true;
        WebView target = webView;
        if (target == null) {
            return;
        }
        try {
            if (browserPage != null) {
                browserPage.removeView(target);
            }
            target.stopLoading();
            target.loadUrl("about:blank");
            target.setWebChromeClient(null);
            target.setWebViewClient(null);
            target.destroy();
        } catch (Throwable ignored) {
            // 销毁过程中的异常不影响退出流程。
        }
    }

    /**
     * 取一个可用的 WebView。已释放时返回 null，调用方需要自己处理。
     */
    private WebView usableWebView() {
        return webViewReleased ? null : webView;
    }

    /**
     * 安全地回到主线程执行。
     *
     * Activity 销毁后回调再更新界面会碰到已销毁的视图树，
     * 这里统一丢弃过期任务。
     */
    private void postOnUi(Runnable action) {
        if (destroyed) {
            return;
        }
        runOnUiThread(() -> {
            if (destroyed) {
                return;
            }
            action.run();
        });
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
                UpdateManager.rememberApk(MainActivity.this, apk);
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
        // 外置共享目录需要“所有文件访问”权限。Android 11+ 需跳系统设置页授权，
        // 用标记确保只引导一次，避免每次启动都弹。
        if (!hasAllFilesAccess()) {
            SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
            if (!prefs.getBoolean("all_files_access_asked", false)) {
                prefs.edit().putBoolean("all_files_access_asked", true).apply();
                pendingContinuePermissionFlow = true;
                requestAllFilesAccess();
                return;
            }
        }
        startNotificationPermissionFlow();
    }

    private void startNotificationPermissionFlow() {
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
        if (index != 2) {
            // 离开终端页后停止日志轮询，避免后台持续请求。
            stopAstrbotLogPolling();
            stopTrssLogPolling();
            stopGsCoreLogPolling();
        }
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
            enterBrowserTab();
            tick();
        } else if (index == 2) {
            openTerminal();
            tick();
        } else {
            refreshSettings();
            tick();
        }
        if (nav != null) {
            nav.setDarkSurface(index == 2);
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
        // 布局变化监听在 Activity 销毁后仍可能触发，这里必须用 usableWebView()，
        // 否则会碰到已销毁的 WebView 实例。
        WebView web = usableWebView();
        if (web != null) {
            FrameLayout.LayoutParams params = (FrameLayout.LayoutParams) web.getLayoutParams();
            if (params.bottomMargin != inset) {
                params.bottomMargin = inset;
                web.setLayoutParams(params);
            }
        }
        if (terminalMain != null && terminalMain.getPaddingBottom() != inset) {
            terminalMain.setPadding(terminalMain.getPaddingLeft(), terminalMain.getPaddingTop(),
                    terminalMain.getPaddingRight(), inset);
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
        page.setBackgroundColor(Color.TRANSPARENT);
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
        frame.setBackgroundColor(Color.TRANSPARENT);

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        String lastUiVersion = getSharedPreferences(PREFS, MODE_PRIVATE)
                .getString(KEY_LAST_UI_VERSION, "");
        String currentUiVersion = updateManager.currentVersion();
        if (!currentUiVersion.equals(lastUiVersion)) {
            webView.clearCache(true);
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putString(KEY_LAST_UI_VERSION, currentUiVersion).apply();
            RuntimeLog.append(this, "[webui] 版本 " + currentUiVersion + " 变化，已清理缓存");
        }
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        webView.setBackgroundColor(Miui.BACKGROUND);
        webView.setVisibility(View.GONE);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                if (url != null && (url.contains(":1314/") || url.contains(":6185/"))) {
                    RuntimeLog.append(MainActivity.this, "[webui] 打开 " + url);
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                onBrowserPageFinished(view, url);
            }
        });
        webView.setWebChromeClient(new android.webkit.WebChromeClient());
        // 底部预留导航栏高度：面板页面底部的按钮不能被浮层导航栏遮住。
        FrameLayout.LayoutParams webParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        webParams.bottomMargin = Miui.dp(this, NAV_HEIGHT_DP);
        frame.addView(webView, webParams);

        browserSwitchButton = Miui.text(this, "切换 WebUI", 12, Color.WHITE, true);
        browserSwitchButton.setGravity(Gravity.CENTER);
        browserSwitchButton.setPadding(Miui.dp(this, 14), Miui.dp(this, 8),
                Miui.dp(this, 14), Miui.dp(this, 8));
        browserSwitchButton.setBackground(Miui.rounded(0xE63382FF, Miui.dp(this, 999)));
        browserSwitchButton.setVisibility(View.GONE);
        browserSwitchButton.setOnClickListener(v -> showBrowserChooser());
        FrameLayout.LayoutParams switchParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM | Gravity.END);
        switchParams.bottomMargin = Miui.dp(this, NAV_HEIGHT_DP + 16);
        switchParams.rightMargin = Miui.dp(this, 16);
        frame.addView(browserSwitchButton, switchParams);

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
            enterBrowserTab();
        });
        placeholder.addView(reload, reloadParams);
        browserReload = reload;

        frame.addView(placeholder, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        browserChooser = new ScrollView(this);
        browserChooser.setFillViewport(true);
        browserChooser.setBackgroundColor(Color.TRANSPARENT);
        browserChooser.setVisibility(View.GONE);

        LinearLayout chooserColumn = new LinearLayout(this);
        chooserColumn.setOrientation(LinearLayout.VERTICAL);
        chooserColumn.setPadding(Miui.dp(this, 18), Miui.dp(this, 28),
                Miui.dp(this, 18), Miui.dp(this, NAV_HEIGHT_DP));
        chooserColumn.addView(Miui.text(this, "选择 WebUI", 28, Miui.TEXT_PRIMARY, true));
        TextView chooserHint = Miui.text(this,
                "检测到多个内置面板，请在下方选择要打开的一个", 13, Miui.TEXT_SECONDARY, false);
        chooserHint.setPadding(0, Miui.dp(this, 6), 0, Miui.dp(this, 16));
        chooserColumn.addView(chooserHint);

        browserChooserList = new LinearLayout(this);
        browserChooserList.setOrientation(LinearLayout.VERTICAL);
        chooserColumn.addView(browserChooserList);

        browserChooser.addView(chooserColumn, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        frame.addView(browserChooser, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // 原生面板：直接调用后端接口，不经过网页渲染。
        nativePanel = new NativePanel(this, this::resolveWebuiToken);
        nativePanel.setPanelOpener(new NativePanel.PanelOpener() {
            @Override
            public void openAstrBot() {
                currentWebUi = "astrbot";
                openAstrbotWebUi();
            }

            @Override
            public void openWebPanel(String path) {
                openWebPanelPage(path);
            }

            @Override
            public void openTerminal() {
                if (nav != null) {
                    nav.select(2, true);
                } else {
                    applyTab(2);
                }
            }
        });
        nativePanelView = nativePanel.build();
        nativePanelView.setVisibility(View.GONE);
        frame.addView(nativePanelView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        return frame;
    }

    // ------------------------------------------------------------------
    // 终端
    // ------------------------------------------------------------------
    private FrameLayout buildTerminalPage() {
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(terminalBg);

        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setBackgroundColor(terminalBg);
        terminalMain = column;
        frame.addView(column, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(Miui.dp(this, 16), Miui.dp(this, 14),
                Miui.dp(this, 16), Miui.dp(this, 6));
        TextView title = Miui.text(this, "终端", 20, Color.WHITE, true);
        header.addView(title, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        terminalStatusView = Miui.text(this, "Debian · proot", 12, 0xFF8FA3B8, false);
        header.addView(terminalStatusView);
        column.addView(header);

        TextView subtitle = Miui.text(this,
                "命令在应用内置 Debian 根文件系统中执行", 12, 0xFF7F8A99, false);
        subtitle.setPadding(Miui.dp(this, 16), 0, Miui.dp(this, 16), Miui.dp(this, 8));
        column.addView(subtitle);

        LinearLayout switchRow = new LinearLayout(this);
        switchRow.setOrientation(LinearLayout.HORIZONTAL);
        switchRow.setGravity(Gravity.CENTER_VERTICAL);
        switchRow.setPadding(Miui.dp(this, 16), 0, Miui.dp(this, 16), Miui.dp(this, 10));
        terminalShellTab = terminalSessionTab("Shell", true, view -> switchTerminalMode(TERM_MODE_SHELL));
        terminalAstrbotTab = terminalSessionTab("AstrBot", false, view -> switchTerminalMode(TERM_MODE_ASTRBOT));
        terminalTrssTab = terminalSessionTab("云崽", false, view -> switchTerminalMode(TERM_MODE_TRSS));
        terminalGsCoreTab = terminalSessionTab("早柚", false, view -> switchTerminalMode(TERM_MODE_GSUID));
        LinearLayout.LayoutParams tabParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tabParams.rightMargin = Miui.dp(this, 8);
        switchRow.addView(terminalShellTab, tabParams);
        LinearLayout.LayoutParams tabParams2 = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tabParams2.rightMargin = Miui.dp(this, 8);
        switchRow.addView(terminalAstrbotTab, tabParams2);
        LinearLayout.LayoutParams tabParams3 = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tabParams3.rightMargin = Miui.dp(this, 8);
        switchRow.addView(terminalTrssTab, tabParams3);
        switchRow.addView(terminalGsCoreTab, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        column.addView(switchRow);

        terminalScroll = new ScrollView(this);
        terminalScroll.setFillViewport(true);
        terminalScroll.setBackgroundColor(terminalBg);
        terminalScroll.setVerticalScrollBarEnabled(true);
        terminalOutputView = Miui.text(this, "", 12.5f, terminalFg, false);
        terminalOutputView.setTextIsSelectable(true);
        terminalOutputView.setLineSpacing(Miui.dp(this, 2), 1f);
        terminalOutputView.setPadding(Miui.dp(this, 12), Miui.dp(this, 8),
                Miui.dp(this, 12), Miui.dp(this, 8));
        terminalOutputView.setText("hulibot 本地终端\n命令直接运行在内置 Debian rootfs 中。\n");
        terminalScroll.addView(terminalOutputView, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        terminalOutputView.getViewTreeObserver().addOnPreDrawListener(
                new ViewTreeObserver.OnPreDrawListener() {
                    @Override
                    public boolean onPreDraw() {
                        if (terminalStickPending) {
                            terminalStickPending = false;
                            if (terminalScroll != null) {
                                terminalScroll.scrollTo(0, terminalBottomMax());
                            }
                        }
                        return true;
                    }
                });
        column.addView(terminalScroll, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));

        LinearLayout inputRow = new LinearLayout(this);
        inputRow.setOrientation(LinearLayout.HORIZONTAL);
        inputRow.setGravity(Gravity.CENTER_VERTICAL);
        terminalInputRow = inputRow;
        inputRow.setPadding(Miui.dp(this, 10), Miui.dp(this, 8),
                Miui.dp(this, 10), Miui.dp(this, 8));
        inputRow.setBackgroundColor(0xFF20232A);

        TextView prompt = Miui.text(this, "$", 15, 0xFF5DD39E, true);
        prompt.setPadding(0, 0, Miui.dp(this, 8), 0);
        inputRow.addView(prompt);

        terminalInput = new EditText(this);
        terminalInput.setSingleLine(true);
        terminalInput.setTextSize(13);
        terminalInput.setTextColor(Miui.TERMINAL_TEXT);
        terminalInput.setHintTextColor(0xFF6B7480);
        terminalInput.setHint("输入命令…");
        terminalInput.setTypeface(Miui.typeface(this, false));
        terminalInput.setBackground(Miui.rounded(0xFF2A2E37, Miui.dp(this, 10)));
        terminalInput.setPadding(Miui.dp(this, 12), Miui.dp(this, 9),
                Miui.dp(this, 12), Miui.dp(this, 9));
        terminalInput.setInputType(InputType.TYPE_CLASS_TEXT
                | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        terminalInput.setImeOptions(EditorInfo.IME_ACTION_SEND);
        terminalInput.setOnEditorActionListener((view, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_SEND) {
                sendTerminalCommand();
                return true;
            }
            return false;
        });
        LinearLayout.LayoutParams inputParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        inputParams.rightMargin = Miui.dp(this, 8);
        inputRow.addView(terminalInput, inputParams);

        TextView send = Miui.text(this, "发送", 13, Color.WHITE, true);
        send.setGravity(Gravity.CENTER);
        send.setPadding(Miui.dp(this, 16), Miui.dp(this, 9),
                Miui.dp(this, 16), Miui.dp(this, 9));
        send.setBackground(Miui.rounded(Miui.ACCENT, Miui.dp(this, 10)));
        send.setOnClickListener(view -> sendTerminalCommand());
        inputRow.addView(send);
        column.addView(inputRow);

        LinearLayout quickRow = new LinearLayout(this);
        quickRow.setOrientation(LinearLayout.HORIZONTAL);
        terminalQuickRow = quickRow;
        quickRow.setPadding(Miui.dp(this, 10), Miui.dp(this, 6),
                Miui.dp(this, 10), Miui.dp(this, 6));
        quickRow.setBackgroundColor(0xFF20232A);

        TextView ctrlC = terminalToolButton("Ctrl+C", view -> sendTerminalControl('\u0003'));
        TextView clear = terminalToolButton("清屏", view -> clearTerminal());
        TextView reconnect = terminalToolButton("重连", view -> reconnectTerminal());
        LinearLayout.LayoutParams q1 = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        q1.rightMargin = Miui.dp(this, 8);
        LinearLayout.LayoutParams q2 = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        q2.rightMargin = Miui.dp(this, 8);
        quickRow.addView(ctrlC, q1);
        quickRow.addView(clear, q2);
        quickRow.addView(reconnect, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        column.addView(quickRow);

        LinearLayout placeholder = new LinearLayout(this);
        placeholder.setOrientation(LinearLayout.VERTICAL);
        placeholder.setGravity(Gravity.CENTER);
        placeholder.setPadding(Miui.dp(this, 32), 0, Miui.dp(this, 32), Miui.dp(this, 120));
        placeholder.setBackgroundColor(Miui.TERMINAL_BG);
        terminalPlaceholder = placeholder;

        terminalHint = Miui.text(this, "终端等待运行环境就绪", 15, 0xFF9AA7B5, false);
        terminalHint.setGravity(Gravity.CENTER);
        placeholder.addView(terminalHint);

        TextView reload = Miui.text(this, "重新检测", 14, Color.WHITE, false);
        reload.setPadding(Miui.dp(this, 18), Miui.dp(this, 10),
                Miui.dp(this, 18), Miui.dp(this, 10));
        reload.setBackground(Miui.rounded(Miui.ACCENT, Miui.dp(this, 999)));
        LinearLayout.LayoutParams reloadParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        reloadParams.topMargin = Miui.dp(this, 14);
        reload.setOnClickListener(view -> {
            tick();
            openTerminal();
        });
        placeholder.addView(reload, reloadParams);

        frame.addView(placeholder, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        return frame;
    }

    private TextView terminalToolButton(String label, View.OnClickListener listener) {
        TextView button = Miui.text(this, label, 12, Miui.TERMINAL_TEXT, false);
        button.setGravity(Gravity.CENTER);
        button.setPadding(Miui.dp(this, 10), Miui.dp(this, 8),
                Miui.dp(this, 10), Miui.dp(this, 8));
        button.setBackground(Miui.rounded(0xFF2A2E37, Miui.dp(this, 10)));
        button.setOnClickListener(listener);
        return button;
    }

    private TextView terminalSessionTab(String label, boolean active, View.OnClickListener listener) {
        TextView tab = Miui.text(this, label, 12.5f,
                active ? Color.WHITE : Miui.TERMINAL_TEXT, active);
        tab.setGravity(Gravity.CENTER);
        tab.setPadding(Miui.dp(this, 14), Miui.dp(this, 7),
                Miui.dp(this, 14), Miui.dp(this, 7));
        tab.setBackground(Miui.rounded(active ? Miui.ACCENT : 0xFF2A2E37, Miui.dp(this, 999)));
        tab.setOnClickListener(listener);
        return tab;
    }

    private void styleTerminalTab(TextView tab, boolean active) {
        if (tab == null) {
            return;
        }
        tab.setTextColor(active ? Color.WHITE : Miui.TERMINAL_TEXT);
        tab.setTypeface(Miui.typeface(this, active));
        tab.setBackground(Miui.rounded(active ? Miui.ACCENT : 0xFF2A2E37, Miui.dp(this, 999)));
    }

    private void refreshTerminalTabs() {
        styleTerminalTab(terminalShellTab, terminalMode == TERM_MODE_SHELL);
        styleTerminalTab(terminalAstrbotTab, terminalMode == TERM_MODE_ASTRBOT);
        styleTerminalTab(terminalTrssTab, terminalMode == TERM_MODE_TRSS);
        styleTerminalTab(terminalGsCoreTab, terminalMode == TERM_MODE_GSUID);
    }

    private void switchTerminalMode(int mode) {
        if (terminalMode == mode) {
            if (mode == TERM_MODE_ASTRBOT) {
                ensureAstrbotLogPolling();
            } else if (mode == TERM_MODE_GSUID) {
                ensureGsCoreLogPolling();
            } else if (mode == TERM_MODE_TRSS) {
                ensureTrssLogPolling();
                ensureTerminalStarted();
            } else {
                ensureTerminalStarted();
            }
            return;
        }
        // Shell 与云崽带后台 PTY（云崽仅用于接收命令输入），AstrBot/早柚核心为纯日志。
        boolean wasInteractive = terminalMode == TERM_MODE_SHELL || terminalMode == TERM_MODE_TRSS;
        if (wasInteractive) {
            stopTerminalSession();
        }
        terminalMode = mode;
        refreshTerminalTabs();
        // AstrBot / 早柚核心只显示日志；云崽在日志下方保留命令输入框；Shell 保留完整终端工具。
        boolean pureLogMode = mode == TERM_MODE_ASTRBOT || mode == TERM_MODE_GSUID;
        if (terminalInputRow != null) {
            terminalInputRow.setVisibility(pureLogMode ? View.GONE : View.VISIBLE);
        }
        if (terminalQuickRow != null) {
            terminalQuickRow.setVisibility(mode == TERM_MODE_SHELL ? View.VISIBLE : View.GONE);
        }
        if (terminalInput != null && mode == TERM_MODE_TRSS) {
            terminalInput.setHint("输入云崽命令，如 node . 启动、node . stop 停止");
        } else if (terminalInput != null) {
            terminalInput.setHint("输入命令…");
        }
        if (mode != TERM_MODE_ASTRBOT) stopAstrbotLogPolling();
        if (mode != TERM_MODE_TRSS) stopTrssLogPolling();
        if (mode != TERM_MODE_GSUID) stopGsCoreLogPolling();
        if (mode == TERM_MODE_ASTRBOT) {
            if (terminalPlaceholder != null) terminalPlaceholder.setVisibility(View.GONE);
            if (terminalStatusView != null) terminalStatusView.setText("AstrBot 日志");
            renderAstrbotLog();
            ensureAstrbotLogPolling();
        } else if (mode == TERM_MODE_GSUID) {
            if (terminalPlaceholder != null) terminalPlaceholder.setVisibility(View.GONE);
            if (terminalStatusView != null) terminalStatusView.setText("早柚核心日志");
            renderGsCoreLog();
            ensureGsCoreLogPolling();
        } else if (mode == TERM_MODE_TRSS) {
            if (terminalPlaceholder != null) terminalPlaceholder.setVisibility(View.GONE);
            if (terminalStatusView != null) terminalStatusView.setText("云崽终端 · 日志与命令");
            terminalSanitizer.clear();
            renderTrssLog();
            ensureTrssLogPolling();
            ensureTerminalStarted();
        } else {
            if (terminalStatusView != null) terminalStatusView.setText("Debian · proot");
            terminalSanitizer.clear();
            renderTerminalLog(terminalSanitizer.snapshot());
            ensureTerminalStarted();
        }
    }

    private void beginAstrbotInstallLog(String jobId) {
        astrbotLogBuffer.setLength(0);
        astrbotLogBuffer.append("[tools] 正在准备 AstrBot 安装…\n");
        astrbotLogOffset = 0;
        astrbotInstallJobId = jobId;
        astrbotJobFinished = false;
        switchTerminalMode(TERM_MODE_ASTRBOT);
        renderAstrbotLog();
        nav.select(2, true);
    }

    private void appendAstrbotLog(String chunk) {
        if (chunk == null || chunk.isEmpty()) {
            return;
        }
        astrbotLogBuffer.append(chunk);
        int overflow = astrbotLogBuffer.length() - 120000;
        if (overflow > 0) {
            astrbotLogBuffer.delete(0, overflow + 30000);
        }
    }

    private void renderAstrbotLog() {
        if (terminalMode != TERM_MODE_ASTRBOT || terminalOutputView == null) {
            return;
        }
        String text = astrbotLogBuffer.length() == 0
                ? "AstrBot 日志\n安装或启动 AstrBot 后，运行日志会显示在这里。\n"
                : astrbotLogBuffer.toString();
        renderTerminalLog(text);
    }

    private String plainLogWindow(String text) {
        String plain = ANSI_PATTERN.matcher(text == null ? "" : text).replaceAll("");
        int max = 60000;
        if (plain.length() > max) {
            plain = plain.substring(plain.length() - max);
        }
        return plain;
    }

    private CharSequence colorizePlainLog(String text) {
        SpannableString span = new SpannableString(text);
        int lineStart = 0;
        int length = text.length();
        while (lineStart < length) {
            int lineEnd = text.indexOf('\n', lineStart);
            if (lineEnd < 0) {
                lineEnd = length;
            }
            int color = logLineColor(text, lineStart, lineEnd);
            if (color != terminalFg) {
                span.setSpan(new ForegroundColorSpan(color), lineStart, lineEnd,
                        Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            }
            lineStart = lineEnd + 1;
        }
        return span;
    }

    private int logLineColor(String text, int start, int end) {
        if (end <= start) {
            return terminalFg;
        }
        String line = text.substring(start, end).toLowerCase();
        if (line.contains("失败") || line.contains("错误") || line.contains("异常")
                || line.contains("报错") || line.contains("error") || line.contains("failed")
                || line.contains("failure") || line.contains("fatal") || line.contains("traceback")
                || line.contains("exception") || line.contains("unexpected")
                || line.contains("not found") || line.contains("cannot")
                || line.contains("unable") || line.contains("denied") || line.contains("killed")) {
            return 0xFFFF6B6B;
        }
        if (line.contains("警告") || line.contains("[warn") || line.contains("warn]")
                || line.contains("warning") || line.contains("⚠")) {
            return 0xFFFFC857;
        }
        if (line.contains("成功") || line.contains("完成") || line.contains("[ok]")
                || line.contains("success") || line.contains("done!")) {
            return 0xFF5DD39E;
        }
        return terminalFg;
    }

    /**
     * 统一渲染终端文本：同一模式且同配色下尽量增量追加，避免全量 setText
     * 重置滚动位置。仅在用户此前停留在底部时才跟随到底部。
     */
    private void renderTerminalLog(String rawText) {
        if (terminalOutputView == null) {
            return;
        }
        String text = plainLogWindow(rawText);
        String key = terminalMode + ":" + terminalFg;
        boolean sameView = key.equals(terminalRenderedKey);
        boolean atBottom = isTerminalAtBottom();
        int savedScroll = terminalScroll != null ? terminalScroll.getScrollY() : 0;
        if (sameView && text.equals(terminalRenderedText)) {
            if (atBottom) stickTerminalToBottom();
            return;
        }
        if (sameView && terminalOutputView.getText() instanceof Editable) {
            Editable editable = (Editable) terminalOutputView.getText();
            String oldText = terminalRenderedText;
            int oldLen = oldText.length();
            int sharedLen = -1;
            if (oldLen == editable.length() && oldLen > 0 && text.startsWith(oldText)) {
                sharedLen = oldLen;
            } else if (oldLen == editable.length() && oldLen > 0 && !text.isEmpty()) {
                int probeLen = Math.min(64, text.length());
                int probeAt = oldText.indexOf(text.substring(0, probeLen));
                if (probeAt > 0 && probeAt <= oldLen) {
                    int candidate = oldLen - probeAt;
                    if (candidate <= text.length()
                            && oldText.regionMatches(probeAt, text, 0, candidate)) {
                        sharedLen = candidate;
                    }
                }
            }
            if (sharedLen >= 0 && sharedLen <= oldLen && sharedLen <= text.length()) {
                int deleteCount = oldLen - sharedLen;
                if (deleteCount > 0) {
                    editable.delete(0, deleteCount);
                }
                if (sharedLen < text.length()) {
                    CharSequence styled = colorizePlainLog(text);
                    editable.append(styled, sharedLen, text.length());
                }
                terminalRenderedText = text;
                if (atBottom) {
                    stickTerminalToBottom();
                } else {
                    restoreTerminalScroll(savedScroll);
                }
                return;
            }
        }
        CharSequence styled = colorizePlainLog(text);
        terminalOutputView.setText(styled, TextView.BufferType.EDITABLE);
        terminalRenderedKey = key;
        terminalRenderedText = text;
        if (atBottom) {
            stickTerminalToBottom();
        } else {
            restoreTerminalScroll(savedScroll);
        }
    }

    private boolean isTerminalAtBottom() {
        if (terminalScroll == null || terminalOutputView == null) {
            return true;
        }
        return terminalScroll.getScrollY() >= terminalBottomMax() - Miui.dp(this, 24);
    }

    private int terminalBottomMax() {
        if (terminalScroll == null || terminalOutputView == null) {
            return 0;
        }
        return Math.max(0, terminalOutputView.getHeight() - terminalScroll.getHeight());
    }

    private void stickTerminalToBottom() {
        if (terminalScroll == null) {
            return;
        }
        terminalStickPending = true;
        terminalScroll.post(() -> {
            if (terminalStickPending && terminalScroll != null) {
                terminalStickPending = false;
                terminalScroll.scrollTo(0, terminalBottomMax());
            }
        });
    }

    private void restoreTerminalScroll(int scrollY) {
        if (terminalScroll == null || scrollY <= 0) {
            return;
        }
        terminalScroll.post(() -> {
            if (terminalStickPending || terminalScroll == null) {
                return;
            }
            terminalScroll.scrollTo(0, Math.min(scrollY, terminalBottomMax()));
        });
    }

    private void clearTerminalDisplay() {
        terminalRenderedText = "";
        terminalRenderedKey = "";
        terminalStickPending = false;
        if (terminalOutputView != null) {
            terminalOutputView.setText("", TextView.BufferType.EDITABLE);
        }
        if (terminalScroll != null) {
            terminalScroll.scrollTo(0, 0);
        }
    }

    private void applyTerminalTheme(int theme) {
        if (theme < 0 || theme >= TERMINAL_THEME_BG.length) {
            theme = 0;
        }
        terminalTheme = theme;
        terminalBg = TERMINAL_THEME_BG[theme];
        terminalFg = TERMINAL_THEME_FG[theme];
        if (terminalMain != null) {
            terminalMain.setBackgroundColor(terminalBg);
        }
        if (terminalScroll != null) {
            terminalScroll.setBackgroundColor(terminalBg);
        }
        if (terminalOutputView != null) {
            terminalOutputView.setTextColor(terminalFg);
        }
        if (terminalInput != null) {
            terminalInput.setTextColor(terminalFg);
        }
        if (terminalMode == TERM_MODE_ASTRBOT) {
            renderAstrbotLog();
        } else if (terminalMode == TERM_MODE_TRSS) {
            renderTrssLog();
        } else if (terminalMode == TERM_MODE_GSUID) {
            renderGsCoreLog();
        } else if (terminalOutputView != null) {
            renderTerminalLog(terminalSanitizer.snapshot());
        }
    }

    private void showTerminalThemePicker() {
        new AlertDialog.Builder(this)
                .setTitle("终端配色")
                .setSingleChoiceItems(TERMINAL_THEME_NAMES, terminalTheme, (dialog, which) -> {
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                            .putInt(KEY_TERMINAL_THEME, which).apply();
                    applyTerminalTheme(which);
                    dialog.dismiss();
                })
                .setNegativeButton("取消", null)
                .show();
    }

    /**
     * 首页实时输出：把应用运行日志与机器人运行日志合并为单一时间线。
     * 应用日志由 RuntimeLog 每行带时间戳；机器人日志来自 SSE/历史日志。
     * 合并后按行截断到 MAX_LOG_LINES，去掉来源分类标题。
     */
    private String buildHomeLogText(String appLog) {
        String bot;
        synchronized (botLogBuffer) {
            bot = botLogBuffer.toString();
        }
        boolean appEmpty = appLog == null || appLog.trim().isEmpty();
        boolean botEmpty = bot.trim().isEmpty();
        if (appEmpty && botEmpty) {
            return "等待运行环境输出…";
        }
        StringBuilder merged = new StringBuilder();
        if (!appEmpty) {
            merged.append(appLog.trim());
        }
        if (!botEmpty) {
            if (merged.length() > 0) {
                merged.append('\n');
            }
            merged.append(bot.trim());
        }
        return tailLines(merged.toString(), MAX_LOG_LINES);
    }

    /** 取文本末尾 maxLines 行，避免首页日志无限增长。 */
    private static String tailLines(String text, int maxLines) {
        if (text == null || text.isEmpty()) {
            return "";
        }
        int end = text.length();
        int lines = 0;
        for (int i = end - 1; i >= 0; i--) {
            if (text.charAt(i) == '\n') {
                lines++;
                if (lines >= maxLines) {
                    return text.substring(i + 1);
                }
            }
        }
        return text;
    }

    private void updateBotLogSubscription() {
        if (destroyed || botLogSubscription != null) {
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastBotLogSubscribeAt < 5000L) {
            return;
        }
        lastBotLogSubscribeAt = now;
        String token = botLogToken;
        if (token == null || token.isEmpty()) {
            return;
        }
        if (!botLogHistoryLoaded) {
            botLogHistoryLoaded = true;
            loadBotLogHistory(token);
        }
        botLogSubscription = SseClient.subscribe("/Log/GetLogRealTime", token,
                new SseClient.Listener() {
                    @Override
                    public void onData(String data) {
                        if (data != null && !data.isEmpty()) {
                            appendBotLog(data);
                        }
                    }

                    @Override
                    public void onClosed(String reason) {
                        // 置空后交给下一轮 tick 重建，配合 5 秒节流避免重连风暴。
                        botLogSubscription = null;
                    }
                });
    }

    private void stopBotLogSubscription() {
        SseClient.Subscription sub = botLogSubscription;
        botLogSubscription = null;
        if (sub != null) {
            sub.cancel();
        }
    }

    private void appendBotLog(String data) {
        synchronized (botLogBuffer) {
            botLogBuffer.append(data).append('\n');
            if (botLogBuffer.length() > 120000) {
                botLogBuffer.delete(0, botLogBuffer.length() - 30000);
            }
        }
    }

    private void loadBotLogHistory(String token) {
        submitTools(() -> {
            try {
                JSONArray names = PanelClient.logList(token);
                if (names == null || names.length() == 0) {
                    return;
                }
                // 文件名形如 logger-2025-12-07-15-30-33，字典序即时序，取最新一份。
                List<String> files = new java.util.ArrayList<>();
                for (int i = 0; i < names.length(); i++) {
                    String name = names.optString(i, "");
                    if (!name.isEmpty()) {
                        files.add(name);
                    }
                }
                if (files.isEmpty()) {
                    return;
                }
                java.util.Collections.sort(files);
                String latest = files.get(files.size() - 1);
                String content = PanelClient.logContent(token, latest);
                if (content == null || content.isEmpty() || destroyed) {
                    return;
                }
                if (content.length() > 8000) {
                    content = content.substring(content.length() - 8000);
                }
                final String history = content;
                postOnUi(() -> appendBotLog("―― 历史日志 " + latest + " ――\n" + history));
            } catch (Exception ignored) {
                // 历史日志拉不到就只看实时输出，不打断首页。
            }
        });
    }

    private void ensureAstrbotLogPolling() {
        if (astrbotLogPolling) {
            return;
        }
        astrbotLogPolling = true;
        handler.post(astrbotLogTick);
    }

    private void stopAstrbotLogPolling() {
        astrbotLogPolling = false;
        handler.removeCallbacks(astrbotLogTick);
    }

    private final Runnable astrbotLogTick = new Runnable() {
        @Override
        public void run() {
            if (!astrbotLogPolling || terminalMode != TERM_MODE_ASTRBOT) {
                astrbotLogPolling = false;
                return;
            }
            submitTools(() -> {
                try {
                    if (!astrbotJobFinished && !astrbotInstallJobId.isEmpty()) {
                        JSONObject job = ToolsClient.get(
                                "/Tools/job/" + astrbotInstallJobId, resolveWebuiToken());
                        final String log = job.optString("log", "");
                        final String status = job.optString("status", "");
                        final String error = job.optString("error", "");
                        final boolean done = !"running".equals(status);
                        postOnUi(() -> {
                            astrbotLogBuffer.setLength(0);
                            appendAstrbotLog(log);
                            if (status.isEmpty()) {
                                appendAstrbotLog("安装任务已结束或失效，可重新安装。\n");
                            } else if ("success".equals(status)) {
                                appendAstrbotLog("\n[tools] 安装完成\n");
                            } else if (!"running".equals(status)) {
                                appendAstrbotLog("\n[tools] 安装失败："
                                        + (error.isEmpty() ? "未知错误" : error) + "\n");
                            }
                            if (done) {
                                astrbotJobFinished = true;
                            }
                            renderAstrbotLog();
                        });
                    } else {
                        JSONObject data = ToolsClient.get(
                                "/Tools/AstrBot/log?offset=" + astrbotLogOffset,
                                resolveWebuiToken());
                        final String text = data.optString("text", "");
                        final int next = data.optInt("next", astrbotLogOffset);
                        final boolean exists = data.optInt("size", 0) > 0;
                        astrbotLogOffset = next;
                        postOnUi(() -> {
                            if (!text.isEmpty()) {
                                appendAstrbotLog(text);
                                renderAstrbotLog();
                            } else if (!exists && astrbotLogBuffer.length() == 0) {
                                astrbotLogBuffer.append(
                                        "AstrBot 日志\n尚未开始运行，安装或启动后日志会显示在这里。\n");
                                renderAstrbotLog();
                            }
                        });
                    }
                } catch (Exception ignored) {
                    // 网络抖动时静默重试，避免刷屏
                }
                if (astrbotLogPolling && !destroyed) {
                    handler.postDelayed(this, 1200L);
                }
            });
        }
    };

    private void renderTrssLog() {
        if (terminalMode != TERM_MODE_TRSS || terminalOutputView == null) {
            return;
        }
        String text = trssLogBuffer.length() == 0
                ? "云崽日志\n安装或启动云崽（TRSS-Yunzai）后，运行日志会显示在这里。\n"
                : trssLogBuffer.toString();
        // 下方输入框用于在显示日志的同时发送 Yunzai 控制台命令，不显示 SSH 式提示符。
        renderTerminalLog(text);
    }

    private void ensureTrssLogPolling() {
        if (trssLogPolling) {
            return;
        }
        trssLogPolling = true;
        handler.post(trssLogTick);
    }

    private void stopTrssLogPolling() {
        trssLogPolling = false;
        handler.removeCallbacks(trssLogTick);
    }

    private final Runnable trssLogTick = new Runnable() {
        @Override
        public void run() {
            if (!trssLogPolling || terminalMode != TERM_MODE_TRSS) {
                trssLogPolling = false;
                return;
            }
            submitTools(() -> {
                try {
                    JSONObject data = PanelClient.trssLog(resolveWebuiToken(), trssLogOffset);
                    String text = data.optString("text", "");
                    int next = data.optInt("next", trssLogOffset);
                    int size = data.optInt("size", 0);
                    trssLogOffset = next;
                    postOnUi(() -> {
                        if (!text.isEmpty()) {
                            if (trssLogBuffer.length() > 120000) {
                                trssLogBuffer.delete(0, trssLogBuffer.length() - 90000);
                            }
                            trssLogBuffer.append(text);
                            renderTrssLog();
                        } else if (size == 0 && trssLogBuffer.length() == 0) {
                            trssLogBuffer.append("云崽日志\n云崽未安装或暂无日志，请在设置中安装并启动云崽。\n");
                            renderTrssLog();
                        }
                    });
                } catch (Exception ignored) {
                    // 面板未就绪或网络抖动时静默重试，避免刷屏
                }
                if (trssLogPolling && !destroyed) {
                    handler.postDelayed(this, 1200L);
                }
            });
        }
    };

    private void renderGsCoreLog() {
        if (terminalMode != TERM_MODE_GSUID || terminalOutputView == null) {
            return;
        }
        String text = gsuidLogBuffer.length() == 0
                ? "早柚核心日志\n安装或启动早柚核心后，运行日志会显示在这里。\n"
                : gsuidLogBuffer.toString();
        renderTerminalLog(text);
    }

    private void ensureGsCoreLogPolling() {
        if (gsuidLogPolling) {
            return;
        }
        gsuidLogPolling = true;
        handler.post(gsuidLogTick);
    }

    private void stopGsCoreLogPolling() {
        gsuidLogPolling = false;
        handler.removeCallbacks(gsuidLogTick);
    }

    private final Runnable gsuidLogTick = new Runnable() {
        @Override
        public void run() {
            if (!gsuidLogPolling || terminalMode != TERM_MODE_GSUID) {
                gsuidLogPolling = false;
                return;
            }
            submitTools(() -> {
                try {
                    JSONObject data = PanelClient.gsCoreLog(resolveWebuiToken(), gsuidLogOffset);
                    String text = data.optString("text", "");
                    int next = data.optInt("next", gsuidLogOffset);
                    int size = data.optInt("size", 0);
                    gsuidLogOffset = next;
                    postOnUi(() -> {
                        if (!text.isEmpty()) {
                            if (gsuidLogBuffer.length() > 120000) {
                                gsuidLogBuffer.delete(0, gsuidLogBuffer.length() - 90000);
                            }
                            gsuidLogBuffer.append(text);
                            renderGsCoreLog();
                        } else if (size == 0 && gsuidLogBuffer.length() == 0) {
                            gsuidLogBuffer.append("早柚核心日志\n早柚核心未启动或暂无日志，请在设置中安装并启动早柚核心。\n");
                            renderGsCoreLog();
                        }
                    });
                } catch (Exception ignored) {
                    // 面板未就绪或网络抖动时静默重试，避免刷屏
                }
                if (gsuidLogPolling && !destroyed) {
                    handler.postDelayed(this, 1200L);
                }
            });
        }
    };

    private void openTerminal() {
        if (terminalHint == null) {
            return;
        }
        if (terminalMode == TERM_MODE_ASTRBOT) {
            if (terminalPlaceholder != null) {
                terminalPlaceholder.setVisibility(View.GONE);
            }
            renderAstrbotLog();
            ensureAstrbotLogPolling();
            return;
        }
        if (terminalMode == TERM_MODE_GSUID) {
            if (terminalPlaceholder != null) {
                terminalPlaceholder.setVisibility(View.GONE);
            }
            renderGsCoreLog();
            ensureGsCoreLogPolling();
            return;
        }
        File rootfs = new File(getFilesDir(), "rootfs");
        if (!new File(rootfs, "bin/bash").isFile()) {
            if (terminalPlaceholder != null) {
                terminalPlaceholder.setVisibility(View.VISIBLE);
            }
            terminalHint.setText(webLoaded
                    ? "终端组件尚未安装，请重启运行环境后重试"
                    : "运行环境尚未就绪，正在后台启动…");
            return;
        }
        if (terminalPlaceholder != null) {
            terminalPlaceholder.setVisibility(View.GONE);
        }
        if (terminalMode == TERM_MODE_TRSS) {
            renderTrssLog();
            ensureTrssLogPolling();
        }
        ensureTerminalStarted();
    }

    private void ensureTerminalStarted() {
        if (terminalProcess != null && terminalProcess.isAlive()) {
            return;
        }
        if (terminalStarting) {
            return;
        }
        final File rootfs = new File(getFilesDir(), "rootfs");
        if (!new File(rootfs, "bin/bash").isFile()) {
            return;
        }
        terminalStarting = true;
        final int mySeq = ++terminalStartSeq;
        final int modeAtStart = terminalMode;
        final boolean trssMode = modeAtStart == TERM_MODE_TRSS;
        if (terminalStatusView != null) {
            terminalStatusView.setText(trssMode ? "正在连接云崽命令通道…" : "正在连接本地终端…");
        }
        new Thread(() -> {
            Process process = null;
            try {
                process = trssMode
                        ? ProotLauncher.startTrssShell(this, rootfs)
                        : ProotLauncher.startShell(this, rootfs);
                try {
                    Thread.sleep(350L);
                } catch (InterruptedException ignored) {
                    Thread.currentThread().interrupt();
                }
                if (!process.isAlive()) {
                    process.destroy();
                    process = trssMode
                            ? ProotLauncher.startTrssShellFallback(this, rootfs)
                            : ProotLauncher.startShellFallback(this, rootfs);
                }
                final Process active = process;
                OutputStream stdin = active.getOutputStream();
                final int seq = mySeq;
                postOnUi(() -> {
                    if (seq != terminalStartSeq) {
                        // 期间已切换标签/停止会话：丢弃这个过期进程。
                        active.destroy();
                        return;
                    }
                    terminalProcess = active;
                    terminalStdin = stdin;
                    terminalStarting = false;
                    if (terminalStatusView != null) {
                        terminalStatusView.setText(trssMode
                                ? "云崽终端 · 日志与命令" : "已连接 · Debian rootfs");
                    }
                    if (terminalPlaceholder != null) {
                        terminalPlaceholder.setVisibility(View.GONE);
                    }
                    if (!trssMode) {
                        try {
                            stdin.write("stty cols 100 rows 40 2>/dev/null\n"
                                    .getBytes(StandardCharsets.UTF_8));
                            stdin.flush();
                        } catch (Exception ignored) {
                        }
                    }
                    String pending = pendingTerminalCommand;
                    pendingTerminalCommand = null;
                    if (pending != null && !pending.isEmpty()) {
                        try {
                            if (trssMode) {
                                appendTrssCommandEcho(pending);
                            }
                            stdin.write((pending + "\n").getBytes(StandardCharsets.UTF_8));
                            stdin.flush();
                            if (trssMode) {
                                triggerTrssLogPoll();
                            }
                        } catch (Exception ignored) {
                        }
                    }
                });
                if (seq == mySeq) {
                    terminalReader = new Thread(() -> drainTerminal(active), "hulibot-terminal");
                    terminalReader.setDaemon(true);
                    terminalReader.start();
                }
            } catch (Exception e) {
                final Process toDestroy = process;
                postOnUi(() -> {
                    if (mySeq != terminalStartSeq) {
                        if (toDestroy != null) toDestroy.destroy();
                        return;
                    }
                    terminalStarting = false;
                    pendingTerminalCommand = null;
                    if (terminalStatusView != null) {
                        terminalStatusView.setText("连接失败");
                    }
                    if (terminalHint != null) {
                        terminalHint.setText("终端启动失败：" + e.getMessage());
                    }
                    if (terminalPlaceholder != null) {
                        terminalPlaceholder.setVisibility(View.VISIBLE);
                    }
                });
            }
        }, "hulibot-terminal-start").start();
    }

    private void drainTerminal(Process process) {
        try (InputStreamReader reader = new InputStreamReader(
                process.getInputStream(), StandardCharsets.UTF_8)) {
            char[] buffer = new char[4096];
            int count;
            while ((count = reader.read(buffer)) > 0) {
                // 云崽终端的 PTY 只用于接收命令输入，显示内容走 trss.log 轮询，
                // 避免 bash 提示符、命令回显和日志混在一起。
                if (terminalMode != TERM_MODE_TRSS) {
                    terminalSanitizer.append(new String(buffer, 0, count));
                    handler.post(this::requestTerminalFlush);
                }
            }
        } catch (Exception ignored) {
        }
        handler.post(() -> {
            if (destroyed) {
                return;
            }
            if (terminalProcess == process) {
                terminalProcess = null;
                terminalStdin = null;
                if (terminalStatusView != null) {
                    terminalStatusView.setText(terminalMode == TERM_MODE_TRSS
                            ? "云崽终端 · 已断开" : "终端已退出");
                }
            }
        });
    }

    private void requestTerminalFlush() {
        if (terminalFlushScheduled) {
            return;
        }
        terminalFlushScheduled = true;
        handler.postDelayed(() -> {
            terminalFlushScheduled = false;
            if (destroyed || terminalOutputView == null
                    || terminalMode == TERM_MODE_ASTRBOT
                    || terminalMode == TERM_MODE_TRSS
                    || terminalMode == TERM_MODE_GSUID) {
                return;
            }
            renderTerminalLog(terminalSanitizer.snapshot());
        }, 70);
    }

    private void sendTerminalCommand() {
        String command = terminalInput == null ? "" : terminalInput.getText().toString();
        if (command.isEmpty()) {
            return;
        }
        String trimmed = command.trim();
        if (terminalMode == TERM_MODE_TRSS) {
            if ("clear".equals(trimmed) || "cls".equals(trimmed)) {
                trssLogBuffer.setLength(0);
                clearTerminalDisplay();
                if (terminalInput != null) terminalInput.setText("");
                return;
            }
            if (isTrssStartCommand(trimmed)) {
                appendTrssCommandEcho(command);
                if (terminalInput != null) terminalInput.setText("");
                runTrssTerminalAction(true);
                return;
            }
            if (isTrssStopCommand(trimmed)) {
                appendTrssCommandEcho(command);
                if (terminalInput != null) terminalInput.setText("");
                runTrssTerminalAction(false);
                return;
            }
        }
        if (terminalStdin == null) {
            pendingTerminalCommand = command;
            Toast.makeText(this, "终端连接中，命令将在连接后执行", Toast.LENGTH_SHORT).show();
            ensureTerminalStarted();
            return;
        }
        if ("clear".equals(trimmed) || "cls".equals(trimmed)) {
            if (terminalMode == TERM_MODE_SHELL) {
                terminalSanitizer.clear();
                requestTerminalFlush();
            }
        }
        try {
            if (terminalMode == TERM_MODE_TRSS) {
                appendTrssCommandEcho(command);
            }
            terminalStdin.write((command + "\n").getBytes(StandardCharsets.UTF_8));
            terminalStdin.flush();
            if (terminalInput != null) terminalInput.setText("");
            if (terminalMode == TERM_MODE_TRSS) {
                triggerTrssLogPoll();
            }
        } catch (Exception e) {
            Toast.makeText(this, "写入终端失败：" + e.getMessage(), Toast.LENGTH_SHORT).show();
        }
    }

    private boolean isTrssStartCommand(String command) {
        return "node .".equals(command) || "node ./".equals(command)
                || "node . daemon".equals(command);
    }

    private boolean isTrssStopCommand(String command) {
        return "node . stop".equals(command);
    }

    private void appendTrssCommandEcho(String command) {
        if (trssLogBuffer.length() > 0
                && trssLogBuffer.charAt(trssLogBuffer.length() - 1) != '\n') {
            trssLogBuffer.append('\n');
        }
        trssLogBuffer.append("$ ").append(command).append('\n');
        renderTrssLog();
    }

    private void triggerTrssLogPoll() {
        if (!trssLogPolling || destroyed) {
            return;
        }
        handler.removeCallbacks(trssLogTick);
        handler.post(trssLogTick);
    }

    private void runTrssTerminalAction(boolean start) {
        if (!webLoaded) {
            Toast.makeText(this, "运行环境尚未就绪", Toast.LENGTH_SHORT).show();
            return;
        }
        final String path = start ? "/Tools/trss-yunzai/start" : "/Tools/trss-yunzai/stop";
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post(path, resolveWebuiToken());
                final String message = data.optString("message",
                        start ? "已发送启动命令" : "云崽已停止");
                postOnUi(() -> {
                    lastToolsRefresh = 0;
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                    triggerTrssLogPoll();
                    handler.postDelayed(this::refreshAstrbotStatus, 1200L);
                });
            } catch (Exception e) {
                final String error = shortMessage(e);
                postOnUi(() -> {
                    Toast.makeText(this,
                            (start ? "云崽启动失败：" : "云崽停止失败：") + error,
                            Toast.LENGTH_LONG).show();
                    triggerTrssLogPoll();
                });
            }
        });
    }

    private void sendTerminalControl(char control) {
        if (terminalStdin == null) {
            return;
        }
        try {
            terminalStdin.write(new byte[]{(byte) control});
            terminalStdin.flush();
        } catch (Exception ignored) {
        }
    }

    private void clearTerminal() {
        if (terminalMode == TERM_MODE_ASTRBOT) {
            astrbotLogBuffer.setLength(0);
            clearTerminalDisplay();
            return;
        }
        if (terminalMode == TERM_MODE_TRSS) {
            trssLogBuffer.setLength(0);
            clearTerminalDisplay();
            return;
        }
        if (terminalMode == TERM_MODE_GSUID) {
            gsuidLogBuffer.setLength(0);
            clearTerminalDisplay();
            return;
        }
        terminalSanitizer.clear();
        clearTerminalDisplay();
    }

    private void reconnectTerminal() {
        stopTerminalSession();
        terminalSanitizer.clear();
        clearTerminalDisplay();
        ensureTerminalStarted();
    }

    private void stopTerminalSession() {
        terminalStartSeq++;
        terminalStarting = false;
        pendingTerminalCommand = null;
        OutputStream stdin = terminalStdin;
        terminalStdin = null;
        if (stdin != null) {
            try {
                stdin.close();
            } catch (Exception ignored) {
            }
        }
        Process process = terminalProcess;
        terminalProcess = null;
        if (process != null) {
            process.destroy();
        }
        Thread reader = terminalReader;
        terminalReader = null;
        if (reader != null) {
            reader.interrupt();
        }
        terminalStarting = false;
    }

    private void enterBrowserTab() {
        if (browserHint == null) {
            return;
        }
        if (!webLoaded) {
            WebView web = usableWebView();
            if (web != null) {
                web.setVisibility(View.GONE);
            }
            if (nativePanelView != null) {
                nativePanelView.setVisibility(View.GONE);
            }
            if (browserChooser != null) {
                browserChooser.setVisibility(View.GONE);
            }
            if (browserSwitchButton != null) {
                browserSwitchButton.setVisibility(View.GONE);
            }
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
        browserUserPicked = false;
        // 每次进入 WebUI 页都先展示选择卡片；AstrBot 未就绪时卡片置灰提示，而不是直接
        // 打开 hulibot 面板导致用户无法切换。
        showBrowserChooser();
        if (nativePanelView != null) {
            nativePanelView.setVisibility(View.GONE);
        }
        // 每次进入都重新探测一次，避免刚安装/启动 AstrBot 时卡片状态不更新。
        refreshBrowserToolsStatus(() -> {
            if (browserUserPicked) {
                return;
            }
            if (browserInChooser) {
                showBrowserChooser();
            }
        });
    }

    /**
     * 周期性调用：只保证当前选择的 WebUI 仍然可见，不重置为选择页。
     */
    private void openBrowser() {
        if (browserHint == null || !webLoaded || browserInChooser) {
            return;
        }
        if (currentWebUi.isEmpty()) {
            enterBrowserTab();
            return;
        }
        if (browserPlaceholder != null) {
            browserPlaceholder.setVisibility(View.GONE);
        }
        if (browserHint != null) {
            browserHint.setVisibility(View.GONE);
        }
        if (browserReload != null) {
            browserReload.setVisibility(View.GONE);
        }
        if ("astrbot".equals(currentWebUi)) {
            WebView web = usableWebView();
            if (web != null) {
                web.setVisibility(View.VISIBLE);
            }
            if (nativePanelView != null) {
                nativePanelView.setVisibility(View.GONE);
            }
        } else if ("webpanel".equals(currentWebUi)) {
            // 原生面板里跳出来的必须网页化的页面：保持 WebView 可见，不要退回原生面板。
            WebView web = usableWebView();
            if (web != null) {
                web.setVisibility(View.VISIBLE);
            }
            if (nativePanelView != null) {
                nativePanelView.setVisibility(View.GONE);
            }
        } else {
            currentWebUi = "panel";
            // 周期性的 openBrowser 不重新拉数据：面板数据由 onVisible 的可见性判断控制。
            showNativePanel(false);
        }
        if (browserSwitchButton != null) {
            browserSwitchButton.setVisibility(View.VISIBLE);
        }
    }

    /**
     * 在内置浏览器里打开本机 WebUI 的指定路径。
     *
     * 供原生面板调用：文件管理器、插件自带页面、WebSocket 调试这类只能网页化的功能
     * 从原生面板跳到这里。令牌换成登录后的凭证，通过 query 参数带上。
     */
    private void openWebPanelPage(String path) {
        if (path == null || path.isEmpty()) {
            return;
        }
        // 先切到浏览器页（切换过程会重置选择卡片），再覆盖成直接打开网页。
        if (currentTab != 1) {
            if (nav != null) {
                nav.select(1, true);
            } else {
                applyTab(1);
            }
        }
        hideBrowserChooser();
        browserUserPicked = true;
        currentWebUi = "webpanel";
        if (nativePanelView != null) {
            nativePanelView.setVisibility(View.GONE);
        }
        if (browserSwitchButton != null) {
            browserSwitchButton.setVisibility(View.VISIBLE);
        }
        if (!webLoaded) {
            if (browserPlaceholder != null) {
                browserPlaceholder.setVisibility(View.VISIBLE);
            }
            if (browserHint != null) {
                browserHint.setVisibility(View.VISIBLE);
                browserHint.setText("运行环境尚未就绪，请等待面板启动完成后再试");
            }
            if (browserReload != null) {
                browserReload.setVisibility(View.VISIBLE);
            }
            return;
        }
        if (browserPlaceholder != null) {
            browserPlaceholder.setVisibility(View.GONE);
        }
        if (browserHint != null) {
            browserHint.setVisibility(View.GONE);
        }
        if (browserReload != null) {
            browserReload.setVisibility(View.GONE);
        }
        final WebView web = usableWebView();
        if (web == null) {
            Toast.makeText(this, "浏览器组件不可用", Toast.LENGTH_SHORT).show();
            return;
        }
        web.setVisibility(View.VISIBLE);
        final String plainToken = resolveWebuiToken();
        submitTools(() -> {
            try {
                String credential = ToolsClient.ensureCredential(plainToken);
                String separator = path.contains("?") ? "&" : "?";
                final String url = "http://127.0.0.1:" + WEBUI_PORT + path + separator
                        + "webui_token=" + URLEncoder.encode(credential, "UTF-8");
                postOnUi(() -> {
                    WebView target = usableWebView();
                    if (target == null) {
                        return;
                    }
                    // 网页页加载完成后由 onBrowserPageFinished 注入凭证并重载。
                    // 插件自带页面自带 webui_token 参数，不需要写 localStorage。
                    pendingWebPanelCredential = path.startsWith("/webui/") ? credential : "";
                    target.loadUrl(url);
                });
            } catch (Exception e) {
                postOnUi(() -> Toast.makeText(this,
                        "打开失败：" + (e.getMessage() == null ? e.getClass().getSimpleName()
                                : e.getMessage()), Toast.LENGTH_SHORT).show());
            }
        });
    }

    private void showBrowserChooser() {
        hideBrowserChooser();
        if (browserChooserList != null) {
            browserChooserList.removeAllViews();
            browserChooserList.addView(buildWebUiCard("hulibot 控制台",
                    "原生面板：实例、插件与运行日志，无需浏览器", 0xFF3482FF,
                    view -> selectWebUi("panel")), webUiCardParams());
            boolean astrbotReady = astrbotInstalled || astrbotRunning;
            String astrbotSubtitle = astrbotReady
                    ? (astrbotRunning ? "大语言模型控制台，正在运行，打开后自动登录"
                    : "已安装，启动后可直接打开")
                    : "未安装或未启动，请先在设置页安装并启动";
            browserChooserList.addView(buildWebUiCard("AstrBot 面板",
                    astrbotSubtitle, astrbotReady ? 0xFF7C4DFF : 0xFF9AA3B2,
                    astrbotReady
                            ? view -> selectWebUi("astrbot")
                            : view -> Toast.makeText(this,
                            "请先在设置页安装并启动 AstrBot", Toast.LENGTH_SHORT).show()),
                    webUiCardParams());
        }
        WebView web = usableWebView();
        if (web != null) {
            web.setVisibility(View.GONE);
        }
        if (nativePanelView != null) {
            nativePanelView.setVisibility(View.GONE);
        }
        if (browserSwitchButton != null) {
            browserSwitchButton.setVisibility(View.GONE);
        }
        if (browserChooser != null) {
            browserChooser.setVisibility(View.VISIBLE);
        }
        browserInChooser = true;
    }

    private void hideBrowserChooser() {
        if (browserChooser != null) {
            browserChooser.setVisibility(View.GONE);
        }
        browserInChooser = false;
    }

    private LinearLayout.LayoutParams webUiCardParams() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = Miui.dp(this, 14);
        return params;
    }

    private LinearLayout buildWebUiCard(String title, String subtitle, int accent,
                                        View.OnClickListener listener) {
        LinearLayout card = Miui.card(this);
        card.setPadding(Miui.dp(this, 18), Miui.dp(this, 18),
                Miui.dp(this, 18), Miui.dp(this, 18));

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);

        View dot = new View(this);
        dot.setBackground(Miui.rounded(accent, Miui.dp(this, 999)));
        LinearLayout.LayoutParams dotParams = new LinearLayout.LayoutParams(
                Miui.dp(this, 10), Miui.dp(this, 10));
        dotParams.rightMargin = Miui.dp(this, 12);
        row.addView(dot, dotParams);

        LinearLayout texts = new LinearLayout(this);
        texts.setOrientation(LinearLayout.VERTICAL);
        texts.addView(Miui.text(this, title, 17, Miui.TEXT_PRIMARY, true));
        TextView sub = Miui.text(this, subtitle, 12, Miui.TEXT_SECONDARY, false);
        sub.setPadding(0, Miui.dp(this, 4), 0, 0);
        texts.addView(sub);
        row.addView(texts, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView chevron = Miui.text(this, "›", 22, Miui.TEXT_TERTIARY, false);
        chevron.setPadding(Miui.dp(this, 8), 0, 0, 0);
        row.addView(chevron);

        card.addView(row);
        card.setOnClickListener(listener);
        return card;
    }

    private void selectWebUi(String id) {
        browserUserPicked = true;
        pendingWebPanelCredential = "";
        hideBrowserChooser();
        if (browserSwitchButton != null) {
            browserSwitchButton.setVisibility(View.VISIBLE);
        }
        if ("astrbot".equals(id)) {
            currentWebUi = "astrbot";
            openAstrbotWebUi();
        } else {
            // hulibot 面板走原生界面，不再加载网页。
            currentWebUi = "panel";
            showNativePanel(true);
        }
    }

    /**
     * 显示原生面板：隐藏 WebView 与占位层，把原生面板露出来。
     *
     * @param reload 是否重新拉取数据。周期性的 openBrowser 调用传 false，
     *               避免每 1.5 秒都打一轮接口。
     */
    private void showNativePanel(boolean reload) {
        if (browserPlaceholder != null) {
            browserPlaceholder.setVisibility(View.GONE);
        }
        if (browserHint != null) {
            browserHint.setVisibility(View.GONE);
        }
        if (browserReload != null) {
            browserReload.setVisibility(View.GONE);
        }
        boolean wasHidden = nativePanelView != null
                && nativePanelView.getVisibility() != View.VISIBLE;
        if (nativePanelView != null) {
            nativePanelView.setVisibility(View.VISIBLE);
        }
        if (nativePanel != null && (reload || wasHidden)) {
            nativePanel.onVisible();
        }
        WebView web = usableWebView();
        if (web != null) {
            web.setVisibility(View.GONE);
        }
    }

    private void openAstrbotWebUi() {
        pendingAstrbotToken = "";
        pendingAstrbotUser = "";
        pendingWebPanelCredential = "";
        astrbotTokenInjected = false;
        if (nativePanelView != null) {
            nativePanelView.setVisibility(View.GONE);
        }
        if (browserPlaceholder != null) {
            browserPlaceholder.setVisibility(View.VISIBLE);
        }
        if (browserHint != null) {
            browserHint.setVisibility(View.VISIBLE);
            browserHint.setText("正在打开 AstrBot…");
        }
        if (browserReload != null) {
            browserReload.setVisibility(View.GONE);
        }
        WebView web = usableWebView();
        if (web != null) {
            web.setVisibility(View.GONE);
        }
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.postLong("/Tools/AstrBot/open", resolveWebuiToken());
                final String session = data.optString("session", "");
                final String token = data.optString("token", "");
                final String username = data.optString("username", "");
                postOnUi(() -> {
                    pendingAstrbotToken = token;
                    pendingAstrbotUser = username;
                    astrbotTokenInjected = false;
                    CookieManager manager = CookieManager.getInstance();
                    manager.setAcceptCookie(true);
                    if (!session.isEmpty()) {
                        manager.setCookie(ASTRBOT_URL,
                                "hb_astrbot=" + session + "; path=/astrbot");
                    }
                    if (!token.isEmpty()) {
                        // AstrBot 4.30 的 API 鉴权优先使用 astrbot_dashboard_jwt Cookie，
                        // 直连 6185 时用它兜底，避免前端 token 键位变化导致未登录。
                        manager.setCookie(ASTRBOT_DIRECT_URL, "astrbot_dashboard_jwt=" + token
                                + "; path=/; Max-Age=604800");
                    }
                    manager.flush();
                    if (browserPlaceholder != null) {
                        browserPlaceholder.setVisibility(View.GONE);
                    }
                    if (browserHint != null) {
                        browserHint.setVisibility(View.GONE);
                    }
                    WebView astrbotWeb = usableWebView();
                    if (astrbotWeb != null) {
                        astrbotWeb.setVisibility(View.VISIBLE);
                        // 直接打开 AstrBot 自己的端口，避免 /astrbot/ 反向代理的路径前缀
                        // 把前端路由带回到 hulibot 面板。AstrBot 由本应用配置为仅监听 127.0.0.1。
                        astrbotWeb.loadUrl(ASTRBOT_DIRECT_URL);
                    }
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    if (astrbotRunning) {
                        String detail = shortMessage(e);
                        Log.w("astrbot", "自动登录失败: " + detail);
                        Toast.makeText(this, "自动登录失败：" + detail + "，已打开登录页",
                                Toast.LENGTH_LONG).show();
                        if (browserPlaceholder != null) {
                            browserPlaceholder.setVisibility(View.GONE);
                        }
                        if (browserHint != null) {
                            browserHint.setVisibility(View.GONE);
                        }
                        WebView loginWeb = usableWebView();
                        if (loginWeb != null) {
                            loginWeb.setVisibility(View.VISIBLE);
                            loginWeb.loadUrl(ASTRBOT_DIRECT_URL);
                        }
                        return;
                    }
                    WebView failedWeb = usableWebView();
                    if (failedWeb != null) {
                        failedWeb.setVisibility(View.GONE);
                    }
                    if (browserPlaceholder != null) {
                        browserPlaceholder.setVisibility(View.VISIBLE);
                    }
                    if (browserHint != null) {
                        browserHint.setVisibility(View.VISIBLE);
                        browserHint.setText("AstrBot WebUI 打开失败：" + shortMessage(e)
                                + "\n请先在设置页启动 AstrBot");
                    }
                    if (browserReload != null) {
                        browserReload.setVisibility(View.VISIBLE);
                    }
                });
            }
        });
    }

    private void refreshBrowserToolsStatus(Runnable after) {
        submitTools(() -> {
            boolean ok = false;
            boolean installed = false;
            boolean running = false;
            try {
                JSONObject data = ToolsClient.get("/Tools", resolveWebuiToken());
                JSONArray tools = data.optJSONArray("tools");
                if (tools != null) {
                    for (int i = 0; i < tools.length(); i++) {
                        JSONObject item = tools.optJSONObject(i);
                        if (item != null && "astrbot".equals(item.optString("id"))) {
                            installed = item.optBoolean("installed", false);
                            running = item.optBoolean("running", false);
                            break;
                        }
                    }
                }
                ok = true;
            } catch (Exception ignored) {
            }
            final boolean finalOk = ok;
            final boolean finalInstalled = installed;
            final boolean finalRunning = running;
            postOnUi(() -> {
                if (finalOk) {
                    astrbotInstalled = finalInstalled;
                    astrbotRunning = finalRunning;
                }
                if (after != null) {
                    after.run();
                }
            });
        });
    }

    private void onBrowserPageFinished(WebView view, String url) {
        if (url == null) {
            return;
        }
        if (url.contains("/webui/") && !pendingWebPanelCredential.isEmpty()) {
            // WebUI 前端只认 localStorage 里的 token 键，注入凭证后重载一次让页面带上登录态。
            String credential = pendingWebPanelCredential;
            pendingWebPanelCredential = "";
            view.setVisibility(View.VISIBLE);
            String script = "(function(){try{"
                    + "localStorage.setItem('token',JSON.stringify("
                    + JSONObject.quote(credential) + "));"
                    + "location.reload();"
                    + "}catch(e){}})();";
            view.evaluateJavascript(script, null);
            return;
        }
        boolean directAstrbot = url.contains("127.0.0.1:6185");
        if (!directAstrbot && !url.contains("/astrbot/")) {
            return;
        }
        if (browserPlaceholder != null) {
            browserPlaceholder.setVisibility(View.GONE);
        }
        if (browserHint != null) {
            browserHint.setVisibility(View.GONE);
        }
        if (browserReload != null) {
            browserReload.setVisibility(View.GONE);
        }
        view.setVisibility(View.VISIBLE);
        if (astrbotTokenInjected || pendingAstrbotToken.isEmpty()) {
            return;
        }
        astrbotTokenInjected = true;
        // 直连 AstrBot 端口时前端不会被代理改写，登录态仍是原生 token 键。
        String tokenKey = directAstrbot ? "token" : "astrbot_token";
        String script = "(function(){try{"
                + "localStorage.setItem('" + tokenKey + "'," + JSONObject.quote(pendingAstrbotToken) + ");"
                + "localStorage.setItem('user'," + JSONObject.quote(pendingAstrbotUser) + ");"
                + "localStorage.removeItem('change_pwd_hint');"
                + "localStorage.removeItem('md5_pwd_hint');"
                + "localStorage.removeItem('password_upgrade_required');"
                + "location.reload();"
                + "}catch(e){}})();";
        view.evaluateJavascript(script, null);
    }

/**
     * 读取 WebUI 明文 token：优先从 rootfs 内的 config/webui.json 读取，
     * 失败则回退解析运行日志中的 Token 行。用于原生面板与内置工具的接口鉴权。
     *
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
            if (!runtimeInstalled()) {
                Toast.makeText(this, "运行环境尚未安装完成，请稍候", Toast.LENGTH_SHORT).show();
                return;
            }
            // 首次安装后或面板未启动时，点「打开面板」才按需拉起运行环境。
            if (!runtimeRequested) {
                RuntimeLog.append(this, "[app] 点击「打开面板」：启动运行环境与管理面板");
                startRuntimeService();
                Toast.makeText(this, "正在启动管理面板，请稍候…", Toast.LENGTH_SHORT).show();
            } else {
                Toast.makeText(this, "管理面板启动中，请稍候…", Toast.LENGTH_SHORT).show();
            }
            tick();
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
        page.setBackgroundColor(Color.TRANSPARENT);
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
        glassCard.addView(Miui.actionRow(this, android.R.drawable.ic_menu_manage,
                0xFF3482FF, "终端配色", "调整终端背景色，报错标红、警告标黄、成功标绿",
                true, view -> showTerminalThemePicker()));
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
        keepCard.addView(Miui.divider(this));
        permissionCheckStatus = Miui.text(this, "点击检查", 14, Miui.TEXT_SECONDARY, false);
        LinearLayout permissionRow = Miui.valueRow(this, "权限检查", permissionCheckStatus);
        permissionRow.setClickable(true);
        permissionRow.setOnClickListener(v -> {
            showPermissionCheckDialog();
            refreshPermissionCheckStatus();
        });
        keepCard.addView(permissionRow);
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
        runtimeCard.addView(Miui.divider(this));
        runtimeAutoStartSwitch = addSwitchRow(runtimeCard, "自动启动运行环境",
                "打开应用或开机时自动拉起运行环境；关闭后可在下方手动启动", (view, checked) -> {
                    runtimeAutoStart = checked;
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                            .putBoolean(KEY_RUNTIME_AUTOSTART, checked).apply();
                    if (checked && !runtimeRequested) {
                        startRuntimeService();
                        tick();
                    }
                });
        runtimeCard.addView(Miui.divider(this));
        qqProtocolSwitch = addSwitchRow(runtimeCard, "LinuxQQ 协议端",
                "开启后启动 QQ 协议端负责登录与消息收发；需先安装，重启运行环境后生效", (view, checked) -> {
                    if (qqProtocolEnabled != null && qqProtocolEnabled == checked) {
                        return;
                    }
                    if (checked && !qqInstalled) {
                        qqProtocolSwitch.setChecked(false, false);
                        Toast.makeText(this, "请先点击下方按钮安装 LinuxQQ 协议端", Toast.LENGTH_SHORT).show();
                        return;
                    }
                    applyQqProtocolEnabled(checked);
                });
        runtimeCard.addView(Miui.divider(this));
        qqInstallButton = Miui.pillButton(this, "安装 / 重新安装 LinuxQQ 协议端", false,
                v -> installQqProtocol());
        LinearLayout.LayoutParams qqInstallParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        qqInstallParams.leftMargin = Miui.dp(this, 14);
        qqInstallParams.rightMargin = Miui.dp(this, 14);
        qqInstallParams.topMargin = Miui.dp(this, 12);
        qqInstallParams.bottomMargin = Miui.dp(this, 10);
        runtimeCard.addView(qqInstallButton, qqInstallParams);

        qqCancelButton = Miui.pillButton(this, "取消安装", false, v -> cancelQqInstall());
        qqCancelButton.setVisibility(View.GONE);
        LinearLayout.LayoutParams qqCancelParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        qqCancelParams.leftMargin = Miui.dp(this, 14);
        qqCancelParams.rightMargin = Miui.dp(this, 14);
        qqCancelParams.bottomMargin = Miui.dp(this, 10);
        runtimeCard.addView(qqCancelButton, qqCancelParams);

        qqLogView = Miui.text(this, "", 11, Miui.TEXT_SECONDARY, false);
        qqLogView.setPadding(Miui.dp(this, 18), 0, Miui.dp(this, 18), Miui.dp(this, 12));
        qqLogView.setVisibility(View.GONE);
        qqLogView.setMaxLines(8);
        qqLogView.setLineSpacing(0f, 1.12f);
        runtimeCard.addView(qqLogView);
        runtimeCard.addView(Miui.divider(this));
        runtimeCard.addView(Miui.actionRow(this, android.R.drawable.ic_media_play, 0xFF3482FF,
                "启动运行环境", "自动启动关闭时，从这里手动拉起运行环境", true,
                v -> startRuntimeManually()));
        column.addView(runtimeCard);

        // 框架
        column.addView(Miui.sectionTitle(this, "框架"));
        LinearLayout astrbotCard = Miui.card(this);
        astrbotStatusView = Miui.text(this, "运行环境就绪后自动检测", 14, Miui.TEXT_SECONDARY, false);
        astrbotCard.addView(Miui.valueRow(this, "AstrBot", astrbotStatusView));
        astrbotCard.addView(Miui.divider(this));

        astrbotInstallButton = Miui.pillButton(this, "安装 / 重新安装 AstrBot", false,
                view -> installAstrbot());
        LinearLayout.LayoutParams installParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        installParams.leftMargin = Miui.dp(this, 14);
        installParams.rightMargin = Miui.dp(this, 14);
        installParams.topMargin = Miui.dp(this, 12);
        installParams.bottomMargin = Miui.dp(this, 10);
        astrbotCard.addView(astrbotInstallButton, installParams);

        LinearLayout astrbotButtons = new LinearLayout(this);
        astrbotButtons.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams buttonsParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        buttonsParams.leftMargin = Miui.dp(this, 14);
        buttonsParams.rightMargin = Miui.dp(this, 14);
        buttonsParams.bottomMargin = Miui.dp(this, 12);
        astrbotCard.addView(astrbotButtons, buttonsParams);

        astrbotStartButton = Miui.pillButton(this, "启动", true, view -> startAstrbot());
        LinearLayout.LayoutParams startParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        startParams.rightMargin = Miui.dp(this, 5);
        astrbotButtons.addView(astrbotStartButton, startParams);

        astrbotStopButton = Miui.pillButton(this, "停止", false, view -> stopAstrbot());
        LinearLayout.LayoutParams stopParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        stopParams.leftMargin = Miui.dp(this, 5);
        stopParams.rightMargin = Miui.dp(this, 5);
        astrbotButtons.addView(astrbotStopButton, stopParams);

        astrbotUninstallButton = Miui.pillButton(this, "卸载", false,
                view -> confirmUninstallTool("astrbot", "AstrBot"));
        LinearLayout.LayoutParams uninstallParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        uninstallParams.leftMargin = Miui.dp(this, 5);
        astrbotButtons.addView(astrbotUninstallButton, uninstallParams);

        astrbotCard.addView(Miui.divider(this));
        astrbotAutoStartSwitch = addSwitchRow(astrbotCard, "随运行环境自动启动",
                "运行环境就绪后自动启动已安装的 AstrBot", (view, checked) -> {
                    astrbotAutoStart = checked;
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                            .putBoolean(KEY_ASTRBOT_AUTOSTART, checked).apply();
                    if (checked && webLoaded) {
                        astrbotAutoStarted = false;
                        maybeAutoStartAstrBot();
                    }
                });

        astrbotLogView = Miui.text(this, "", 11, Miui.TEXT_SECONDARY, false);
        astrbotLogView.setPadding(Miui.dp(this, 18), 0, Miui.dp(this, 18), Miui.dp(this, 12));
        astrbotLogView.setVisibility(View.GONE);
        astrbotLogView.setMaxLines(10);
        astrbotCard.addView(astrbotLogView);
        column.addView(astrbotCard);

        TextView astrbotHint = Miui.text(this,
                "AstrBot 使用官方安装脚本，安装完成后会生成随机面板密码并保存在运行环境内；"
                        + "启动后可在 WebUI 的「内置工具」中直接打开并自动登录。",
                12, Miui.TEXT_SECONDARY, false);
        astrbotHint.setPadding(Miui.dp(this, 4), Miui.dp(this, 10), Miui.dp(this, 4), 0);
        column.addView(astrbotHint);

        LinearLayout trssCard = Miui.card(this);
        trssStatusView = Miui.text(this, "运行环境就绪后自动检测", 14, Miui.TEXT_SECONDARY, false);
        trssCard.addView(Miui.valueRow(this, "云崽 TRSS-Yunzai", trssStatusView));
        trssCard.addView(Miui.divider(this));

        trssInstallButton = Miui.pillButton(this, "安装 / 重新安装云崽", false,
                view -> installTrss());
        LinearLayout.LayoutParams trssInstallParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        trssInstallParams.leftMargin = Miui.dp(this, 14);
        trssInstallParams.rightMargin = Miui.dp(this, 14);
        trssInstallParams.topMargin = Miui.dp(this, 12);
        trssInstallParams.bottomMargin = Miui.dp(this, 10);
        trssCard.addView(trssInstallButton, trssInstallParams);

        LinearLayout trssButtons = new LinearLayout(this);
        trssButtons.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams trssButtonsParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        trssButtonsParams.leftMargin = Miui.dp(this, 14);
        trssButtonsParams.rightMargin = Miui.dp(this, 14);
        trssButtonsParams.bottomMargin = Miui.dp(this, 12);
        trssCard.addView(trssButtons, trssButtonsParams);

        trssStartButton = Miui.pillButton(this, "启动", true, view -> startTrss());
        LinearLayout.LayoutParams trssStartParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        trssStartParams.rightMargin = Miui.dp(this, 5);
        trssButtons.addView(trssStartButton, trssStartParams);

        trssStopButton = Miui.pillButton(this, "停止", false, view -> stopTrss());
        LinearLayout.LayoutParams trssStopParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        trssStopParams.leftMargin = Miui.dp(this, 5);
        trssStopParams.rightMargin = Miui.dp(this, 5);
        trssButtons.addView(trssStopButton, trssStopParams);

        trssUninstallButton = Miui.pillButton(this, "卸载", false,
                view -> confirmUninstallTool("trss-yunzai", "云崽 TRSS-Yunzai"));
        LinearLayout.LayoutParams trssUninstallParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        trssUninstallParams.leftMargin = Miui.dp(this, 5);
        trssButtons.addView(trssUninstallButton, trssUninstallParams);

        trssCard.addView(Miui.divider(this));
        trssAutoStartSwitch = addSwitchRow(trssCard, "随运行环境自动启动",
                "运行环境就绪后自动启动已安装的云崽", (view, checked) -> {
                    trssAutoStart = checked;
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                            .putBoolean(KEY_TRSS_AUTOSTART, checked).apply();
                    if (checked && webLoaded) {
                        trssAutoStarted = false;
                        maybeAutoStartTrss();
                    }
                });

        trssLogView = Miui.text(this, "", 11, Miui.TEXT_SECONDARY, false);
        trssLogView.setPadding(Miui.dp(this, 18), 0, Miui.dp(this, 18), Miui.dp(this, 12));
        trssLogView.setVisibility(View.GONE);
        trssLogView.setMaxLines(10);
        trssCard.addView(trssLogView);
        column.addView(trssCard);

        TextView trssHint = Miui.text(this,
                "云崽使用时雨（TimeRainStarSky）维护的 TRSS-Yunzai 源码，安装时会自动下载便携 Node.js "
                        + "并安装依赖；安装完成后可在 WebUI 的「内置工具」中管理。",
                12, Miui.TEXT_SECONDARY, false);
        trssHint.setPadding(Miui.dp(this, 4), Miui.dp(this, 10), Miui.dp(this, 4), 0);
        column.addView(trssHint);

        LinearLayout gsuidCard = Miui.card(this);
        gsuidStatusView = Miui.text(this, "运行环境就绪后自动检测", 14, Miui.TEXT_SECONDARY, false);
        gsuidCard.addView(Miui.valueRow(this, "早柚核心", gsuidStatusView));
        gsuidCard.addView(Miui.divider(this));

        gsuidInstallButton = Miui.pillButton(this, "安装 / 重新安装早柚核心", false,
                view -> installGsuid());
        LinearLayout.LayoutParams gsuidInstallParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        gsuidInstallParams.leftMargin = Miui.dp(this, 14);
        gsuidInstallParams.rightMargin = Miui.dp(this, 14);
        gsuidInstallParams.topMargin = Miui.dp(this, 12);
        gsuidInstallParams.bottomMargin = Miui.dp(this, 10);
        gsuidCard.addView(gsuidInstallButton, gsuidInstallParams);

        LinearLayout gsuidButtons = new LinearLayout(this);
        gsuidButtons.setOrientation(LinearLayout.HORIZONTAL);
        LinearLayout.LayoutParams gsuidButtonsParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        gsuidButtonsParams.leftMargin = Miui.dp(this, 14);
        gsuidButtonsParams.rightMargin = Miui.dp(this, 14);
        gsuidButtonsParams.bottomMargin = Miui.dp(this, 12);
        gsuidCard.addView(gsuidButtons, gsuidButtonsParams);

        gsuidStartButton = Miui.pillButton(this, "启动", true, view -> startGsuid());
        LinearLayout.LayoutParams gsuidStartParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        gsuidStartParams.rightMargin = Miui.dp(this, 5);
        gsuidButtons.addView(gsuidStartButton, gsuidStartParams);

        gsuidStopButton = Miui.pillButton(this, "停止", false, view -> stopGsuid());
        LinearLayout.LayoutParams gsuidStopParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        gsuidStopParams.leftMargin = Miui.dp(this, 5);
        gsuidStopParams.rightMargin = Miui.dp(this, 5);
        gsuidButtons.addView(gsuidStopButton, gsuidStopParams);

        gsuidUninstallButton = Miui.pillButton(this, "卸载", false,
                view -> confirmUninstallTool("gsuid-core", "早柚核心"));
        LinearLayout.LayoutParams gsuidUninstallParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        gsuidUninstallParams.leftMargin = Miui.dp(this, 5);
        gsuidButtons.addView(gsuidUninstallButton, gsuidUninstallParams);

        gsuidCard.addView(Miui.divider(this));
        gsuidCard.addView(Miui.actionRow(this, android.R.drawable.ic_menu_info_details,
                0xFF3482FF, "查看早柚核心注册码",
                "首次登录早柚核心 Web 控制台注册管理员时使用", true,
                v -> showGsCoreRegisterCode()));
        gsuidCard.addView(Miui.divider(this));
        gsuidAutoStartSwitch = addSwitchRow(gsuidCard, "随运行环境自动启动",
                "运行环境就绪后自动启动已安装的早柚核心", (view, checked) -> {
                    gsuidAutoStart = checked;
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                            .putBoolean(KEY_GSUID_AUTOSTART, checked).apply();
                    if (checked && webLoaded) {
                        gsuidAutoStarted = false;
                        maybeAutoStartGsuid();
                    }
                });

        gsuidLogView = Miui.text(this, "", 11, Miui.TEXT_SECONDARY, false);
        gsuidLogView.setPadding(Miui.dp(this, 18), 0, Miui.dp(this, 18), Miui.dp(this, 12));
        gsuidLogView.setVisibility(View.GONE);
        gsuidLogView.setMaxLines(10);
        gsuidCard.addView(gsuidLogView);
        column.addView(gsuidCard);

        TextView gsuidHint = Miui.text(this,
                "早柚核心（GsCore）是跨平台机器人服务框架，首次启动后会自动生成配置文件与注册码；"
                        + "打开 http://127.0.0.1:8765/app 可进入其 Web 控制台。",
                12, Miui.TEXT_SECONDARY, false);
        gsuidHint.setPadding(Miui.dp(this, 4), Miui.dp(this, 10), Miui.dp(this, 4), 0);
        column.addView(gsuidHint);

        // 内置代理（Clash）
        column.addView(Miui.sectionTitle(this, "内置代理（Clash）"));
        LinearLayout clashCard = Miui.card(this);
        clashSwitch = addSwitchRow(clashCard, "启用内置代理",
                "把运行环境流量转发到本地 Clash 内核；可与系统 VPN 同时使用", (view, checked) -> {
                    boolean wasEnabled = ClashProxyManager.isEnabled(this);
                    ClashProxyManager.setEnabled(this, checked);
                    if (checked) {
                        setClashStatus("正在启动内置代理…");
                        submitClash(() -> {
                            ClashProxyManager.restart(this);
                            postOnUi(() -> {
                                refreshClashUi();
                                if (!wasEnabled) {
                                    restartRuntime();
                                }
                            });
                        });
                    } else {
                        submitClash(() -> {
                            ClashProxyManager.stop(this);
                            postOnUi(() -> {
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
                        + "开启系统 VPN 或全局代理时应用仍可正常使用。",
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
        submitClash(() -> {
            try {
                ClashProxyManager.updateSubscription(this, url);
                ClashProxyManager.setSubscription(this, url);
                ClashProxyManager.setEnabled(this, true);
                ClashProxyManager.restart(this);
                String result = ClashProxyManager.status();
                List<String> nodes = ClashProxyManager.listNodes(this);
                postOnUi(() -> {
                    clashBusy = false;
                    refreshClashUi();
                    setClashStatus(result + (nodes.isEmpty() ? " · 未读取到节点" : " · 节点 " + nodes.size() + " 个"));
                    Toast.makeText(this, "Clash 订阅已更新", Toast.LENGTH_SHORT).show();
                    if (!wasEnabled) {
                        restartRuntime();
                    }
                });
            } catch (Exception e) {
                postOnUi(() -> {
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
        submitClash(() -> {
            List<String> nodes = ClashProxyManager.listNodes(this);
            String current = ClashProxyManager.currentNode(this);
            postOnUi(() -> {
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
                            submitClash(() -> {
                                boolean ok = ClashProxyManager.selectNode(this, node);
                                postOnUi(() -> {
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
        // 整行可点：很多用户会直接点标题行而不是小开关，点空白处也应切换。
        row.setClickable(true);
        row.setOnClickListener(v -> {
            boolean next = !toggle.isChecked();
            toggle.setChecked(next, true);
            if (listener != null) {
                listener.onCheckedChanged(toggle, next);
            }
        });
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
        if (privilegeStatus != null) {
            privilegeStatus.setText(PrivilegeManager.statusSummary(this));
        }
        refreshPermissionCheckStatus();
        if (astrbotAutoStartSwitch != null) {
            astrbotAutoStartSwitch.setChecked(astrbotAutoStart, false);
        }
        if (trssAutoStartSwitch != null) {
            trssAutoStartSwitch.setChecked(trssAutoStart, false);
        }
        if (gsuidAutoStartSwitch != null) {
            gsuidAutoStartSwitch.setChecked(gsuidAutoStart, false);
        }
        if (runtimeAutoStartSwitch != null) {
            runtimeAutoStartSwitch.setChecked(runtimeAutoStart, false);
        }
        if (qqProtocolSwitch != null && qqProtocolEnabled != null) {
            qqProtocolSwitch.setChecked(qqProtocolEnabled, false);
        }
        refreshClashUi();
        refreshAstrbotStatus();
        if (settingsStatus != null) {
            String service = HulibotService.getStatus();
            if (webLoaded) {
                settingsStatus.setText("运行中，面板已就绪");
            } else if (!runtimeRequested) {
                settingsStatus.setText("已停止（自动启动已关闭）");
            } else if (service == null || service.isEmpty()) {
                settingsStatus.setText("启动中");
            } else {
                settingsStatus.setText(service);
            }
            long elapsed = (System.currentTimeMillis() - startedAt) / 1000L;
            settingsElapsed.setText(formatDuration(elapsed));
        }
    }

    private void refreshAstrbotStatus() {
        if (destroyed || astrbotStatusView == null) {
            return;
        }
        if (toolsBusy) {
            updateAstrbotButtons();
            return;
        }
        if (!webLoaded) {
            if (!astrbotInstalled) {
                astrbotStatusView.setText("运行环境未就绪");
            }
            if (trssStatusView != null && !trssInstalled) {
                trssStatusView.setText("运行环境未就绪");
            }
            if (gsuidStatusView != null && !gsuidInstalled) {
                gsuidStatusView.setText("运行环境未就绪");
            }
            updateAstrbotButtons();
            return;
        }
        long now = System.currentTimeMillis();
        if (now - lastToolsRefresh < 4000L) {
            return;
        }
        lastToolsRefresh = now;
        submitTools(() -> {
            try {
                String token = resolveWebuiToken();
                JSONObject data = ToolsClient.get("/Tools", token);
                JSONArray tools = data.optJSONArray("tools");
                boolean installed = false;
                boolean running = false;
                boolean trssInstalledNow = false;
                boolean trssRunningNow = false;
                boolean gsuidInstalledNow = false;
                boolean gsuidRunningNow = false;
                if (tools != null) {
                    for (int i = 0; i < tools.length(); i++) {
                        JSONObject item = tools.optJSONObject(i);
                        if (item == null) {
                            continue;
                        }
                        String id = item.optString("id");
                        if ("astrbot".equals(id)) {
                            installed = item.optBoolean("installed", false);
                            running = item.optBoolean("running", false);
                        } else if ("trss-yunzai".equals(id)) {
                            trssInstalledNow = item.optBoolean("installed", false);
                            trssRunningNow = item.optBoolean("running", false);
                        } else if ("gsuid-core".equals(id)) {
                            gsuidInstalledNow = item.optBoolean("installed", false);
                            gsuidRunningNow = item.optBoolean("running", false);
                        }
                    }
                }
                // 设置页打开时顺带同步 LinuxQQ 协议端开关（qqEnabled 存于 hulibot.json）
                if (currentTab == 3) {
                    try {
                        JSONObject config = PanelClient.hulibotConfig(token);
                        final boolean qqEnabled = config.optBoolean("qqEnabled", false);
                        final boolean qqInst = config.optBoolean("qqInstalled", false);
                        postOnUi(() -> {
                            qqProtocolEnabled = qqEnabled;
                            qqInstalled = qqInst;
                            if (qqProtocolSwitch != null) {
                                qqProtocolSwitch.setChecked(qqEnabled && qqInstalled, false);
                            }
                            if (!qqInstallRunning) {
                                restoreQqInstallButton();
                            }
                        });
                    } catch (Exception ignored) {
                        // 配置读取失败时保持开关现状
                    }
                }
                final boolean finalInstalled = installed;
                final boolean finalRunning = running;
                final boolean finalTrssInstalled = trssInstalledNow;
                final boolean finalTrssRunning = trssRunningNow;
                final boolean finalGsuidInstalled = gsuidInstalledNow;
                final boolean finalGsuidRunning = gsuidRunningNow;
                postOnUi(() -> {
                    applyAstrbotStatus(finalInstalled, finalRunning);
                    applyTrssStatus(finalTrssInstalled, finalTrssRunning);
                    applyGsuidStatus(finalGsuidInstalled, finalGsuidRunning);
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    if (astrbotStatusView != null) {
                        astrbotStatusView.setText("检测失败：" + shortMessage(e));
                    }
                    if (trssStatusView != null) {
                        trssStatusView.setText("检测失败：" + shortMessage(e));
                    }
                    if (gsuidStatusView != null) {
                        gsuidStatusView.setText("检测失败：" + shortMessage(e));
                    }
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void applyAstrbotStatus(boolean installed, boolean running) {
        astrbotInstalled = installed;
        astrbotRunning = running;
        if (astrbotStatusView != null) {
            if (running) {
                astrbotStatusView.setText("运行中 · 端口 6185");
            } else if (installed) {
                astrbotStatusView.setText("已安装，未运行");
            } else {
                astrbotStatusView.setText("未安装");
            }
        }
        updateAstrbotButtons();
    }

    private void updateAstrbotButtons() {
        boolean idle = !toolsBusy;
        setToolButtonState(astrbotInstallButton, idle);
        setToolButtonState(astrbotUninstallButton, idle && astrbotInstalled);
        setToolButtonState(astrbotStartButton, idle && astrbotInstalled && !astrbotRunning);
        setToolButtonState(astrbotStopButton, idle && astrbotRunning);
        updateTrssButtons();
    }

    private void applyTrssStatus(boolean installed, boolean running) {
        trssInstalled = installed;
        trssRunning = running;
        if (trssStatusView != null) {
            if (running) {
                trssStatusView.setText("运行中 · 端口 2536");
            } else if (installed) {
                trssStatusView.setText("已安装，未运行");
            } else {
                trssStatusView.setText("未安装");
            }
        }
        updateTrssButtons();
    }

    private void updateTrssButtons() {
        boolean idle = !toolsBusy;
        setToolButtonState(trssInstallButton, idle);
        setToolButtonState(trssUninstallButton, idle && trssInstalled);
        setToolButtonState(trssStartButton, idle && trssInstalled && !trssRunning);
        setToolButtonState(trssStopButton, idle && trssRunning);
        updateGsuidButtons();
    }

    private void applyGsuidStatus(boolean installed, boolean running) {
        gsuidInstalled = installed;
        gsuidRunning = running;
        if (gsuidStatusView != null) {
            if (running) {
                gsuidStatusView.setText("运行中 · 端口 8765");
            } else if (installed) {
                gsuidStatusView.setText("已安装，未运行");
            } else {
                gsuidStatusView.setText("未安装");
            }
        }
        updateGsuidButtons();
    }

    private void updateGsuidButtons() {
        boolean idle = !toolsBusy;
        setToolButtonState(gsuidInstallButton, idle);
        setToolButtonState(gsuidUninstallButton, idle && gsuidInstalled);
        setToolButtonState(gsuidStartButton, idle && gsuidInstalled && !gsuidRunning);
        setToolButtonState(gsuidStopButton, idle && gsuidRunning);
    }

    private void confirmUninstallTool(String toolId, String label) {
        boolean installed;
        if ("astrbot".equals(toolId)) {
            installed = astrbotInstalled;
        } else if ("trss-yunzai".equals(toolId)) {
            installed = trssInstalled;
        } else {
            installed = gsuidInstalled;
        }
        if (!installed) {
            Toast.makeText(this, label + " 尚未安装", Toast.LENGTH_SHORT).show();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("卸载 " + label)
                .setMessage("确定卸载 " + label + "？\n\n将停止运行中的进程并删除该框架的程序与数据，"
                        + "此操作无法恢复。")
                .setPositiveButton("卸载", (dialog, which) -> uninstallTool(toolId, label))
                .setNegativeButton("取消", null)
                .show();
    }

    private void uninstallTool(String toolId, String label) {
        if (toolsBusy) {
            return;
        }
        if (!webLoaded) {
            Toast.makeText(this, "运行环境尚未就绪", Toast.LENGTH_SHORT).show();
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        setToolStatusText(toolId, "正在卸载…");
        setToolLogText(toolId, "正在停止并删除 " + label + " 的程序与数据…");
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.postLong("/Tools/" + toolId + "/uninstall",
                        resolveWebuiToken());
                final String message = data.optString("message", label + " 已卸载");
                postOnUi(() -> {
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    setToolStatusText(toolId, "已卸载");
                    setToolLogText(toolId, "");
                    if ("astrbot".equals(toolId)) {
                        astrbotAutoStarted = false;
                    } else if ("trss-yunzai".equals(toolId)) {
                        trssAutoStarted = false;
                    } else {
                        gsuidAutoStarted = false;
                    }
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                    updateAstrbotButtons();
                    refreshAstrbotStatus();
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    setToolStatusText(toolId, "卸载失败");
                    setToolLogText(toolId, "卸载失败：" + shortMessage(e));
                    Toast.makeText(this, label + " 卸载失败：" + shortMessage(e),
                            Toast.LENGTH_LONG).show();
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void setToolStatusText(String toolId, String text) {
        if ("astrbot".equals(toolId) && astrbotStatusView != null) {
            astrbotStatusView.setText(text);
        } else if ("trss-yunzai".equals(toolId) && trssStatusView != null) {
            trssStatusView.setText(text);
        } else if ("gsuid-core".equals(toolId) && gsuidStatusView != null) {
            gsuidStatusView.setText(text);
        }
    }

    private void setToolLogText(String toolId, String text) {
        if ("astrbot".equals(toolId)) {
            showAstrbotLog(text);
        } else if ("trss-yunzai".equals(toolId)) {
            showTrssLog(text);
        } else if ("gsuid-core".equals(toolId)) {
            showGsuidLog(text);
        }
    }

    private static void setToolButtonState(TextView button, boolean enabled) {
        if (button == null) {
            return;
        }
        button.setEnabled(enabled);
        button.setAlpha(enabled ? 1f : 0.4f);
    }

    private void installAstrbot() {
        if (toolsBusy) {
            return;
        }
        if (!webLoaded) {
            if (!runtimeInstalled()) {
                Toast.makeText(this, "运行环境尚未安装完成，请稍候", Toast.LENGTH_SHORT).show();
                return;
            }
            // 首次解压后面板未启动：先拉起面板，就绪后自动继续安装。
            pendingToolAction = PENDING_TOOL_ASTRBOT_INSTALL;
            if (!runtimeRequested) {
                RuntimeLog.append(this, "[app] 安装 AstrBot 前按需启动运行环境");
                startRuntimeService();
                Toast.makeText(this, "正在启动运行环境，面板就绪后自动开始安装…", Toast.LENGTH_SHORT).show();
            } else {
                Toast.makeText(this, "运行环境启动中，面板就绪后自动开始安装…", Toast.LENGTH_SHORT).show();
            }
            tick();
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        if (astrbotStatusView != null) {
            astrbotStatusView.setText("准备安装…");
        }
        showAstrbotLog("正在下载并运行 AstrBot 官方安装脚本，首次安装可能需要数分钟…");
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post("/Tools/astrbot/install", resolveWebuiToken());
                String jobId = data.optString("jobId", "");
                if (jobId.isEmpty()) {
                    throw new IllegalStateException("安装接口未返回任务 ID");
                }
                postOnUi(() -> {
                    beginAstrbotInstallLog(jobId);
                    pollAstrbotJob(jobId);
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (astrbotStatusView != null) {
                        astrbotStatusView.setText("安装失败");
                    }
                    showAstrbotLog("安装失败：" + shortMessage(e));
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void pollAstrbotJob(String jobId) {
        if (destroyed) {
            return;
        }
        submitTools(() -> {
            try {
                JSONObject job = ToolsClient.get("/Tools/job/" + jobId, resolveWebuiToken());
                String status = job.optString("status", "");
                String log = job.optString("log", "");
                String error = job.optString("error", "");
                postOnUi(() -> {
                    showAstrbotLog(lastLines(log, 6));
                    if ("running".equals(status)) {
                        if (astrbotStatusView != null) {
                            astrbotStatusView.setText("安装中…");
                        }
                        handler.postDelayed(() -> pollAstrbotJob(jobId), 1200L);
                        return;
                    }
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    if ("success".equals(status)) {
                        if (astrbotStatusView != null) {
                            astrbotStatusView.setText("安装完成");
                        }
                        Toast.makeText(this, "AstrBot 安装完成", Toast.LENGTH_SHORT).show();
                        if (astrbotAutoStart) {
                            astrbotAutoStarted = false;
                            maybeAutoStartAstrBot();
                        }
                    } else {
                        if (astrbotStatusView != null) {
                            astrbotStatusView.setText("安装失败");
                        }
                        showAstrbotLog("安装失败：" + (error.isEmpty() ? "未知错误" : error));
                        Toast.makeText(this, "AstrBot 安装失败", Toast.LENGTH_LONG).show();
                    }
                    updateAstrbotButtons();
                    refreshAstrbotStatus();
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (astrbotStatusView != null) {
                        astrbotStatusView.setText("安装状态读取失败");
                    }
                    showAstrbotLog("安装状态读取失败：" + shortMessage(e));
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void startAstrbot() {
        if (toolsBusy) {
            return;
        }
        if (!webLoaded) {
            Toast.makeText(this, "运行环境尚未就绪", Toast.LENGTH_SHORT).show();
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        if (astrbotStatusView != null) {
            astrbotStatusView.setText("启动中…");
        }
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post("/Tools/astrbot/start", resolveWebuiToken());
                String message = data.optString("message", "已发送启动命令");
                postOnUi(() -> {
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    if (astrbotStatusView != null) {
                        astrbotStatusView.setText(message);
                    }
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                    updateAstrbotButtons();
                    handler.postDelayed(this::refreshAstrbotStatus, 1500L);
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (astrbotStatusView != null) {
                        astrbotStatusView.setText("启动失败");
                    }
                    showAstrbotLog("启动失败：" + shortMessage(e));
                    Toast.makeText(this, "AstrBot 启动失败：" + shortMessage(e),
                            Toast.LENGTH_LONG).show();
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void stopAstrbot() {
        if (toolsBusy) {
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        if (astrbotStatusView != null) {
            astrbotStatusView.setText("正在停止…");
        }
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post("/Tools/astrbot/stop", resolveWebuiToken());
                String message = data.optString("message", "AstrBot 已停止");
                postOnUi(() -> {
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    if (astrbotStatusView != null) {
                        astrbotStatusView.setText(message);
                    }
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                    updateAstrbotButtons();
                    handler.postDelayed(this::refreshAstrbotStatus, 1200L);
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (astrbotStatusView != null) {
                        astrbotStatusView.setText("停止失败");
                    }
                    showAstrbotLog("停止失败：" + shortMessage(e));
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void maybeAutoStartAstrBot() {
        if (!astrbotAutoStart || astrbotAutoStarted || !webLoaded) {
            return;
        }
        astrbotAutoStarted = true;
        submitTools(() -> {
            try {
                String token = resolveWebuiToken();
                JSONObject data = ToolsClient.get("/Tools", token);
                JSONArray tools = data.optJSONArray("tools");
                boolean installed = false;
                boolean running = false;
                if (tools != null) {
                    for (int i = 0; i < tools.length(); i++) {
                        JSONObject item = tools.optJSONObject(i);
                        if (item != null && "astrbot".equals(item.optString("id"))) {
                            installed = item.optBoolean("installed", false);
                            running = item.optBoolean("running", false);
                            break;
                        }
                    }
                }
                if (installed && !running) {
                    ToolsClient.post("/Tools/astrbot/start", token);
                    RuntimeLog.append(this, "[app] 已随运行环境启动 AstrBot");
                }
            } catch (Exception e) {
                RuntimeLog.append(this, "[app] AstrBot 自动启动失败: " + shortMessage(e));
            }
        });
    }

    private void maybeAutoStartTrss() {
        if (!trssAutoStart || trssAutoStarted || !webLoaded) {
            return;
        }
        trssAutoStarted = true;
        submitTools(() -> {
            try {
                String token = resolveWebuiToken();
                JSONObject data = ToolsClient.get("/Tools", token);
                JSONArray tools = data.optJSONArray("tools");
                boolean installed = false;
                boolean running = false;
                if (tools != null) {
                    for (int i = 0; i < tools.length(); i++) {
                        JSONObject item = tools.optJSONObject(i);
                        if (item != null && "trss-yunzai".equals(item.optString("id"))) {
                            installed = item.optBoolean("installed", false);
                            running = item.optBoolean("running", false);
                            break;
                        }
                    }
                }
                if (installed && !running) {
                    ToolsClient.post("/Tools/trss-yunzai/start", token);
                    RuntimeLog.append(this, "[app] 已随运行环境启动云崽");
                }
            } catch (Exception e) {
                RuntimeLog.append(this, "[app] 云崽自动启动失败: " + shortMessage(e));
            }
        });
    }

    private void maybeAutoStartGsuid() {
        if (!gsuidAutoStart || gsuidAutoStarted || !webLoaded) {
            return;
        }
        gsuidAutoStarted = true;
        submitTools(() -> {
            try {
                String token = resolveWebuiToken();
                JSONObject data = ToolsClient.get("/Tools", token);
                JSONArray tools = data.optJSONArray("tools");
                boolean installed = false;
                boolean running = false;
                if (tools != null) {
                    for (int i = 0; i < tools.length(); i++) {
                        JSONObject item = tools.optJSONObject(i);
                        if (item != null && "gsuid-core".equals(item.optString("id"))) {
                            installed = item.optBoolean("installed", false);
                            running = item.optBoolean("running", false);
                            break;
                        }
                    }
                }
                if (installed && !running) {
                    ToolsClient.post("/Tools/gsuid-core/start", token);
                    RuntimeLog.append(this, "[app] 已随运行环境启动早柚核心");
                }
            } catch (Exception e) {
                RuntimeLog.append(this, "[app] 早柚核心自动启动失败: " + shortMessage(e));
            }
        });
    }

    /** 面板就绪后统一处理：工具自启 + 首次解压后待执行的安装动作。 */
    private void onWebReady() {
        if (System.currentTimeMillis() >= suppressToolAutoStartUntil) {
            maybeAutoStartAstrBot();
            maybeAutoStartTrss();
            maybeAutoStartGsuid();
        }
        int action = pendingToolAction;
        if (action != PENDING_TOOL_NONE) {
            pendingToolAction = PENDING_TOOL_NONE;
            if (action == PENDING_TOOL_ASTRBOT_INSTALL) {
                RuntimeLog.append(this, "[app] 面板已就绪，自动继续安装 AstrBot");
                installAstrbot();
            } else if (action == PENDING_TOOL_TRSS_INSTALL) {
                RuntimeLog.append(this, "[app] 面板已就绪，自动继续安装云崽");
                installTrss();
            } else if (action == PENDING_TOOL_GSUID_INSTALL) {
                RuntimeLog.append(this, "[app] 面板已就绪，自动继续安装早柚核心");
                installGsuid();
            }
        }
    }

    private void showAstrbotLog(String text) {
        if (astrbotLogView == null) {
            return;
        }
        if (text == null || text.trim().isEmpty()) {
            astrbotLogView.setVisibility(View.GONE);
            return;
        }
        astrbotLogView.setVisibility(View.VISIBLE);
        astrbotLogView.setText(text);
    }

    private void installTrss() {
        if (toolsBusy) {
            return;
        }
        if (!webLoaded) {
            if (!runtimeInstalled()) {
                Toast.makeText(this, "运行环境尚未安装完成，请稍候", Toast.LENGTH_SHORT).show();
                return;
            }
            // 首次解压后面板未启动：先拉起面板，就绪后自动继续安装。
            pendingToolAction = PENDING_TOOL_TRSS_INSTALL;
            if (!runtimeRequested) {
                RuntimeLog.append(this, "[app] 安装云崽前按需启动运行环境");
                startRuntimeService();
                Toast.makeText(this, "正在启动运行环境，面板就绪后自动开始安装…", Toast.LENGTH_SHORT).show();
            } else {
                Toast.makeText(this, "运行环境启动中，面板就绪后自动开始安装…", Toast.LENGTH_SHORT).show();
            }
            tick();
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        if (trssStatusView != null) {
            trssStatusView.setText("准备安装…");
        }
        showTrssLog("正在下载便携 Node.js 与云崽源码并安装依赖，首次安装可能需要数分钟…");
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post("/Tools/trss-yunzai/install", resolveWebuiToken());
                String jobId = data.optString("jobId", "");
                if (jobId.isEmpty()) {
                    throw new IllegalStateException("安装接口未返回任务 ID");
                }
                postOnUi(() -> pollTrssJob(jobId));
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (trssStatusView != null) {
                        trssStatusView.setText("安装失败");
                    }
                    showTrssLog("安装失败：" + shortMessage(e));
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void pollTrssJob(String jobId) {
        if (destroyed) {
            return;
        }
        submitTools(() -> {
            try {
                JSONObject job = ToolsClient.get("/Tools/job/" + jobId, resolveWebuiToken());
                String status = job.optString("status", "");
                String log = job.optString("log", "");
                String error = job.optString("error", "");
                postOnUi(() -> {
                    showTrssLog(lastLines(log, 6));
                    if ("running".equals(status)) {
                        if (trssStatusView != null) {
                            trssStatusView.setText("安装中…");
                        }
                        handler.postDelayed(() -> pollTrssJob(jobId), 1200L);
                        return;
                    }
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    if ("success".equals(status)) {
                        if (trssStatusView != null) {
                            trssStatusView.setText("安装完成");
                        }
                        Toast.makeText(this, "云崽安装完成", Toast.LENGTH_SHORT).show();
                        if (trssAutoStart && webLoaded) {
                            trssAutoStarted = false;
                            maybeAutoStartTrss();
                        }
                    } else {
                        if (trssStatusView != null) {
                            trssStatusView.setText("安装失败");
                        }
                        showTrssLog("安装失败：" + (error.isEmpty() ? "未知错误" : error));
                        Toast.makeText(this, "云崽安装失败", Toast.LENGTH_LONG).show();
                    }
                    updateAstrbotButtons();
                    refreshAstrbotStatus();
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (trssStatusView != null) {
                        trssStatusView.setText("安装状态读取失败");
                    }
                    showTrssLog("安装状态读取失败：" + shortMessage(e));
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void startTrss() {
        if (toolsBusy) {
            return;
        }
        if (!webLoaded) {
            Toast.makeText(this, "运行环境尚未就绪", Toast.LENGTH_SHORT).show();
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        if (trssStatusView != null) {
            trssStatusView.setText("启动中…");
        }
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post("/Tools/trss-yunzai/start", resolveWebuiToken());
                String message = data.optString("message", "已发送启动命令");
                postOnUi(() -> {
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    if (trssStatusView != null) {
                        trssStatusView.setText(message);
                    }
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                    updateAstrbotButtons();
                    handler.postDelayed(this::refreshAstrbotStatus, 1500L);
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (trssStatusView != null) {
                        trssStatusView.setText("启动失败");
                    }
                    showTrssLog("启动失败：" + shortMessage(e));
                    Toast.makeText(this, "云崽启动失败：" + shortMessage(e),
                            Toast.LENGTH_LONG).show();
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void stopTrss() {
        if (toolsBusy) {
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        if (trssStatusView != null) {
            trssStatusView.setText("正在停止…");
        }
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post("/Tools/trss-yunzai/stop", resolveWebuiToken());
                String message = data.optString("message", "云崽已停止");
                postOnUi(() -> {
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    if (trssStatusView != null) {
                        trssStatusView.setText(message);
                    }
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                    updateAstrbotButtons();
                    handler.postDelayed(this::refreshAstrbotStatus, 1200L);
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (trssStatusView != null) {
                        trssStatusView.setText("停止失败");
                    }
                    showTrssLog("停止失败：" + shortMessage(e));
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void showTrssLog(String text) {
        if (trssLogView == null) {
            return;
        }
        if (text == null || text.trim().isEmpty()) {
            trssLogView.setVisibility(View.GONE);
            return;
        }
        trssLogView.setVisibility(View.VISIBLE);
        trssLogView.setText(text);
    }

    private void installGsuid() {
        if (toolsBusy) {
            return;
        }
        if (!webLoaded) {
            if (!runtimeInstalled()) {
                Toast.makeText(this, "运行环境尚未安装完成，请稍候", Toast.LENGTH_SHORT).show();
                return;
            }
            pendingToolAction = PENDING_TOOL_GSUID_INSTALL;
            if (!runtimeRequested) {
                RuntimeLog.append(this, "[app] 安装早柚核心前按需启动运行环境");
                startRuntimeService();
                Toast.makeText(this, "正在启动运行环境，面板就绪后自动开始安装…", Toast.LENGTH_SHORT).show();
            } else {
                Toast.makeText(this, "运行环境启动中，面板就绪后自动开始安装…", Toast.LENGTH_SHORT).show();
            }
            tick();
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        if (gsuidStatusView != null) {
            gsuidStatusView.setText("准备安装…");
        }
        showGsuidLog("正在下载早柚核心源码并安装 Python 依赖，首次安装可能较久…");
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post("/Tools/gsuid-core/install", resolveWebuiToken());
                String jobId = data.optString("jobId", "");
                if (jobId.isEmpty()) {
                    throw new IllegalStateException("安装接口未返回任务 ID");
                }
                postOnUi(() -> pollGsuidJob(jobId));
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (gsuidStatusView != null) {
                        gsuidStatusView.setText("安装失败");
                    }
                    showGsuidLog("安装失败：" + shortMessage(e));
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void pollGsuidJob(String jobId) {
        if (destroyed) {
            return;
        }
        submitTools(() -> {
            try {
                JSONObject job = ToolsClient.get("/Tools/job/" + jobId, resolveWebuiToken());
                String status = job.optString("status", "");
                String log = job.optString("log", "");
                String error = job.optString("error", "");
                postOnUi(() -> {
                    showGsuidLog(lastLines(log, 6));
                    if ("running".equals(status)) {
                        if (gsuidStatusView != null) {
                            gsuidStatusView.setText("安装中…");
                        }
                        handler.postDelayed(() -> pollGsuidJob(jobId), 1200L);
                        return;
                    }
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    if ("success".equals(status)) {
                        if (gsuidStatusView != null) {
                            gsuidStatusView.setText("安装完成");
                        }
                        Toast.makeText(this, "早柚核心安装完成", Toast.LENGTH_SHORT).show();
                        if (gsuidAutoStart && webLoaded) {
                            gsuidAutoStarted = false;
                            maybeAutoStartGsuid();
                        }
                    } else {
                        if (gsuidStatusView != null) {
                            gsuidStatusView.setText("安装失败");
                        }
                        showGsuidLog("安装失败：" + (error.isEmpty() ? "未知错误" : error));
                        Toast.makeText(this, "早柚核心安装失败", Toast.LENGTH_LONG).show();
                    }
                    updateAstrbotButtons();
                    refreshAstrbotStatus();
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (gsuidStatusView != null) {
                        gsuidStatusView.setText("安装状态读取失败");
                    }
                    showGsuidLog("安装状态读取失败：" + shortMessage(e));
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void startGsuid() {
        if (toolsBusy) {
            return;
        }
        if (!webLoaded) {
            Toast.makeText(this, "运行环境尚未就绪", Toast.LENGTH_SHORT).show();
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        if (gsuidStatusView != null) {
            gsuidStatusView.setText("启动中…");
        }
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post("/Tools/gsuid-core/start", resolveWebuiToken());
                String message = data.optString("message", "早柚核心启动中");
                postOnUi(() -> {
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    if (gsuidStatusView != null) {
                        gsuidStatusView.setText(message);
                    }
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                    updateAstrbotButtons();
                    handler.postDelayed(this::refreshAstrbotStatus, 1500L);
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (gsuidStatusView != null) {
                        gsuidStatusView.setText("启动失败");
                    }
                    showGsuidLog("启动失败：" + shortMessage(e));
                    Toast.makeText(this, "早柚核心启动失败：" + shortMessage(e),
                            Toast.LENGTH_LONG).show();
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void stopGsuid() {
        if (toolsBusy) {
            return;
        }
        toolsBusy = true;
        updateAstrbotButtons();
        if (gsuidStatusView != null) {
            gsuidStatusView.setText("正在停止…");
        }
        submitTools(() -> {
            try {
                JSONObject data = ToolsClient.post("/Tools/gsuid-core/stop", resolveWebuiToken());
                String message = data.optString("message", "早柚核心已停止");
                postOnUi(() -> {
                    toolsBusy = false;
                    lastToolsRefresh = 0;
                    if (gsuidStatusView != null) {
                        gsuidStatusView.setText(message);
                    }
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                    updateAstrbotButtons();
                    handler.postDelayed(this::refreshAstrbotStatus, 1200L);
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    toolsBusy = false;
                    if (gsuidStatusView != null) {
                        gsuidStatusView.setText("停止失败");
                    }
                    showGsuidLog("停止失败：" + shortMessage(e));
                    updateAstrbotButtons();
                });
            }
        });
    }

    private void showGsuidLog(String text) {
        if (gsuidLogView == null) {
            return;
        }
        if (text == null || text.trim().isEmpty()) {
            gsuidLogView.setVisibility(View.GONE);
            return;
        }
        gsuidLogView.setVisibility(View.VISIBLE);
        gsuidLogView.setText(text);
    }

    private void showGsCoreRegisterCode() {
        if (!webLoaded) {
            Toast.makeText(this, "请先启动运行环境，等待管理面板就绪后再查看", Toast.LENGTH_SHORT).show();
            return;
        }
        submitTools(() -> {
            try {
                JSONObject result = PanelClient.gsCoreRegisterCode(resolveWebuiToken());
                final String code = result.optString("code", "");
                final String path = result.optString("path", "");
                final boolean installed = result.optBoolean("installed", false);
                postOnUi(() -> showGsCoreRegisterCodeDialog(code, path, installed));
            } catch (Exception e) {
                postOnUi(() -> Toast.makeText(this,
                        "读取注册码失败：" + shortMessage(e), Toast.LENGTH_SHORT).show());
            }
        });
    }

    private void showGsCoreRegisterCodeDialog(String code, String path, boolean installed) {
        String message;
        if (!installed) {
            message = "尚未安装早柚核心，请先点击「安装 / 重新安装早柚核心」。";
        } else if (code.isEmpty()) {
            message = "注册码尚未生成。\n\n请先启动一次早柚核心（或开启「随运行环境自动启动」），"
                    + "首次启动会自动生成配置文件与注册码。\n\n配置文件：" + path;
        } else {
            message = "注册码：\n" + code
                    + "\n\n首次打开早柚核心 Web 控制台（http://127.0.0.1:8765/app）"
                    + "注册管理员账号时填写。\n\n配置文件：" + path;
        }
        AlertDialog.Builder builder = new AlertDialog.Builder(this)
                .setTitle("早柚核心注册码")
                .setMessage(message)
                .setNegativeButton("关闭", null);
        if (!code.isEmpty()) {
            builder.setPositiveButton("复制注册码", (d, w) -> {
                ClipboardManager manager = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (manager != null) {
                    manager.setPrimaryClip(ClipData.newPlainText("早柚核心注册码", code));
                }
                Toast.makeText(this, "注册码已复制", Toast.LENGTH_SHORT).show();
            });
        }
        builder.show();
    }

    private static String lastLines(String text, int count) {
        if (text == null || text.isEmpty()) {
            return "";
        }
        String[] lines = text.split("\r?\n");
        int start = Math.max(0, lines.length - Math.max(1, count));
        StringBuilder builder = new StringBuilder();
        for (int i = start; i < lines.length; i++) {
            if (builder.length() > 0) {
                builder.append('\n');
            }
            builder.append(lines[i]);
        }
        String value = builder.toString();
        if (value.length() > 2400) {
            value = value.substring(value.length() - 2400);
        }
        return value;
    }

    private static String shortMessage(Throwable throwable) {
        String message = throwable.getMessage();
        if (message == null || message.trim().isEmpty()) {
            message = throwable.getClass().getSimpleName();
        }
        return message.length() > 140 ? message.substring(0, 140) : message;
    }

    private void clearLogs() {
        RuntimeLog.clearAsync(this);
        lastLog = "";
        tick();
        Toast.makeText(this, "日志已清空", Toast.LENGTH_SHORT).show();
    }

    // ------------------------------------------------------------------
    // 运行环境状态
    // ------------------------------------------------------------------
    /** 运行环境是否已经解压安装完成。 */
    private boolean runtimeInstalled() {
        File rootfs = new File(getFilesDir(), "rootfs");
        return new File(rootfs, ".installed").isFile();
    }

    /** 启动服务执行"仅安装运行环境"：不拉 proot、不启面板、不装 QQ。 */
    private void startRuntimeInstallOnly() {
        runtimeRequested = false;
        Intent intent = new Intent(this, HulibotService.class);
        intent.putExtra(HulibotService.EXTRA_INSTALL_ONLY, true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent);
        } else {
            startService(intent);
        }
    }

    private void startRuntimeService() {
        runtimeRequested = true;
        Intent intent = new Intent(this, HulibotService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent);
        } else {
            startService(intent);
        }
    }

    /** 自动启动关闭时的手动拉起入口。 */
    private void startRuntimeManually() {
        if (runtimeRequested) {
            Toast.makeText(this, "运行环境已在启动或运行中", Toast.LENGTH_SHORT).show();
            return;
        }
        RuntimeLog.append(this, "[app] 手动启动运行环境");
        startRuntimeService();
        tick();
    }

    /** 安装 LinuxQQ 协议端：面板在线时调用后端接口、显示实时日志并支持取消。 */
    private void installQqProtocol() {
        if (!webLoaded) {
            Toast.makeText(this, "请先启动运行环境，等待管理面板就绪后再安装", Toast.LENGTH_SHORT).show();
            return;
        }
        if (qqInstallRunning) {
            Toast.makeText(this, "安装任务正在进行中，请查看下方日志", Toast.LENGTH_SHORT).show();
            return;
        }
        qqInstallRunning = true;
        qqInstallJobId = "";
        if (qqInstallButton != null) {
            qqInstallButton.setEnabled(false);
            qqInstallButton.setAlpha(0.6f);
            qqInstallButton.setText("正在提交安装任务…");
        }
        if (qqCancelButton != null) {
            qqCancelButton.setVisibility(View.VISIBLE);
            qqCancelButton.setEnabled(true);
            qqCancelButton.setAlpha(1f);
            qqCancelButton.setText("取消安装");
        }
        showQqLog("正在提交 LinuxQQ 协议端安装任务…");
        submitTools(() -> {
            try {
                JSONObject result = PanelClient.installQqProtocol(resolveWebuiToken());
                String jobId = result.optString("jobId", "");
                if (jobId.isEmpty()) {
                    throw new IOException("安装接口未返回任务 ID");
                }
                postOnUi(() -> {
                    if (destroyed) {
                        return;
                    }
                    qqInstallJobId = jobId;
                    if (qqInstallButton != null) {
                        qqInstallButton.setText("正在安装 LinuxQQ 协议端…");
                    }
                    pollQqInstallJob(jobId);
                });
            } catch (Exception e) {
                // 已有安装任务时附着到正在运行的任务，展示日志而不是只弹一句失败。
                JSONObject activeJob = null;
                try {
                    JSONObject active = PanelClient.activeToolJob(resolveWebuiToken());
                    activeJob = active.optJSONObject("job");
                } catch (Exception ignored) {
                }
                final JSONObject existing = activeJob;
                postOnUi(() -> {
                    if (destroyed) {
                        return;
                    }
                    String existingId = existing == null ? "" : existing.optString("id", "");
                    String existingTool = existing == null ? "" : existing.optString("tool", "");
                    if (!existingId.isEmpty() && "qq-protocol".equals(existingTool)) {
                        qqInstallJobId = existingId;
                        showQqLog("检测到正在运行的 LinuxQQ 安装任务，已继续显示该任务日志：\n"
                                + lastLines(existing.optString("log", ""), 6));
                        if (qqInstallButton != null) {
                            qqInstallButton.setText("正在安装 LinuxQQ 协议端…");
                        }
                        pollQqInstallJob(existingId);
                        return;
                    }
                    if (!existingId.isEmpty()) {
                        finishQqInstall(false, "当前有其它安装任务正在运行（" + existingTool
                                + "），请等待完成后再安装 LinuxQQ 协议端");
                        return;
                    }
                    finishQqInstall(false, "安装失败：" + shortMessage(e));
                });
            }
        });
    }

    private void pollQqInstallJob(String jobId) {
        if (destroyed) {
            return;
        }
        submitTools(() -> {
            try {
                JSONObject job = ToolsClient.get("/Tools/job/" + jobId, resolveWebuiToken());
                String status = job.optString("status", "");
                String tool = job.optString("tool", "");
                String log = job.optString("log", "");
                String error = job.optString("error", "");
                postOnUi(() -> {
                    if (destroyed) {
                        return;
                    }
                    if (!log.isEmpty()) {
                        showQqLog(lastLines(log, 8));
                    }
                    if ("running".equals(status)) {
                        handler.postDelayed(() -> pollQqInstallJob(jobId), 1200L);
                        return;
                    }
                    if ("success".equals(status) && "qq-protocol".equals(tool)) {
                        finishQqInstall(true, "");
                    } else if ("success".equals(status)) {
                        finishQqInstall(false, "安装任务已结束，但未确认 LinuxQQ 协议端安装结果");
                    } else {
                        String reason = error.isEmpty() ? "未知错误" : error;
                        if ("已取消".equals(reason)) {
                            finishQqInstall(false, "LinuxQQ 协议端安装已取消");
                        } else {
                            finishQqInstall(false, "LinuxQQ 协议端安装失败：" + reason);
                        }
                    }
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    if (destroyed) {
                        return;
                    }
                    finishQqInstall(false, "安装状态读取失败：" + shortMessage(e));
                });
            }
        });
    }

    private void cancelQqInstall() {
        if (!qqInstallRunning || qqInstallJobId.isEmpty()) {
            return;
        }
        if (qqCancelButton != null) {
            qqCancelButton.setEnabled(false);
            qqCancelButton.setText("正在取消…");
        }
        final String jobId = qqInstallJobId;
        submitTools(() -> {
            try {
                PanelClient.cancelToolJob(resolveWebuiToken(), jobId);
                postOnUi(() -> {
                    showQqLog("已发送取消请求，正在终止安装进程…");
                    if (qqInstallButton != null) {
                        qqInstallButton.setText("正在取消安装…");
                    }
                });
            } catch (Exception e) {
                postOnUi(() -> {
                    if (qqCancelButton != null) {
                        qqCancelButton.setEnabled(true);
                        qqCancelButton.setText("取消安装");
                    }
                    Toast.makeText(this, "取消失败：" + shortMessage(e), Toast.LENGTH_SHORT).show();
                });
            }
        });
    }

    private void finishQqInstall(boolean success, String message) {
        qqInstallRunning = false;
        qqInstallJobId = "";
        if (qqCancelButton != null) {
            qqCancelButton.setVisibility(View.GONE);
            qqCancelButton.setEnabled(true);
            qqCancelButton.setText("取消安装");
        }
        restoreQqInstallButton();
        if (success) {
            qqInstalled = true;
            showQqLog("LinuxQQ 协议端安装完成，重启运行环境后生效");
            Toast.makeText(this, "LinuxQQ 协议端安装完成，重启运行环境后生效", Toast.LENGTH_SHORT).show();
            lastToolsRefresh = 0;
        } else {
            showQqLog(message);
            Toast.makeText(this, message, Toast.LENGTH_LONG).show();
        }
    }

    private void showQqLog(String text) {
        if (qqLogView == null) {
            return;
        }
        qqLogView.setVisibility(View.VISIBLE);
        qqLogView.setText(text == null ? "" : text);
    }

    private void restoreQqInstallButton() {
        if (qqInstallButton != null) {
            qqInstallButton.setEnabled(true);
            qqInstallButton.setAlpha(1f);
            qqInstallButton.setText("安装 / 重新安装 LinuxQQ 协议端");
        }
    }

    /** 保存 LinuxQQ 协议端开关：面板在线走配置接口，离线直接改 hulibot.json。 */
    private void applyQqProtocolEnabled(boolean enabled) {
        qqProtocolEnabled = enabled;
        final boolean online = webLoaded;
        submitTools(() -> {
            Exception failure = null;
            if (online) {
                try {
                    PanelClient.saveHulibotConfig(resolveWebuiToken(),
                            new JSONObject().put("qqEnabled", enabled));
                } catch (Exception e) {
                    failure = e;
                }
            } else {
                try {
                    writeQqEnabledOffline(enabled);
                } catch (Exception e) {
                    failure = e;
                }
            }
            final Exception error = failure;
            postOnUi(() -> {
                if (error == null) {
                    Toast.makeText(this,
                            online ? "已保存，重启运行环境后生效" : "已保存，启动运行环境后生效",
                            Toast.LENGTH_SHORT).show();
                    return;
                }
                qqProtocolEnabled = !enabled;
                if (qqProtocolSwitch != null) {
                    qqProtocolSwitch.setChecked(!enabled, false);
                }
                Toast.makeText(this, "保存失败：" + shortMessage(error), Toast.LENGTH_SHORT).show();
            });
        });
    }

    /**
     * 运行环境未启动时直接改写 rootfs/data/config 下的 hulibot.json。
     * 读取逻辑与面板一致：优先 hulibot.json，缺失时回退第一份 hulibot_<uin>.json。
     * 文件含注释（json5）时 org.json 解析会失败，此时提示用户启动运行环境后再改。
     */
    private void writeQqEnabledOffline(boolean enabled) throws Exception {
        File configDir = new File(new File(new File(getFilesDir(), "rootfs"), "data"), "config");
        File target = new File(configDir, "hulibot.json");
        if (!target.exists() && configDir.isDirectory()) {
            File[] alts = configDir.listFiles(
                    (dir, name) -> name.startsWith("hulibot_") && name.endsWith(".json"));
            if (alts != null && alts.length > 0) {
                java.util.Arrays.sort(alts, (a, b) -> a.getName().compareTo(b.getName()));
                target = alts[0];
            }
        }
        JSONObject config = new JSONObject();
        if (target.exists()) {
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            try (FileInputStream in = new FileInputStream(target)) {
                byte[] chunk = new byte[4096];
                int n;
                while ((n = in.read(chunk)) > 0) {
                    buffer.write(chunk, 0, n);
                }
            }
            try {
                config = new JSONObject(buffer.toString("UTF-8"));
            } catch (Exception e) {
                throw new IOException("配置文件含注释，请启动运行环境后在设置中修改");
            }
        }
        config.put("qqEnabled", enabled);
        File tmp = new File(target.getParentFile(), target.getName() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(config.toString().getBytes(StandardCharsets.UTF_8));
        }
        if (!tmp.renameTo(target)) {
            throw new IOException("配置文件写入失败");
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
            if (!webLoaded && !settingsProbeRunning) {
                settingsProbeRunning = true;
                new Thread(() -> {
                    boolean ready = probeWebUi();
                    handler.post(() -> {
                        settingsProbeRunning = false;
                        if (ready && !webLoaded) {
                            webLoaded = true;
                            onWebReady();
                        }
                        refreshSettings();
                    });
                }).start();
            }
            scheduleTick();
            return;
        }
        if (ticking) {
            return;
        }
        ticking = true;
        final boolean onHome = currentTab == 0;
        new Thread(() -> {
            // 面板未就绪时每次都探测；已就绪后按较低频率复查，
            // 既能发现面板挂掉，又不会每 1.5 秒都发起一次 HTTP 请求。
            final boolean ready;
            if (!webLoaded || needHealthProbe()) {
                ready = probeWebUi();
            } else {
                ready = true;
            }
            // 只有首页需要日志内容，其他页面不必每次读取日志文件
            if (onHome && webLoaded && botLogToken.isEmpty()) {
                // 在后台线程解析面板 token，避免主线程做文件 IO。
                botLogToken = resolveWebuiToken();
            }
            String log = onHome ? RuntimeLog.tail(this, MAX_LOG_LINES) : null;
            handler.post(() -> {
                ticking = false;
                if (destroyed) {
                    // Activity 已销毁：不再更新界面，也不再续期轮询。
                    return;
                }
                if (onHome) {
                    if (webLoaded) {
                        updateBotLogSubscription();
                    } else {
                        stopBotLogSubscription();
                    }
                    applyLog(buildHomeLogText(log));
                } else {
                    stopBotLogSubscription();
                }
                if (!ready) {
                    // 偶发一次探测失败不立刻判定面板挂了，连续失败多次才回到未就绪状态
                    if (++healthProbeFailures >= HEALTH_PROBE_MAX_FAILURES) {
                        webLoaded = false;
                    }
                } else {
                    healthProbeFailures = 0;
                    if (!webLoaded) {
                        webLoaded = true;
                        onWebReady();
                    }
                }
                updateStatus();
                if (currentTab == 1) {
                    openBrowser();
                } else if (currentTab == 2) {
                    openTerminal();
                }
                if (currentTab == 0 || currentTab == 1 || currentTab == 2) {
                    scheduleTick();
                }
            });
        }).start();
    }

    /**
     * 面板已就绪后按较低频率复查一次可用性，避免每个轮询周期都发起 HTTP 请求。
     */
    private boolean needHealthProbe() {
        long now = System.currentTimeMillis();
        if (now - lastHealthProbeAt < HEALTH_PROBE_INTERVAL_MS) {
            return false;
        }
        lastHealthProbeAt = now;
        return true;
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
        } else if (!runtimeRequested) {
            setPill("已停止", Miui.TEXT_SECONDARY, 0xFFE8EBF0);
            statusValue.setText("自动启动已关闭，可在设置页手动启动运行环境");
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
        // 面板就绪时按钮用于跳转；环境已装但面板未启动时也允许点击以按需拉起面板。
        boolean canOpenPanel = webLoaded || (!runtimeRequested && runtimeInstalled());
        openButton.setEnabled(canOpenPanel);
        openButton.setAlpha(canOpenPanel ? 1f : 0.45f);

        // 设置页不在前台时不刷新，避免隐藏页面的周期性请求与控件更新
        if (settingsStatus != null && currentTab == 3) {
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
        RuntimeLog.appendAsync(this, "[app] 用户请求重启运行环境");
        stopService(new Intent(this, HulibotService.class));
        stopTerminalSession();
        webLoaded = false;
        healthProbeFailures = 0;
        lastHealthProbeAt = 0L;
        astrbotAutoStarted = false;
        trssAutoStarted = false;
        gsuidAutoStarted = false;
        // 本次重启只拉起运行环境与面板，5 分钟内不连带启动 AstrBot/云崽等工具
        // （覆盖面板启动与短暂波动窗口）。
        suppressToolAutoStartUntil = System.currentTimeMillis() + 5 * 60 * 1000L;
        pendingToolAction = PENDING_TOOL_NONE;
        lastToolsRefresh = 0;
        ToolsClient.resetCredential();
        webuiToken = "";
        startedAt = System.currentTimeMillis();
        WebView web = usableWebView();
        if (web != null) {
            web.loadUrl("about:blank");
            web.setVisibility(View.GONE);
        }
        if (terminalStatusView != null) {
            terminalStatusView.setText("等待连接");
        }
        lastLog = "";
        synchronized (botLogBuffer) {
            botLogBuffer.setLength(0);
        }
        botLogHistoryLoaded = false;
        stopBotLogSubscription();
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

    /** 是否拥有外置共享目录所需的“所有文件访问”权限。 */
    private boolean hasAllFilesAccess() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            return Environment.isExternalStorageManager();
        }
        return checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                == PackageManager.PERMISSION_GRANTED;
    }

    private void requestAllFilesAccess() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                Intent intent = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION);
                intent.setData(Uri.parse("package:" + getPackageName()));
                startActivity(intent);
                return;
            } catch (Throwable ignored) {
                try {
                    startActivity(new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION));
                    return;
                } catch (Throwable ignored2) {
                }
            }
        } else if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE,
                    Manifest.permission.READ_EXTERNAL_STORAGE}, REQ_STORAGE);
            return;
        }
        Toast.makeText(this, "所有文件访问权限已授予", Toast.LENGTH_SHORT).show();
    }

    /** 汇总软件所需的全部权限状态，用于设置页权限检查。 */
    private String permissionCheckSummary() {
        StringBuilder sb = new StringBuilder();
        sb.append(notificationsGranted() ? "通知：已授予" : "通知：未授予");
        sb.append('\n');
        sb.append(hasAllFilesAccess() ? "所有文件访问：已授予" : "所有文件访问：未授予（外置共享目录需要）");
        sb.append('\n');
        sb.append(isIgnoringBatteryOptimizations() ? "忽略电池优化：已开启" : "忽略电池优化：未开启");
        sb.append('\n');
        sb.append("保活：" + PrivilegeManager.statusSummary(this));
        sb.append('\n');
        sb.append(UpdateManager.canInstall(this) ? "安装未知应用：已授权" : "安装未知应用：未授权（应用更新需要）");
        return sb.toString().trim();
    }

    private void refreshPermissionCheckStatus() {
        if (permissionCheckStatus == null) {
            return;
        }
        boolean allOk = notificationsGranted() && hasAllFilesAccess()
                && isIgnoringBatteryOptimizations() && UpdateManager.canInstall(this);
        permissionCheckStatus.setText(allOk ? "全部就绪" : "有权限待授予，点击查看");
        permissionCheckStatus.setTextColor(allOk ? Miui.SUCCESS : Miui.TEXT_SECONDARY);
    }

    private void showPermissionCheckDialog() {
        String msg = permissionCheckSummary();
        final String[] actions = {"申请所有文件访问", "申请通知权限",
                "开启忽略电池优化", "开启安装未知应用（应用更新）"};
        new AlertDialog.Builder(this)
                .setTitle("权限检查")
                .setMessage(msg)
                .setItems(actions, (d, which) -> {
                    if (which == 0) {
                        requestAllFilesAccess();
                    } else if (which == 1) {
                        requestNotificationPermission();
                    } else if (which == 2) {
                        requestIgnoreBatteryOptimizations();
                    } else if (which == 3) {
                        if (!UpdateManager.canInstall(this)) {
                            try {
                                Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
                                intent.setData(Uri.parse("package:" + getPackageName()));
                                startActivity(intent);
                            } catch (Throwable ignored) {
                                Toast.makeText(this, "请到系统设置中开启安装未知应用权限", Toast.LENGTH_SHORT).show();
                            }
                        } else {
                            Toast.makeText(this, "安装未知应用权限已授予", Toast.LENGTH_SHORT).show();
                        }
                    }
                })
                .setNegativeButton("关闭", null)
                .show();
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
        if (requestCode == REQ_STORAGE) {
            // 存储权限处理完，继续通知/电池流程。
            handler.postDelayed(this::startNotificationPermissionFlow, 300);
            return;
        }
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
    protected void onPause() {
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshSettings();
        if (pendingContinuePermissionFlow) {
            pendingContinuePermissionFlow = false;
            handler.postDelayed(this::startNotificationPermissionFlow, 400);
        }
        if (pendingUpdateApk != null && UpdateManager.canInstall(this)) {
            attemptInstallUpdate();
        }
        if (currentTab == 0 || currentTab == 1 || currentTab == 2) {
            tick();
        }
    }

    @Override
    public void onBackPressed() {
        // 网页面板（AstrBot 与原生面板跳出去的网页页）才有后退栈；原生面板由分段切换自行管理。
        WebView web = usableWebView();
        if (currentTab == 1 && web != null
                && ("astrbot".equals(currentWebUi) || "webpanel".equals(currentWebUi))
                && web.canGoBack()) {
            web.goBack();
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
