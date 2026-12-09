package com.hulibot.app;

import android.app.AlertDialog;
import android.content.Context;
import android.graphics.Color;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import com.hulibot.app.ui.Miui;
import com.hulibot.app.ui.MiuiSwitch;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * 应用内的原生 hulibot 面板。
 *
 * 直接调用本机 WebUI 后端的 JSON 接口，把网页版的控制台功能搬成原生界面，
 * 这样日常使用不再依赖内置浏览器；WebView 只保留 AstrBot 等网页化的部分。
 *
 * 页面结构：顶部标题 + 分段切换（总览 / 实例 / 插件 / 日志），
 * 每个分段是一个可滚动的卡片列表。
 */
final class NativePanel {

    /** 面板顶部的分段。 */
    private static final int TAB_OVERVIEW = 0;
    private static final int TAB_INSTANCES = 1;
    private static final int TAB_PLUGINS = 2;
    private static final int TAB_LOGS = 3;

    interface TokenProvider {
        String token();
    }

    /**
     * 需要打开网页面板时的回调。AstrBot 是第三方前端，只能继续用 WebView 承载。
     */
    interface WebPanelOpener {
        void openAstrBot();
    }

    private final Context context;
    private final TokenProvider tokenProvider;
    private WebPanelOpener webPanelOpener;

    private ScrollView scrollView;
    private LinearLayout column;
    private LinearLayout segmentRow;
    private LinearLayout body;

    private int currentTab = TAB_OVERVIEW;
    private boolean loading;
    /**
     * 加载进行中时又收到了一次渲染请求。
     * 当前加载结束后需要补一次，否则那次请求会被丢弃。
     */
    private boolean pendingRender;
    /**
     * Activity 已销毁时置位：后台线程的回调不再更新界面。
     */
    private volatile boolean released;

    /** 缓存的实例列表，供插件/日志等段落复用当前实例信息。 */
    private final List<JSONObject> instanceCache = new ArrayList<>();

    NativePanel(Context context, TokenProvider tokenProvider) {
        this.context = context;
        this.tokenProvider = tokenProvider;
    }

    void setWebPanelOpener(WebPanelOpener opener) {
        this.webPanelOpener = opener;
    }

    /**
     * 释放面板：Activity 销毁后调用。
     *
     * 后台加载线程仍然会回调主线程，这里置位后回调直接丢弃，
     * 避免操作已经销毁的视图树。
     */
    void release() {
        released = true;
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

        column = new LinearLayout(context);
        column.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 16);
        column.setPadding(pad, Miui.dp(context, 20), pad, Miui.dp(context, 84));
        scrollView.addView(column, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        buildHeader();
        segmentRow = new LinearLayout(context);
        segmentRow.setOrientation(LinearLayout.HORIZONTAL);
        column.addView(segmentRow, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        body = new LinearLayout(context);
        body.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams bodyParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        bodyParams.topMargin = Miui.dp(context, 4);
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

    private void buildHeader() {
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
            Toast.makeText(context, "已刷新", Toast.LENGTH_SHORT).show();
        });
        header.addView(refresh);
        column.addView(header);
    }

    /**
     * 顶部分段切换器。
     */
    private void renderSegmentTabs() {
        segmentRow.removeAllViews();
        String[] labels = {"总览", "实例", "插件", "日志"};
        for (int i = 0; i < labels.length; i++) {
            final int index = i;
            boolean active = i == currentTab;
            TextView tab = Miui.text(context, labels[i], 14,
                    active ? Color.WHITE : Miui.TEXT_SECONDARY, active);
            tab.setGravity(Gravity.CENTER);
            tab.setPadding(0, Miui.dp(context, 9), 0, Miui.dp(context, 9));
            tab.setBackground(Miui.rounded(active ? Miui.ACCENT : Color.TRANSPARENT,
                    Miui.dp(context, 999)));
            tab.setOnClickListener(v -> {
                if (currentTab == index) {
                    return;
                }
                currentTab = index;
                renderSegmentTabs();
                render();
            });
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            params.leftMargin = Miui.dp(context, 3);
            params.rightMargin = Miui.dp(context, 3);
            segmentRow.addView(tab, params);
        }
    }

