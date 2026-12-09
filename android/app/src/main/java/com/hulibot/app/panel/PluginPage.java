package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.text.InputType;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.ui.Miui;
import com.hulibot.app.ui.MiuiSwitch;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 插件管理页。
 *
 * 启停、卸载与配置都在原生界面完成。配置表单按后端返回的 schema 动态生成；
 * schema 里 type 为 html 的字段是插件注入的富文本，原生无法安全渲染，
 * 这类插件的配置改在内置浏览器里打开。
 */
public final class PluginPage implements PanelPage {

    @Override
    public String title() {
        return "插件";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        return PanelClient.plugins(host.token());
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();

        if (data.optBoolean("pluginManagerNotFound", false)) {
            body.addView(PanelUi.emptyCard(context, "插件管理器未就绪，可尝试手动注册"));
            LinearLayout actions = PanelUi.card(context);
            actions.addView(PanelUi.tapRow(context, "注册插件管理器",
                    "QQ 未登录时插件不会自动加载", v -> host.runInBackground(() -> {
                        PanelClient.registerPluginManager(host.token());
                        return Boolean.TRUE;
                    }, ok -> {
                        host.toast("已请求注册");
                        host.reload();
                    }, error -> host.showError("注册失败：" + error))));
            body.addView(actions);
            return;
        }

        JSONArray list = data.optJSONArray("plugins");
        if (list == null || list.length() == 0) {
            body.addView(PanelUi.emptyCard(context, "还没有安装插件"));
            return;
        }
        for (int i = 0; i < list.length(); i++) {
            JSONObject plugin = list.optJSONObject(i);
            if (plugin != null) {
                body.addView(buildCard(host, plugin));
            }
        }
    }

    private LinearLayout buildCard(PanelHost host, JSONObject plugin) {
        Context context = host.context();
        String id = plugin.optString("id", "");
        String name = plugin.optString("name", id);
        String version = plugin.optString("version", "");
        String description = plugin.optString("description", "");
        String status = plugin.optString("status", "");
        boolean enabled = !"disabled".equalsIgnoreCase(status);
        boolean hasConfig = plugin.optBoolean("hasConfig", false);
        boolean hasPages = plugin.optBoolean("hasPages", false);

        LinearLayout card = PanelUi.card(context);

        LinearLayout titleRow = new LinearLayout(context);
        titleRow.setOrientation(LinearLayout.HORIZONTAL);
        titleRow.setGravity(Gravity.CENTER_VERTICAL);
        titleRow.setPadding(Miui.dp(context, 18), Miui.dp(context, 16),
                Miui.dp(context, 18), Miui.dp(context, 6));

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
        titleRow.addView(titleColumn, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        titleRow.addView(PanelUi.badge(context, describeStatus(status),
                "active".equalsIgnoreCase(status) ? Miui.SUCCESS : Miui.TEXT_SECONDARY,
                "active".equalsIgnoreCase(status) ? Miui.SUCCESS_LIGHT : Miui.ACCENT_LIGHT));
        card.addView(titleRow);
        card.addView(PanelUi.divider(context));

        card.addView(PanelUi.switchRow(context, "启用插件", enabled, true, (view, checked) ->
                host.runInBackground(() -> {
                    PanelClient.setPluginStatus(host.token(), id, checked);
                    return Boolean.TRUE;
                }, ok -> host.toast(checked ? "插件已启用" : "插件已停用"),
                        error -> {
                            host.showError("操作失败：" + error);
                            host.reload();
                        })));

        if (hasConfig) {
            card.addView(PanelUi.divider(context));
            card.addView(PanelUi.actionRow(context, "插件配置",
                    "查看并修改该插件的设置项", v -> showConfig(host, id)));
        }
        if (hasPages) {
            card.addView(PanelUi.divider(context));
            card.addView(PanelUi.actionRow(context, "插件页面",
                    "该插件自带网页页面，在内置浏览器中打开", v -> showPages(host, id)));
        }
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.tapRow(context, "卸载插件",
                "可选择同时清理插件数据", v -> confirmUninstall(host, id, name)));
        return card;
    }

    private static String describeStatus(String status) {
        if ("active".equalsIgnoreCase(status)) {
            return "运行中";
        }
        if ("stopped".equalsIgnoreCase(status)) {
            return "未加载";
        }
        return "已停用";
    }

