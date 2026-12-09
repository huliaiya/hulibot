package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.text.InputType;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.ui.Miui;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 更多功能页。
 *
 * 聚合内置插件 hulibot-plugin-builtin 的运行时接口：空间互动、签到、点赞、
 * 盲盒与大会员任务。这些接口由插件自己实现，全部是 GET 触发一次执行。
 */
public final class MorePage implements PanelPage {

    private static final String PLUGIN_ID = "hulibot-plugin-builtin";

    private static final class Action {
        final String title;
        final String subtitle;
        final String path;

        Action(String title, String subtitle, String path) {
            this.title = title;
            this.subtitle = subtitle;
            this.path = path;
        }
    }

    private static final Action[] ACTIONS = {
            new Action("执行一轮空间互动", "按当前配置给好友说说点赞与评论", "/qzone/run"),
            new Action("发布一条说说", "使用已配置的文案发布", "/qzone/post/run"),
            new Action("查询 QQ 等级", "读取当前账号的等级信息", "/qqsign/level"),
            new Action("今日点赞", "查看今天已点赞的数量", "/like/today"),
            new Action("每日点赞", "执行一轮每日点赞任务", "/like/daily/run"),
            new Action("签到", "执行一次签到", "/qqsign/run"),
            new Action("领取签到卡", "领取当前可用的签到卡", "/qqsign/claim"),
            new Action("大会员积分签到", "执行大会员积分签到", "/qqsign/vip-score-sign"),
            new Action("领取权益", "领取 10 份签到权益", "/qqsign/claim-benefit?count=10"),
            new Action("查看签到卡", "列出已持有的签到卡", "/qqsign/cards"),
            new Action("抽盲盒", "执行一次盲盒抽取", "/blindbox/draw"),
            new Action("发布盲盒", "把抽到的盲盒发布出去", "/blindbox/publish"),
            new Action("大会员任务", "列出当前可用的大会员任务", "/bigvip/tasks"),
            new Action("执行大会员任务", "执行一轮大会员任务", "/bigvip/run"),
    };

    @Override
    public String title() {
        return "更多";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        String token = host.token();
        JSONObject data = new JSONObject();
        data.put("config", PanelClient.pluginExtConfig(token, PLUGIN_ID));
        try {
            data.put("images", PanelClient.pluginRuntimeGet(token, PLUGIN_ID, "/qzone/images"));
        } catch (Exception e) {
            // 运行时接口依赖 QQ 在线，取不到时其余功能仍可展示。
        }
        try {
            data.put("emoji", PanelClient.pluginRuntimeGet(token, PLUGIN_ID, "/emoji/list"));
        } catch (Exception e) {
            // 同上。
        }
        return data;
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();
        JSONObject source = data.optJSONObject("config");
        final JSONObject config = source == null ? new JSONObject() : source;

        body.addView(PanelUi.sectionTitle(context, "说说互动"));
        LinearLayout qzone = PanelUi.card(context);
        qzone.addView(PanelUi.switchRow(context, "启用说说点赞",
                config.optBoolean("qzoneLikeEnabled", false), true, (view, checked) -> {
                    PanelUi.put(config, "qzoneLikeEnabled", checked);
                    save(host, config);
                }));
        qzone.addView(PanelUi.divider(context));
        qzone.addView(PanelUi.actionRow(context, "点赞间隔（分钟）",
                String.valueOf(config.optLong("qzoneLikeIntervalMin", 0)),
                v -> showNumberDialog(host, config, "qzoneLikeIntervalMin", "点赞间隔（分钟）")));
        qzone.addView(PanelUi.divider(context));
        qzone.addView(PanelUi.switchRow(context, "启用说说评论",
                config.optBoolean("qzoneCommentEnabled", false), true, (view, checked) -> {
                    PanelUi.put(config, "qzoneCommentEnabled", checked);
                    save(host, config);
                }));
        qzone.addView(PanelUi.divider(context));
        qzone.addView(PanelUi.actionRow(context, "评论文案",
                config.optString("qzoneCommentText", "").isEmpty()
                        ? "未设置" : config.optString("qzoneCommentText", ""),
                v -> showTextDialog(host, config, "qzoneCommentText", "评论文案")));
        body.addView(qzone);

        body.addView(PanelUi.sectionTitle(context, "回赞"));
        LinearLayout back = PanelUi.card(context);
        back.addView(PanelUi.actionRow(context, "回赞", "给点赞过你的人回赞",
                v -> showBackLikeDialog(host)));
        body.addView(back);

        body.addView(PanelUi.sectionTitle(context, "任务"));
        LinearLayout tasks = PanelUi.card(context);
        for (int i = 0; i < ACTIONS.length; i++) {
            Action action = ACTIONS[i];
            tasks.addView(PanelUi.tapRow(context, action.title, action.subtitle,
                    v -> run(host, action.title, action.path)));
            if (i < ACTIONS.length - 1) {
                tasks.addView(PanelUi.divider(context));
            }
        }
        body.addView(tasks);

        body.addView(PanelUi.sectionTitle(context, "素材"));
        LinearLayout assets = PanelUi.card(context);
        assets.addView(PanelUi.actionRow(context, "空间图片",
                describeList(data.optJSONObject("images")), v -> showList(host, "空间图片",
                        data.optJSONObject("images"))));
        assets.addView(PanelUi.divider(context));
        assets.addView(PanelUi.actionRow(context, "表情列表",
                describeList(data.optJSONObject("emoji")), v -> showList(host, "表情列表",
                        data.optJSONObject("emoji"))));
        body.addView(assets);
    }

