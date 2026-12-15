package com.hulibot.app;

import android.app.AlertDialog;
import android.content.Context;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import com.hulibot.app.panel.AboutPage;
import com.hulibot.app.panel.ConfigPage;
import com.hulibot.app.panel.DebugPage;
import com.hulibot.app.panel.DevicePage;
import com.hulibot.app.panel.ExtensionPage;
import com.hulibot.app.panel.FilePage;
import com.hulibot.app.panel.InstancesPage;
import com.hulibot.app.panel.LogsPage;
import com.hulibot.app.panel.MorePage;
import com.hulibot.app.panel.NetworkPage;
import com.hulibot.app.panel.OverviewPage;
import com.hulibot.app.panel.PanelHost;
import com.hulibot.app.panel.PanelPage;
import com.hulibot.app.panel.PanelUi;
import com.hulibot.app.panel.PluginPage;
import com.hulibot.app.panel.PluginStorePage;
import com.hulibot.app.panel.RedPacketPage;
import com.hulibot.app.panel.TerminalPage;
import com.hulibot.app.panel.ToolsPage;
import com.hulibot.app.ui.Miui;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * 应用内的原生 hulibot 面板外壳。
 *
 * 面板只负责三件事：顶部分段切换、页面加载与渲染的线程调度、以及把页面
 * 需要的横切能力（令牌、SSE 订阅托管、提示、跳转）统一提供出去。
 * 具体功能都在 {@code com.hulibot.app.panel} 包里的页面类中。
 *
 * 数据来源是本机 WebUI 后端的 JSON 接口，网页版控制台的功能全部原生化；
 * 只有 AstrBot、插件自带页面、文件管理器、终端和 WebSocket 调试仍然走内置浏览器。
 */
final class NativePanel implements PanelHost {

    interface TokenProvider {
        String token();
    }

    /**
     * 需要跳出原生面板时的回调：AstrBot、必须网页化的页面与原生终端页。
     */
    interface PanelOpener {
        void openAstrBot();

        /**
         * 在内置浏览器里打开本机 WebUI 的同源路径，path 需带前导斜杠。
         */
        void openWebPanel(String path);

        void openTerminal();
    }

    private final Context context;
    private final TokenProvider tokenProvider;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final List<PanelPage> pages = new ArrayList<>();
    private final List<SseClient.Subscription> subscriptions = new ArrayList<>();

    private PanelOpener panelOpener;

    private ScrollView scrollView;
    private HorizontalScrollView segmentScroll;
    private LinearLayout segmentRow;
    private LinearLayout body;

    private int currentIndex;
    /**
     * 加载进行中时又收到了一次渲染请求。
     * 当前加载结束后需要补一次，否则那次请求会被丢弃。
     */
    private boolean loading;
    private boolean pendingRender;
    /**
     * Activity 已销毁时置位：后台线程的回调不再更新界面。
     */
    private volatile boolean released;

    NativePanel(Context context, TokenProvider tokenProvider) {
        this.context = context;
        this.tokenProvider = tokenProvider;
        registerPages();
    }

    /**
     * 注册全部分段。页面实例只创建一次并长期持有，
     * 这样页面内部的状态（例如配置页的二级导航）不会在重渲染时丢失。
     */
    private void registerPages() {
        pages.add(new OverviewPage());
        pages.add(new NetworkPage());
        pages.add(new LogsPage());
        pages.add(new InstancesPage());
        pages.add(new PluginPage());
        pages.add(new PluginStorePage());
        pages.add(new ToolsPage());
        pages.add(new ExtensionPage());
        pages.add(new RedPacketPage());
        pages.add(new MorePage());
        pages.add(new ConfigPage());
        pages.add(new TerminalPage());
        pages.add(new DebugPage());
        pages.add(new FilePage());
        pages.add(new AboutPage());
        pages.add(new DevicePage());
    }

    void setPanelOpener(PanelOpener opener) {
        this.panelOpener = opener;
    }