    private void confirmUninstall(PanelHost host, String id, String name) {
        Context context = host.context();
        MiuiSwitch cleanData = new MiuiSwitch(context);
        cleanData.setChecked(false, false);
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);
        form.addView(PanelUi.noteRow(context, "卸载 " + name + "。目录会保留，可重新安装。"));
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(0, Miui.dp(context, 12), 0, 0);
        row.addView(Miui.text(context, "同时清理插件数据", 15, Miui.TEXT_PRIMARY, false),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        row.addView(cleanData);
        form.addView(row);

        new AlertDialog.Builder(context)
                .setTitle("卸载插件")
                .setView(form)
                .setPositiveButton("卸载", (dialog, which) -> {
                    boolean clean = cleanData.isChecked();
                    host.runInBackground(() -> {
                        PanelClient.uninstallPlugin(host.token(), id, clean);
                        return Boolean.TRUE;
                    }, ok -> {
                        host.toast("插件已卸载");
                        host.reload();
                    }, error -> host.showError("卸载失败：" + error));
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void showPages(PanelHost host, String pluginId) {
        host.runInBackground(() -> PanelClient.plugins(host.token()), data -> {
            JSONArray pages = data == null ? null : data.optJSONArray("extensionPages");
            if (pages == null || pages.length() == 0) {
                host.toast("该插件没有可打开的页面");
                return;
            }
            Context context = host.context();
            LinearLayout list = new LinearLayout(context);
            list.setOrientation(LinearLayout.VERTICAL);
            int pad = Miui.dp(context, 20);
            list.setPadding(pad, Miui.dp(context, 8), pad, 0);
            for (int i = 0; i < pages.length(); i++) {
                JSONObject page = pages.optJSONObject(i);
                if (page == null || !pluginId.equals(page.optString("pluginId", ""))) {
                    continue;
                }
                String path = page.optString("path", "");
                String title = page.optString("title", path);
                list.addView(PanelUi.actionRow(context, title,
                        page.optString("description", "在内置浏览器中打开"),
                        v -> host.openWebPanel("/plugin/" + pluginId + "/page"
                                + (path.startsWith("/") ? path : "/" + path))));
            }
            new AlertDialog.Builder(context)
                    .setTitle("插件页面")
                    .setView(list)
                    .setNegativeButton("关闭", null)
                    .show();
        });
    }

    private void showConfig(PanelHost host, String pluginId) {
        host.runInBackground(() -> PanelClient.pluginConfig(host.token(), pluginId), result -> {
            JSONArray schema = result == null ? null : result.optJSONArray("schema");
            JSONObject config = result == null ? null : result.optJSONObject("config");
            if (config == null) {
                config = new JSONObject();
            }
            if (schema == null || schema.length() == 0) {
                showRawConfig(host, pluginId, config);
                return;
            }
            for (int i = 0; i < schema.length(); i++) {
                JSONObject field = schema.optJSONObject(i);
                if (field != null && "html".equals(field.optString("type", ""))) {
                    // 插件注入的 HTML 只能由浏览器渲染，原生表单不做等价替代。
                    host.toast("该插件的配置含富文本字段，已在内置浏览器中打开");
                    host.openWebPanel("/webui/plugins");
                    return;
                }
            }
            showSchemaForm(host, pluginId, schema, config);
        });
    }

    private void showRawConfig(PanelHost host, String pluginId, JSONObject config) {
        Context context = host.context();
        EditText input = PanelUi.multilineInput(context, "配置 JSON");
        input.setText(config.toString());
        new AlertDialog.Builder(context)
                .setTitle("插件配置 · " + pluginId)
                .setView(input)
                .setPositiveButton("保存", (dialog, which) -> save(host, pluginId,
                        parse(input.getText().toString())))
                .setNegativeButton("取消", null)
                .show();
    }

    private void showSchemaForm(PanelHost host, String pluginId, JSONArray schema,
                                JSONObject config) {
        Context context = host.context();
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);

        JSONObject working = new JSONObject();
        // 先把已有配置整体带上，避免未在表单里出现的字段被清空。
        for (java.util.Iterator<String> keys = config.keys(); keys.hasNext(); ) {
            String key = keys.next();
            PanelUi.put(working, key, config.opt(key));
        }

        EditText[] inputs = new EditText[schema.length()];
        MiuiSwitch[] switches = new MiuiSwitch[schema.length()];
        JSONArray[] multiValues = new JSONArray[schema.length()];

        for (int i = 0; i < schema.length(); i++) {
            JSONObject field = schema.optJSONObject(i);
            if (field == null || field.optBoolean("hidden", false)) {
                continue;
            }
            String key = field.optString("key", "");
            String label = field.optString("label", key);
            String type = field.optString("type", "string");
            String description = field.optString("description", "");
            Object current = config.opt(key);
            if (current == null) {
                current = field.opt("default");
            }

            TextView caption = Miui.text(context, label, 14, Miui.TEXT_PRIMARY, true);
            form.addView(caption, PanelUi.topMargin(context, 12));
            if (!description.isEmpty()) {
                form.addView(Miui.text(context, description, 12, Miui.TEXT_SECONDARY, false));
            }

            switch (type) {
                case "boolean": {
                    MiuiSwitch toggle = new MiuiSwitch(context);
                    toggle.setChecked(current instanceof Boolean && (Boolean) current, false);
                    LinearLayout row = new LinearLayout(context);
                    row.setOrientation(LinearLayout.HORIZONTAL);
                    row.setGravity(Gravity.CENTER_VERTICAL);
                    row.addView(toggle);
                    form.addView(row);
                    switches[i] = toggle;
                    break;
                }
                case "number": {
                    EditText input = Miui.input(context, label);
                    input.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
                    input.setText(current == null ? "0" : String.valueOf(current));
                    form.addView(input);
                    inputs[i] = input;
                    break;
                }
                case "select":
                case "multi-select": {
                    JSONArray options = field.optJSONArray("options");
                    if (options == null) {
                        options = new JSONArray();
                    }
                    multiValues[i] = options;
                    TextView hint = Miui.text(context,
                            "可选值：" + describeOptions(options), 12, Miui.TEXT_TERTIARY, false);
                    form.addView(hint);
                    EditText input = Miui.input(context,
                            "multi-select".equals(type) ? "多个值用逗号分隔" : "填写选项值");
                    input.setText(current == null ? "" : String.valueOf(current));
                    form.addView(input);
                    inputs[i] = input;
                    break;
                }
                case "text": {
                    form.addView(Miui.text(context,
                            current == null ? "" : String.valueOf(current), 13,
                            Miui.TEXT_SECONDARY, false));
                    break;
                }
                default: {
                    EditText input = Miui.input(context, label);
                    input.setText(current == null ? "" : String.valueOf(current));
                    form.addView(input);
                    inputs[i] = input;
                    break;
                }
            }
        }

        ScrollView scroll = new ScrollView(context);
        scroll.addView(form);

        new AlertDialog.Builder(context)
                .setTitle("插件配置 · " + pluginId)
                .setView(scroll)
                .setPositiveButton("保存", (dialog, which) -> {
                    for (int i = 0; i < schema.length(); i++) {
                        JSONObject field = schema.optJSONObject(i);
                        if (field == null || field.optBoolean("hidden", false)) {
                            continue;
                        }
                        String key = field.optString("key", "");
                        String type = field.optString("type", "string");
                        if (switches[i] != null) {
                            PanelUi.put(working, key, switches[i].isChecked());
                        } else if (inputs[i] != null) {
                            String value = inputs[i].getText().toString();
                            if ("number".equals(type)) {
                                PanelUi.put(working, key, parseNumber(value));
                            } else if ("multi-select".equals(type)) {
                                PanelUi.put(working, key, splitValues(value));
                            } else {
                                PanelUi.put(working, key, value);
                            }
                        }
                    }
                    save(host, pluginId, working);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private static String describeOptions(JSONArray options) {
        StringBuilder builder = new StringBuilder();
        for (int i = 0; i < options.length(); i++) {
            JSONObject option = options.optJSONObject(i);
            if (option == null) {
                continue;
            }
            if (builder.length() > 0) {
                builder.append(" / ");
            }
            builder.append(option.optString("label", String.valueOf(option.opt("value"))));
        }
        return builder.length() == 0 ? "无" : builder.toString();
    }

    private static JSONArray splitValues(String value) {
        JSONArray array = new JSONArray();
        for (String part : value.split(",")) {
            String trimmed = part.trim();
            if (!trimmed.isEmpty()) {
                array.put(trimmed);
            }
        }
        return array;
    }

    private static Object parseNumber(String value) {
        try {
            return Double.parseDouble(value.trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    private static JSONObject parse(String text) {
        try {
            return new JSONObject(text);
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private void save(PanelHost host, String pluginId, JSONObject config) {
        host.runInBackground(() -> {
            PanelClient.savePluginConfig(host.token(), pluginId, config);
            return Boolean.TRUE;
        }, ok -> host.toast("插件配置已保存"),
                error -> host.showError("保存失败：" + error));
    }
}
