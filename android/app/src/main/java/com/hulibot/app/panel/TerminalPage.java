package com.hulibot.app.panel;

import android.content.Context;
import android.widget.LinearLayout;

import com.hulibot.app.PanelClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * 系统终端页。
 *
 * 终端交互本身由 App 内置的原生终端页承担，这里负责会话管理：
 * 查看后端已存在的终端会话、新建会话、关闭会话，并提供进入终端的入口。
 */
public final class TerminalPage implements PanelPage {

    private static final int DEFAULT_COLS = 80;
    private static final int DEFAULT_ROWS = 24;

    @Override
    public String title() {
        return "系统终端";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        return PanelClient.terminalList(host.token());
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONArray sessions = payload instanceof JSONArray ? (JSONArray) payload : new JSONArray();
        Context context = host.context();

        body.addView(PanelUi.sectionTitle(context, "终端"));
        LinearLayout entry = PanelUi.card(context);
        entry.addView(PanelUi.actionRow(context, "进入终端",
                "打开 App 内置的原生终端页", v -> host.openTerminal()));
        entry.addView(PanelUi.divider(context));
        entry.addView(PanelUi.tapRow(context, "新建会话",
                "在后端创建一个 " + DEFAULT_COLS + "×" + DEFAULT_ROWS + " 的终端会话",
                v -> host.runInBackground(() -> {
                    PanelClient.createTerminal(host.token(), DEFAULT_COLS, DEFAULT_ROWS);
                    return Boolean.TRUE;
                }, ok -> {
                    host.toast("会话已创建");
                    host.reload();
                }, error -> host.showError("创建失败：" + error))));
        body.addView(entry);

        body.addView(PanelUi.sectionTitle(context, "已存在的会话"));
        if (sessions.length() == 0) {
            body.addView(PanelUi.emptyCard(context, "后端还没有终端会话"));
            return;
        }
        LinearLayout list = PanelUi.card(context);
        for (int i = 0; i < sessions.length(); i++) {
            JSONObject item = sessions.optJSONObject(i);
            if (item == null) {
                continue;
            }
            if (i > 0) {
                list.addView(PanelUi.divider(context));
            }
            final String id = item.optString("id", "");
            String subtitle = "最后访问 " + formatTime(item.optLong("lastAccess", 0L))
                    + " · 点击关闭";
            list.addView(PanelUi.tapRow(context, id.isEmpty() ? "未知会话" : id, subtitle,
                    v -> closeSession(host, id)));
        }
        body.addView(list);
    }

    private void closeSession(PanelHost host, String id) {
        if (id.isEmpty()) {
            host.toast("会话 ID 为空");
            return;
        }
        host.runInBackground(() -> {
            PanelClient.closeTerminal(host.token(), id);
            return Boolean.TRUE;
        }, ok -> {
            host.toast("会话已关闭");
            host.reload();
        }, error -> host.showError("关闭失败：" + error));
    }

    private static String formatTime(long millis) {
        if (millis <= 0L) {
            return "未知";
        }
        return new SimpleDateFormat("MM-dd HH:mm:ss", Locale.getDefault())
                .format(new Date(millis));
    }
}