    private static String describeList(JSONObject response) {
        if (response == null) {
            return "未取到数据";
        }
        Object value = response.opt("data");
        if (value instanceof JSONArray) {
            return ((JSONArray) value).length() + " 项";
        }
        return "点击查看";
    }

    private void showList(PanelHost host, String title, JSONObject response) {
        StringBuilder builder = new StringBuilder();
        if (response != null) {
            Object value = response.opt("data");
            if (value instanceof JSONArray) {
                JSONArray array = (JSONArray) value;
                for (int i = 0; i < array.length(); i++) {
                    builder.append(PanelUi.describe(array.opt(i))).append('\n');
                }
            } else if (value != null) {
                builder.append(PanelUi.describe(value));
            }
        }
        showResult(host, title, builder.length() == 0 ? "（没有数据）" : builder.toString());
    }

    private void run(PanelHost host, String title, String path) {
        host.runInBackground(() -> PanelClient.pluginRuntimeGet(host.token(), PLUGIN_ID, path),
                result -> {
                    Object value = result == null ? null : result.opt("data");
                    showResult(host, title,
                            value == null ? "（已执行，无返回内容）" : PanelUi.describe(value));
                }, error -> host.showError(title + " 失败：" + error));
    }

    private void showResult(PanelHost host, String title, String content) {
        Context context = host.context();
        TextView view = PanelUi.mono(context, content, 12);
        view.setPadding(Miui.dp(context, 14), Miui.dp(context, 12),
                Miui.dp(context, 14), Miui.dp(context, 12));
        ScrollView scroll = new ScrollView(context);
        scroll.addView(view);
        new AlertDialog.Builder(context)
                .setTitle(title)
                .setView(scroll)
                .setPositiveButton("关闭", null)
                .show();
    }

    private void showBackLikeDialog(PanelHost host) {
        Context context = host.context();
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);

        EditText limit = PanelUi.input(context, "处理条数");
        limit.setInputType(InputType.TYPE_CLASS_NUMBER);
        limit.setText("50");
        form.addView(limit, PanelUi.topMargin(context, 10));

        EditText perUser = PanelUi.input(context, "每人回赞数");
        perUser.setInputType(InputType.TYPE_CLASS_NUMBER);
        perUser.setText("1");
        form.addView(perUser, PanelUi.topMargin(context, 10));

        final boolean[] matchReceived = {false};
        new AlertDialog.Builder(context)
                .setTitle("回赞")
                .setView(form)
                .setPositiveButton("执行", (dialog, which) -> {
                    String path = "/like/back?limit=" + number(limit, 50)
                            + "&perUser=" + number(perUser, 1)
                            + "&matchReceived=" + (matchReceived[0] ? 1 : 0);
                    run(host, "回赞", path);
                })
                .setNeutralButton("仅已收到赞", (dialog, which) -> {
                    matchReceived[0] = true;
                    String path = "/like/back?limit=" + number(limit, 50)
                            + "&perUser=" + number(perUser, 1) + "&matchReceived=1";
                    run(host, "回赞（仅已收到赞）", path);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private static long number(EditText input, long fallback) {
        try {
            return Long.parseLong(input.getText().toString().trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private void showTextDialog(PanelHost host, JSONObject config, String key, String title) {
        Context context = host.context();
        EditText input = PanelUi.multilineInput(context, title);
        input.setText(config.optString(key, ""));
        new AlertDialog.Builder(context)
                .setTitle(title)
                .setView(input)
                .setPositiveButton("保存", (dialog, which) -> {
                    PanelUi.put(config, key, input.getText().toString());
                    save(host, config);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void showNumberDialog(PanelHost host, JSONObject config, String key, String title) {
        Context context = host.context();
        EditText input = PanelUi.input(context, title);
        input.setInputType(InputType.TYPE_CLASS_NUMBER);
        input.setText(String.valueOf(config.optLong(key, 0)));
        new AlertDialog.Builder(context)
                .setTitle(title)
                .setView(input)
                .setPositiveButton("保存", (dialog, which) -> {
                    PanelUi.put(config, key, number(input, 0));
                    save(host, config);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void save(PanelHost host, JSONObject config) {
        final String payload = config.toString();
        host.runInBackground(() -> {
            PanelClient.savePluginExtConfig(host.token(), PLUGIN_ID, new JSONObject(payload));
            return Boolean.TRUE;
        }, ok -> {
            host.toast("设置已保存");
            host.reload();
        }, error -> {
            host.showError("保存失败：" + error);
            host.reload();
        });
    }
}
