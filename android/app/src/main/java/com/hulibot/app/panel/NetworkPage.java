package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.ui.Miui;
import com.hulibot.app.ui.MiuiSwitch;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 网络配置页。
 *
 * 读写 OneBot 11 的网络适配器配置。后端写入时会用 schema 重新校验整份配置，
 * 所以每次保存都提交完整配置对象，改动只作用在内存里的那一份上。
 */
public final class NetworkPage implements PanelPage {

    /** 字段类型：文本、数字、布尔。 */
    private static final int TEXT = 0;
    private static final int NUMBER = 1;
    private static final int BOOLEAN = 2;

    private static final class Field {
        final String key;
        final String label;
        final int type;
        final Object fallback;

        Field(String key, String label, int type, Object fallback) {
            this.key = key;
            this.label = label;
            this.type = type;
            this.fallback = fallback;
        }
    }

    private static final class Group {
        final String key;
        final String title;
        final Field[] fields;

        Group(String key, String title, Field[] fields) {
            this.key = key;
            this.title = title;
            this.fields = fields;
        }
    }

    private static final Field[] SERVER_FIELDS = {
            new Field("name", "名称", TEXT, "http-server"),
            new Field("host", "监听地址", TEXT, "127.0.0.1"),
            new Field("port", "端口", NUMBER, 3000),
            new Field("token", "访问令牌", TEXT, ""),
            new Field("messagePostFormat", "消息格式", TEXT, "array"),
            new Field("enableCors", "允许跨域", BOOLEAN, true),
            new Field("enableWebsocket", "同时启用 WebSocket", BOOLEAN, false),
            new Field("debug", "调试日志", BOOLEAN, false),
    };

    private static final Field[] SSE_FIELDS = {
            new Field("name", "名称", TEXT, "http-sse-server"),
            new Field("host", "监听地址", TEXT, "127.0.0.1"),
            new Field("port", "端口", NUMBER, 3000),
            new Field("token", "访问令牌", TEXT, ""),
            new Field("messagePostFormat", "消息格式", TEXT, "array"),
            new Field("enableCors", "允许跨域", BOOLEAN, true),
            new Field("enableWebsocket", "同时启用 WebSocket", BOOLEAN, false),
            new Field("reportSelfMessage", "上报自身消息", BOOLEAN, false),
            new Field("debug", "调试日志", BOOLEAN, false),
    };

    private static final Field[] HTTP_CLIENT_FIELDS = {
            new Field("name", "名称", TEXT, "http-client"),
            new Field("url", "上报地址", TEXT, "http://localhost:8080"),
            new Field("token", "访问令牌", TEXT, ""),
            new Field("messagePostFormat", "消息格式", TEXT, "array"),
            new Field("reportSelfMessage", "上报自身消息", BOOLEAN, false),
            new Field("debug", "调试日志", BOOLEAN, false),
    };

    private static final Field[] WS_SERVER_FIELDS = {
            new Field("name", "名称", TEXT, "websocket-server"),
            new Field("host", "监听地址", TEXT, "127.0.0.1"),
            new Field("port", "端口", NUMBER, 3001),
            new Field("token", "访问令牌", TEXT, ""),
            new Field("messagePostFormat", "消息格式", TEXT, "array"),
            new Field("reportSelfMessage", "上报自身消息", BOOLEAN, false),
            new Field("enableForcePushEvent", "强制推送事件", BOOLEAN, true),
            new Field("heartInterval", "心跳间隔（毫秒）", NUMBER, 30000),
            new Field("debug", "调试日志", BOOLEAN, false),
    };

    private static final Field[] WS_CLIENT_FIELDS = {
            new Field("name", "名称", TEXT, "websocket-client"),
            new Field("url", "连接地址", TEXT, "ws://localhost:8082"),
            new Field("token", "访问令牌", TEXT, ""),
            new Field("messagePostFormat", "消息格式", TEXT, "array"),
            new Field("reportSelfMessage", "上报自身消息", BOOLEAN, false),
            new Field("reconnectInterval", "重连间隔（毫秒）", NUMBER, 5000),
            new Field("heartInterval", "心跳间隔（毫秒）", NUMBER, 30000),
            new Field("debug", "调试日志", BOOLEAN, false),
    };

    private static final Field[] PLUGIN_FIELDS = {
            new Field("name", "名称", TEXT, "plugin"),
            new Field("messagePostFormat", "消息格式", TEXT, "array"),
            new Field("reportSelfMessage", "上报自身消息", BOOLEAN, false),
            new Field("debug", "调试日志", BOOLEAN, false),
    };

    private static final Group[] GROUPS = {
            new Group("httpServers", "HTTP 服务端", SERVER_FIELDS),
            new Group("httpSseServers", "HTTP SSE 服务端", SSE_FIELDS),
            new Group("httpClients", "HTTP 客户端", HTTP_CLIENT_FIELDS),
            new Group("websocketServers", "WebSocket 服务端", WS_SERVER_FIELDS),
            new Group("websocketClients", "WebSocket 客户端", WS_CLIENT_FIELDS),
            new Group("plugins", "插件适配器", PLUGIN_FIELDS),
    };

