package com.hulibot.app.panel;

import android.content.Context;
import android.widget.LinearLayout;

import com.hulibot.app.PanelClient;

import org.json.JSONObject;

/**
 * 关于我们页。
 *
 * 展示当前版本、运行环境与发布信息，并提供设备指纹与登录状态的入口。
 */
public final class AboutPage implements PanelPage {

    @Override
    public String title() {
        return "关于";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        String token = host.token();
        JSONObject data = new JSONObject();
        data.put("version", PanelClient.version(token));
        data.put("deployMode", PanelClient.deployMode(token));
        data.put("qqVersion", PanelClient.qqVersion(token));
        data.put("platform", PanelClient.platformInfo(token));
        data.put("clientIp", PanelClient.clientIp(token));
        try {
            data.put("latestTag", PanelClient.latestTag(token));
        } catch (Exception e) {
            // 外网不可用时不影响本页。
        }
        try {
            data.put("proxy", PanelClient.proxyConfig(token));
        } catch (Exception e) {
            // 同上。
        }
        return data;
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject data = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();

        JSONObject version = data.optJSONObject("version");
        JSONObject deploy = data.optJSONObject("deployMode");
        JSONObject latest = data.optJSONObject("latestTag");

        body.addView(PanelUi.sectionTitle(context, "版本"));
        LinearLayout card = PanelUi.card(context);
        card.addView(PanelUi.valueRow(context, "hulibot 版本",
                version == null ? "未知" : version.optString("version", "未知")));
        card.addView(PanelUi.divider(context));
        String qq = data.optString("qqVersion", "");
        card.addView(PanelUi.valueRow(context, "QQ 版本", qq.isEmpty() ? "未知" : qq));
        card.addView(PanelUi.divider(context));
        card.addView(PanelUi.valueRow(context, "部署方式",
                deploy == null ? "未知" : deploy.optString("mode", "未知")));
        if (latest != null) {
            card.addView(PanelUi.divider(context));
            card.addView(PanelUi.valueRow(context, "最新版本",
                    latest.optString("tagName", latest.optString("tag", "未知"))));
        }
        body.addView(card);

        body.addView(PanelUi.sectionTitle(context, "运行环境"));
        LinearLayout env = PanelUi.card(context);
        JSONObject platform = data.optJSONObject("platform");
        env.addView(PanelUi.valueRow(context, "平台",
                platform == null ? "未知" : platform.optString("platform", "未知")));
        env.addView(PanelUi.divider(context));
        JSONObject clientIp = data.optJSONObject("clientIp");
        env.addView(PanelUi.valueRow(context, "客户端 IP",
                clientIp == null ? "未知" : PanelUi.describe(clientIp.opt("ip"))));
        JSONObject proxy = data.optJSONObject("proxy");
        if (proxy != null) {
            env.addView(PanelUi.divider(context));
            env.addView(PanelUi.valueRow(context, "代理",
                    PanelUi.describe(proxy.opt("proxy")).isEmpty() ? "未启用"
                            : PanelUi.describe(proxy.opt("proxy"))));
        }
        body.addView(env);

        body.addView(PanelUi.sectionTitle(context, "更多"));
        LinearLayout actions = PanelUi.card(context);
        actions.addView(PanelUi.actionRow(context, "设备指纹",
                "GUID、MAC 与机器码的查看、备份与重置", v -> host.navigate("设备")));
        actions.addView(PanelUi.divider(context));
        actions.addView(PanelUi.actionRow(context, "面板登录状态",
                "检查当前令牌是否仍然有效", v -> host.runInBackground(
                        () -> PanelClient.authCheck(host.token()),
                        result -> host.toast("登录状态：" + PanelUi.describe(result)),
                        error -> host.showError("检查失败：" + error))));
        actions.addView(PanelUi.divider(context));
        actions.addView(PanelUi.tapRow(context, "退出面板登录",
                "作废当前凭证，下次请求会重新登录", v -> host.runInBackground(() -> {
                    PanelClient.authLogout(host.token());
                    return Boolean.TRUE;
                }, ok -> {
                    host.toast("已退出，面板会重新登录");
                    host.reload();
                }, error -> host.showError("退出失败：" + error))));
        body.addView(actions);
    }
}
