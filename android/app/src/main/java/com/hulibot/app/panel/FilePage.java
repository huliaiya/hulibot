package com.hulibot.app.panel;

import android.content.Context;
import android.widget.LinearLayout;

/**
 * 文件管理页。
 *
 * 文件管理器依赖目录树、拖拽上传与系统文件选择器，这些能力只有网页能提供，
 * 因此这里作为入口页：说明原因并把用户送到内置浏览器里的 WebUI 文件管理器。
 */
public final class FilePage implements PanelPage {

    @Override
    public String title() {
        return "文件管理";
    }

    @Override
    public boolean needsLoad() {
        return false;
    }

    @Override
    public Object load(PanelHost host) {
        return null;
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        Context context = host.context();

        body.addView(PanelUi.sectionTitle(context, "文件管理"));
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.actionRow(context, "打开文件管理器",
                "浏览、上传、下载、重命名与批量操作根文件系统文件",
                v -> host.openWebPanel("/webui/file_manager")));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.noteRow(context,
                "文件管理器需要目录树与系统文件选择器，在内置浏览器中打开。"));
        body.addView(card);
    }
}
