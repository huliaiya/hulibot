package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.text.InputType;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.ui.Miui;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * 系统配置页。
 *
 * 本身是二级入口：未选子页时展示子页列表，选中后渲染对应子页并提供返回。
 * 需要文件选择器或浏览器能力的子项（配置导入、字体上传、Passkey）给出
 * 内置浏览器入口，其余全部原生读写。
 */
public final class ConfigPage implements PanelPage {

    private static final class Entry {
        final String key;
        final String title;
        final String subtitle;

        Entry(String key, String title, String subtitle) {
            this.key = key;
            this.title = title;
            this.subtitle = subtitle;
        }
    }

    private static final Entry[] ENTRIES = {
            new Entry("server", "服务器设置", "监听地址、端口、登录限速与访问控制"),
            new Entry("virtual_hardware", "虚拟硬件", "上报给 QQ 的设备型号与性能参数"),
            new Entry("ssl", "SSL 证书", "上传或删除 HTTPS 证书与私钥"),
            new Entry("webui", "WebUI 安全", "两步验证、访问令牌与 Passkey"),
            new Entry("change_password", "修改密码", "更换面板访问令牌"),
            new Entry("login", "登录设置", "快速登录账号与自动登录"),
            new Entry("bypass", "绕过设置", "Hook、Window、Module 等绕过开关"),
            new Entry("core", "核心设置", "日志、对时与错误日志保留"),
            new Entry("onebot", "OneBot 配置", "网络适配器与消息格式"),
            new Entry("backup", "配置备份", "导出与导入配置包"),
            new Entry("theme", "主题设置", "面板主题与自定义字体"),
    };

    /** 当前子页，null 表示停留在入口列表。 */
    private String sub;

    @Override
    public String title() {
        return "配置";
    }

    @Override
    public boolean needsLoad() {
        return sub != null;
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        String token = host.token();
        if (sub == null) {
            return new JSONObject();
        }
        JSONObject data = new JSONObject();
        switch (sub) {
            case "server":
            case "virtual_hardware":
                data.put("webui", PanelClient.webuiConfig(token));
                break;
            case "ssl":
                data.put("ssl", PanelClient.sslStatus(token));
                break;
            case "webui":
                data.put("twoFactor", PanelClient.twoFactorStatus(token));
                break;
            case "login":
                data.put("autoLogin", PanelClient.autoLoginAccount(token));
                data.put("quickList", PanelClient.quickLoginListNew(token));
                break;
            case "bypass":
                data.put("config", PanelClient.hulibotConfig(token));
                break;
            case "core":
                data.put("config", PanelClient.uinConfig(token));
                break;
            case "theme":
                data.put("theme", PanelClient.theme(token));
                data.put("font", PanelClient.webuiFontExists(token));
                break;
            default:
                break;
        }
        return data;
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        if (sub == null) {
            renderHub(host, body);
            return;
        }
        Context context = host.context();
        LinearLayout back = PanelUi.card(context);
        back.addView(PanelUi.actionRow(context, "返回配置列表", "当前：" + titleOf(sub),
                v -> {
                    sub = null;
                    host.reload();
                }));
        body.addView(back);

        switch (sub) {
            case "server":
                renderServer(host, body, data.optJSONObject("webui"));
                break;
            case "virtual_hardware":
                renderHardware(host, body, data.optJSONObject("webui"));
                break;
            case "ssl":
                renderSsl(host, body, data.optJSONObject("ssl"));
                break;
            case "webui":
                renderWebuiSecurity(host, body, data.optJSONObject("twoFactor"));
                break;
            case "change_password":
                renderChangePassword(host, body);
                break;
            case "login":
                renderLogin(host, body, data);
                break;
            case "bypass":
                renderBypass(host, body, data.optJSONObject("config"));
                break;
            case "core":
                renderCore(host, body, data.optJSONObject("config"));
                break;
            case "onebot":
                renderOnebotEntry(host, body);
                break;
            case "backup":
                renderBackup(host, body);
                break;
            case "theme":
                renderTheme(host, body, data);
                break;
            default:
                body.addView(PanelUi.emptyCard(context, "未知子页"));
                break;
        }
    }

    private static String titleOf(String key) {
        for (Entry entry : ENTRIES) {
            if (entry.key.equals(key)) {
                return entry.title;
            }
        }
        return key;
    }