    /**
     * 释放面板：Activity 销毁后调用。
     *
     * 后台加载线程仍然会回调主线程，这里置位后回调直接丢弃，
     * 避免操作已经销毁的视图树；同时断开所有 SSE 长连接。
     */
    void release() {
        released = true;
        cancelSubscriptions();
    }

    /**
     * 构建面板根视图。
     */
    View build() {
        android.widget.FrameLayout root = new android.widget.FrameLayout(context);
        scrollView = new ScrollView(context);
        scrollView.setFillViewport(true);
        scrollView.setBackgroundColor(Color.TRANSPARENT);
        scrollView.setClipToPadding(false);

        LinearLayout column = new LinearLayout(context);
        column.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 16);
        column.setPadding(pad, Miui.dp(context, 20), pad, Miui.dp(context, 120));
        scrollView.addView(column, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        buildHeader(column);

        segmentScroll = new HorizontalScrollView(context);
        segmentScroll.setHorizontalScrollBarEnabled(false);
        segmentScroll.setClipToPadding(false);
        segmentRow = new LinearLayout(context);
        segmentRow.setOrientation(LinearLayout.HORIZONTAL);
        segmentScroll.addView(segmentRow, new HorizontalScrollView.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout.LayoutParams segmentParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        segmentParams.topMargin = Miui.dp(context, 14);
        column.addView(segmentScroll, segmentParams);

        body = new LinearLayout(context);
        body.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams bodyParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bodyParams.topMargin = Miui.dp(context, 10);
        column.addView(body, bodyParams);

        root.addView(scrollView, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        renderSegmentTabs();
        // 不在这里触发首次加载：此时 Activity 刚创建，运行环境还没就绪，
        // 接口必然失败。等面板真正显示时再刷新。
        return root;
    }

    /**
     * 面板变为可见时调用：触发一次数据加载。
     */
    void onVisible() {
        render();
    }

    private void buildHeader(LinearLayout column) {
        LinearLayout header = new LinearLayout(context);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        LinearLayout headerText = new LinearLayout(context);
        headerText.setOrientation(LinearLayout.VERTICAL);
        headerText.addView(Miui.text(context, "hulibot 控制台", 24, Miui.TEXT_PRIMARY, true));
        TextView subtitle = Miui.text(context, "原生面板 · 直接调用后端接口", 12,
                Miui.TEXT_SECONDARY, false);
        LinearLayout.LayoutParams subtitleParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        subtitleParams.topMargin = Miui.dp(context, 3);
        headerText.addView(subtitle, subtitleParams);
        header.addView(headerText, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView refresh = Miui.text(context, "刷新", 13, Miui.ACCENT, false);
        refresh.setPadding(Miui.dp(context, 14), Miui.dp(context, 8),
                Miui.dp(context, 14), Miui.dp(context, 8));
        refresh.setBackground(Miui.rounded(Miui.ACCENT_LIGHT, Miui.dp(context, 999)));
        refresh.setOnClickListener(v -> {
            render();
            toast("已刷新");
        });
        header.addView(refresh);
        column.addView(header);
    }

    /**
     * 顶部分段切换器。分段数量较多，放进横向滚动容器里。
     */
    private void renderSegmentTabs() {
        segmentRow.removeAllViews();
        TextView activeTab = null;
        for (int i = 0; i < pages.size(); i++) {
            final int index = i;
            boolean active = i == currentIndex;
            TextView tab = Miui.text(context, pages.get(i).title(), 14,
                    active ? Color.WHITE : Miui.TEXT_SECONDARY, active);
            tab.setGravity(Gravity.CENTER);
            tab.setPadding(Miui.dp(context, 16), Miui.dp(context, 10),
                    Miui.dp(context, 16), Miui.dp(context, 10));
            tab.setBackground(Miui.rounded(active ? Miui.ACCENT : Color.TRANSPARENT,
                    Miui.dp(context, 999)));
            tab.setOnClickListener(v -> {
                if (currentIndex == index) {
                    return;
                }
                currentIndex = index;
                renderSegmentTabs();
                render();
                if (scrollView != null) {
                    scrollView.scrollTo(0, 0);
                }
            });
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            params.leftMargin = Miui.dp(context, 5);
            params.rightMargin = Miui.dp(context, 5);
            segmentRow.addView(tab, params);
            if (active) {
                activeTab = tab;
            }
        }
        if (activeTab != null && segmentScroll != null) {
            final TextView target = activeTab;
            segmentScroll.post(() -> segmentScroll.smoothScrollTo(
                    Math.max(0, target.getLeft() - Miui.dp(context, 48)), 0));
        }
    }

    /**
     * 渲染当前分段。每次渲染前先断开上一页遗留的 SSE 订阅。
     */
    private void render() {
        if (released || body == null) {
            return;
        }
        if (loading) {
            // 已有加载在进行：记下这次请求，等当前加载结束后补一次。
            // 否则切换分段的请求会被静默丢弃，界面停在“正在读取面板数据…”。
            pendingRender = true;
            return;
        }
        cancelSubscriptions();
        final PanelPage page = pages.get(currentIndex);
        body.removeAllViews();
        if (!page.needsLoad()) {
            // 纯入口页不需要请求后端，直接画。
            renderPage(page, null);
            return;
        }
        loading = true;
        pendingRender = false;
        body.addView(PanelUi.loadingCard(context, "正在读取面板数据…"));

        Thread worker = new Thread(() -> {
            LoadResult outcome;
            try {
                outcome = LoadResult.success(loadPage(page));
            } catch (Exception e) {
                outcome = LoadResult.failure(e);
            }
            final LoadResult result = outcome;
            post(() -> {
                loading = false;
                if (page != pages.get(currentIndex)) {
                    // 加载期间用户切了分段：这次结果作废，重新按当前分段加载。
                    pendingRender = false;
                    render();
                    return;
                }
                if (!result.ok) {
                    cancelSubscriptions();
                    body.removeAllViews();
                    body.addView(PanelUi.errorCard(context, "读取失败：" + result.message));
                } else {
                    renderPage(page, result.data);
                }
                if (pendingRender) {
                    pendingRender = false;
                    render();
                }
            });
        }, "hulibot-panel-load");
        worker.setDaemon(true);
        worker.start();
    }

    private Object loadPage(PanelPage page) throws Exception {
        String token = tokenProvider.token();
        if (token == null || token.isEmpty()) {
            // 运行环境还没起来时读不到令牌，这是启动阶段的正常状态，
            // 给一条能指导下一步的提示，而不是笼统的“读取失败”。
            throw new IOException("运行环境尚未就绪，读取不到面板令牌。"
                    + "请先在首页启动运行环境，等待面板启动完成后再查看。");
        }
        return page.load(this);
    }

    private void renderPage(PanelPage page, Object payload) {
        body.removeAllViews();
        try {
            page.render(this, body, payload);
        } catch (Exception e) {
            // 渲染阶段出错也不能让界面崩掉，改成展示错误卡片。
            cancelSubscriptions();
            body.removeAllViews();
            body.addView(PanelUi.errorCard(context, "页面渲染失败：" + describe(e)));
        }
    }

    private void cancelSubscriptions() {
        List<SseClient.Subscription> snapshot;
        synchronized (subscriptions) {
            if (subscriptions.isEmpty()) {
                return;
            }
            snapshot = new ArrayList<>(subscriptions);
            subscriptions.clear();
        }
        for (SseClient.Subscription subscription : snapshot) {
            subscription.cancel();
        }
    }

    /**
     * 加载结果。成功时带数据，失败时带可展示的错误信息。
     * 不用异常对象本身做分支判断，避免强转失误。
     */
    private static final class LoadResult {
        final boolean ok;
        final Object data;
        final String message;

        private LoadResult(boolean ok, Object data, String message) {
            this.ok = ok;
            this.data = data;
            this.message = message;
        }

        static LoadResult success(Object data) {
            return new LoadResult(true, data, "");
        }

        static LoadResult failure(Exception e) {
            return new LoadResult(false, null, describe(e));
        }
    }

    private static String describe(Exception e) {
        String message = e.getMessage();
        if (message == null || message.trim().isEmpty()) {
            return e.getClass().getSimpleName();
        }
        return message;
    }

    // ------------------------------------------------------------------
    // PanelHost 实现
    // ------------------------------------------------------------------

    @Override
    public Context context() {
        return context;
    }

    @Override
    public String token() {
        return tokenProvider.token();
    }

    @Override
    public void post(Runnable action) {
        if (released) {
            // Activity 已销毁：不再触碰视图树。
            return;
        }
        mainHandler.post(() -> {
            if (released) {
                return;
            }
            action.run();
        });
    }

    @Override
    public SseClient.Subscription subscribe(String path, SseClient.Listener listener) {
        SseClient.Subscription subscription =
                SseClient.subscribe(path, tokenProvider.token(), listener);
        if (released) {
            subscription.cancel();
            return subscription;
        }
        synchronized (subscriptions) {
            subscriptions.add(subscription);
        }
        return subscription;
    }

    @Override
    public void reload() {
        render();
    }

    @Override
    public void navigate(String tabTitle) {
        if (tabTitle == null) {
            return;
        }
        for (int i = 0; i < pages.size(); i++) {
            if (pages.get(i).title().equals(tabTitle)) {
                if (i == currentIndex) {
                    return;
                }
                currentIndex = i;
                renderSegmentTabs();
                render();
                if (scrollView != null) {
                    scrollView.scrollTo(0, 0);
                }
                return;
            }
        }
        toast("找不到页面：" + tabTitle);
    }

    @Override
    public void toast(String message) {
        if (message == null || message.isEmpty()) {
            return;
        }
        post(() -> Toast.makeText(context, message, Toast.LENGTH_SHORT).show());
    }

    @Override
    public void showError(String message) {
        if (message == null || message.isEmpty()) {
            return;
        }
        post(() -> {
            try {
                new AlertDialog.Builder(context)
                        .setTitle("操作失败")
                        .setMessage(message)
                        .setPositiveButton("知道了", null)
                        .show();
            } catch (Exception e) {
                // 弹窗在极端情况下可能失败（例如 Activity 正在结束），退回 Toast。
                Toast.makeText(context, message, Toast.LENGTH_LONG).show();
            }
        });
    }

    @Override
    public <T> void runInBackground(PanelTask<T> work, PanelSuccess<T> onSuccess) {
        runInBackground(work, onSuccess, null);
    }

    @Override
    public <T> void runInBackground(PanelTask<T> work, PanelSuccess<T> onSuccess,
                                    PanelFailure onFailure) {
        if (released) {
            return;
        }
        Thread worker = new Thread(() -> {
            T value;
            try {
                value = work.run();
            } catch (Exception e) {
                final String message = describe(e);
                if (onFailure != null) {
                    post(() -> onFailure.onFailure(message));
                } else {
                    post(() -> Toast.makeText(context, "操作失败：" + message,
                            Toast.LENGTH_LONG).show());
                }
                return;
            }
            post(() -> onSuccess.onSuccess(value));
        }, "hulibot-panel-task");
        worker.setDaemon(true);
        worker.start();
    }

    @Override
    public void openWebPanel(String path) {
        if (panelOpener == null) {
            toast("浏览器入口不可用");
            return;
        }
        panelOpener.openWebPanel(path);
    }

    @Override
    public void openTerminal() {
        if (panelOpener == null) {
            toast("终端入口不可用");
            return;
        }
        panelOpener.openTerminal();
    }

    @Override
    public void openAstrBot() {
        if (panelOpener == null) {
            toast("AstrBot 入口不可用");
            return;
        }
        panelOpener.openAstrBot();
    }
}
