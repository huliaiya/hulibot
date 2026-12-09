package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.text.InputType;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;

import com.hulibot.app.PanelClient;
import com.hulibot.app.ui.Miui;
import com.hulibot.app.ui.MiuiSwitch;

import org.json.JSONObject;

/**
 * 红包设置页。
 *
 * 读写内置插件 hulibot-plugin-builtin 的扩展配置。后端做浅合并，
 * 所以每次只提交本页管理的字段。
 */
public final class RedPacketPage implements PanelPage {

    private static final String PLUGIN_ID = "hulibot-plugin-builtin";

    private static final String[] LIST_MODES = {"off", "whitelist", "blacklist"};
    private static final String[] LIST_MODE_LABELS = {"不限制", "仅白名单", "仅黑名单"};

    @Override
    public String title() {
        return "红包";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        return PanelClient.pluginExtConfig(host.token(), PLUGIN_ID);
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject config = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();

        body.addView(PanelUi.sectionTitle(context, "抢红包"));
        LinearLayout grab = PanelUi.card(context);
        grab.addView(toggle(context, "启用抢红包", config, "grabEnabled", host));
        grab.addView(PanelUi.divider(context));
        grab.addView(toggle(context, "拼手气红包", config, "grabLucky", host));
        grab.addView(PanelUi.divider(context));
        grab.addView(toggle(context, "专属红包", config, "grabExclusive", host));
        grab.addView(PanelUi.divider(context));
        grab.addView(toggle(context, "口令红包", config, "grabPassword", host));
        grab.addView(PanelUi.divider(context));
        grab.addView(toggle(context, "口令红包抢到后发口令", config, "sendPassword", host));
        grab.addView(PanelUi.divider(context));
        grab.addView(toggle(context, "语音红包", config, "grabVoice", host));
        grab.addView(PanelUi.divider(context));
        grab.addView(toggle(context, "其他类型红包", config, "grabOther", host));
        body.addView(grab);

        body.addView(PanelUi.sectionTitle(context, "群名单"));
        LinearLayout groups = PanelUi.card(context);
        String mode = config.optString("listMode", "off");
        groups.addView(PanelUi.actionRow(context, "群名单模式", labelOf(mode),
                v -> showListModeDialog(host, config)));
        groups.addView(PanelUi.divider(context));
        groups.addView(PanelUi.actionRow(context, "白名单群号",
                empty(config.optString("whitelist", ""), "仅白名单模式生效"),
                v -> showTextDialog(host, config, "whitelist", "白名单群号",
                        "例如：123456789, 987654321", true)));
        groups.addView(PanelUi.divider(context));
        groups.addView(PanelUi.actionRow(context, "黑名单群号",
                empty(config.optString("blacklist", ""), "仅黑名单模式生效"),
                v -> showTextDialog(host, config, "blacklist", "黑名单群号",
                        "例如：123456789, 987654321", true)));
        body.addView(groups);

        body.addView(PanelUi.sectionTitle(context, "延迟与回复"));
        LinearLayout delay = PanelUi.card(context);
        delay.addView(PanelUi.noteRow(context,
                "延迟会降低抢中率，红包可能被他人先领走。"));
        delay.addView(PanelUi.divider(context));
        delay.addView(PanelUi.actionRow(context, "延迟抢（毫秒）",
                String.valueOf(config.optLong("grabDelayMs", 0)),
                v -> showNumberDialog(host, config, "grabDelayMs", "延迟抢（毫秒）",
                        "收到红包后等待指定时间再抢，0 为立即")));
        delay.addView(PanelUi.divider(context));
        delay.addView(toggle(context, "抢到后回复", config, "grabReply", host));
        delay.addView(PanelUi.divider(context));
        delay.addView(PanelUi.actionRow(context, "抢到回复内容",
                empty(config.optString("grabReplyText", ""), "可用 {amount} 表示金额（元）"),
                v -> showTextDialog(host, config, "grabReplyText", "抢到回复内容",
                        "可用 {amount} 表示金额（元）", false)));
        body.addView(delay);

        body.addView(PanelUi.sectionTitle(context, "抢红包通知"));
        LinearLayout notify = PanelUi.card(context);
        notify.addView(PanelUi.noteRow(context,
                "抢到红包后，把结果私聊发给指定 QQ。内容包含群名、群号、发送者、金额、耗时和红包类型。"));
        notify.addView(PanelUi.divider(context));
        notify.addView(toggle(context, "启用抢红包通知", config, "notifyEnabled", host));
        notify.addView(PanelUi.divider(context));
        notify.addView(PanelUi.actionRow(context, "通知 QQ 号",
                empty(config.optString("notifyUins", ""), "可填多个，用逗号或空格分隔"),
                v -> showTextDialog(host, config, "notifyUins", "通知 QQ 号",
                        "例如：123456789, 987654321", true)));
        body.addView(notify);
    }

    private static String empty(String value, String fallback) {
        return value == null || value.isEmpty() ? fallback : value;
    }

    private static String labelOf(String mode) {
        for (int i = 0; i < LIST_MODES.length; i++) {
            if (LIST_MODES[i].equals(mode)) {
                return LIST_MODE_LABELS[i];
            }
        }
        return "不限制";
    }

    private LinearLayout toggle(Context context, String label, JSONObject config, String key,
                                PanelHost host) {
        return PanelUi.switchRow(context, label, config.optBoolean(key, false), true,
                (view, checked) -> {
                    PanelUi.put(config, key, checked);
                    save(host, config);
                });
    }

    private void showListModeDialog(PanelHost host, JSONObject config) {
        new AlertDialog.Builder(host.context())
                .setTitle("群名单模式")
                .setItems(LIST_MODE_LABELS, (dialog, which) -> {
                    PanelUi.put(config, "listMode", LIST_MODES[which]);
                    save(host, config);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void showTextDialog(PanelHost host, JSONObject config, String key, String title,
                               String hint, boolean multiline) {
        Context context = host.context();
        EditText input = multiline ? PanelUi.multilineInput(context, hint)
                : PanelUi.input(context, hint);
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

    private void showNumberDialog(PanelHost host, JSONObject config, String key, String title,
                                  String hint) {
        Context context = host.context();
        EditText input = PanelUi.input(context, hint);
        input.setInputType(InputType.TYPE_CLASS_NUMBER);
        input.setText(String.valueOf(config.optLong(key, 0)));
        new AlertDialog.Builder(context)
                .setTitle(title)
                .setView(input)
                .setPositiveButton("保存", (dialog, which) -> {
                    String value = input.getText().toString().trim();
                    long parsed;
                    try {
                        parsed = Long.parseLong(value);
                    } catch (NumberFormatException e) {
                        parsed = 0L;
                    }
                    PanelUi.put(config, key, parsed);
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
            host.toast("红包设置已保存");
            host.reload();
        }, error -> {
            host.showError("保存失败：" + error);
            host.reload();
        });
    }
}