    /**
     * 按当前分段渲染内容。所有网络请求都在后台线程执行。
     */
    private void render() {
        if (loading) {
            // 已有加载在进行：记下这次请求，等当前加载结束后补一次。
            // 否则切换分段的请求会被静默丢弃，界面停在“正在读取面板数据…”。
            pendingRender = true;
            return;
        }
        loading = true;
        pendingRender = false;
        body.removeAllViews();
        body.addView(loadingCard("正在读取面板数据…"));

        final int tab = currentTab;
        new Thread(() -> {
            LoadResult outcome;
            try {
                outcome = LoadResult.success(load(tab));
            } catch (Exception e) {
                outcome = LoadResult.failure(e);
            }
            final LoadResult result = outcome;
            post(() -> {
                loading = false;
                if (tab != currentTab) {
                    // 加载期间用户切了分段：这次结果作废，重新按当前分段加载。
                    if (pendingRender || tab != currentTab) {
                        render();
                    }
                    return;
                }
                body.removeAllViews();
                if (!result.ok) {
                    body.addView(errorCard(result.message));
                } else {
                    try {
                        renderTab(tab, result.data);
                    } catch (Exception e) {
                        // 渲染阶段出错也不能让界面崩掉，改成展示错误卡片。
                        body.removeAllViews();
                        body.addView(errorCard("页面渲染失败：",
                                e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage()));
                    }
                }
                if (pendingRender) {
                    pendingRender = false;
                    render();
                }
            });
        }).start();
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
            String message = e.getMessage();
            if (message == null || message.trim().isEmpty()) {
                message = e.getClass().getSimpleName();
            }
            return new LoadResult(false, null, message);
        }
    }

    private Object load(int tab) throws Exception {
        String token = tokenProvider.token();
        if (token == null || token.isEmpty()) {
            // 运行环境还没起来时读不到令牌，这是启动阶段的正常状态，
            // 给一条能指导下一步的提示，而不是笼统的“读取失败”。
            throw new IOException("运行环境尚未就绪，读取不到面板令牌。"
                    + "请先在首页启动运行环境，等待面板启动完成后再查看。");
        }
        switch (tab) {
            case TAB_INSTANCES:
                return PanelClient.instances(token);
            case TAB_PLUGINS:
                return PanelClient.plugins(token);
            case TAB_LOGS:
                return PanelClient.logList(token);
            default:
                return loadOverview(token);
        }
    }

    /**
     * 总览需要的几项数据合并成一个对象返回。
     */
    private JSONObject loadOverview(String token) throws Exception {
        JSONObject overview = new JSONObject();
        overview.put("version", PanelClient.version(token));
        overview.put("deployMode", PanelClient.deployMode(token));
        overview.put("qqVersion", PanelClient.qqVersion(token));
        overview.put("tools", PanelClient.tools(token));
        overview.put("instances", PanelClient.instances(token));
        overview.put("login", PanelClient.qqLoginInfo(token));
        return overview;
    }
    private void renderTab(int tab, Object payload) {
        switch (tab) {
            case TAB_INSTANCES:
                renderInstances((JSONObject) payload);
                break;
            case TAB_PLUGINS:
                renderPlugins((JSONObject) payload);
                break;
            case TAB_LOGS:
                renderLogs((JSONArray) payload);
                break;
            default:
                renderOverview((JSONObject) payload);
                break;
        }
    }

    // ------------------------------------------------------------------
    // 总览
    // ------------------------------------------------------------------

    private void renderOverview(JSONObject data) {
        JSONObject version = data.optJSONObject("version");
        JSONObject deploy = data.optJSONObject("deployMode");
        String qq = data.optString("qqVersion", "");
        JSONObject tools = data.optJSONObject("tools");
        JSONObject instances = data.optJSONObject("instances");

        body.addView(Miui.sectionTitle(context, "版本信息"));
        LinearLayout card = Miui.card(context);
        card.addView(Miui.valueRow(context, "hulibot 版本",
                value(version, "version", "未知")));
        card.addView(Miui.divider(context));
        card.addView(Miui.valueRow(context, "QQ 版本",
                Miui.text(context, qq.isEmpty() ? "未知" : qq, 14, Miui.TEXT_SECONDARY, false)));
        card.addView(Miui.divider(context));
        card.addView(Miui.valueRow(context, "部署方式",
                value(deploy, "mode", "未知")));
        body.addView(card);

        // 登录账号
        JSONObject login = data.optJSONObject("login");
        if (login != null) {
            String uin = login.optString("uin", "");
            String nick = login.optString("nick", "");
            boolean online = login.optBoolean("online", false);
            if (!uin.isEmpty() || !nick.isEmpty()) {
                body.addView(Miui.sectionTitle(context, "登录账号"));
                LinearLayout loginCard = Miui.card(context);
                loginCard.addView(Miui.valueRow(context, "QQ 号",
                        Miui.text(context, uin.isEmpty() ? "未知" : uin, 14,
                                Miui.TEXT_SECONDARY, false)));
                loginCard.addView(Miui.divider(context));
                loginCard.addView(Miui.valueRow(context, "昵称",
                        Miui.text(context, nick.isEmpty() ? "未知" : nick, 14,
                                Miui.TEXT_SECONDARY, false)));
                loginCard.addView(Miui.divider(context));
                loginCard.addView(Miui.valueRow(context, "在线状态",
                        Miui.text(context, online ? "在线" : "离线", 14,
                                online ? Miui.SUCCESS : Miui.TEXT_SECONDARY, false)));
                body.addView(loginCard);
            }
        }

        // 运行环境
        body.addView(Miui.sectionTitle(context, "运行环境"));
        LinearLayout toolCard = Miui.card(context);        JSONArray toolList = tools == null ? null : tools.optJSONArray("tools");
        if (toolList == null || toolList.length() == 0) {
            toolCard.addView(Miui.valueRow(context, "内置工具",
                    Miui.text(context, "暂无", 14, Miui.TEXT_SECONDARY, false)));
        } else {
            for (int i = 0; i < toolList.length(); i++) {
                JSONObject tool = toolList.optJSONObject(i);
                if (tool == null) {
                    continue;
                }
                String name = tool.optString("name", tool.optString("id", "未知工具"));
                String state = describeToolState(tool);
                toolCard.addView(Miui.valueRow(context, name,
                        Miui.text(context, state, 14,
                                "运行中".equals(state) ? Miui.SUCCESS : Miui.TEXT_SECONDARY, false)));
                // AstrBot 是第三方前端，只能用内置浏览器打开，这里给一个直达入口。
                if ("astrbot".equals(tool.optString("id", ""))
                        && tool.optBoolean("installed", false)) {
                    if (i < toolList.length() - 1) {
                        toolCard.addView(Miui.divider(context));
                    }
                    toolCard.addView(Miui.actionRow(context, 0, Miui.ACCENT,
                            "打开 AstrBot 面板", "在内置浏览器中打开大模型控制台", true,
                            v -> {
                                if (webPanelOpener != null) {
                                    webPanelOpener.openAstrBot();
                                }
                            }));
                }
                if (i < toolList.length() - 1) {
                    toolCard.addView(Miui.divider(context));
                }
            }
        }
        body.addView(toolCard);

        // 实例概览
        body.addView(Miui.sectionTitle(context, "实例"));
        LinearLayout instanceCard = Miui.card(context);
        instanceCache.clear();
        JSONArray list = instances == null ? null : instances.optJSONArray("instances");
        if (list == null || list.length() == 0) {
            instanceCard.addView(Miui.valueRow(context, "实例数量",
                    Miui.text(context, "0", 14, Miui.TEXT_SECONDARY, false)));
        } else {
            for (int i = 0; i < list.length(); i++) {
                JSONObject instance = list.optJSONObject(i);
                if (instance == null) {
                    continue;
                }
                instanceCache.add(instance);
                String label = instance.optString("name", "未命名");
                if (instance.optBoolean("current", false)) {
                    label = label + "（当前）";
                }
                String state = instance.optBoolean("running", false) ? "运行中" : "已停止";
                int color = instance.optBoolean("running", false) ? Miui.SUCCESS : Miui.TEXT_SECONDARY;
                instanceCard.addView(Miui.valueRow(context, label,
                        Miui.text(context, state, 14, color, false)));
                if (i < list.length() - 1) {
                    instanceCard.addView(Miui.divider(context));
                }
            }
        }
        body.addView(instanceCard);

        // 快捷入口：跳到实例分段
        LinearLayout actions = Miui.card(context);
        actions.addView(Miui.actionRow(context, 0, Miui.ACCENT,
                "管理实例", "创建、启动、停止与自动启动", true, v -> {
            currentTab = TAB_INSTANCES;
            renderSegmentTabs();
            render();
        }));
        body.addView(actions);
    }

    private String describeToolState(JSONObject tool) {
        boolean installed = tool.optBoolean("installed", false);
        boolean running = tool.optBoolean("running", false);
        if (running) {
            return "运行中";
        }
        if (installed) {
            return "已安装";
        }
        return "未安装";
    }

    // ------------------------------------------------------------------
    // 实例
    // ------------------------------------------------------------------

    private void renderInstances(JSONObject data) {
        JSONArray list = data == null ? null : data.optJSONArray("instances");
        if (list == null || list.length() == 0) {
            body.addView(emptyCard("还没有实例，点击下方按钮新建一个"));
        }

        if (list != null) {
            for (int i = 0; i < list.length(); i++) {
                JSONObject instance = list.optJSONObject(i);
                if (instance == null) {
                    continue;
                }
                body.addView(buildInstanceCard(instance));
            }
        }

        LinearLayout actions = Miui.card(context);
        actions.addView(Miui.actionRow(context, 0, Miui.ACCENT,
                "新建实例", "创建独立的运行环境目录", true, v -> showCreateDialog()));
        body.addView(actions);
    }

    private LinearLayout buildInstanceCard(JSONObject instance) {
        String name = instance.optString("name", "未命名");
        boolean current = instance.optBoolean("current", false);
        boolean running = instance.optBoolean("running", false);
        boolean loggedIn = instance.optBoolean("isLogin", false);
        String nickname = instance.optString("nickname", "");
        String uin = instance.optString("loginUin", "");

        LinearLayout card = Miui.card(context);
        card.setPadding(0, Miui.dp(context, 16), 0, Miui.dp(context, 6));

        // 标题行：实例名 + 运行状态
        LinearLayout titleRow = new LinearLayout(context);
        titleRow.setOrientation(LinearLayout.HORIZONTAL);
        titleRow.setGravity(Gravity.CENTER_VERTICAL);
        titleRow.setPadding(Miui.dp(context, 18), 0, Miui.dp(context, 18), 0);

        LinearLayout titleColumn = new LinearLayout(context);
        titleColumn.setOrientation(LinearLayout.VERTICAL);
        titleColumn.addView(Miui.text(context, name, 17, Miui.TEXT_PRIMARY, true));
        StringBuilder subtitle = new StringBuilder();
        subtitle.append("端口 ").append(instance.optInt("port", 0));
        if (current) {
            subtitle.append(" · 当前实例");
        }
        if (loggedIn) {
            subtitle.append(" · 已登录");
            if (!nickname.isEmpty()) {
                subtitle.append(" ").append(nickname);
            } else if (!uin.isEmpty()) {
                subtitle.append(" ").append(uin);
            }
        }
        TextView sub = Miui.text(context, subtitle.toString(), 12, Miui.TEXT_SECONDARY, false);
        sub.setPadding(0, Miui.dp(context, 3), 0, 0);
        titleColumn.addView(sub);
        titleRow.addView(titleColumn, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView state = Miui.text(context, running ? "运行中" : "已停止", 12,
                running ? Miui.SUCCESS : Miui.TEXT_SECONDARY, false);
        state.setPadding(Miui.dp(context, 12), Miui.dp(context, 5),
                Miui.dp(context, 12), Miui.dp(context, 5));
        state.setBackground(Miui.rounded(running ? Miui.SUCCESS_LIGHT : Miui.ACCENT_LIGHT,
                Miui.dp(context, 999)));
        titleRow.addView(state);
        card.addView(titleRow);

        card.addView(Miui.divider(context));

        // 自动启动开关
        LinearLayout autoRow = new LinearLayout(context);
        autoRow.setOrientation(LinearLayout.HORIZONTAL);
        autoRow.setGravity(Gravity.CENTER_VERTICAL);
        autoRow.setPadding(Miui.dp(context, 18), Miui.dp(context, 14),
                Miui.dp(context, 18), Miui.dp(context, 14));
        autoRow.addView(Miui.text(context, "随面板自动启动", 15, Miui.TEXT_PRIMARY, false),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        MiuiSwitch autoSwitch = new MiuiSwitch(context);
        boolean autoStart = instance.optBoolean("autoStart", true);
        autoSwitch.setChecked(autoStart, false);
        autoSwitch.setEnabled(!current);
        if (current) {
            autoSwitch.setAlpha(0.4f);
        }
        autoSwitch.setOnCheckedChangeListener((view, checked) ->
                toggleAutoStart(instance, checked));
        autoRow.addView(autoSwitch);
        card.addView(autoRow);

        card.addView(Miui.divider(context));

        // 操作按钮
        LinearLayout buttonRow = new LinearLayout(context);
        buttonRow.setOrientation(LinearLayout.HORIZONTAL);
        buttonRow.setPadding(Miui.dp(context, 18), Miui.dp(context, 14),
                Miui.dp(context, 18), Miui.dp(context, 6));

        if (running) {
            buttonRow.addView(Miui.pillButton(context, "停止", false,
                    v -> confirmStop(instance)), buttonWeight());
            if (!current) {
                buttonRow.addView(Miui.pillButton(context, "删除", false,
                        v -> confirmRemove(instance)), buttonWeight());
            }
        } else {
            buttonRow.addView(Miui.pillButton(context, "启动", true,
                    v -> startInstance(instance)), buttonWeight());
            buttonRow.addView(Miui.pillButton(context, "删除", false,
                    v -> confirmRemove(instance)), buttonWeight());
        }
        card.addView(buttonRow);
        return card;
    }

    private LinearLayout.LayoutParams buttonWeight() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        params.leftMargin = Miui.dp(context, 4);
        params.rightMargin = Miui.dp(context, 4);
        return params;
    }

    // ------------------------------------------------------------------
    // 插件
    // ------------------------------------------------------------------

    private void renderPlugins(JSONObject data) {
        JSONArray list = data == null ? null : data.optJSONArray("plugins");
        if (data != null && data.optBoolean("pluginManagerNotFound", false)) {
            body.addView(emptyCard("插件管理器未就绪，稍后重试"));
            return;
        }
        if (list == null || list.length() == 0) {
            body.addView(emptyCard("还没有安装插件"));
            return;
        }
        for (int i = 0; i < list.length(); i++) {
            JSONObject plugin = list.optJSONObject(i);
            if (plugin == null) {
                continue;
            }
            body.addView(buildPluginCard(plugin));
        }
    }

    private LinearLayout buildPluginCard(JSONObject plugin) {
        String id = plugin.optString("id", "");
        String name = plugin.optString("name", id);
        String version = plugin.optString("version", "");
        String description = plugin.optString("description", "");
        String status = plugin.optString("status", "");
        // 后端的状态取值：disabled（停用）、active（已启用并加载）、stopped（启用但未加载）。
        boolean enabled = !"disabled".equalsIgnoreCase(status);
        boolean hasPages = plugin.optBoolean("hasPages", false);

        LinearLayout card = Miui.card(context);
        card.setPadding(0, Miui.dp(context, 16), 0, Miui.dp(context, 6));

        LinearLayout titleRow = new LinearLayout(context);
        titleRow.setOrientation(LinearLayout.HORIZONTAL);
        titleRow.setGravity(Gravity.CENTER_VERTICAL);
        titleRow.setPadding(Miui.dp(context, 18), 0, Miui.dp(context, 18), 0);

        LinearLayout titleColumn = new LinearLayout(context);
        titleColumn.setOrientation(LinearLayout.VERTICAL);
        LinearLayout nameRow = new LinearLayout(context);
        nameRow.setOrientation(LinearLayout.HORIZONTAL);
        nameRow.setGravity(Gravity.CENTER_VERTICAL);
        nameRow.addView(Miui.text(context, name, 16, Miui.TEXT_PRIMARY, true));
        if (!version.isEmpty()) {
            TextView versionView = Miui.text(context, " " + version, 12,
                    Miui.TEXT_TERTIARY, false);
            LinearLayout.LayoutParams versionParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            versionParams.leftMargin = Miui.dp(context, 6);
            nameRow.addView(versionView, versionParams);
        }
        titleColumn.addView(nameRow);
        if (!description.isEmpty()) {
            TextView desc = Miui.text(context, description, 12, Miui.TEXT_SECONDARY, false);
            desc.setPadding(0, Miui.dp(context, 3), 0, 0);
            titleColumn.addView(desc);
        }
        if (hasPages) {
            // 插件自带 HTML 页面，只能在内置浏览器里打开，这里明确标注。
            TextView pages = Miui.text(context, "含网页页面，需在浏览器中打开", 11,
                    Miui.TEXT_TERTIARY, false);
            pages.setPadding(0, Miui.dp(context, 3), 0, 0);
            titleColumn.addView(pages);
        }
        titleRow.addView(titleColumn, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView statusView = Miui.text(context, describePluginStatus(status), 12,
                "active".equalsIgnoreCase(status) ? Miui.SUCCESS : Miui.TEXT_SECONDARY, false);
        statusView.setPadding(Miui.dp(context, 10), Miui.dp(context, 3),
                Miui.dp(context, 10), Miui.dp(context, 3));
        statusView.setBackground(Miui.rounded(
                "active".equalsIgnoreCase(status) ? Miui.SUCCESS_LIGHT : Miui.ACCENT_LIGHT,
                Miui.dp(context, 999)));
        titleRow.addView(statusView);

        MiuiSwitch toggle = new MiuiSwitch(context);
        toggle.setChecked(enabled, false);
        toggle.setOnCheckedChangeListener((view, checked) -> togglePlugin(plugin, checked));
        titleRow.addView(toggle);
        card.addView(titleRow);
        return card;
    }

    private String describePluginStatus(String status) {
        if ("active".equalsIgnoreCase(status)) {
            return "运行中";
        }
        if ("stopped".equalsIgnoreCase(status)) {
            return "未加载";
        }
        return "已停用";
    }

    // ------------------------------------------------------------------
    // 日志
    // ------------------------------------------------------------------

    private void renderLogs(JSONArray list) {
        if (list == null || list.length() == 0) {
            body.addView(emptyCard("暂无历史日志文件"));
            return;
        }
        LinearLayout card = Miui.card(context);
        for (int i = 0; i < list.length(); i++) {
            String file = list.optString(i, "");
            if (file.isEmpty()) {
                continue;
            }
            card.addView(Miui.actionRow(context, 0, Miui.ACCENT,
                    file, "点击查看内容", true, v -> showLog(file)));
            if (i < list.length() - 1) {
                card.addView(Miui.divider(context));
            }
        }
        body.addView(card);
    }

    // ------------------------------------------------------------------
    // 交互
    // ------------------------------------------------------------------

    private void showCreateDialog() {
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);

        EditText nameInput = Miui.input(context, "实例名（小写字母、数字或短横线）");
        form.addView(nameInput);
        EditText accountInput = Miui.input(context, "自动登录的 QQ 号（可留空）");
        accountInput.setInputType(InputType.TYPE_CLASS_TEXT);
        LinearLayout.LayoutParams accountParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        accountParams.topMargin = Miui.dp(context, 10);
        form.addView(accountInput, accountParams);

        new AlertDialog.Builder(context)
                .setTitle("新建实例")
                .setView(form)
                .setPositiveButton("创建", (dialog, which) -> {
                    String name = nameInput.getText().toString().trim();
                    if (name.isEmpty()) {
                        Toast.makeText(context, "请填写实例名", Toast.LENGTH_SHORT).show();
                        return;
                    }
                    createInstance(name, accountInput.getText().toString().trim());
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void createInstance(String name, String account) {
        runInBackground(() -> {
            PanelClient.createInstance(tokenProvider.token(), name, account);
            return Boolean.TRUE;
        }, ok -> {
            Toast.makeText(context, "实例已创建", Toast.LENGTH_SHORT).show();
            render();
        });
    }

    private void startInstance(JSONObject instance) {
        String name = instance.optString("name", "");
        runInBackground(() -> {
            JSONObject result = PanelClient.startInstance(tokenProvider.token(), name);
            return result.optBoolean("running", false);
        }, running -> {
            if (Boolean.TRUE.equals(running)) {
                Toast.makeText(context, "实例已启动", Toast.LENGTH_SHORT).show();
            } else {
                Toast.makeText(context, "实例启动超时，请稍后重试", Toast.LENGTH_SHORT).show();
            }
            render();
        });
    }

    private void confirmStop(JSONObject instance) {
        String name = instance.optString("name", "");
        new AlertDialog.Builder(context)
                .setTitle("停止实例")
                .setMessage("确定停止实例 " + name + "？该实例的 QQ 会下线，目录与配置会保留。")
                .setPositiveButton("停止", (dialog, which) -> {
                    runInBackground(() -> {
                        JSONObject result = PanelClient.stopInstance(tokenProvider.token(), name);
                        return result.optBoolean("stopped", false);
                    }, stopped -> {
                        if (Boolean.TRUE.equals(stopped)) {
                            Toast.makeText(context, "实例已停止", Toast.LENGTH_SHORT).show();
                        } else {
                            Toast.makeText(context, "实例未能完全停止，请稍后再试",
                                    Toast.LENGTH_SHORT).show();
                        }
                        render();
                    });
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void confirmRemove(JSONObject instance) {
        String name = instance.optString("name", "");
        new AlertDialog.Builder(context)
                .setTitle("删除实例")
                .setMessage("确定删除实例 " + name + "？目录会移到 /tmp/hulibot-removed/，可手动恢复。")
                .setPositiveButton("删除", (dialog, which) -> {
                    runInBackground(() -> {
                        PanelClient.removeInstance(tokenProvider.token(), name);
                        return Boolean.TRUE;
                    }, ok -> {
                        Toast.makeText(context, "实例已删除", Toast.LENGTH_SHORT).show();
                        render();
                    });
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void toggleAutoStart(JSONObject instance, boolean enabled) {
        String name = instance.optString("name", "");
        runInBackground(() -> {
            PanelClient.setInstanceAutoStart(tokenProvider.token(), name, enabled);
            return Boolean.TRUE;
        }, ok -> {
            Toast.makeText(context, enabled ? "已开启自动启动" : "已关闭自动启动",
                    Toast.LENGTH_SHORT).show();
        }, error -> {
            Toast.makeText(context, "设置失败：" + error, Toast.LENGTH_SHORT).show();
            render();
        });
    }

    private void togglePlugin(JSONObject plugin, boolean enabled) {
        String id = plugin.optString("id", "");
        if (id.isEmpty()) {
            return;
        }
        runInBackground(() -> {
            PanelClient.setPluginStatus(tokenProvider.token(), id, enabled);
            return Boolean.TRUE;
        }, ok -> {
            Toast.makeText(context, enabled ? "插件已启用" : "插件已停用",
                    Toast.LENGTH_SHORT).show();
        }, error -> {
            Toast.makeText(context, "操作失败：" + error, Toast.LENGTH_SHORT).show();
            render();
        });
    }

    private void showLog(String file) {
        runInBackground(() -> PanelClient.logContent(tokenProvider.token(), file),
                content -> {
                    String text = content == null || content.isEmpty() ? "（日志为空）" : content;
                    TextView view = Miui.text(context, text, 11, Miui.TEXT_PRIMARY, false);
                    view.setTypeface(android.graphics.Typeface.MONOSPACE);
                    view.setTextIsSelectable(true);
                    ScrollView logScroll = new ScrollView(context);
                    logScroll.addView(view);
                    new AlertDialog.Builder(context)
                            .setTitle(file)
                            .setView(logScroll)
                            .setPositiveButton("关闭", null)
                            .show();
                });
    }

    // ------------------------------------------------------------------
    // 通用辅助
    // ------------------------------------------------------------------

    private interface Background<T> {
        T run() throws Exception;
    }

    private interface Success<T> {
        void onSuccess(T value);
    }

    private interface Failure {
        void onFailure(String message);
    }

    private <T> void runInBackground(Background<T> work, Success<T> onSuccess) {
        runInBackground(work, onSuccess, error -> Toast.makeText(context,
                "操作失败：" + error, Toast.LENGTH_SHORT).show());
    }

    private <T> void runInBackground(Background<T> work, Success<T> onSuccess,
                                     Failure onFailure) {
        new Thread(() -> {
            T value;
            try {
                value = work.run();
            } catch (Exception e) {
                String message = e.getMessage() == null ? "未知错误" : e.getMessage();
                post(() -> onFailure.onFailure(message));
                return;
            }
            post(() -> onSuccess.onSuccess(value));
        }).start();
    }

    private void post(Runnable action) {
        if (released) {
            // Activity 已销毁：不再触碰视图树。
            return;
        }
        android.os.Handler handler = new android.os.Handler(
                android.os.Looper.getMainLooper());
        handler.post(() -> {
            if (released) {
                return;
            }
            action.run();
        });
    }

    private TextView value(JSONObject source, String key, String fallback) {
        String text = fallback;
        if (source != null) {
            String raw = source.optString(key, "");
            if (!raw.isEmpty()) {
                text = raw;
            }
        }
        return Miui.text(context, text, 14, Miui.TEXT_SECONDARY, false);
    }

    private LinearLayout loadingCard(String message) {
        LinearLayout card = Miui.card(context);
        card.addView(Miui.valueRow(context, "状态",
                Miui.text(context, message, 14, Miui.TEXT_SECONDARY, false)));
        return card;
    }

    private LinearLayout emptyCard(String message) {
        LinearLayout card = Miui.card(context);
        TextView view = Miui.text(context, message, 14, Miui.TEXT_SECONDARY, false);
        view.setGravity(Gravity.CENTER);
        view.setPadding(Miui.dp(context, 18), Miui.dp(context, 28),
                Miui.dp(context, 18), Miui.dp(context, 28));
        card.addView(view);
        return card;
    }

    private LinearLayout errorCard(String message) {
        return errorCard("读取失败：", message);
    }

    /**
     * 展示一条错误信息。
     *
     * @param message 完整文案，由调用方决定前缀，区分“读取失败”和“渲染失败”。
     */
    private LinearLayout errorCard(String title, String detail) {
        LinearLayout card = Miui.card(context);
        TextView view = Miui.text(context, title + (detail == null || detail.isEmpty() ? "" : detail),
                14, Miui.DANGER, false);
        view.setPadding(Miui.dp(context, 18), Miui.dp(context, 20),
                Miui.dp(context, 18), Miui.dp(context, 20));
        card.addView(view);
        return card;
    }

    /**
     * 简单的容器包装，避免直接依赖 FrameLayout 的参数细节。
     */
}
