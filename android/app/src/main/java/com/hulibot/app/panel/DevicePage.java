package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.ui.Miui;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 设备指纹页。
 *
 * 暴露 QQLogin 里整组 GUID / MAC / MachineId 接口：查看当前值、手动写入、
 * 创建备份、从备份恢复以及重置设备标识。这些接口前端页面没有入口，
 * 只在原生面板里提供。
 */
public final class DevicePage implements PanelPage {

    @Override
    public String title() {
        return "设备";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        String token = host.token();
        JSONObject data = new JSONObject();
        putQuietly(data, "platform", () -> PanelClient.platformInfo(token));
        putQuietly(data, "guid", () -> PanelClient.deviceGuid(token));
        putQuietly(data, "guidBackups", () -> PanelClient.guidBackups(token));
        putQuietly(data, "linuxMac", () -> PanelClient.linuxMac(token));
        putQuietly(data, "linuxMachineId", () -> PanelClient.linuxMachineId(token));
        putQuietly(data, "linuxBackups", () -> PanelClient.linuxMachineInfoBackups(token));
        putQuietly(data, "macInfo", () -> PanelClient.macGuidInfo(token));
        putQuietly(data, "macBackups", () -> PanelClient.macInfoBackups(token));
        return data;
    }

    private interface Loader {
        Object load() throws Exception;
    }

