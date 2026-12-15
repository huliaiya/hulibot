package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.net.Uri;
import android.text.InputType;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.ui.Miui;
import com.hulibot.app.ui.MiuiSwitch;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * 机器人实例页。
 *
 * 每个实例是独立的运行环境目录，可以单独启动、停止、删除和设置自动启动。
 */
public final class InstancesPage implements PanelPage {

    @Override
    public String title() {
        return "实例";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        return PanelClient.instances(host.token());
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        JSONArray list = data.optJSONArray("instances");
        if (list == null || list.length() == 0) {
            body.addView(PanelUi.emptyCard(host.context(), "还没有实例，点击下方按钮新建一个"));
        } else {
            for (int i = 0; i < list.length(); i++) {
                JSONObject instance = list.optJSONObject(i);
                if (instance != null) {
                    body.addView(buildCard(host, instance));
                }
            }
        }
        LinearLayout actions = PanelUi.card(host.context());
        actions.addView(PanelUi.tapRow(host.context(), "新建实例",
                "创建独立的运行环境目录", v -> showCreateDialog(host)));
        body.addView(actions);
    }

    private LinearLayout buildCard(PanelHost host, JSONObject instance) {
        Context context = host.context();
        String name = instance.optString("name", "未命名");
        boolean current = instance.optBoolean("current", false);
        boolean running = instance.optBoolean("running", false);
        boolean loggedIn = instance.optBoolean("isLogin", false);
        String nickname = instance.optString("nickname", "");
        String uin = instance.optString("loginUin", "");

        LinearLayout card = PanelUi.card(context);

        LinearLayout titleRow = new LinearLayout(context);
        titleRow.setOrientation(LinearLayout.HORIZONTAL);
        titleRow.setGravity(Gravity.CENTER_VERTICAL);
        titleRow.setPadding(Miui.dp(context, 18), Miui.dp(context, 16),
                Miui.dp(context, 18), Miui.dp(context, 6));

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
        titleRow.addView(PanelUi.badge(context, running ? "运行中" : "已停止",
                running ? Miui.SUCCESS : Miui.TEXT_SECONDARY,
                running ? Miui.SUCCESS_LIGHT : Miui.ACCENT_LIGHT));
        card.addView(titleRow);
        card.addView(PanelUi.divider(context));

        card.addView(PanelUi.switchRow(context, "随面板自动启动",
                instance.optBoolean("autoStart", true), !current, (view, checked) -> {
                    host.runInBackground(() -> {
                        PanelClient.setInstanceAutoStart(host.token(), name, checked);
                        return Boolean.TRUE;
                    }, ok -> host.toast(checked ? "已开启自动启动" : "已关闭自动启动"),
                            error -> {
                                host.showError("设置失败：" + error);
                                host.reload();
                            });
                }));
        card.addView(PanelUi.divider(context));

        LinearLayout buttons = new LinearLayout(context);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        buttons.setGravity(Gravity.CENTER_VERTICAL);
        buttons.setPadding(Miui.dp(context, 18), Miui.dp(context, 14),
                Miui.dp(context, 18), Miui.dp(context, 16));
        List<TextView> actions = new ArrayList<>();
        // 每个实例都提供登录入口：打开内置浏览器里的 hulibot 登录页（扫码/快速登录/密码登录）。
        actions.add(PanelUi.pillButton(context, "登录", !loggedIn,
                v -> login(host, instance)));
        if (running) {
            actions.add(PanelUi.pillButton(context, "停止", false,
                    v -> confirmStop(host, name)));
            if (!current) {
                actions.add(PanelUi.pillButton(context, "删除", false,
                        v -> confirmRemove(host, name)));
            }
        } else {
            actions.add(PanelUi.pillButton(context, "启动", true,
                    v -> start(host, name)));
            actions.add(PanelUi.pillButton(context, "删除", false,
                    v -> confirmRemove(host, name)));
        }
        for (int i = 0; i < actions.size(); i++) {
            buttons.addView(actions.get(i),
                    weight(context, i == 0, i == actions.size() - 1));
        }
        card.addView(buttons);
        return card;
    }

    private void login(PanelHost host, JSONObject instance) {
        if (!instance.optBoolean("running", false)) {
            host.toast("实例未运行，请先启动实例后再登录");
            return;
        }
        String name = instance.optString("name", "");
        boolean current = instance.optBoolean("current", false);
        if (current) {
            host.openWebPanel("/webui/qq_login");
        } else {
            host.openWebPanel("/webui/qq_login?instance=" + Uri.encode(name));
        }
    }

    private static LinearLayout.LayoutParams weight(Context context, boolean first, boolean last) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        params.leftMargin = first ? 0 : Miui.dp(context, 5);
        params.rightMargin = last ? 0 : Miui.dp(context, 5);
        return params;
    }

    private void showCreateDialog(PanelHost host) {
        Context context = host.context();
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);

        EditText nameInput = Miui.input(context, "实例名（小写字母、数字或短横线）");
        form.addView(nameInput);
        EditText accountInput = Miui.input(context, "自动登录的 QQ 号（可留空）");
        accountInput.setInputType(InputType.TYPE_CLASS_TEXT);
        form.addView(accountInput, PanelUi.topMargin(context, 10));

        new AlertDialog.Builder(context)
                .setTitle("新建实例")
                .setView(form)
                .setPositiveButton("创建", (dialog, which) -> {
                    String name = nameInput.getText().toString().trim();
                    if (name.isEmpty()) {
                        host.toast("请填写实例名");
                        return;
                    }
                    String account = accountInput.getText().toString().trim();
                    host.runInBackground(() -> {
                        PanelClient.createInstance(host.token(), name, account);
                        return Boolean.TRUE;
                    }, ok -> {
                        host.toast("实例已创建");
                        host.reload();
                    }, error -> host.showError("创建失败：" + error));
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void start(PanelHost host, String name) {
        host.runInBackground(() -> {
            JSONObject result = PanelClient.startInstance(host.token(), name);
            return result.optBoolean("running", false);
        }, running -> {
            host.toast(Boolean.TRUE.equals(running) ? "实例已启动" : "实例启动超时，请稍后重试");
            host.reload();
        }, error -> {
            host.showError("启动失败：" + error);
            host.reload();
        });
    }

    private void confirmStop(PanelHost host, String name) {
        new AlertDialog.Builder(host.context())
                .setTitle("停止实例")
                .setMessage("确定停止实例 " + name + "？该实例的 QQ 会下线，目录与配置会保留。")
                .setPositiveButton("停止", (dialog, which) -> host.runInBackground(() -> {
                    JSONObject result = PanelClient.stopInstance(host.token(), name);
                    return result.optBoolean("stopped", false);
                }, stopped -> {
                    host.toast(Boolean.TRUE.equals(stopped) ? "实例已停止" : "实例未能完全停止，请稍后再试");
                    host.reload();
                }, error -> {
                    host.showError("停止失败：" + error);
                    host.reload();
                }))
                .setNegativeButton("取消", null)
                .show();
    }

    private void confirmRemove(PanelHost host, String name) {
        new AlertDialog.Builder(host.context())
                .setTitle("删除实例")
                .setMessage("确定删除实例 " + name + "？目录会移到 /tmp/hulibot-removed/，可手动恢复。")
                .setPositiveButton("删除", (dialog, which) -> host.runInBackground(() -> {
                    PanelClient.removeInstance(host.token(), name);
                    return Boolean.TRUE;
                }, ok -> {
                    host.toast("实例已删除");
                    host.reload();
                }, error -> host.showError("删除失败：" + error)))
                .setNegativeButton("取消", null)
                .show();
    }
}
