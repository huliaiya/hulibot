package com.hulibot.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;

/**
 * hulibot 原生面板的领域接口封装。
 *
 * 直接调用本机 WebUI 后端的 JSON 接口，不经过网页渲染，
 * 这样 App 内的面板就是原生界面，WebView 只保留 AstrBot 等网页化的部分。
 *
 * 鉴权沿用 {@link ToolsClient}：明文 token 换 Credential，1 小时过期后自动重登。
 */
final class PanelClient {

    private PanelClient() {
    }

    /**
     * 构造请求体。JSONObject.put 会抛 JSONException，这里统一包成 IOException。
     * 值的类型原样保留：后端用 !== false 和真值判断，字符串会改变语义。
     */
    private static JSONObject body(Object... pairs) throws IOException {
        JSONObject json = new JSONObject();
        try {
            for (int i = 0; i + 1 < pairs.length; i += 2) {
                json.put(String.valueOf(pairs[i]), pairs[i + 1]);
            }
        } catch (Exception e) {
            throw new IOException("请求参数无效");
        }
        return json;
    }

    // ------------------------------------------------------------------
    // 状态总览
    // ------------------------------------------------------------------

    /** 面板与运行环境的版本信息。 */
    static JSONObject version(String token) throws IOException {
        return ToolsClient.get("/base/GetHulibotVersion", token);
    }

    /** 部署方式（本地 / Docker 等）。 */
    static JSONObject deployMode(String token) throws IOException {
        return ToolsClient.get("/base/DeployMode", token);
    }

    /** QQ 客户端版本。后端返回的是纯字符串。 */
    static String qqVersion(String token) throws IOException {
        return ToolsClient.getRawString("/base/QQVersion", token);
    }

    // ------------------------------------------------------------------
    // 实例管理
    // ------------------------------------------------------------------

    /** 全部实例及其运行状态。 */
    static JSONObject instances(String token) throws IOException {
        return ToolsClient.post("/Instances/GetInstances", token);
    }

    static JSONObject createInstance(String token, String name, String account) throws IOException {
        if (account != null && !account.isEmpty()) {
            return ToolsClient.postJson("/Instances/Create", token,
                    body("name", name, "account", account));
        }
        return ToolsClient.postJson("/Instances/Create", token, body("name", name));
    }

    static JSONObject startInstance(String token, String name) throws IOException {
        return ToolsClient.postJson("/Instances/Start", token, body("name", name));
    }

    static JSONObject stopInstance(String token, String name) throws IOException {
        return ToolsClient.postJson("/Instances/Stop", token, body("name", name));
    }

    static JSONObject setInstanceAutoStart(String token, String name, boolean autoStart)
            throws IOException {
        return ToolsClient.postJson("/Instances/SetAutoStart", token,
                body("name", name, "autoStart", autoStart));
    }

    static JSONObject removeInstance(String token, String name) throws IOException {
        return ToolsClient.postJson("/Instances/Remove", token, body("name", name));
    }

    // ------------------------------------------------------------------
    // 插件
    // ------------------------------------------------------------------

    /** 插件列表，含启停状态与是否带配置。 */
    static JSONObject plugins(String token) throws IOException {
        return ToolsClient.get("/Plugin/List", token);
    }

    static JSONObject setPluginStatus(String token, String pluginId, boolean enable)
            throws IOException {
        return ToolsClient.postJson("/Plugin/SetStatus", token,
                body("id", pluginId, "enable", enable));
    }

    /** 插件商店列表。 */
    static JSONArray pluginStore(String token) throws IOException {
        return ToolsClient.getArray("/Plugin/Store/List", token);
    }

    // ------------------------------------------------------------------
    // 日志
    // ------------------------------------------------------------------

    /** 历史日志文件列表。 */
    static JSONArray logList(String token) throws IOException {
        return ToolsClient.getArray("/Log/GetLogList", token);
    }

    /**
     * 指定日志文件内容。后端返回的是纯文本，这里用字符串承载。
     */
    static String logContent(String token, String file) throws IOException {
        String path = "/Log/GetLog?id=" + java.net.URLEncoder.encode(file, "UTF-8");
        return ToolsClient.getRawString(path, token);
    }

    // ------------------------------------------------------------------
    // QQ 登录
    // ------------------------------------------------------------------

    /** 登录状态：是否已登录、掉线状态与扫码进度。 */
    static JSONObject qqLoginStatus(String token) throws IOException {
        return ToolsClient.post("/QQLogin/CheckLoginStatus", token);
    }

    /** 登录二维码地址。 */
    static JSONObject qqLoginQrcode(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetQQLoginQrcode", token);
    }

    /** 登录账号信息。 */
    static JSONObject qqLoginInfo(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetQQLoginInfo", token);
    }

    // ------------------------------------------------------------------
    // 配置
    // ------------------------------------------------------------------

    static JSONObject webuiConfig(String token) throws IOException {
        return ToolsClient.get("/WebUIConfig/GetConfig", token);
    }

    static JSONObject hulibotConfig(String token) throws IOException {
        return ToolsClient.get("/HulibotConfig/GetConfig", token);
    }

    static JSONObject onebotConfig(String token) throws IOException {
        return ToolsClient.post("/OB11Config/GetConfig", token);
    }

    // ------------------------------------------------------------------
    // 内置工具
    // ------------------------------------------------------------------

    /** 内置工具（AstrBot 等）的安装与运行状态。 */
    static JSONObject tools(String token) throws IOException {
        return ToolsClient.get("/Tools/", token);
    }

    // ------------------------------------------------------------------
    // 进程
    // ------------------------------------------------------------------

    static JSONObject restartApp(String token) throws IOException {
        return ToolsClient.post("/Process/RestartApp", token);
    }
}
