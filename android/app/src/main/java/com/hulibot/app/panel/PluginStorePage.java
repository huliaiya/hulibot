package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.SseClient;
import com.hulibot.app.ui.Miui;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * 插件商店页。
 *
 * 列表来自远端索引，安装走 SSE 实时进度。已安装的插件会标注当前版本，
 * 相同版本不重复安装。
 */
public final class PluginStorePage implements PanelPage {

    private final List<JSONObject> storeItems = new ArrayList<>();
    private final List<JSONObject> installed = new ArrayList<>();
    private String keyword = "";
    private String mirror = "";

    @Override
    public String title() {
        return "商店";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        String token = host.token();
        JSONObject data = new JSONObject();
        data.put("store", PanelClient.pluginStore(token));
        data.put("installed", PanelClient.plugins(token));
        try {
            data.put("mirror", PanelClient.mirrorList(token));
        } catch (Exception e) {
            // 镜像列表取不到时沿用默认镜像，不影响安装。
        }
        return data;
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();

        storeItems.clear();
        installed.clear();
        JSONObject store = data.optJSONObject("store");
        JSONArray plugins = store == null ? null : store.optJSONArray("plugins");
        if (plugins != null) {
            for (int i = 0; i < plugins.length(); i++) {
                JSONObject item = plugins.optJSONObject(i);
                if (item != null) {
                    storeItems.add(item);
                }
            }
        }
        JSONObject installedData = data.optJSONObject("installed");
        JSONArray installedList = installedData == null ? null : installedData.optJSONArray("plugins");
        if (installedList != null) {
            for (int i = 0; i < installedList.length(); i++) {
                JSONObject item = installedList.optJSONObject(i);
                if (item != null) {
                    installed.add(item);
                }
            }
        }
        JSONObject mirrorData = data.optJSONObject("mirror");
        if (mirrorData != null) {
            mirror = mirrorData.optString("customMirror", "");
        }

        LinearLayout toolbar = PanelUi.card(context);
        toolbar.addView(PanelUi.actionRow(context, "搜索插件",
                keyword.isEmpty() ? "按名称、描述或作者过滤" : "关键词：" + keyword,
                v -> showSearchDialog(host)));
        toolbar.addView(PanelUi.divider(context));
        toolbar.addView(PanelUi.actionRow(context, "下载镜像",
                mirror.isEmpty() ? "使用默认镜像" : mirror,
                v -> showMirrorDialog(host, mirrorData)));
        toolbar.addView(PanelUi.divider(context));
        toolbar.addView(PanelUi.tapRow(context, "强制刷新索引",
                "跳过 10 分钟缓存重新拉取插件列表", v -> host.runInBackground(() -> {
                    PanelClient.pluginStore(host.token(), true);
                    return Boolean.TRUE;
                }, ok -> {
                    host.toast("索引已刷新");
                    host.reload();
                }, error -> host.showError("刷新失败：" + error))));
        body.addView(toolbar);

        body.addView(PanelUi.sectionTitle(context, "插件列表"));
        List<JSONObject> visible = new ArrayList<>();
        for (JSONObject item : storeItems) {
            if (matches(item)) {
                visible.add(item);
            }
        }
        if (visible.isEmpty()) {
            body.addView(PanelUi.emptyCard(context,
                    storeItems.isEmpty() ? "没有取到商店列表，可能是网络或镜像不可用" : "没有匹配的插件"));
            return;
        }
        for (JSONObject item : visible) {
            body.addView(buildCard(host, item));
        }
    }

    private boolean matches(JSONObject item) {
        if (keyword.isEmpty()) {
            return true;
        }
        String lower = keyword.toLowerCase();
        return item.optString("name", "").toLowerCase().contains(lower)
                || item.optString("description", "").toLowerCase().contains(lower)
                || item.optString("author", "").toLowerCase().contains(lower)
                || item.optString("id", "").toLowerCase().contains(lower);
    }

    private String installedVersion(String id) {
        for (JSONObject item : installed) {
            if (id.equals(item.optString("id", ""))) {
                return item.optString("version", "");
            }
        }
        return "";
    }

