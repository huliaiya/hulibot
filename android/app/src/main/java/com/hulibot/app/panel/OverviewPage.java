package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.SseClient;
import com.hulibot.app.ui.Miui;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 基础信息页。
 *
 * 展示版本、部署方式、登录账号、实时系统状态、内置工具与实例概览，
 * 并提供 hulibot 本体更新的入口。
 */
public final class OverviewPage implements PanelPage {

    /** 当前 hulibot 版本，渲染与更新判断都要用。 */
    private String currentVersion = "";

    @Override
    public String title() {
        return "总览";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        String token = host.token();
        JSONObject data = new JSONObject();
        data.put("version", PanelClient.version(token));
        data.put("deployMode", PanelClient.deployMode(token));
        data.put("qqVersion", PanelClient.qqVersion(token));
        data.put("tools", PanelClient.tools(token));
        data.put("instances", PanelClient.instances(token));
        data.put("login", PanelClient.qqLoginInfo(token));
        // 更新信息依赖外网镜像，失败时不影响本页其余内容。
        putQuietly(data, "latestTag", () -> PanelClient.latestTag(token));
        putQuietly(data, "mirror", () -> PanelClient.mirrorList(token));
        return data;
    }

    private interface Loader {
        Object load() throws Exception;
    }

    private static void putQuietly(JSONObject target, String key, Loader loader) {
        try {
            target.put(key, loader.load());
        } catch (Exception e) {
            // 留空即可，渲染时按「未知」处理。
        }
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();

        JSONObject version = data.optJSONObject("version");
        currentVersion = version == null ? "" : version.optString("version", "");

        body.addView(PanelUi.sectionTitle(context, "版本信息"));
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.valueRow(context, "hulibot 版本",
                currentVersion.isEmpty() ? "未知" : currentVersion));
        card.addView(PanelUi.divider(context));
        String qq = data.optString("qqVersion", "");
        card.addView(PanelUi.valueRow(context, "QQ 版本", qq.isEmpty() ? "未知" : qq));
        card.addView(PanelUi.divider(context));
        JSONObject deploy = data.optJSONObject("deployMode");
        card.addView(PanelUi.valueRow(context, "部署方式",
                deploy == null ? "未知" : deploy.optString("mode", "未知")));
        JSONObject latest = data.optJSONObject("latestTag");
        if (latest != null) {
            card.addView(PanelUi.divider(context));
            card.addView(PanelUi.valueRow(context, "最新版本",
                    latest.optString("tagName", latest.optString("tag", "未知"))));
        }
        body.addView(card);

        body.addView(PanelUi.sectionTitle(context, "系统状态"));
        body.addView(buildStatusCard(host));

