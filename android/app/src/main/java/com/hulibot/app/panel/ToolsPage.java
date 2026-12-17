package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.ui.Miui;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 内置工具页。
 *
 * 管理 AstrBot、TRSS-Yunzai 等随 hulibot 分发的工具：
 * 安装走后台任务并轮询日志，启停直接调用后端。
 */
public final class ToolsPage implements PanelPage {

    /** 安装任务轮询间隔。 */
    private static final long POLL_INTERVAL_MS = 1500L;

    @Override
    public String title() {
        return "工具";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        return PanelClient.tools(host.token());
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();
        JSONArray list = data.optJSONArray("tools");
        if (list == null || list.length() == 0) {
            body.addView(PanelUi.emptyCard(context, "没有可用的内置工具"));
            return;
        }
        for (int i = 0; i < list.length(); i++) {
            JSONObject tool = list.optJSONObject(i);
            if (tool != null) {
                body.addView(buildCard(host, tool));
            }
        }
    }

    private LinearLayout buildCard(PanelHost host, JSONObject tool) {
        Context context = host.context();
        String id = tool.optString("id", "");
        String name = tool.optString("name", id);
        boolean installed = tool.optBoolean("installed", false);
        boolean running = tool.optBoolean("running", false);

        LinearLayout card = PanelUi.card(context);
        LinearLayout header = new LinearLayout(context);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setPadding(Miui.dp(context, 18), Miui.dp(context, 16),
                Miui.dp(context, 18), Miui.dp(context, 6));
        LinearLayout titleColumn = new LinearLayout(context);
        titleColumn.setOrientation(LinearLayout.VERTICAL);
        titleColumn.addView(Miui.text(context, name, 17, Miui.TEXT_PRIMARY, true));
        String subtitle = tool.optString("description", "");
        if (!subtitle.isEmpty()) {
            TextView sub = Miui.text(context, subtitle, 12, Miui.TEXT_SECONDARY, false);
            sub.setPadding(0, Miui.dp(context, 3), 0, 0);
            titleColumn.addView(sub);
        }
        header.addView(titleColumn, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        header.addView(PanelUi.badge(context,
                running ? "运行中" : (installed ? "已安装" : "未安装"),
                running ? Miui.SUCCESS : Miui.TEXT_SECONDARY,
                running ? Miui.SUCCESS_LIGHT : Miui.ACCENT_LIGHT));
        card.addView(header);
        card.addView(PanelUi.divider(context));

        String version = tool.optString("version", "");
        if (!version.isEmpty()) {
            card.addView(PanelUi.valueRow(context, "状态", version));
            card.addView(PanelUi.divider(context));
        }
        card.addView(PanelUi.valueRow(context, "端口",
                String.valueOf(tool.optInt("port", 0))));

        card.addView(PanelUi.divider(context));
        if (!installed) {
            card.addView(PanelUi.tapRow(context, "安装 " + name,
                    "安装过程较久，可在后台进行", v -> install(host, id, name)));
        } else {
            card.addView(PanelUi.tapRow(context, running ? "停止" : "启动",
                    running ? "关闭该工具的进程" : "启动该工具",
                    v -> toggle(host, id, name, running)));
            if ("astrbot".equals(id)) {
                card.addView(PanelUi.divider(context));
                card.addView(PanelUi.actionRow(context, "打开 AstrBot 面板",
                        "在内置浏览器中打开并自动登录", v -> host.openAstrBot()));
                card.addView(PanelUi.divider(context));
                card.addView(PanelUi.actionRow(context, "查看账号密码",
                        "AstrBot 初始化时生成的登录凭据", v -> showCredentials(host)));
            }
            if ("gsuid-core".equals(id)) {
                card.addView(PanelUi.divider(context));
                card.addView(PanelUi.tapRow(context, "查看注册码",
                        "首次登录早柚核心 Web 控制台注册时使用",
                        v -> showGsCoreRegisterCode(host)));
            }
            card.addView(PanelUi.divider(context));
            card.addView(PanelUi.tapRow(context, "卸载 " + name,
                    "停止并删除该框架的程序与数据，释放存储空间",
                    v -> confirmUninstall(host, id, name)));
        }
        return card;
    }

    private void confirmUninstall(PanelHost host, String id, String name) {
        Context context = host.context();
        new AlertDialog.Builder(context)
                .setTitle("卸载 " + name)
                .setMessage("确定卸载 " + name + "？\n\n将停止运行中的进程并删除该框架的程序与数据，"
                        + "此操作无法恢复。")
                .setPositiveButton("卸载", (d, w) -> uninstall(host, id, name))
                .setNegativeButton("取消", null)
                .show();
    }

    private void uninstall(PanelHost host, String id, String name) {
        host.runInBackground(() -> PanelClient.uninstallTool(host.token(), id), result -> {
            String message = result == null ? name + " 已卸载" : result.optString("message", name + " 已卸载");
            host.toast(message);
            host.reload();
        }, error -> {
            host.showError("卸载失败：" + error);
            host.reload();
        });
    }

    private void install(PanelHost host, String id, String name) {
        host.runInBackground(() -> PanelClient.installTool(host.token(), id), result -> {
            String jobId = result == null ? "" : result.optString("jobId", "");
            if (jobId.isEmpty()) {
                host.showError("安装任务创建失败");
                return;
            }
            host.toast(name + " 安装已开始");
            showJobProgress(host, jobId, name);
        }, error -> host.showError("安装失败：" + error));
    }

    private void toggle(PanelHost host, String id, String name, boolean running) {
        host.runInBackground(() -> {
            if (running) {
                PanelClient.stopTool(host.token(), id);
            } else {
                PanelClient.startTool(host.token(), id);
            }
            return Boolean.TRUE;
        }, ok -> {
            host.toast(running ? name + " 已停止" : name + " 已启动");
            host.reload();
        }, error -> {
            host.showError((running ? "停止失败：" : "启动失败：") + error);
            host.reload();
        });
    }

    /**
     * 轮询安装任务直到结束，实时把日志追加到对话框。
     */
    private void showJobProgress(PanelHost host, String jobId, String name) {
        Context context = host.context();
        TextView output = PanelUi.mono(context, "", 11);
        output.setPadding(Miui.dp(context, 14), Miui.dp(context, 12),
                Miui.dp(context, 14), Miui.dp(context, 12));
        ScrollView scroll = new ScrollView(context);
        scroll.addView(output, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        AlertDialog dialog = new AlertDialog.Builder(context)
                .setTitle("正在安装 " + name)
                .setView(scroll)
                .setNeutralButton("取消安装", null)
                .setNegativeButton("后台运行", null)
                .create();
        dialog.show();

        final boolean[] cancelling = {false};
        dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v -> {
            if (cancelling[0]) {
                return;
            }
            cancelling[0] = true;
            v.setEnabled(false);
            host.runInBackground(() -> PanelClient.cancelToolJob(host.token(), jobId),
                    result -> host.toast(result != null && result.optBoolean("cancelled", true)
                            ? "已请求取消安装" : "安装任务已结束"),
                    error -> {
                        cancelling[0] = false;
                        v.setEnabled(true);
                        host.showError("取消失败：" + error);
                    });
        });

        final StringBuilder buffer = new StringBuilder();
        pollJob(host, jobId, dialog, output, scroll, buffer);
    }

    private void pollJob(PanelHost host, String jobId, AlertDialog dialog, TextView output,
                         ScrollView scroll, StringBuilder buffer) {
        host.runInBackground(() -> {
            Thread.sleep(POLL_INTERVAL_MS);
            return PanelClient.toolJob(host.token(), jobId);
        }, job -> {
            if (job == null) {
                host.toast("安装任务已结束");
                host.reload();
                return;
            }
            String log = job.optString("log", "");
            if (!log.isEmpty()) {
                buffer.setLength(0);
                buffer.append(log);
                output.setText(log);
                scroll.post(() -> scroll.fullScroll(ScrollView.FOCUS_DOWN));
            }
            String status = job.optString("status", "running");
            if ("running".equals(status)) {
                pollJob(host, jobId, dialog, output, scroll, buffer);
                return;
            }
            String error = job.optString("error", "");
            if ("failed".equals(status)) {
                if ("已取消".equals(error)) {
                    host.toast(name(host, job) + " 安装已取消");
                } else {
                    host.showError(name(host, job) + " 安装失败：" + error);
                }
            } else {
                host.toast("安装完成");
            }
            host.reload();
        }, error -> {
            host.showError("读取安装进度失败：" + error);
            host.reload();
        });
    }

    private static String name(PanelHost host, JSONObject job) {
        return job == null ? "工具" : job.optString("tool", "工具");
    }

    private void showCredentials(PanelHost host) {
        host.runInBackground(() -> PanelClient.astrbotCredentials(host.token()), result -> {
            Context context = host.context();
            LinearLayout card = PanelUi.card(context);
            card.addView(PanelUi.valueRow(context, "用户名",
                    result == null ? "未知" : result.optString("username", "未知")));
            card.addView(PanelUi.divider(context));
            card.addView(PanelUi.valueRow(context, "密码",
                    result == null ? "未知" : result.optString("password", "未知")));
            new AlertDialog.Builder(context)
                    .setTitle("AstrBot 账号")
                    .setView(card)
                    .setPositiveButton("关闭", null)
                    .show();
        }, error -> host.showError("读取失败：" + error));
    }

    private void showGsCoreRegisterCode(PanelHost host) {
        host.runInBackground(() -> PanelClient.gsCoreRegisterCode(host.token()), result -> {
            Context context = host.context();
            String code = result == null ? "" : result.optString("code", "");
            String path = result == null ? "" : result.optString("path", "");
            LinearLayout card = PanelUi.card(context);
            card.addView(PanelUi.valueRow(context, "注册码",
                    code.isEmpty() ? "尚未生成" : code));
            card.addView(PanelUi.divider(context));
            card.addView(PanelUi.noteRow(context,
                    code.isEmpty()
                            ? "请先启动一次早柚核心，首次启动会自动生成配置文件与注册码。"
                            : "首次打开早柚核心 Web 控制台注册时使用。\n配置文件：" + path));
            new AlertDialog.Builder(context)
                    .setTitle("早柚核心注册码")
                    .setView(card)
                    .setPositiveButton("关闭", null)
                    .show();
        }, error -> host.showError("读取注册码失败：" + error));
    }
}
