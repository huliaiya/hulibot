package com.hulibot.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * 开机自启：设备重启后重新拉起运行环境前台服务，实现保活。
 * 仅在用户首次启动过应用（rootfs 已安装）后才有意义。
 */
public class BootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent == null ? null : intent.getAction();
        // 覆盖安装完成后立即拉起运行环境，不需要用户再手动打开 App。
        boolean replaced = Intent.ACTION_MY_PACKAGE_REPLACED.equals(action);
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action) && !replaced) {
            return;
        }
        boolean autoStart = context.getSharedPreferences(MainActivity.PREFS, Context.MODE_PRIVATE)
                .getBoolean(MainActivity.KEY_RUNTIME_AUTOSTART, true);
        if (!autoStart) {
            RuntimeLog.append(context, "[boot] 运行环境自动启动已关闭，跳过本次启动");
            return;
        }
        RuntimeLog.append(context, replaced
                ? "[update] 应用已覆盖安装，重新启动运行环境"
                : "[boot] 开机完成，启动运行环境");
        Intent service = new Intent(context, HulibotService.class);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(service);
            } else {
                context.startService(service);
            }
        } catch (Exception ignored) {
        }
    }
}
