package com.hulibot.app.panel;

import android.content.Context;
import android.widget.LinearLayout;

import com.hulibot.app.PanelClient;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 扩展页面页。
 *
 * 插件通过 {@code /plugin/:pluginId/page/:pagePath} 注册的 HTML 页面。
 * 页面本身是插件自带的网页，这里用原生列表做目录，点击后在内置浏览器打开。
 */
public final class ExtensionPage implements PanelPage {

    @Override
    public String title() {
        return "扩展页面";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        return PanelClient.plugins(host.token());
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        JSONArray pages = data.optJSONArray("extensionPages");
        Context context = host.context();

        if (data.optBoolean("pluginManagerNotFound", false)) {
            body.addView(PanelUi.errorCard(context, "插件管理器未就绪，稍后重试"));
            return;
        }
        if (pages == null || pages.length() == 0) {
            body.addView(PanelUi.emptyCard(context, "当前没有插件注册扩展页面"));
            return;
        }

        body.addView(PanelUi.sectionTitle(context, "插件页面"));
        LinearLayout list = PanelUi.card(context);
        boolean first = true;
        for (int i = 0; i < pages.length(); i++) {
            JSONObject item = pages.optJSONObject(i);
            if (item == null) {
                continue;
            }
            String pluginId = item.optString("pluginId", "");
            String path = item.optString("path", "");
            if (pluginId.isEmpty() || path.isEmpty()) {
                continue;
            }
            if (!first) {
                list.addView(PanelUi.divider(context));
            }
            first = false;

            String title = item.optString("title", path);
            String pluginName = item.optString("pluginName", pluginId);
            String description = item.optString("description", "");
            String subtitle = description.isEmpty() ? pluginName : pluginName + " · " + description;
            final String url = "/plugin/" + PanelClient.encode(pluginId)
                    + "/page/" + encodePath(path);
            list.addView(PanelUi.actionRow(context, title, subtitle,
                    v -> host.openWebPanel(url)));
        }
        if (first) {
            body.addView(PanelUi.emptyCard(context, "扩展页面信息不完整，无法打开"));
            return;
        }
        body.addView(list);
    }

    /**
     * 逐段编码路径：保留段之间的斜杠，同时转义段内的特殊字符。
     */
    private static String encodePath(String path) {
        String clean = path.startsWith("/") ? path.substring(1) : path;
        String[] segments = clean.split("/");
        StringBuilder builder = new StringBuilder();
        for (String segment : segments) {
            if (segment.isEmpty()) {
                continue;
            }
            if (builder.length() > 0) {
                builder.append('/');
            }
            builder.append(PanelClient.encode(segment));
        }
        return builder.toString();
    }
}