        renderLogin(host, body, data.optJSONObject("login"));
        renderTools(host, body, data.optJSONObject("tools"));
        renderInstances(host, body, data.optJSONObject("instances"));
        renderUpdate(host, body);
    }

    /**
     * 实时系统状态。走 SSE，后端有变化才推事件。
     */
    private LinearLayout buildStatusCard(PanelHost host) {
        Context context = host.context();
        LinearLayout card = PanelUi.card(context);

        TextView cpuModel = Miui.text(context, "等待数据…", 14, Miui.TEXT_SECONDARY, false);
        TextView cpuUsage = Miui.text(context, "—", 14, Miui.TEXT_SECONDARY, false);
        TextView memory = Miui.text(context, "—", 14, Miui.TEXT_SECONDARY, false);
        TextView arch = Miui.text(context, "—", 14, Miui.TEXT_SECONDARY, false);

        card.addView(Miui.valueRow(context, "处理器", cpuModel));
        card.addView(PanelUi.divider(context));
        card.addView(Miui.valueRow(context, "CPU 占用", cpuUsage));
        card.addView(PanelUi.divider(context));
        card.addView(Miui.valueRow(context, "内存", memory));
        card.addView(PanelUi.divider(context));
        card.addView(Miui.valueRow(context, "架构", arch));

        host.subscribe("/base/GetSysStatusRealTime", new SseClient.Listener() {
            @Override
            public void onData(String data) {
                JSONObject status;
                try {
                    status = new JSONObject(data);
                } catch (Exception e) {
                    return;
                }
                JSONObject cpu = status.optJSONObject("cpu");
                JSONObject memoryData = status.optJSONObject("memory");
                String model = cpu == null ? "" : cpu.optString("model", "");
                String cores = cpu == null ? "" : String.valueOf(cpu.optInt("core", 0));
                JSONObject cpuUsageData = cpu == null ? null : cpu.optJSONObject("usage");
                String cpuSystem = cpuUsageData == null ? "" : cpuUsageData.optString("system", "");
                String cpuQq = cpuUsageData == null ? "" : cpuUsageData.optString("qq", "");
                String memoryTotal = memoryData == null ? "" : memoryData.optString("total", "");
                JSONObject memoryUsage = memoryData == null ? null : memoryData.optJSONObject("usage");
                String memorySystem = memoryUsage == null ? "" : memoryUsage.optString("system", "");
                String memoryQq = memoryUsage == null ? "" : memoryUsage.optString("qq", "");

                host.post(() -> {
                    cpuModel.setText(model.isEmpty() ? "未知" : model + (cores.isEmpty() ? "" : " × " + cores));
                    cpuUsage.setText(join("系统 " + cpuSystem, "QQ " + cpuQq));
                    memory.setText(join(memoryTotal, "系统 " + memorySystem, "QQ " + memoryQq));
                    arch.setText(status.optString("arch", "未知"));
                });
            }

            @Override
            public void onClosed(String reason) {
                if (reason != null) {
                    host.post(() -> cpuModel.setText("状态流已断开：" + reason));
                }
            }
        });
        return card;
    }

    private static String join(String... parts) {
        StringBuilder builder = new StringBuilder();
        for (String part : parts) {
            if (part == null) {
                continue;
            }
            String trimmed = part.trim();
            if (trimmed.isEmpty() || "—".equals(trimmed)) {
                continue;
            }
            if (builder.length() > 0) {
                builder.append(" · ");
            }
            builder.append(trimmed);
        }
        return builder.length() == 0 ? "—" : builder.toString();
    }

    private void renderLogin(PanelHost host, LinearLayout body, JSONObject login) {
        if (login == null) {
            return;
        }
        String uin = login.optString("uin", "");
        String nick = login.optString("nick", "");
        if (uin.isEmpty() && nick.isEmpty()) {
            return;
        }
        Context context = host.context();
        boolean online = login.optBoolean("online", false);
        body.addView(PanelUi.sectionTitle(context, "登录账号"));
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.valueRow(context, "QQ 号", uin.isEmpty() ? "未知" : uin));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.valueRow(context, "昵称", nick.isEmpty() ? "未知" : nick));
        card.addView(PanelUi.divider(context));
        card.addView(Miui.valueRow(context, "在线状态",
                PanelUi.badge(context, online ? "在线" : "离线",
                        online ? Miui.SUCCESS : Miui.TEXT_SECONDARY,
                        online ? Miui.SUCCESS_LIGHT : Miui.ACCENT_LIGHT)));
        body.addView(card);
    }

    private void renderTools(PanelHost host, LinearLayout body, JSONObject tools) {
        Context context = host.context();
        body.addView(PanelUi.sectionTitle(context, "内置工具"));
        LinearLayout card = PanelUi.card(context);
        JSONArray list = tools == null ? null : tools.optJSONArray("tools");
        if (list == null || list.length() == 0) {
            card.addView(PanelUi.valueRow(context, "内置工具", "暂无"));
            body.addView(card);
            return;
        }
        for (int i = 0; i < list.length(); i++) {
            JSONObject tool = list.optJSONObject(i);
            if (tool == null) {
                continue;
            }
            String name = tool.optString("name", tool.optString("id", "未知工具"));
            boolean running = tool.optBoolean("running", false);
            boolean installed = tool.optBoolean("installed", false);
            card.addView(Miui.valueRow(context, name,
                    PanelUi.badge(context, running ? "运行中" : (installed ? "已安装" : "未安装"),
                            running ? Miui.SUCCESS : Miui.TEXT_SECONDARY,
                            running ? Miui.SUCCESS_LIGHT : Miui.ACCENT_LIGHT)));
            if ("astrbot".equals(tool.optString("id", "")) && installed) {
                card.addView(PanelUi.divider(context));
                card.addView(PanelUi.tapRow(context, "打开 AstrBot 面板",
                        "在内置浏览器中打开大模型控制台", v -> host.openAstrBot()));
            }
            if (i < list.length() - 1) {
                card.addView(PanelUi.divider(context));
            }
        }
        body.addView(card);
    }

    private void renderInstances(PanelHost host, LinearLayout body, JSONObject instances) {
        Context context = host.context();
        body.addView(PanelUi.sectionTitle(context, "实例"));
        LinearLayout card = PanelUi.card(context);
        JSONArray list = instances == null ? null : instances.optJSONArray("instances");
        if (list == null || list.length() == 0) {
            card.addView(PanelUi.valueRow(context, "实例数量", "0"));
        } else {
            for (int i = 0; i < list.length(); i++) {
                JSONObject instance = list.optJSONObject(i);
                if (instance == null) {
                    continue;
                }
                String label = instance.optString("name", "未命名");
                if (instance.optBoolean("current", false)) {
                    label = label + "（当前）";
                }
                boolean running = instance.optBoolean("running", false);
                card.addView(Miui.valueRow(context, label,
                        PanelUi.badge(context, running ? "运行中" : "已停止",
                                running ? Miui.SUCCESS : Miui.TEXT_SECONDARY,
                                running ? Miui.SUCCESS_LIGHT : Miui.ACCENT_LIGHT)));
                if (i < list.length() - 1) {
                    card.addView(PanelUi.divider(context));
                }
            }
        }
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "管理实例",
                "创建、启动、停止与自动启动", v -> host.navigate("实例")));
        body.addView(card);
    }

    private void renderUpdate(PanelHost host, LinearLayout body) {
        Context context = host.context();
        body.addView(PanelUi.sectionTitle(context, "更新"));
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.actionRow(context, "检查更新",
                "查看发布列表并更新 hulibot 本体", v -> showUpdateDialog(host)));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "更新授权",
                "配置 GitHub 授权码，用于访问私有仓库", v -> showAuthDialog(host)));
        body.addView(card);
    }

    private void showUpdateDialog(PanelHost host) {
        host.runInBackground(() -> {
            JSONObject result = new JSONObject();
            result.put("releases", PanelClient.releases(host.token(), 1, 20, "release", "", ""));
            result.put("mirror", PanelClient.mirrorList(host.token()));
            return result;
        }, result -> {
            Context context = host.context();
            JSONArray releases = result.optJSONObject("releases") == null
                    ? new JSONArray()
                    : result.optJSONObject("releases").optJSONArray("releases");
            if (releases == null) {
                releases = new JSONArray();
            }
            LinearLayout list = new LinearLayout(context);
            list.setOrientation(LinearLayout.VERTICAL);
            int pad = Miui.dp(context, 20);
            list.setPadding(pad, Miui.dp(context, 8), pad, 0);
            if (releases.length() == 0) {
                list.addView(PanelUi.noteRow(context, "没有取到发布列表，可能是网络或镜像不可用。"));
            }
            for (int i = 0; i < releases.length(); i++) {
                JSONObject release = releases.optJSONObject(i);
                if (release == null) {
                    continue;
                }
                String tag = release.optString("tagName", release.optString("tag", ""));
                String name = release.optString("name", tag);
                String subtitle = tag.equals(currentVersion) ? "当前版本" : "点击更新到此版本";
                list.addView(PanelUi.tapRow(context, name.isEmpty() ? tag : name, subtitle,
                        v -> confirmUpdate(host, tag)));
            }
            new AlertDialog.Builder(context)
                    .setTitle("选择版本")
                    .setView(list)
                    .setNegativeButton("取消", null)
                    .show();
        });
    }

    private void confirmUpdate(PanelHost host, String tag) {
        new AlertDialog.Builder(host.context())
                .setTitle("更新到 " + tag)
                .setMessage("更新会重启 hulibot 服务，面板会短暂失去连接。确定继续？")
                .setPositiveButton("更新", (dialog, which) -> host.runInBackground(() -> {
                    PanelClient.updateHulibot(host.token(), tag, false, "");
                    return Boolean.TRUE;
                }, ok -> {
                    host.toast("更新已提交，服务重启后生效");
                    host.reload();
                }, error -> host.showError("更新失败：" + error)))
                .setNegativeButton("取消", null)
                .show();
    }

    private void showAuthDialog(PanelHost host) {
        host.runInBackground(() -> PanelClient.updateAuth(host.token()), auth -> {
            Context context = host.context();
            LinearLayout form = PanelUi.form(context);
            form.addView(PanelUi.noteRow(context,
                    "当前状态：" + (auth.optBoolean("authorized", false) ? "已授权" : "未授权")
                            + "\n仓库：" + auth.optString("repo", "")));
            android.widget.EditText input = PanelUi.input(context, "GitHub 授权码");
            form.addView(input, PanelUi.topMargin(context, 10));

            new AlertDialog.Builder(context)
                    .setTitle("更新授权")
                    .setView(form)
                    .setPositiveButton("保存", (dialog, which) -> {
                        String value = input.getText().toString().trim();
                        if (value.isEmpty()) {
                            host.toast("请填写授权码");
                            return;
                        }
                        host.runInBackground(() -> {
                            PanelClient.setUpdateAuth(host.token(), value);
                            return Boolean.TRUE;
                        }, ok -> host.toast("授权已保存"),
                                error -> host.showError("授权失败：" + error));
                    })
                    .setNeutralButton("清除", (dialog, which) -> host.runInBackground(() -> {
                        PanelClient.clearUpdateAuth(host.token());
                        return Boolean.TRUE;
                    }, ok -> host.toast("授权已清除"),
                            error -> host.showError("清除失败：" + error)))
                    .setNegativeButton("取消", null)
                    .show();
        });
    }
}