    private static void putQuietly(JSONObject target, String key, Loader loader) {
        try {
            PanelUi.put(target, key, loader.load());
        } catch (Exception e) {
            // 当前平台不适用的接口直接留空，渲染时显示为「不适用」。
        }
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();

        JSONObject platform = data.optJSONObject("platform");
        String platformName = platform == null ? "" : platform.optString("platform", "");

        body.addView(PanelUi.sectionTitle(context, "平台"));
        LinearLayout platformCard = PanelUi.card(context);
        platformCard.addView(PanelUi.valueRow(context, "当前平台",
                platformName.isEmpty() ? "未知" : platformName));
        body.addView(platformCard);

        body.addView(PanelUi.sectionTitle(context, "设备 GUID"));
        JSONObject guid = data.optJSONObject("guid");
        String guidValue = guid == null ? "" : PanelUi.describe(guid.opt("guid"));
        LinearLayout guidCard = PanelUi.card(context);
        guidCard.addView(PanelUi.actionRow(context, "当前 GUID",
                guidValue.isEmpty() ? "未知" : guidValue, v -> editText(host, "写入 GUID",
                        guidValue, value -> host.runInBackground(() -> {
                            PanelClient.setDeviceGuid(host.token(), value);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("GUID 已写入");
                            host.reload();
                        }, error -> host.showError("写入失败：" + error)))));
        guidCard.addView(PanelUi.divider(context));
        guidCard.addView(PanelUi.tapRow(context, "创建 GUID 备份",
                "把当前 GUID 存成一份可恢复的备份", v -> editText(host, "备份名称", "",
                        name -> host.runInBackground(() -> {
                            PanelClient.createGuidBackup(host.token(), name);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("备份已创建");
                            host.reload();
                        }, error -> host.showError("备份失败：" + error)))));
        guidCard.addView(PanelUi.divider(context));
        guidCard.addView(PanelUi.actionRow(context, "从备份恢复",
                describeBackups(data.optJSONObject("guidBackups")),
                v -> pickBackup(host, data.optJSONObject("guidBackups"), "恢复 GUID 备份",
                        name -> host.runInBackground(() -> {
                            PanelClient.restoreGuidBackup(host.token(), name);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("已恢复");
                            host.reload();
                        }, error -> host.showError("恢复失败：" + error)))));
        guidCard.addView(PanelUi.divider(context));
        guidCard.addView(PanelUi.tapRow(context, "重置设备标识",
                "重新生成设备 ID，可能触发安全验证", v -> confirmReset(host, "重置设备标识",
                        () -> PanelClient.resetDeviceId(host.token()))));
        body.addView(guidCard);

        body.addView(PanelUi.sectionTitle(context, "Linux 标识"));
        JSONObject linuxMac = data.optJSONObject("linuxMac");
        JSONObject linuxMachineId = data.optJSONObject("linuxMachineId");
        LinearLayout linuxCard = PanelUi.card(context);
        String mac = linuxMac == null ? "" : PanelUi.describe(linuxMac.opt("mac"));
        linuxCard.addView(PanelUi.actionRow(context, "MAC 地址",
                mac.isEmpty() ? "不适用" : mac, v -> editText(host, "写入 MAC 地址", mac,
                        value -> host.runInBackground(() -> {
                            PanelClient.setLinuxMac(host.token(), value);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("MAC 已写入");
                            host.reload();
                        }, error -> host.showError("写入失败：" + error)))));
        linuxCard.addView(PanelUi.divider(context));
        String machineId = linuxMachineId == null ? ""
                : PanelUi.describe(linuxMachineId.opt("machineId"));
        linuxCard.addView(PanelUi.valueRow(context, "机器码",
                machineId.isEmpty() ? "不适用" : machineId));
        linuxCard.addView(PanelUi.divider(context));
        linuxCard.addView(PanelUi.tapRow(context, "重新计算 GUID",
                "按当前 MAC 与机器码推导 GUID", v -> host.runInBackground(
                        () -> PanelClient.computeLinuxGuid(host.token()),
                        result -> showResult(host, "计算结果", PanelUi.describe(result)),
                        error -> host.showError("计算失败：" + error))));
        linuxCard.addView(PanelUi.divider(context));
        linuxCard.addView(PanelUi.tapRow(context, "创建机器信息备份",
                "备份 MAC 与机器码", v -> editText(host, "备份名称", "", name ->
                        host.runInBackground(() -> {
                            PanelClient.createLinuxMachineInfoBackup(host.token(), name);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("备份已创建");
                            host.reload();
                        }, error -> host.showError("备份失败：" + error)))));
        linuxCard.addView(PanelUi.divider(context));
        linuxCard.addView(PanelUi.actionRow(context, "从备份恢复",
                describeBackups(data.optJSONObject("linuxBackups")),
                v -> pickBackup(host, data.optJSONObject("linuxBackups"), "恢复机器信息",
                        name -> host.runInBackground(() -> {
                            PanelClient.restoreLinuxMachineInfoBackup(host.token(), name);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("已恢复");
                            host.reload();
                        }, error -> host.showError("恢复失败：" + error)))));
        linuxCard.addView(PanelUi.divider(context));
        linuxCard.addView(PanelUi.tapRow(context, "重置 Linux 设备标识",
                "重新生成 Linux 侧设备 ID", v -> confirmReset(host, "重置 Linux 设备标识",
                        () -> PanelClient.resetLinuxDeviceId(host.token()))));
        body.addView(linuxCard);

        body.addView(PanelUi.sectionTitle(context, "Mac 标识"));
        JSONObject macInfo = data.optJSONObject("macInfo");
        LinearLayout macCard = PanelUi.card(context);
        macCard.addView(PanelUi.valueRow(context, "机器码",
                macInfo == null ? "不适用" : PanelUi.describe(macInfo.opt("machineId"))));
        macCard.addView(PanelUi.divider(context));
        macCard.addView(PanelUi.valueRow(context, "序列号",
                macInfo == null ? "不适用" : PanelUi.describe(macInfo.opt("sn"))));
        macCard.addView(PanelUi.divider(context));
        macCard.addView(PanelUi.tapRow(context, "读取硬件信息",
                "查看后端识别到的 Mac 硬件参数", v -> host.runInBackground(
                        () -> PanelClient.macHardwareInfo(host.token()),
                        result -> showResult(host, "Mac 硬件信息", PanelUi.describe(result)),
                        error -> host.showError("读取失败：" + error))));
        macCard.addView(PanelUi.divider(context));
        macCard.addView(PanelUi.tapRow(context, "写入机器码",
                "同时写入机器码与序列号", v -> showMacMachineIdDialog(host, macInfo)));
        macCard.addView(PanelUi.divider(context));
        macCard.addView(PanelUi.tapRow(context, "创建 Mac 信息备份",
                "备份机器码与序列号", v -> editText(host, "备份名称", "", name ->
                        host.runInBackground(() -> {
                            PanelClient.createMacInfoBackup(host.token(), name);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("备份已创建");
                            host.reload();
                        }, error -> host.showError("备份失败：" + error)))));
        macCard.addView(PanelUi.divider(context));
        macCard.addView(PanelUi.actionRow(context, "从备份恢复",
                describeBackups(data.optJSONObject("macBackups")),
                v -> pickBackup(host, data.optJSONObject("macBackups"), "恢复 Mac 信息",
                        name -> host.runInBackground(() -> {
                            PanelClient.restoreMacInfoBackup(host.token(), name);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("已恢复");
                            host.reload();
                        }, error -> host.showError("恢复失败：" + error)))));
        macCard.addView(PanelUi.divider(context));
        macCard.addView(PanelUi.tapRow(context, "重置 Mac 设备标识",
                "重新生成 Mac 侧设备 ID", v -> confirmReset(host, "重置 Mac 设备标识",
                        () -> PanelClient.resetMacDeviceId(host.token()))));
        body.addView(macCard);
    }

