package com.hulibot.app.panel;

import android.content.Context;

import com.hulibot.app.SseClient;

/**
 * 原生面板页面的运行环境。
 *
 * 页面类只负责「加载数据」和「把数据画成卡片」，线程切换、令牌获取、
 * 提示与跳转这些横切能力统一由宿主提供，避免每个页面各写一套。
 */
public interface PanelHost {

    Context context();

    /**
     * 当前面板令牌。运行环境未就绪时可能为空，页面应抛出可读异常。
     */
    String token();

    /** 切回主线程执行。Activity 已销毁时调用会被丢弃。 */
    void post(Runnable action);

    /**
     * 订阅一个 SSE 端点。订阅由宿主统一托管：
     * 切换分段、重新加载或 Activity 销毁时会被自动取消，
     * 页面不需要自己保存和释放。
     */
    SseClient.Subscription subscribe(String path, SseClient.Listener listener);

    /** 重新加载当前页面。 */
    void reload();

    /** 跳到另一个分段，标题需与该分段一致。 */
    void navigate(String tabTitle);

    void toast(String message);

    void showError(String message);

    <T> void runInBackground(PanelTask<T> work, PanelSuccess<T> onSuccess);

    <T> void runInBackground(PanelTask<T> work, PanelSuccess<T> onSuccess,
                             PanelFailure onFailure);

    /**
     * 在内置浏览器里打开本机 WebUI 的同源路径。
     * path 需要带前导斜杠，例如 {@code /webui/file_manager}。
     * 只用于必须网页化的功能：文件管理、终端、接口调试、插件自带页面。
     */
    void openWebPanel(String path);

    /** 切到 App 内置的原生终端页。 */
    void openTerminal();

    /** 打开 AstrBot 面板。 */
    void openAstrBot();

    interface PanelTask<T> {
        T run() throws Exception;
    }

    interface PanelSuccess<T> {
        void onSuccess(T value);
    }

    interface PanelFailure {
        void onFailure(String message);
    }
}
