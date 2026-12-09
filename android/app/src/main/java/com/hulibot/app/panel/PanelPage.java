package com.hulibot.app.panel;

import android.widget.LinearLayout;

/**
 * 原生面板的一个页面。
 *
 * load 在后台线程执行，render 在主线程执行。页面自己决定要不要在
 * render 里继续发起异步请求。
 */
public interface PanelPage {

    /** 分段上显示的标题。 */
    String title();

    /** 是否需要请求后端。纯入口页返回 false，load 不会被调用。 */
    default boolean needsLoad() {
        return true;
    }

    /** 后台加载。抛出的异常会被宿主转成错误卡片。 */
    Object load(PanelHost host) throws Exception;

    /** 主线程渲染。 */
    void render(PanelHost host, LinearLayout body, Object payload);
}