    /** 当前配置。编辑与开关都在这份对象上改，再整体提交。 */
    private JSONObject config = new JSONObject();

    @Override
    public String title() {
        return "网络";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        return PanelClient.onebotConfig(host.token());
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        config = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();
        JSONObject source = config.optJSONObject("network");
        final JSONObject network = source == null ? new JSONObject() : source;
        if (source == null) {
            PanelUi.put(config, "network", network);
        }

        for (Group group : GROUPS) {
            JSONArray entries = network.optJSONArray(group.key);
            body.addView(PanelUi.sectionTitle(context, group.title));
            if (entries == null || entries.length() == 0) {
                body.addView(PanelUi.emptyCard(context, "还没有配置" + group.title));
            } else {
                for (int i = 0; i < entries.length(); i++) {
                    JSONObject entry = entries.optJSONObject(i);
                    if (entry == null) {
                        continue;
                    }
                    body.addView(buildEntryCard(host, network, group, entries, i, entry));
                }
            }
            LinearLayout actions = PanelUi.card(context);
            actions.addView(PanelUi.tapRow(context, "新增" + group.title,
                    "添加一个默认配置并按需修改", v -> addEntry(host, network, group)));
            body.addView(actions);
        }

        renderMisc(host, body);
    }

    private LinearLayout buildEntryCard(PanelHost host, JSONObject network, Group group,
                                        JSONArray entries, int index, JSONObject entry) {
        Context context = host.context();
        LinearLayout card = PanelUi.card(context);

        String name = entry.optString("name", group.title);
        boolean enabled = entry.optBoolean("enable", false);
        card.addView(PanelUi.switchRow(context, name, enabled, true, (view, checked) -> {
            PanelUi.put(entry, "enable", checked);
            save(host);
        }));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.noteRow(context, describeEndpoint(entry)));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "编辑配置",
                "修改端口、令牌与消息格式等字段", v ->
                        showEditDialog(host, network, group, entries, index, entry)));
        return card;
    }

    private static String describeEndpoint(JSONObject entry) {
        if (entry.has("url")) {
            return "地址 " + entry.optString("url", "");
        }
        return "监听 " + entry.optString("host", "") + ":" + entry.optInt("port", 0);
    }

    private void addEntry(PanelHost host, JSONObject network, Group group) {
        JSONObject entry = new JSONObject();
        for (Field field : group.fields) {
            PanelUi.put(entry, field.key, field.fallback);
        }
        PanelUi.put(entry, "enable", false);
        JSONArray entries = network.optJSONArray(group.key);
        if (entries == null) {
            entries = new JSONArray();
            PanelUi.put(network, group.key, entries);
        }
        entries.put(entry);
        save(host);
    }

    private void showEditDialog(PanelHost host, JSONObject network, Group group,
                                JSONArray entries, int index, JSONObject entry) {
        Context context = host.context();
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);

        EditText[] inputs = new EditText[group.fields.length];
        MiuiSwitch[] switches = new MiuiSwitch[group.fields.length];
        for (int i = 0; i < group.fields.length; i++) {
            Field field = group.fields[i];
            if (field.type == BOOLEAN) {
                LinearLayout row = new LinearLayout(context);
                row.setOrientation(LinearLayout.HORIZONTAL);
                row.setGravity(Gravity.CENTER_VERTICAL);
                row.setPadding(0, Miui.dp(context, 10), 0, Miui.dp(context, 10));
                row.addView(Miui.text(context, field.label, 15, Miui.TEXT_PRIMARY, false),
                        new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
                MiuiSwitch toggle = new MiuiSwitch(context);
                toggle.setChecked(entry.optBoolean(field.key, Boolean.TRUE.equals(field.fallback)),
                        false);
                row.addView(toggle);
                form.addView(row);
                switches[i] = toggle;
                continue;
            }
            EditText input = Miui.input(context, field.label);
            if (field.type == NUMBER) {
                input.setInputType(InputType.TYPE_CLASS_NUMBER);
            }
            input.setText(field.type == NUMBER
                    ? String.valueOf(entry.optLong(field.key, 0))
                    : entry.optString(field.key, ""));
            form.addView(input, PanelUi.topMargin(context, 10));
            inputs[i] = input;
        }

        new AlertDialog.Builder(context)
                .setTitle("编辑" + group.title)
                .setView(form)
                .setPositiveButton("保存", (dialog, which) -> {
                    for (int i = 0; i < group.fields.length; i++) {
                        Field field = group.fields[i];
                        if (field.type == BOOLEAN) {
                            PanelUi.put(entry, field.key, switches[i].isChecked());
                            continue;
                        }
                        String value = inputs[i].getText().toString().trim();
                        if (field.type == NUMBER) {
                            PanelUi.put(entry, field.key, parseLong(value));
                        } else {
                            PanelUi.put(entry, field.key, value);
                        }
                    }
                    save(host);
                })
                .setNeutralButton("删除", (dialog, which) -> {
                    entries.remove(index);
                    save(host);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private static long parseLong(String value) {
        try {
            return Long.parseLong(value);
        } catch (NumberFormatException e) {
            return 0L;
        }
    }

    private void renderMisc(PanelHost host, LinearLayout body) {
        Context context = host.context();
        body.addView(PanelUi.sectionTitle(context, "其他设置"));
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.actionRow(context, "通用配置",
                "音乐签名、本地文件转链接、消息解析与下载代理", v -> showMiscDialog(host)));

        JSONObject timeout = config.optJSONObject("timeout");
        long baseTimeout = timeout == null ? 0 : timeout.optLong("baseTimeout", 0);
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "超时设置",
                "基础超时 " + baseTimeout + " 毫秒", v -> showTimeoutDialog(host)));
        body.addView(card);
    }

    private void showMiscDialog(PanelHost host) {
        Context context = host.context();
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);

        EditText musicSign = Miui.input(context, "音乐签名地址");
        musicSign.setText(config.optString("musicSignUrl", ""));
        form.addView(musicSign, PanelUi.topMargin(context, 10));

        EditText imageProxy = Miui.input(context, "图片下载代理");
        imageProxy.setText(config.optString("imageDownloadProxy", ""));
        form.addView(imageProxy, PanelUi.topMargin(context, 10));

        MiuiSwitch localFile = new MiuiSwitch(context);
        localFile.setChecked(config.optBoolean("enableLocalFile2Url", false), false);
        form.addView(switchRow(context, "本地文件转链接", localFile));

        MiuiSwitch parseMult = new MiuiSwitch(context);
        parseMult.setChecked(config.optBoolean("parseMultMsg", false), false);
        form.addView(switchRow(context, "解析合并转发消息", parseMult));

        new AlertDialog.Builder(context)
                .setTitle("通用配置")
                .setView(form)
                .setPositiveButton("保存", (dialog, which) -> {
                    PanelUi.put(config, "musicSignUrl", musicSign.getText().toString().trim());
                    PanelUi.put(config, "imageDownloadProxy", imageProxy.getText().toString().trim());
                    PanelUi.put(config, "enableLocalFile2Url", localFile.isChecked());
                    PanelUi.put(config, "parseMultMsg", parseMult.isChecked());
                    save(host);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void showTimeoutDialog(PanelHost host) {
        Context context = host.context();
        JSONObject timeout = config.optJSONObject("timeout");
        if (timeout == null) {
            timeout = new JSONObject();
            PanelUi.put(config, "timeout", timeout);
        }
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);

        EditText base = numberInput(context, "基础超时（毫秒）",
                timeout.optLong("baseTimeout", 10000));
        form.addView(base, PanelUi.topMargin(context, 10));
        EditText upload = numberInput(context, "上传限速（KB/s）",
                timeout.optLong("uploadSpeedKBps", 256));
        form.addView(upload, PanelUi.topMargin(context, 10));
        EditText download = numberInput(context, "下载限速（KB/s）",
                timeout.optLong("downloadSpeedKBps", 256));
        form.addView(download, PanelUi.topMargin(context, 10));
        EditText max = numberInput(context, "最大超时（毫秒）",
                timeout.optLong("maxTimeout", 1800000));
        form.addView(max, PanelUi.topMargin(context, 10));

        final JSONObject target = timeout;
        new AlertDialog.Builder(context)
                .setTitle("超时设置")
                .setView(form)
                .setPositiveButton("保存", (dialog, which) -> {
                    PanelUi.put(target, "baseTimeout", parseLong(base.getText().toString().trim()));
                    PanelUi.put(target, "uploadSpeedKBps", parseLong(upload.getText().toString().trim()));
                    PanelUi.put(target, "downloadSpeedKBps", parseLong(download.getText().toString().trim()));
                    PanelUi.put(target, "maxTimeout", parseLong(max.getText().toString().trim()));
                    save(host);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private static EditText numberInput(Context context, String hint, long value) {
        EditText input = Miui.input(context, hint);
        input.setInputType(InputType.TYPE_CLASS_NUMBER);
        input.setText(String.valueOf(value));
        return input;
    }

    private static LinearLayout switchRow(Context context, String label, MiuiSwitch toggle) {
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(0, Miui.dp(context, 12), 0, Miui.dp(context, 4));
        row.addView(Miui.text(context, label, 15, Miui.TEXT_PRIMARY, false),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        row.addView(toggle);
        return row;
    }

    /**
     * 提交整份配置。后端会重新按 schema 校验，缺字段会被补默认值。
     */
    private void save(PanelHost host) {
        final String payload = config.toString();
        host.runInBackground(() -> {
            PanelClient.saveOnebotConfig(host.token(), new JSONObject(payload));
            return Boolean.TRUE;
        }, ok -> {
            host.toast("网络配置已保存");
            host.reload();
        }, error -> {
            host.showError("保存失败：" + error);
            host.reload();
        });
    }
}
