package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.SseClient;
import com.hulibot.app.ui.Miui;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * huli 日志页。
 *
 * 历史日志按文件查看，实时日志走 SSE 增量追加，错误日志支持查看与清理。
 */
public final class LogsPage implements PanelPage {

    /** 实时日志保留的字符上限，超出后丢弃最早的内容，避免无限增长。 */
    private static final int MAX_LIVE_CHARS = 200_000;

    @Override
    public String title() {
        return "日志";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        String token = host.token();
        JSONObject data = new JSONObject();
        data.put("files", PanelClient.logList(token));
        data.put("errors", PanelClient.errorLogInfo(token));
        return data;
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();

        body.addView(PanelUi.sectionTitle(context, "实时日志"));
        body.addView(buildLiveCard(host));

        body.addView(PanelUi.sectionTitle(context, "历史日志"));
        JSONArray files = data.optJSONArray("files");
        if (files == null || files.length() == 0) {
            body.addView(PanelUi.emptyCard(context, "暂无历史日志文件"));
        } else {
            LinearLayout card = PanelUi.card(context);
            for (int i = 0; i < files.length(); i++) {
                String file = files.optString(i, "");
                if (file.isEmpty()) {
                    continue;
                }
                card.addView(PanelUi.actionRow(context, file, "点击查看内容",
                        v -> showLog(host, file)));
                if (i < files.length() - 1) {
                    card.addView(PanelUi.divider(context));
                }
            }
            body.addView(card);
        }

        renderErrorLog(host, body, data.optJSONObject("errors"));
    }

    private LinearLayout buildLiveCard(PanelHost host) {
        Context context = host.context();
        LinearLayout card = PanelUi.card(context);

        TextView output = PanelUi.mono(context, "", 11);
        output.setPadding(Miui.dp(context, 14), Miui.dp(context, 12),
                Miui.dp(context, 14), Miui.dp(context, 12));
        ScrollView scroll = new ScrollView(context);
        scroll.addView(output, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        LinearLayout.LayoutParams scrollParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Miui.dp(context, 260));
        card.addView(scroll, scrollParams);

        final StringBuilder buffer = new StringBuilder();
        host.subscribe("/Log/GetLogRealTime", new SseClient.Listener() {
            @Override
            public void onData(String data) {
                host.post(() -> {
                    if (buffer.length() > MAX_LIVE_CHARS) {
                        buffer.delete(0, buffer.length() - MAX_LIVE_CHARS / 2);
                    }
                    buffer.append(data).append('\n');
                    output.setText(buffer.toString());
                    scroll.post(() -> scroll.fullScroll(ScrollView.FOCUS_DOWN));
                });
            }

            @Override
            public void onClosed(String reason) {
                if (reason != null) {
                    host.post(() -> {
                        buffer.append("— 日志流已断开：").append(reason).append('\n');
                        output.setText(buffer.toString());
                    });
                }
            }
        });
        return card;
    }

    private void renderErrorLog(PanelHost host, LinearLayout body, JSONObject errors) {
        Context context = host.context();
        body.addView(PanelUi.sectionTitle(context, "错误日志"));
        LinearLayout card = PanelUi.card(context);
        if (errors == null) {
            card.addView(PanelUi.valueRow(context, "错误日志", "未知"));
            body.addView(card);
            return;
        }
        card.addView(PanelUi.valueRow(context, "文件数量",
                String.valueOf(errors.optInt("fileCount", errors.optInt("count", 0)))));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.valueRow(context, "占用空间",
                errors.optString("totalSize", errors.optString("size", "未知"))));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.tapRow(context, "查看错误日志",
                "导出并在本页预览内容", v -> showErrorLog(host)));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.tapRow(context, "清空错误日志",
                "删除全部错误日志文件", v -> confirmClear(host)));
        body.addView(card);
    }

    private void showLog(PanelHost host, String file) {
        host.runInBackground(() -> PanelClient.logContent(host.token(), file), content ->
                showText(host, file, content == null || content.isEmpty() ? "（日志为空）" : content));
    }

    private void showErrorLog(PanelHost host) {
        host.runInBackground(() -> {
            byte[] content = PanelClient.exportErrorLog(host.token());
            return new String(content, java.nio.charset.StandardCharsets.UTF_8);
        }, content -> showText(host, "错误日志",
                content == null || content.isEmpty() ? "（没有错误日志）" : content));
    }

    private void showText(PanelHost host, String title, String content) {
        Context context = host.context();
        TextView view = PanelUi.mono(context, content, 11);
        ScrollView scroll = new ScrollView(context);
        scroll.addView(view);
        new AlertDialog.Builder(context)
                .setTitle(title)
                .setView(scroll)
                .setPositiveButton("关闭", null)
                .show();
    }

    private void confirmClear(PanelHost host) {
        new AlertDialog.Builder(host.context())
                .setTitle("清空错误日志")
                .setMessage("确定删除全部错误日志文件？该操作无法撤销。")
                .setPositiveButton("清空", (dialog, which) -> host.runInBackground(() -> {
                    PanelClient.clearErrorLog(host.token());
                    return Boolean.TRUE;
                }, ok -> {
                    host.toast("错误日志已清空");
                    host.reload();
                }, error -> host.showError("清空失败：" + error)))
                .setNegativeButton("取消", null)
                .show();
    }
}