    private LinearLayout buildCard(PanelHost host, JSONObject item) {
        Context context = host.context();
        String id = item.optString("id", "");
        String name = item.optString("name", id);
        String version = item.optString("version", "");
        String description = item.optString("description", "");
        String author = item.optString("author", "");
        String current = installedVersion(id);

        LinearLayout card = PanelUi.card(context);
        LinearLayout titleRow = new LinearLayout(context);
        titleRow.setOrientation(LinearLayout.HORIZONTAL);
        titleRow.setGravity(Gravity.CENTER_VERTICAL);
        titleRow.setPadding(Miui.dp(context, 18), Miui.dp(context, 16),
                Miui.dp(context, 18), Miui.dp(context, 6));
        LinearLayout titleColumn = new LinearLayout(context);
        titleColumn.setOrientation(LinearLayout.VERTICAL);
        titleColumn.addView(Miui.text(context, name, 16, Miui.TEXT_PRIMARY, true));
        StringBuilder subtitle = new StringBuilder();
        if (!author.isEmpty()) {
            subtitle.append(author);
        }
        if (!version.isEmpty()) {
            if (subtitle.length() > 0) {
                subtitle.append(" · ");
            }
            subtitle.append("v").append(version);
        }
        if (!subtitle.toString().isEmpty()) {
            TextView sub = Miui.text(context, subtitle.toString(), 12,
                    Miui.TEXT_SECONDARY, false);
            sub.setPadding(0, Miui.dp(context, 3), 0, 0);
            titleColumn.addView(sub);
        }
        titleRow.addView(titleColumn, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        if (!current.isEmpty()) {
            titleRow.addView(PanelUi.badge(context,
                    current.equals(version) ? "已安装" : "可更新",
                    current.equals(version) ? Miui.SUCCESS : Miui.ACCENT,
                    current.equals(version) ? Miui.SUCCESS_LIGHT : Miui.ACCENT_LIGHT));
        }
        card.addView(titleRow);

        if (!description.isEmpty()) {
            card.addView(PanelUi.noteRow(context, description));
        }
        card.addView(PanelUi.divider(context));
        String actionTitle = current.isEmpty() ? "安装" : (current.equals(version) ? "重新安装" : "更新");
        card.addView(PanelUi.tapRow(context, actionTitle,
                current.isEmpty() ? "从商店下载并安装" : "当前版本 " + current,
                v -> confirmInstall(host, id, name, version, current)));
        return card;
    }

    private void showSearchDialog(PanelHost host) {
        Context context = host.context();
        EditText input = PanelUi.input(context, "关键词");
        input.setText(keyword);
        new AlertDialog.Builder(context)
                .setTitle("搜索插件")
                .setView(input)
                .setPositiveButton("搜索", (dialog, which) -> {
                    keyword = input.getText().toString().trim();
                    host.reload();
                })
                .setNeutralButton("清空", (dialog, which) -> {
                    keyword = "";
                    host.reload();
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void showMirrorDialog(PanelHost host, JSONObject mirrorData) {
        Context context = host.context();
        List<String> options = new ArrayList<>();
        options.add("");
        if (mirrorData != null) {
            JSONArray fileMirrors = mirrorData.optJSONArray("fileMirrors");
            if (fileMirrors != null) {
                for (int i = 0; i < fileMirrors.length(); i++) {
                    String value = fileMirrors.optString(i, "");
                    if (!value.isEmpty() && !options.contains(value)) {
                        options.add(value);
                    }
                }
            }
        }
        String[] labels = new String[options.size()];
        for (int i = 0; i < options.size(); i++) {
            labels[i] = options.get(i).isEmpty() ? "默认镜像" : options.get(i);
        }
        new AlertDialog.Builder(context)
                .setTitle("下载镜像")
                .setItems(labels, (dialog, which) -> {
                    String value = options.get(which);
                    host.runInBackground(() -> {
                        PanelClient.setCustomMirror(host.token(), value);
                        return Boolean.TRUE;
                    }, ok -> {
                        mirror = value;
                        host.toast("镜像已切换");
                        host.reload();
                    }, error -> host.showError("切换失败：" + error));
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void confirmInstall(PanelHost host, String id, String name, String version,
                                String current) {
        String message = current.isEmpty()
                ? "安装 " + name + " v" + version + "？"
                : "把 " + name + " 从 " + current + " 更新到 " + version + "？";
        new AlertDialog.Builder(host.context())
                .setTitle(current.isEmpty() ? "安装插件" : "更新插件")
                .setMessage(message)
                .setPositiveButton("继续", (dialog, which) -> showInstallProgress(host, id, name))
                .setNegativeButton("取消", null)
                .show();
    }

    private void showInstallProgress(PanelHost host, String id, String name) {
        Context context = host.context();
        TextView output = PanelUi.mono(context, "", 11);
        output.setPadding(Miui.dp(context, 14), Miui.dp(context, 12),
                Miui.dp(context, 14), Miui.dp(context, 12));
        ScrollView scroll = new ScrollView(context);
        scroll.addView(output, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        final StringBuilder buffer = new StringBuilder();

        AlertDialog dialog = new AlertDialog.Builder(context)
                .setTitle("正在安装 " + name)
                .setView(scroll)
                .setNegativeButton("后台运行", null)
                .create();
        dialog.show();

        String path = "/Plugin/Store/Install/SSE?id=" + urlEncode(id)
                + (mirror.isEmpty() ? "" : "&mirror=" + urlEncode(mirror));
        host.subscribe(path, new SseClient.Listener() {
            @Override
            public void onData(String data) {
                JSONObject event;
                try {
                    event = new JSONObject(data);
                } catch (Exception e) {
                    event = new JSONObject();
                }
                String message = event.optString("message", "");
                String error = event.optString("error", "");
                int progress = event.optInt("progress", -1);
                String line = error.isEmpty()
                        ? message + (progress >= 0 ? "（" + progress + "%）" : "")
                        : "错误：" + error;
                if (line.trim().isEmpty()) {
                    return;
                }
                host.post(() -> {
                    buffer.append(line).append('\n');
                    output.setText(buffer.toString());
                    scroll.post(() -> scroll.fullScroll(ScrollView.FOCUS_DOWN));
                });
            }

            @Override
            public void onClosed(String reason) {
                host.post(() -> {
                    if (reason != null) {
                        buffer.append("— 安装流中断：").append(reason).append('\n');
                        output.setText(buffer.toString());
                    } else {
                        host.toast(name + " 安装流程结束");
                    }
                    host.reload();
                });
            }
        });
    }

    private static String urlEncode(String value) {
        try {
            return java.net.URLEncoder.encode(value, "UTF-8");
        } catch (java.io.UnsupportedEncodingException e) {
            return value;
        }
    }
}