    private static String describeBackups(JSONObject response) {
        if (response == null) {
            return "不适用";
        }
        Object value = response.opt("backups");
        if (value instanceof JSONArray) {
            JSONArray array = (JSONArray) value;
            return array.length() == 0 ? "暂无备份" : array.length() + " 份备份";
        }
        return "点击选择备份";
    }

    private void pickBackup(PanelHost host, JSONObject response, String title,
                            OnText callback) {
        if (response == null) {
            host.toast("当前平台没有可用备份");
            return;
        }
        Object value = response.opt("backups");
        if (!(value instanceof JSONArray) || ((JSONArray) value).length() == 0) {
            host.toast("暂无备份");
            return;
        }
        JSONArray array = (JSONArray) value;
        String[] names = new String[array.length()];
        for (int i = 0; i < array.length(); i++) {
            Object item = array.opt(i);
            if (item instanceof JSONObject) {
                names[i] = ((JSONObject) item).optString("name",
                        String.valueOf(((JSONObject) item).opt("backupName")));
            } else {
                names[i] = String.valueOf(item);
            }
        }
        new AlertDialog.Builder(host.context())
                .setTitle(title)
                .setItems(names, (dialog, which) -> callback.accept(names[which]))
                .setNegativeButton("取消", null)
                .show();
    }

    private void showMacMachineIdDialog(PanelHost host, JSONObject macInfo) {
        Context context = host.context();
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);
        EditText machineId = PanelUi.input(context, "机器码");
        machineId.setText(macInfo == null ? "" : PanelUi.describe(macInfo.opt("machineId")));
        form.addView(machineId, PanelUi.topMargin(context, 10));
        EditText sn = PanelUi.input(context, "序列号");
        sn.setText(macInfo == null ? "" : PanelUi.describe(macInfo.opt("sn")));
        form.addView(sn, PanelUi.topMargin(context, 10));

        new AlertDialog.Builder(context)
                .setTitle("写入机器码")
                .setView(form)
                .setPositiveButton("保存", (dialog, which) -> {
                    String machineValue = machineId.getText().toString().trim();
                    String snValue = sn.getText().toString().trim();
                    host.runInBackground(() -> {
                        PanelClient.setMacMachineId(host.token(), machineValue, snValue);
                        return Boolean.TRUE;
                    }, ok -> {
                        host.toast("已写入");
                        host.reload();
                    }, error -> host.showError("写入失败：" + error));
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private interface Reset {
        void run() throws Exception;
    }

    private void confirmReset(PanelHost host, String title, Reset reset) {
        new AlertDialog.Builder(host.context())
                .setTitle(title)
                .setMessage("重置后 QQ 会把你识别为新设备，可能需要重新登录或完成安全验证。确定继续？")
                .setPositiveButton("重置", (dialog, which) -> host.runInBackground(() -> {
                    reset.run();
                    return Boolean.TRUE;
                }, ok -> {
                    host.toast("已重置");
                    host.reload();
                }, error -> host.showError("重置失败：" + error)))
                .setNegativeButton("取消", null)
                .show();
    }

    private interface OnText {
        void accept(String value);
    }

    private void editText(PanelHost host, String title, String current, OnText callback) {
        Context context = host.context();
        EditText input = PanelUi.input(context, title);
        input.setText(current == null ? "" : current);
        new AlertDialog.Builder(context)
                .setTitle(title)
                .setView(input)
                .setPositiveButton("确定", (dialog, which) ->
                        callback.accept(input.getText().toString().trim()))
                .setNegativeButton("取消", null)
                .show();
    }

    private void showResult(PanelHost host, String title, String content) {
        Context context = host.context();
        TextView view = PanelUi.mono(context, content, 12);
        view.setPadding(Miui.dp(context, 14), Miui.dp(context, 12),
                Miui.dp(context, 14), Miui.dp(context, 12));
        ScrollView scroll = new ScrollView(context);
        scroll.addView(view);
        new AlertDialog.Builder(context)
                .setTitle(title)
                .setView(scroll)
                .setPositiveButton("关闭", null)
                .show();
    }
}