    private void renderHub(PanelHost host, LinearLayout body) {
        Context context = host.context();
        LinearLayout card = PanelUi.card(context);
        for (int i = 0; i < ENTRIES.length; i++) {
            Entry entry = ENTRIES[i];
            card.addView(PanelUi.actionRow(context, entry.title, entry.subtitle, v -> {
                sub = entry.key;
                host.reload();
            }));
            if (i < ENTRIES.length - 1) {
                card.addView(PanelUi.divider(context));
            }
        }
        body.addView(card);
    }

    // ------------------------------------------------------------------
    // 服务器设置
    // ------------------------------------------------------------------

    private void renderServer(PanelHost host, LinearLayout body, JSONObject config) {
        Context context = host.context();
        if (config == null) {
            body.addView(PanelUi.emptyCard(context, "读取 WebUI 配置失败"));
            return;
        }
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.actionRow(context, "监听地址",
                config.optString("host", ""), v -> editText(host, "监听地址",
                        config.optString("host", ""), value -> {
                            JSONObject patch = new JSONObject();
                            PanelUi.put(patch, "host", value);
                            saveWebui(host, patch);
                        })));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "监听端口",
                String.valueOf(config.optInt("port", 0)), v -> editNumber(host, "监听端口",
                        config.optLong("port", 0), value -> {
                            JSONObject patch = new JSONObject();
                            PanelUi.put(patch, "port", value);
                            saveWebui(host, patch);
                        })));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "登录速率限制",
                String.valueOf(config.optLong("loginRate", 0)), v -> editNumber(host,
                        "登录速率限制", config.optLong("loginRate", 0), value -> {
                            JSONObject patch = new JSONObject();
                            PanelUi.put(patch, "loginRate", value);
                            saveWebui(host, patch);
                        })));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.switchRow(context, "禁用 WebUI",
                config.optBoolean("disableWebUI", false), true, (view, checked) -> {
                    JSONObject patch = new JSONObject();
                    PanelUi.put(patch, "disableWebUI", checked);
                    saveWebui(host, patch);
                }));
        card.addView(PanelUi.divider(context));
        String mode = config.optString("accessControlMode", "none");
        card.addView(PanelUi.actionRow(context, "访问控制模式", mode,
                v -> showAccessMode(host, mode)));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.switchRow(context, "启用 X-Forwarded-For",
                config.optBoolean("enableXForwardedFor", false), true, (view, checked) -> {
                    JSONObject patch = new JSONObject();
                    PanelUi.put(patch, "enableXForwardedFor", checked);
                    saveWebui(host, patch);
                }));
        body.addView(card);

        body.addView(PanelUi.sectionTitle(context, "名单"));
        LinearLayout lists = PanelUi.card(context);
        lists.addView(PanelUi.actionRow(context, "IP 白名单",
                joinArray(config.optJSONArray("ipWhitelist")), v -> editText(host,
                        "IP 白名单（逗号分隔）", joinArray(config.optJSONArray("ipWhitelist")),
                        value -> {
                            JSONObject patch = new JSONObject();
                            PanelUi.put(patch, "ipWhitelist", split(value));
                            saveWebui(host, patch);
                        })));
        lists.addView(PanelUi.divider(context));
        lists.addView(PanelUi.actionRow(context, "IP 黑名单",
                joinArray(config.optJSONArray("ipBlacklist")), v -> editText(host,
                        "IP 黑名单（逗号分隔）", joinArray(config.optJSONArray("ipBlacklist")),
                        value -> {
                            JSONObject patch = new JSONObject();
                            PanelUi.put(patch, "ipBlacklist", split(value));
                            saveWebui(host, patch);
                        })));
        body.addView(lists);

        body.addView(PanelUi.sectionTitle(context, "当前访问"));
        LinearLayout ip = PanelUi.card(context);
        ip.addView(PanelUi.tapRow(context, "查看客户端 IP",
                "确认面板识别到的来源地址", v -> host.runInBackground(
                        () -> PanelClient.clientIp(host.token()),
                        result -> host.toast("客户端 IP：" + PanelUi.describe(result.opt("ip"))),
                        error -> host.showError("读取失败：" + error))));
        body.addView(ip);
    }

    private void showAccessMode(PanelHost host, String current) {
        String[] values = {"none", "whitelist", "blacklist"};
        new AlertDialog.Builder(host.context())
                .setTitle("访问控制模式")
                .setItems(values, (dialog, which) -> {
                    JSONObject patch = new JSONObject();
                    PanelUi.put(patch, "accessControlMode", values[which]);
                    saveWebui(host, patch);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private void saveWebui(PanelHost host, JSONObject patch) {
        host.runInBackground(() -> {
            PanelClient.updateWebuiConfig(host.token(), patch);
            return Boolean.TRUE;
        }, ok -> {
            host.toast("配置已保存");
            host.reload();
        }, error -> {
            host.showError("保存失败：" + error);
            host.reload();
        });
    }

    // ------------------------------------------------------------------
    // 虚拟硬件
    // ------------------------------------------------------------------

    private void renderHardware(PanelHost host, LinearLayout body, JSONObject config) {
        Context context = host.context();
        JSONObject source = config == null ? null : config.optJSONObject("virtualHardware");
        final JSONObject hardware = source == null ? new JSONObject() : source;
        final JSONObject target = hardware;
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.switchRow(context, "启用虚拟硬件",
                hardware.optBoolean("enabled", false), true, (view, checked) -> {
                    PanelUi.put(target, "enabled", checked);
                    saveHardware(host, target);
                }));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "CPU 型号",
                hardware.optString("cpuModel", ""), v -> editText(host, "CPU 型号",
                        hardware.optString("cpuModel", ""), value -> {
                            PanelUi.put(target, "cpuModel", value);
                            saveHardware(host, target);
                        })));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "CPU 核心数",
                String.valueOf(hardware.optLong("cpuCores", 0)), v -> editNumber(host,
                        "CPU 核心数", hardware.optLong("cpuCores", 0), value -> {
                            PanelUi.put(target, "cpuCores", value);
                            saveHardware(host, target);
                        })));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "CPU 主频（GHz）",
                String.valueOf(hardware.optDouble("cpuSpeedGHz", 0)), v -> editText(host,
                        "CPU 主频（GHz）", String.valueOf(hardware.optDouble("cpuSpeedGHz", 0)),
                        value -> {
                            PanelUi.put(target, "cpuSpeedGHz", parseDouble(value));
                            saveHardware(host, target);
                        })));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "内存总量（MB）",
                String.valueOf(hardware.optLong("memoryTotalMB", 0)), v -> editNumber(host,
                        "内存总量（MB）", hardware.optLong("memoryTotalMB", 0), value -> {
                            PanelUi.put(target, "memoryTotalMB", value);
                            saveHardware(host, target);
                        })));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "架构",
                hardware.optString("arch", ""), v -> editText(host, "架构",
                        hardware.optString("arch", ""), value -> {
                            PanelUi.put(target, "arch", value);
                            saveHardware(host, target);
                        })));
        body.addView(card);
    }

    private void saveHardware(PanelHost host, JSONObject hardware) {
        JSONObject patch = new JSONObject();
        PanelUi.put(patch, "virtualHardware", hardware);
        saveWebui(host, patch);
    }

    // ------------------------------------------------------------------
    // SSL
    // ------------------------------------------------------------------

    private void renderSsl(PanelHost host, LinearLayout body, JSONObject ssl) {
        Context context = host.context();
        if (ssl == null) {
            body.addView(PanelUi.emptyCard(context, "读取证书状态失败"));
            return;
        }
        boolean enabled = ssl.optBoolean("enabled", false);
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.valueRow(context, "HTTPS", enabled ? "已启用" : "未启用"));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.valueRow(context, "证书文件",
                ssl.optBoolean("certExists", false) ? "已存在" : "缺失"));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.valueRow(context, "私钥文件",
                ssl.optBoolean("keyExists", false) ? "已存在" : "缺失"));
        body.addView(card);

        LinearLayout actions = PanelUi.card(context);
        actions.addView(PanelUi.actionRow(context, "上传证书",
                "粘贴 PEM 格式的证书与私钥", v -> showCertDialog(host, ssl)));
        actions.addView(PanelUi.divider(context));
        actions.addView(PanelUi.tapRow(context, "删除证书",
                "删除后 WebUI 会回退到 HTTP", v -> new AlertDialog.Builder(context)
                        .setTitle("删除证书")
                        .setMessage("确定删除证书与私钥？删除后需要重启 WebUI 才会生效。")
                        .setPositiveButton("删除", (dialog, which) -> host.runInBackground(() -> {
                            PanelClient.deleteSslCert(host.token());
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("证书已删除");
                            host.reload();
                        }, error -> host.showError("删除失败：" + error)))
                        .setNegativeButton("取消", null)
                        .show()));
        body.addView(actions);
    }

    private void showCertDialog(PanelHost host, JSONObject ssl) {
        Context context = host.context();
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 20);
        form.setPadding(pad, Miui.dp(context, 8), pad, 0);

        EditText cert = PanelUi.multilineInput(context, "证书内容（-----BEGIN CERTIFICATE-----）");
        cert.setText(ssl.optString("certContent", ""));
        form.addView(cert, PanelUi.topMargin(context, 10));
        EditText key = PanelUi.multilineInput(context, "私钥内容（-----BEGIN PRIVATE KEY-----）");
        key.setText(ssl.optString("keyContent", ""));
        form.addView(key, PanelUi.topMargin(context, 10));

        new AlertDialog.Builder(context)
                .setTitle("上传证书")
                .setView(form)
                .setPositiveButton("保存", (dialog, which) -> {
                    String certValue = cert.getText().toString().trim();
                    String keyValue = key.getText().toString().trim();
                    if (certValue.isEmpty() || keyValue.isEmpty()) {
                        host.toast("证书与私钥都不能为空");
                        return;
                    }
                    host.runInBackground(() -> {
                        PanelClient.uploadSslCert(host.token(), certValue, keyValue);
                        return Boolean.TRUE;
                    }, ok -> {
                        host.toast("证书已上传，重启 WebUI 后生效");
                        host.reload();
                    }, error -> host.showError("上传失败：" + error));
                })
                .setNegativeButton("取消", null)
                .show();
    }

    // ------------------------------------------------------------------
    // WebUI 安全
    // ------------------------------------------------------------------

    private void renderWebuiSecurity(PanelHost host, LinearLayout body, JSONObject twoFactor) {
        Context context = host.context();
        boolean enabled = twoFactor != null && twoFactor.optBoolean("enable2FA", false);
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.valueRow(context, "两步验证", enabled ? "已启用" : "未启用"));
        card.addView(PanelUi.divider(context));
        if (enabled) {
            card.addView(PanelUi.tapRow(context, "关闭两步验证",
                    "需要提供当前动态口令", v -> editText(host, "动态口令", "", code -> {
                        host.runInBackground(() -> {
                            PanelClient.twoFactorDisable(host.token(), code);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("两步验证已关闭");
                            host.reload();
                        }, error -> host.showError("关闭失败：" + error));
                    })));
        } else {
            card.addView(PanelUi.actionRow(context, "启用两步验证",
                    "生成密钥后用验证器扫码", v -> startTwoFactor(host)));
        }
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "Passkey",
                "通行密钥依赖浏览器能力，在内置浏览器中配置",
                v -> host.openWebPanel("/webui/config?tab=webui")));
        body.addView(card);
    }

    private void startTwoFactor(PanelHost host) {
        host.runInBackground(() -> PanelClient.twoFactorGenerateSecret(host.token()), result -> {
            String secret = result == null ? "" : result.optString("secret", "");
            String otpauth = result == null ? "" : result.optString("otpauth", "");
            Context context = host.context();
            LinearLayout form = new LinearLayout(context);
            form.setOrientation(LinearLayout.VERTICAL);
            int pad = Miui.dp(context, 20);
            form.setPadding(pad, Miui.dp(context, 8), pad, 0);
            form.addView(PanelUi.noteRow(context,
                    "密钥：" + (secret.isEmpty() ? "未取到" : secret)
                            + "\n\n用验证器扫描或手动录入上面的密钥，然后填写动态口令。"
                            + (otpauth.isEmpty() ? "" : "\n\n" + otpauth)));
            EditText code = PanelUi.input(context, "动态口令");
            code.setInputType(InputType.TYPE_CLASS_NUMBER);
            form.addView(code, PanelUi.topMargin(context, 10));

            new AlertDialog.Builder(context)
                    .setTitle("启用两步验证")
                    .setView(form)
                    .setPositiveButton("启用", (dialog, which) -> {
                        String value = code.getText().toString().trim();
                        if (value.isEmpty()) {
                            host.toast("请填写动态口令");
                            return;
                        }
                        host.runInBackground(() -> {
                            PanelClient.twoFactorEnable(host.token(), secret, value);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("两步验证已启用");
                            host.reload();
                        }, error -> host.showError("启用失败：" + error));
                    })
                    .setNegativeButton("取消", null)
                    .show();
        }, error -> host.showError("生成密钥失败：" + error));
    }

    private void renderChangePassword(PanelHost host, LinearLayout body) {
        Context context = host.context();
        LinearLayout form = PanelUi.card(context);
        EditText oldToken = PanelUi.input(context, "当前令牌");
        form.addView(oldToken, cardFieldParams(context, 14, 0));
        EditText newToken = PanelUi.input(context, "新令牌");
        form.addView(newToken, cardFieldParams(context, 10, 0));
        form.addView(PanelUi.noteRow(context,
                "修改后 App 内的面板令牌会失效，需要同步更新 webui.json。"));
        form.addView(PanelUi.pillButton(context, "保存", true, v -> {
            String oldValue = oldToken.getText().toString().trim();
            String newValue = newToken.getText().toString().trim();
            if (oldValue.isEmpty() || newValue.isEmpty()) {
                host.toast("请填写当前令牌与新令牌");
                return;
            }
            host.runInBackground(() -> {
                PanelClient.updateToken(host.token(), oldValue, newValue);
                return Boolean.TRUE;
            }, ok -> {
                host.toast("令牌已更新，请同步修改 webui.json");
                host.reload();
            }, error -> host.showError("修改失败：" + error));
        }), cardFieldParams(context, 14, 18));
        body.addView(form);
    }

    private static LinearLayout.LayoutParams cardFieldParams(Context context, int topDp, int bottomDp) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.leftMargin = Miui.dp(context, 18);
        params.rightMargin = Miui.dp(context, 18);
        params.topMargin = Miui.dp(context, topDp);
        params.bottomMargin = Miui.dp(context, bottomDp);
        return params;
    }

    // ------------------------------------------------------------------
    // 登录设置
    // ------------------------------------------------------------------

    private void renderLogin(PanelHost host, LinearLayout body, JSONObject data) {
        Context context = host.context();
        JSONObject auto = data.optJSONObject("autoLogin");
        String current = auto == null ? "" : PanelUi.describe(auto.opt("uin"));

        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.actionRow(context, "自动登录账号",
                current.isEmpty() ? "未设置" : current, v -> editText(host,
                        "自动登录 QQ 号", current, value -> host.runInBackground(() -> {
                            PanelClient.setAutoLoginAccount(host.token(), value);
                            return Boolean.TRUE;
                        }, ok -> {
                            host.toast("已保存");
                            host.reload();
                        }, error -> host.showError("保存失败：" + error)))));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "快速登录列表",
                "选择已登录过的账号直接登录", v -> showQuickLogin(host, data)));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.tapRow(context, "重启 hulibot",
                "应用登录与配置变更", v -> host.runInBackground(() -> {
                    PanelClient.restartProcess(host.token());
                    return Boolean.TRUE;
                }, ok -> host.toast("已请求重启"), error -> host.showError("重启失败：" + error))));
        body.addView(card);
    }

    private void showQuickLogin(PanelHost host, JSONObject data) {
        Context context = host.context();
        JSONObject list = data.optJSONObject("quickList");
        JSONArray accounts = list == null ? null : list.optJSONArray("data");
        if (accounts == null) {
            accounts = new JSONArray();
        }
        List<String> uins = new ArrayList<>();
        for (int i = 0; i < accounts.length(); i++) {
            JSONObject account = accounts.optJSONObject(i);
            if (account == null) {
                String value = accounts.optString(i, "");
                if (!value.isEmpty()) {
                    uins.add(value);
                }
                continue;
            }
            String uin = account.optString("uin", "");
            if (!uin.isEmpty()) {
                uins.add(uin);
            }
        }
        if (uins.isEmpty()) {
            host.toast("没有可快速登录的账号");
            return;
        }
        String[] labels = uins.toArray(new String[0]);
        new AlertDialog.Builder(context)
                .setTitle("快速登录")
                .setItems(labels, (dialog, which) -> host.runInBackground(() -> {
                    PanelClient.quickLogin(host.token(), labels[which]);
                    return Boolean.TRUE;
                }, ok -> {
                    host.toast("已发起快速登录");
                    host.reload();
                }, error -> host.showError("登录失败：" + error)))
                .setNegativeButton("取消", null)
                .show();
    }

    // ------------------------------------------------------------------
    // 绕过设置
    // ------------------------------------------------------------------

    private void renderBypass(PanelHost host, LinearLayout body, JSONObject config) {
        Context context = host.context();
        if (config == null) {
            body.addView(PanelUi.emptyCard(context, "读取配置失败"));
            return;
        }
        JSONObject bypass = config.optJSONObject("bypass");
        if (bypass == null) {
            bypass = new JSONObject();
        }
        final JSONObject target = bypass;
        final JSONObject wrapper = config;

        LinearLayout card = PanelUi.card(context);
        String[] keys = {"hook", "window", "module", "process", "container", "js"};
        String[] labels = {"Hook", "Window", "Module", "Process", "Container", "JS"};
        for (int i = 0; i < keys.length; i++) {
            final String key = keys[i];
            card.addView(PanelUi.switchRow(context, labels[i],
                    target.optBoolean(key, false), true, (view, checked) -> {
                        PanelUi.put(target, key, checked);
                        saveHulibot(host, wrapper);
                    }));
            if (i < keys.length - 1) {
                card.addView(PanelUi.divider(context));
            }
        }
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.switchRow(context, "o3HookMode",
                config.optInt("o3HookMode", 0) == 1, true, (view, checked) -> {
                    PanelUi.put(wrapper, "o3HookMode", checked ? 1 : 0);
                    saveHulibot(host, wrapper);
                }));
        body.addView(card);
    }

    private void saveHulibot(PanelHost host, JSONObject config) {
        final String payload = config.toString();
        host.runInBackground(() -> {
            PanelClient.saveHulibotConfig(host.token(), new JSONObject(payload));
            return Boolean.TRUE;
        }, ok -> {
            host.toast("配置已保存");
            host.reload();
        }, error -> {
            host.showError("保存失败：" + error);
            host.reload();
        });
    }

    // ------------------------------------------------------------------
    // 核心设置
    // ------------------------------------------------------------------

    private void renderCore(PanelHost host, LinearLayout body, JSONObject config) {
        Context context = host.context();
        if (config == null) {
            body.addView(PanelUi.emptyCard(context, "读取配置失败"));
            return;
        }
        final JSONObject target = config;
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.switchRow(context, "自动对时",
                config.optBoolean("autoTimeSync", true), true, (view, checked) -> {
                    PanelUi.put(target, "autoTimeSync", checked);
                    saveUin(host, target);
                }));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.switchRow(context, "文件日志",
                config.optBoolean("fileLog", false), true, (view, checked) -> {
                    PanelUi.put(target, "fileLog", checked);
                    saveUin(host, target);
                }));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.switchRow(context, "控制台日志",
                config.optBoolean("consoleLog", true), true, (view, checked) -> {
                    PanelUi.put(target, "consoleLog", checked);
                    saveUin(host, target);
                }));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.switchRow(context, "错误日志",
                config.optBoolean("errorLog", true), true, (view, checked) -> {
                    PanelUi.put(target, "errorLog", checked);
                    saveUin(host, target);
                }));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "错误日志保留天数",
                String.valueOf(config.optLong("errorLogRetentionDays", 7)),
                v -> editNumber(host, "错误日志保留天数",
                        config.optLong("errorLogRetentionDays", 7), value -> {
                            PanelUi.put(target, "errorLogRetentionDays", value);
                            saveUin(host, target);
                        })));
        body.addView(card);
    }

    private void saveUin(PanelHost host, JSONObject config) {
        final String payload = config.toString();
        host.runInBackground(() -> {
            PanelClient.saveUinConfig(host.token(), new JSONObject(payload));
            return Boolean.TRUE;
        }, ok -> {
            host.toast("配置已保存");
            host.reload();
        }, error -> {
            host.showError("保存失败：" + error);
            host.reload();
        });
    }

    // ------------------------------------------------------------------
    // OneBot / 备份 / 主题
    // ------------------------------------------------------------------

    private void renderOnebotEntry(PanelHost host, LinearLayout body) {
        Context context = host.context();
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.actionRow(context, "打开网络配置",
                "OneBot 适配器与消息格式在「网络」分段维护", v -> host.navigate("网络")));
        body.addView(card);
    }

    private void renderBackup(PanelHost host, LinearLayout body) {
        Context context = host.context();
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.actionRow(context, "导出配置",
                "打包当前配置并保存到应用外部目录", v -> exportConfig(host)));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.actionRow(context, "导入配置",
                "需要选择本地文件，在内置浏览器中完成", v -> host.openWebPanel(
                        "/webui/config?tab=backup")));
        body.addView(card);
    }

    private void exportConfig(PanelHost host) {
        host.runInBackground(() -> {
            byte[] content = PanelClient.exportConfig(host.token());
            File dir = host.context().getExternalFilesDir("backup");
            if (dir == null) {
                throw new java.io.IOException("无法访问应用外部目录");
            }
            if (!dir.exists() && !dir.mkdirs()) {
                throw new java.io.IOException("无法创建备份目录");
            }
            File target = new File(dir, "hulibot-config-" + System.currentTimeMillis() + ".zip");
            try (FileOutputStream out = new FileOutputStream(target)) {
                out.write(content);
            }
            return target.getAbsolutePath();
        }, path -> host.toast("已导出到 " + path),
                error -> host.showError("导出失败：" + error));
    }

    private void renderTheme(PanelHost host, LinearLayout body, JSONObject data) {
        Context context = host.context();
        JSONObject theme = data.optJSONObject("theme");
        JSONObject font = data.optJSONObject("font");

        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.valueRow(context, "当前主题",
                theme == null ? "默认" : theme.optString("name", "默认")));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.valueRow(context, "自定义字体",
                font != null && font.optBoolean("exists", false) ? "已上传" : "未上传"));
        body.addView(card);

        LinearLayout actions = PanelUi.card(context);
        actions.addView(PanelUi.actionRow(context, "主题编辑器",
                "配色与字体需要可视化编辑，在内置浏览器中打开",
                v -> host.openWebPanel("/webui/config?tab=theme")));
        body.addView(actions);
    }

    // ------------------------------------------------------------------
    // 输入对话框
    // ------------------------------------------------------------------

    private interface OnText {
        void accept(String value);
    }

    private interface OnNumber {
        void accept(long value);
    }

    private void editText(PanelHost host, String title, String current, OnText callback) {
        Context context = host.context();
        EditText input = PanelUi.input(context, title);
        input.setText(current == null ? "" : current);
        new AlertDialog.Builder(context)
                .setTitle(title)
                .setView(input)
                .setPositiveButton("保存", (dialog, which) ->
                        callback.accept(input.getText().toString().trim()))
                .setNegativeButton("取消", null)
                .show();
    }

    private void editNumber(PanelHost host, String title, long current, OnNumber callback) {
        Context context = host.context();
        EditText input = PanelUi.input(context, title);
        input.setInputType(InputType.TYPE_CLASS_NUMBER);
        input.setText(String.valueOf(current));
        new AlertDialog.Builder(context)
                .setTitle(title)
                .setView(input)
                .setPositiveButton("保存", (dialog, which) -> {
                    long value;
                    try {
                        value = Long.parseLong(input.getText().toString().trim());
                    } catch (NumberFormatException e) {
                        value = 0L;
                    }
                    callback.accept(value);
                })
                .setNegativeButton("取消", null)
                .show();
    }

    private static String joinArray(JSONArray array) {
        if (array == null) {
            return "";
        }
        StringBuilder builder = new StringBuilder();
        for (int i = 0; i < array.length(); i++) {
            if (builder.length() > 0) {
                builder.append(", ");
            }
            builder.append(array.optString(i, ""));
        }
        return builder.toString();
    }

    private static JSONArray split(String value) {
        JSONArray array = new JSONArray();
        for (String part : value.split(",")) {
            String trimmed = part.trim();
            if (!trimmed.isEmpty()) {
                array.put(trimmed);
            }
        }
        return array;
    }

    private static double parseDouble(String value) {
        try {
            return Double.parseDouble(value.trim());
        } catch (NumberFormatException e) {
            return 0d;
        }
    }
}
