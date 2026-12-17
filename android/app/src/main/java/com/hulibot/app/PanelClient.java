package com.hulibot.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;

/**
 * hulibot 原生面板的领域接口封装。
 *
 * 直接调用本机 WebUI 后端的 JSON 接口，不经过网页渲染，
 * 这样 App 内的面板就是原生界面，WebView 只保留 AstrBot 等网页化的部分。
 *
 * 鉴权沿用 {@link ToolsClient}：明文 token 换 Credential，1 小时过期后自动重登。
 *
 * 路径大小写敏感：{@code /Plugin/List} 与 {@code /plugin/list} 是两个不同的路由。
 */
public final class PanelClient {

    private PanelClient() {
    }

    /**
     * 构造请求体。JSONObject.put 会抛 JSONException，这里统一包成 IOException。
     * 值的类型原样保留：后端用 !== false 和真值判断，字符串会改变语义。
     */
    public static JSONObject body(Object... pairs) throws IOException {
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

    public static String encode(String value) {
        if (value == null) {
            return "";
        }
        try {
            return URLEncoder.encode(value, "UTF-8");
        } catch (UnsupportedEncodingException e) {
            return value;
        }
    }

    // ------------------------------------------------------------------
    // 基础信息
    // ------------------------------------------------------------------

    /** 面板与运行环境的版本信息。 */
    public static JSONObject version(String token) throws IOException {
        return ToolsClient.get("/base/GetHulibotVersion", token);
    }

    /** 部署方式（本地 / Docker 等）。 */
    public static JSONObject deployMode(String token) throws IOException {
        return ToolsClient.get("/base/DeployMode", token);
    }

    /** QQ 客户端版本。后端返回的是纯字符串。 */
    public static String qqVersion(String token) throws IOException {
        return ToolsClient.getRawString("/base/QQVersion", token);
    }

    /** 最新发布标签。 */
    public static JSONObject latestTag(String token) throws IOException {
        return ToolsClient.get("/base/getLatestTag", token);
    }

    /** 发布列表，支持分页、类型过滤、搜索与镜像。 */
    public static JSONObject releases(String token, int page, int pageSize, String type,
                               String search, String mirror) throws IOException {
        StringBuilder path = new StringBuilder("/base/getAllReleases?page=").append(page)
                .append("&pageSize=").append(pageSize);
        if (type != null && !type.isEmpty()) {
            path.append("&type=").append(encode(type));
        }
        if (search != null && !search.isEmpty()) {
            path.append("&search=").append(encode(search));
        }
        if (mirror != null && !mirror.isEmpty()) {
            path.append("&mirror=").append(encode(mirror));
        }
        return ToolsClient.get(path.toString(), token);
    }

    /** 镜像源列表（旧接口，镜像选择走 /Mirror/List）。 */
    public static JSONObject baseMirrors(String token) throws IOException {
        return ToolsClient.get("/base/getMirrors", token);
    }

    /** 代理配置。 */
    public static JSONObject proxyConfig(String token) throws IOException {
        return ToolsClient.get("/base/proxy", token);
    }

    public static JSONObject theme(String token) throws IOException {
        return ToolsClient.get("/base/Theme", token);
    }

    public static JSONObject setTheme(String token, String theme) throws IOException {
        return ToolsClient.postJson("/base/SetTheme", token, body("theme", theme));
    }

    /** 实时系统状态，SSE 流。 */
    public static SseClient.Subscription sysStatusStream(String token, SseClient.Listener listener) {
        return SseClient.subscribe("/base/GetSysStatusRealTime", token, listener);
    }

    // ------------------------------------------------------------------
    // WebUI 鉴权
    // ------------------------------------------------------------------

    public static JSONObject authCheck(String token) throws IOException {
        return ToolsClient.post("/auth/check", token);
    }

    public static JSONObject authLogout(String token) throws IOException {
        return ToolsClient.post("/auth/logout", token);
    }

    /** 修改面板访问令牌。 */
    public static JSONObject updateToken(String token, String oldToken, String newToken)
            throws IOException {
        return ToolsClient.postJson("/auth/update_token", token,
                body("oldToken", oldToken, "newToken", newToken));
    }

    public static JSONObject twoFactorStatus(String token) throws IOException {
        return ToolsClient.get("/auth/2fa/status", token);
    }

    /** 生成 2FA 密钥，返回的 otpauth 地址用于生成二维码。 */
    public static JSONObject twoFactorGenerateSecret(String token) throws IOException {
        return ToolsClient.post("/auth/2fa/generate-secret", token);
    }

    public static JSONObject twoFactorEnable(String token, String secret, String totpCode)
            throws IOException {
        return ToolsClient.postJson("/auth/2fa/enable", token,
                body("secret", secret, "totpCode", totpCode));
    }

    public static JSONObject twoFactorDisable(String token, String totpCode) throws IOException {
        return ToolsClient.postJson("/auth/2fa/disable", token, body("totpCode", totpCode));
    }

    // ------------------------------------------------------------------
    // 实例管理
    // ------------------------------------------------------------------

    /** 全部实例及其运行状态。 */
    public static JSONObject instances(String token) throws IOException {
        return ToolsClient.post("/Instances/GetInstances", token);
    }

    public static JSONObject createInstance(String token, String name, String account)
            throws IOException {
        if (account != null && !account.isEmpty()) {
            return ToolsClient.postJsonLong("/Instances/Create", token,
                    body("name", name, "account", account));
        }
        return ToolsClient.postJsonLong("/Instances/Create", token, body("name", name));
    }

    public static JSONObject startInstance(String token, String name) throws IOException {
        return ToolsClient.postJsonLong("/Instances/Start", token, body("name", name));
    }

    public static JSONObject stopInstance(String token, String name) throws IOException {
        return ToolsClient.postJsonLong("/Instances/Stop", token, body("name", name));
    }

    public static JSONObject setInstanceAutoStart(String token, String name, boolean autoStart)
            throws IOException {
        return ToolsClient.postJson("/Instances/SetAutoStart", token,
                body("name", name, "autoStart", autoStart));
    }

    public static JSONObject removeInstance(String token, String name) throws IOException {
        return ToolsClient.postJsonLong("/Instances/Remove", token, body("name", name));
    }

    /**
     * 把请求转发到指定实例，让一个面板管理多个账号。
     * subPath 需要带前导斜杠，例如 {@code /QQLogin/CheckLoginStatus}。
     */
    public static JSONObject proxyInstance(String token, String name, String subPath)
            throws IOException {
        return ToolsClient.post("/Instances/Proxy/" + encode(name) + subPath, token);
    }

    // ------------------------------------------------------------------
    // 插件
    // ------------------------------------------------------------------

    /** 插件列表，含启停状态与是否带配置。 */
    public static JSONObject plugins(String token) throws IOException {
        return ToolsClient.get("/Plugin/List", token);
    }

    public static JSONObject setPluginStatus(String token, String pluginId, boolean enable)
            throws IOException {
        return ToolsClient.postJson("/Plugin/SetStatus", token,
                body("id", pluginId, "enable", enable));
    }

    public static JSONObject uninstallPlugin(String token, String pluginId, boolean cleanData)
            throws IOException {
        return ToolsClient.postJson("/Plugin/Uninstall", token,
                body("id", pluginId, "cleanData", cleanData));
    }

    /** 插件配置，含 schema 与当前值。 */
    public static JSONObject pluginConfig(String token, String pluginId) throws IOException {
        return ToolsClient.get("/Plugin/Config?id=" + encode(pluginId), token);
    }

    public static JSONObject savePluginConfig(String token, String pluginId, JSONObject config)
            throws IOException {
        return ToolsClient.postJson("/Plugin/Config", token,
                body("id", pluginId, "config", config));
    }

    /**
     * 响应式字段变更：后端按 key 重新计算 schema。
     * sessionId 用于串起同一次编辑会话。
     */
    public static JSONObject changePluginConfig(String token, String pluginId, String sessionId,
                                         String key, Object value, JSONObject currentConfig)
            throws IOException {
        return ToolsClient.postJson("/Plugin/Config/Change", token,
                body("id", pluginId, "sessionId", sessionId, "key", key,
                        "value", value, "currentConfig", currentConfig));
    }

    /** 插件配置 schema 的响应式刷新，SSE 流。 */
    public static SseClient.Subscription pluginConfigStream(String token, String pluginId,
                                                    JSONObject config,
                                                    SseClient.Listener listener) {
        String path = "/Plugin/Config/SSE?id=" + encode(pluginId)
                + "&config=" + encode(config == null ? "{}" : config.toString());
        return SseClient.subscribe(path, token, listener);
    }

    /** 插件管理器未注册时手动注册。 */
    public static JSONObject registerPluginManager(String token) throws IOException {
        return ToolsClient.post("/Plugin/RegisterManager", token);
    }

    /** 插件图标，二进制。 */
    public static byte[] pluginIcon(String token, String pluginId) throws IOException {
        return ToolsClient.getBytes("/Plugin/Icon/" + encode(pluginId), token);
    }

    /**
     * 插件商店列表。
     *
     * 后端返回的是 {@code {version, updateTime, plugins}} 对象，
     * 不能按数组读取。
     */
    public static JSONObject pluginStore(String token) throws IOException {
        return ToolsClient.get("/Plugin/Store/List", token);
    }

    public static JSONObject pluginStore(String token, boolean forceRefresh) throws IOException {
        return ToolsClient.get("/Plugin/Store/List?forceRefresh="
                + (forceRefresh ? "true" : "false"), token);
    }

    public static JSONObject pluginStoreDetail(String token, String pluginId) throws IOException {
        return ToolsClient.get("/Plugin/Store/Detail/" + encode(pluginId), token);
    }

    /** 同步安装插件。安装耗时长，优先用 {@link #pluginInstallStream}。 */
    public static JSONObject installPlugin(String token, String pluginId, String mirror)
            throws IOException {
        return ToolsClient.postJsonLong("/Plugin/Store/Install", token,
                body("id", pluginId, "mirror", mirror));
    }

    /** 插件安装进度，SSE 流。 */
    public static SseClient.Subscription pluginInstallStream(String token, String pluginId,
                                                      String mirror,
                                                      SseClient.Listener listener) {
        StringBuilder path = new StringBuilder("/Plugin/Store/Install/SSE?id=")
                .append(encode(pluginId));
        if (mirror != null && !mirror.isEmpty()) {
            path.append("&mirror=").append(encode(mirror));
        }
        return SseClient.subscribe(path.toString(), token, listener);
    }

    /** 插件扩展配置（红包、更多功能等内置插件的设置）。 */
    public static JSONObject pluginExtConfig(String token, String pluginId) throws IOException {
        return ToolsClient.get("/Plugin/ext/" + encode(pluginId) + "/config", token);
    }

    /**
     * 写入插件扩展配置。后端做的是浅合并，只需要传要改的字段。
     */
    public static JSONObject savePluginExtConfig(String token, String pluginId, JSONObject patch)
            throws IOException {
        return ToolsClient.postJson("/Plugin/ext/" + encode(pluginId) + "/config", token, patch);
    }

    /**
     * 调用插件运行时注册的接口。这些路由挂在根路径下，
     * 由插件自己实现，响应只保证有 data 字段。
     */
    public static JSONObject pluginRuntimeGet(String token, String pluginId, String subPath)
            throws IOException {
        return ToolsClient.pluginGet("/plugin/" + encode(pluginId) + "/api" + subPath, token);
    }

    public static JSONObject pluginRuntimePost(String token, String pluginId, String subPath,
                                               JSONObject body) throws IOException {
        return ToolsClient.pluginPost("/plugin/" + encode(pluginId) + "/api" + subPath, token, body);
    }

    // ------------------------------------------------------------------
    // 日志与终端
    // ------------------------------------------------------------------

    /** 历史日志文件列表。 */
    public static JSONArray logList(String token) throws IOException {
        return ToolsClient.getArray("/Log/GetLogList", token);
    }

    /**
     * 指定日志文件内容。后端返回的是纯文本，这里用字符串承载。
     */
    public static String logContent(String token, String file) throws IOException {
        return ToolsClient.getRawString("/Log/GetLog?id=" + encode(file), token);
    }

    /** 实时日志，SSE 流。 */
    public static SseClient.Subscription logStream(String token, SseClient.Listener listener) {
        return SseClient.subscribe("/Log/GetLogRealTime", token, listener);
    }

    public static JSONObject errorLogInfo(String token) throws IOException {
        return ToolsClient.get("/Log/GetErrorLogInfo", token);
    }

    /** 导出错误日志，zip 二进制。 */
    public static byte[] exportErrorLog(String token) throws IOException {
        return ToolsClient.getBytes("/Log/ExportErrorLog", token);
    }

    public static JSONObject clearErrorLog(String token) throws IOException {
        return ToolsClient.post("/Log/ClearErrorLog", token);
    }

    /** 终端会话列表。接口返回的是数组 [{id, lastAccess}]。 */
    public static JSONArray terminalList(String token) throws IOException {
        return ToolsClient.getArray("/Log/terminal/list", token);
    }

    public static JSONObject createTerminal(String token, int cols, int rows) throws IOException {
        return ToolsClient.postJson("/Log/terminal/create", token,
                body("cols", cols, "rows", rows));
    }

    public static JSONObject closeTerminal(String token, String id) throws IOException {
        return ToolsClient.post("/Log/terminal/" + encode(id) + "/close", token);
    }

    // ------------------------------------------------------------------
    // QQ 登录
    // ------------------------------------------------------------------

    /** 登录状态：是否已登录、掉线状态与扫码进度。 */
    public static JSONObject qqLoginStatus(String token) throws IOException {
        return ToolsClient.post("/QQLogin/CheckLoginStatus", token);
    }

    /** 登录二维码地址。 */
    public static JSONObject qqLoginQrcode(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetQQLoginQrcode", token);
    }

    /** 登录账号信息。 */
    public static JSONObject qqLoginInfo(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetQQLoginInfo", token);
    }

    public static JSONObject refreshQrcode(String token) throws IOException {
        return ToolsClient.post("/QQLogin/RefreshQRcode", token);
    }

    /** 旧版快速登录列表，已被 {@link #quickLoginListNew} 取代。 */
    public static JSONObject quickLoginList(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetQuickLoginList", token);
    }

    public static JSONObject quickLoginListNew(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetQuickLoginListNew", token);
    }

    public static JSONObject quickLogin(String token, String uin) throws IOException {
        return ToolsClient.postJsonLong("/QQLogin/SetQuickLogin", token, body("uin", uin));
    }

    /** 当前自动登录账号。 */
    public static JSONObject autoLoginAccount(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetQuickLoginQQ", token);
    }

    public static JSONObject setAutoLoginAccount(String token, String uin) throws IOException {
        return ToolsClient.postJson("/QQLogin/SetQuickLoginQQ", token, body("uin", uin));
    }

    public static JSONObject passwordLogin(String token, String uin, String passwordMd5)
            throws IOException {
        return ToolsClient.postJsonLong("/QQLogin/PasswordLogin", token,
                body("uin", uin, "passwordMd5", passwordMd5));
    }

    public static JSONObject captchaLogin(String token, String uin, String passwordMd5,
                                   String ticket, String randstr, String sid)
            throws IOException {
        return ToolsClient.postJsonLong("/QQLogin/CaptchaLogin", token,
                body("uin", uin, "passwordMd5", passwordMd5, "ticket", ticket,
                        "randstr", randstr, "sid", sid == null ? "" : sid));
    }

    public static JSONObject newDeviceLogin(String token, String uin, String passwordMd5, String sig)
            throws IOException {
        return ToolsClient.postJsonLong("/QQLogin/NewDeviceLogin", token,
                body("uin", uin, "passwordMd5", passwordMd5, "newDevicePullQrCodeSig", sig));
    }

    /** 新设备验证二维码。jumpUrl 来自登录失败返回。 */
    public static JSONObject newDeviceQrcode(String token, String uin, String jumpUrl)
            throws IOException {
        return ToolsClient.postJson("/QQLogin/GetNewDeviceQRCode", token,
                body("uin", uin, "jumpUrl", jumpUrl));
    }

    public static JSONObject pollNewDeviceQr(String token, String uin, String bytesToken)
            throws IOException {
        return ToolsClient.postJson("/QQLogin/PollNewDeviceQR", token,
                body("uin", uin, "bytesToken", bytesToken));
    }

    public static JSONObject resetDeviceId(String token) throws IOException {
        return ToolsClient.post("/QQLogin/ResetDeviceID", token);
    }

    public static JSONObject restartHulibot(String token) throws IOException {
        return ToolsClient.postLong("/QQLogin/RestartHulibot", token);
    }

    // ------------------------------------------------------------------
    // 设备指纹（GUID / MAC / MachineId）
    // ------------------------------------------------------------------

    public static JSONObject platformInfo(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetPlatformInfo", token);
    }

    public static JSONObject deviceGuid(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetDeviceGUID", token);
    }

    public static JSONObject setDeviceGuid(String token, String guid) throws IOException {
        return ToolsClient.postJson("/QQLogin/SetDeviceGUID", token, body("guid", guid));
    }

    public static JSONObject guidBackups(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetGUIDBackups", token);
    }

    public static JSONObject createGuidBackup(String token, String backupName) throws IOException {
        return ToolsClient.postJson("/QQLogin/CreateGUIDBackup", token,
                body("backupName", backupName));
    }

    public static JSONObject restoreGuidBackup(String token, String backupName) throws IOException {
        return ToolsClient.postJson("/QQLogin/RestoreGUIDBackup", token,
                body("backupName", backupName));
    }

    public static JSONObject linuxMac(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetLinuxMAC", token);
    }

    public static JSONObject setLinuxMac(String token, String mac) throws IOException {
        return ToolsClient.postJson("/QQLogin/SetLinuxMAC", token, body("mac", mac));
    }

    public static JSONObject linuxMachineId(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetLinuxMachineId", token);
    }

    public static JSONObject computeLinuxGuid(String token) throws IOException {
        return ToolsClient.post("/QQLogin/ComputeLinuxGUID", token);
    }

    public static JSONObject linuxMachineInfoBackups(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetLinuxMachineInfoBackups", token);
    }

    public static JSONObject createLinuxMachineInfoBackup(String token, String backupName)
            throws IOException {
        return ToolsClient.postJson("/QQLogin/CreateLinuxMachineInfoBackup", token,
                body("backupName", backupName));
    }

    public static JSONObject restoreLinuxMachineInfoBackup(String token, String backupName)
            throws IOException {
        return ToolsClient.postJson("/QQLogin/RestoreLinuxMachineInfoBackup", token,
                body("backupName", backupName));
    }

    public static JSONObject resetLinuxDeviceId(String token) throws IOException {
        return ToolsClient.post("/QQLogin/ResetLinuxDeviceID", token);
    }

    public static JSONObject macGuidInfo(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetMacGUIDInfo", token);
    }

    public static JSONObject macHardwareInfo(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetMacHardwareInfo", token);
    }

    public static JSONObject setMacMachineId(String token, String machineId, String sn)
            throws IOException {
        return ToolsClient.postJson("/QQLogin/SetMacMachineId", token,
                body("machineId", machineId, "sn", sn));
    }

    public static JSONObject macInfoBackups(String token) throws IOException {
        return ToolsClient.post("/QQLogin/GetMacInfoBackups", token);
    }

    public static JSONObject createMacInfoBackup(String token, String backupName) throws IOException {
        return ToolsClient.postJson("/QQLogin/CreateMacInfoBackup", token,
                body("backupName", backupName));
    }

    public static JSONObject restoreMacInfoBackup(String token, String backupName) throws IOException {
        return ToolsClient.postJson("/QQLogin/RestoreMacInfoBackup", token,
                body("backupName", backupName));
    }

    public static JSONObject resetMacDeviceId(String token) throws IOException {
        return ToolsClient.post("/QQLogin/ResetMacDeviceID", token);
    }

    // ------------------------------------------------------------------
    // 网络配置（OneBot 11）
    // ------------------------------------------------------------------

    public static JSONObject onebotConfig(String token) throws IOException {
        return ToolsClient.post("/OB11Config/GetConfig", token);
    }

    /**
     * 写入 OneBot 配置。后端期望的是 JSON 字符串，
     * 直接传对象会被判成空配置。
     */
    public static JSONObject saveOnebotConfig(String token, JSONObject config) throws IOException {
        return ToolsClient.postJson("/OB11Config/SetConfig", token,
                body("config", config == null ? "{}" : config.toString()));
    }

    /** 导出配置包，zip 二进制。 */
    public static byte[] exportConfig(String token) throws IOException {
        return ToolsClient.getBytes("/OB11Config/ExportConfig", token);
    }

    /** 导入配置包。后端用 multer 的 single('configFile') 接收。 */
    public static JSONObject importConfig(String token, String fileName, byte[] content)
            throws IOException {
        return ToolsClient.upload("/OB11Config/ImportConfig", token,
                "configFile", fileName, "application/zip", content);
    }

    // ------------------------------------------------------------------
    // 文件管理
    // ------------------------------------------------------------------

    public static JSONObject fileList(String token, String path, boolean onlyDirectory)
            throws IOException {
        StringBuilder query = new StringBuilder("/File/list?path=").append(encode(path));
        if (onlyDirectory) {
            query.append("&onlyDirectory=true");
        }
        return ToolsClient.get(query.toString(), token);
    }

    public static JSONObject fileMkdir(String token, String path) throws IOException {
        return ToolsClient.postJson("/File/mkdir", token, body("path", path));
    }

    public static JSONObject fileCreate(String token, String path) throws IOException {
        return ToolsClient.postJson("/File/create", token, body("path", path));
    }

    public static JSONObject fileDelete(String token, String path) throws IOException {
        return ToolsClient.postJson("/File/delete", token, body("path", path));
    }

    public static JSONObject fileBatchDelete(String token, JSONArray paths) throws IOException {
        return ToolsClient.postJson("/File/batchDelete", token, body("paths", paths));
    }

    public static JSONObject fileRename(String token, String oldPath, String newPath)
            throws IOException {
        return ToolsClient.postJson("/File/rename", token,
                body("oldPath", oldPath, "newPath", newPath));
    }

    public static JSONObject fileMove(String token, String sourcePath, String targetPath)
            throws IOException {
        return ToolsClient.postJson("/File/move", token,
                body("sourcePath", sourcePath, "targetPath", targetPath));
    }

    public static JSONObject fileBatchMove(String token, JSONArray items) throws IOException {
        return ToolsClient.postJson("/File/batchMove", token, body("items", items));
    }

    public static String fileRead(String token, String path) throws IOException {
        return ToolsClient.getRawString("/File/read?path=" + encode(path), token);
    }

    public static JSONObject fileWrite(String token, String path, String content) throws IOException {
        return ToolsClient.postJson("/File/write", token,
                body("path", path, "content", content));
    }

    public static byte[] fileDownload(String token, String path) throws IOException {
        return ToolsClient.postBytes("/File/download?path=" + encode(path), token, null);
    }

    public static byte[] fileBatchDownload(String token, JSONArray paths) throws IOException {
        return ToolsClient.postBytes("/File/batchDownload", token, body("paths", paths));
    }

    /** 上传文件到目标目录。后端用 multer 的 files 字段接收。 */
    public static JSONObject fileUpload(String token, String directory, String fileName,
                                 String contentType, byte[] content) throws IOException {
        return ToolsClient.upload("/File/upload?path=" + encode(directory), token,
                "files", fileName, contentType, content);
    }

    public static JSONObject webuiFontExists(String token) throws IOException {
        return ToolsClient.get("/File/font/exists/webui", token);
    }

    public static JSONObject uploadWebuiFont(String token, String fileName, byte[] content)
            throws IOException {
        return ToolsClient.upload("/File/font/upload/webui", token,
                "file", fileName, "font/ttf", content);
    }

    public static JSONObject deleteWebuiFont(String token) throws IOException {
        return ToolsClient.post("/File/font/delete/webui", token);
    }

    // ------------------------------------------------------------------
    // WebUI 配置
    // ------------------------------------------------------------------

    public static JSONObject webuiConfig(String token) throws IOException {
        return ToolsClient.get("/WebUIConfig/GetConfig", token);
    }

    /**
     * 更新 WebUI 配置。后端按字段合并，只传要改的字段即可。
     */
    public static JSONObject updateWebuiConfig(String token, JSONObject patch) throws IOException {
        return ToolsClient.postJson("/WebUIConfig/UpdateConfig", token, patch);
    }

    public static JSONObject disableWebui(String token) throws IOException {
        return ToolsClient.get("/WebUIConfig/GetDisableWebUI", token);
    }

    public static JSONObject setDisableWebui(String token, boolean disable) throws IOException {
        return ToolsClient.postJson("/WebUIConfig/UpdateDisableWebUI", token,
                body("disable", disable));
    }

    public static JSONObject clientIp(String token) throws IOException {
        return ToolsClient.get("/WebUIConfig/GetClientIP", token);
    }

    public static JSONObject sslStatus(String token) throws IOException {
        return ToolsClient.get("/WebUIConfig/GetSSLStatus", token);
    }

    /** 上传 PEM 文本形式的证书与私钥。 */
    public static JSONObject uploadSslCert(String token, String cert, String key) throws IOException {
        return ToolsClient.postJson("/WebUIConfig/UploadSSLCert", token,
                body("cert", cert, "key", key));
    }

    public static JSONObject deleteSslCert(String token) throws IOException {
        return ToolsClient.post("/WebUIConfig/DeleteSSLCert", token);
    }

    // ------------------------------------------------------------------
    // Hulibot 配置
    // ------------------------------------------------------------------

    public static JSONObject hulibotConfig(String token) throws IOException {
        return ToolsClient.get("/HulibotConfig/GetConfig", token);
    }

    /** 写入登录前配置。后端与现有配置合并。 */
    public static JSONObject saveHulibotConfig(String token, JSONObject patch) throws IOException {
        return ToolsClient.postJson("/HulibotConfig/SetConfig", token, patch);
    }

    /** per-uin 配置，未登录时回退到主配置。 */
    public static JSONObject uinConfig(String token) throws IOException {
        return ToolsClient.get("/HulibotConfig/GetUinConfig", token);
    }

    public static JSONObject saveUinConfig(String token, JSONObject patch) throws IOException {
        return ToolsClient.postJson("/HulibotConfig/SetUinConfig", token, patch);
    }

    // ------------------------------------------------------------------
    // 镜像
    // ------------------------------------------------------------------

    public static JSONObject mirrorList(String token) throws IOException {
        return ToolsClient.get("/Mirror/List", token);
    }

    public static JSONObject setCustomMirror(String token, String mirror) throws IOException {
        return ToolsClient.postJson("/Mirror/SetCustom", token, body("mirror", mirror));
    }

    /** 测试单个镜像。type 取 file 或 raw。 */
    public static JSONObject testMirror(String token, String mirror, String type) throws IOException {
        return ToolsClient.postJson("/Mirror/Test", token,
                body("mirror", mirror, "type", type == null ? "file" : type));
    }

    /** 全部镜像测速，SSE 流。 */
    public static SseClient.Subscription mirrorTestStream(String token, String type,
                                                   SseClient.Listener listener) {
        return SseClient.subscribe("/Mirror/Test/SSE?type="
                + encode(type == null ? "file" : type), token, listener);
    }

    // ------------------------------------------------------------------
    // 更新
    // ------------------------------------------------------------------

    /**
     * 更新 hulibot 本体。targetVersion 为空表示更新到最新版。
     * 更新会重启服务，调用方需要容忍连接中断。
     */
    public static JSONObject updateHulibot(String token, String targetVersion, boolean force,
                                    String mirror) throws IOException {
        String safeMirror = mirror == null ? "" : mirror;
        if (targetVersion != null && !targetVersion.isEmpty()) {
            return ToolsClient.postJsonLong("/UpdateHulibot/update", token,
                    body("mirror", safeMirror, "targetVersion", targetVersion, "force", force));
        }
        return ToolsClient.postJsonLong("/UpdateHulibot/update", token,
                body("mirror", safeMirror));
    }

    public static JSONObject updateAuth(String token) throws IOException {
        return ToolsClient.get("/UpdateHulibot/auth", token);
    }

    public static JSONObject setUpdateAuth(String token, String authToken) throws IOException {
        return ToolsClient.postJson("/UpdateHulibot/auth", token, body("token", authToken));
    }

    public static JSONObject clearUpdateAuth(String token) throws IOException {
        ToolsClient.delete("/UpdateHulibot/auth", token);
        return new JSONObject();
    }

    /** Docker 部署下请求更新。mode 取 pull 或 no-pull。 */
    public static JSONObject requestDockerUpdate(String token, String mode) throws IOException {
        return ToolsClient.postJson("/UpdateHulibot/request", token,
                body("mode", mode == null ? "pull" : mode));
    }

    public static JSONObject dockerUpdateStatus(String token) throws IOException {
        return ToolsClient.get("/UpdateHulibot/status", token);
    }

    // ------------------------------------------------------------------
    // 进程
    // ------------------------------------------------------------------

    /** 重启 hulibot 进程。 */
    public static JSONObject restartProcess(String token) throws IOException {
        return ToolsClient.postLong("/Process/Restart", token);
    }

    public static JSONObject restartApp(String token) throws IOException {
        return ToolsClient.post("/Process/RestartApp", token);
    }

    // ------------------------------------------------------------------
    // 内置工具
    // ------------------------------------------------------------------

    /** 内置工具（AstrBot 等）的安装与运行状态。 */
    public static JSONObject tools(String token) throws IOException {
        return ToolsClient.get("/Tools/", token);
    }

    public static JSONObject installTool(String token, String id) throws IOException {
        return ToolsClient.post("/Tools/" + encode(id) + "/install", token);
    }

    public static JSONObject startTool(String token, String id) throws IOException {
        return ToolsClient.postLong("/Tools/" + encode(id) + "/start", token);
    }

    public static JSONObject stopTool(String token, String id) throws IOException {
        return ToolsClient.postLong("/Tools/" + encode(id) + "/stop", token);
    }

    public static JSONObject uninstallTool(String token, String id) throws IOException {
        return ToolsClient.postLong("/Tools/" + encode(id) + "/uninstall", token);
    }

    /** 云崽（TRSS-Yunzai）运行日志增量。 */
    public static JSONObject trssLog(String token, long offset) throws IOException {
        return ToolsClient.get("/Tools/TRSS/log?offset=" + offset, token);
    }

    /** 安装 LinuxQQ 协议端（下载并注入 Shell），返回任务 id 供轮询。 */
    public static JSONObject installQqProtocol(String token) throws IOException {
        return ToolsClient.postLong("/Tools/qq-protocol/install", token);
    }

    /** 安装任务状态与日志。 */
    public static JSONObject toolJob(String token, String jobId) throws IOException {
        return ToolsClient.get("/Tools/job/" + encode(jobId), token);
    }

    /** 当前正在运行的安装任务，用于附着显示日志。 */
    public static JSONObject activeToolJob(String token) throws IOException {
        return ToolsClient.get("/Tools/job/active", token);
    }

    /** 取消正在运行的安装任务。 */
    public static JSONObject cancelToolJob(String token, String jobId) throws IOException {
        return ToolsClient.post("/Tools/job/" + encode(jobId) + "/cancel", token);
    }

    /** 读取早柚核心配置文件里的 Web 控制台注册码。 */
    public static JSONObject gsCoreRegisterCode(String token) throws IOException {
        return ToolsClient.get("/Tools/gsuid-core/register-code", token);
    }

    /** 早柚核心运行日志增量。 */
    public static JSONObject gsCoreLog(String token, long offset) throws IOException {
        return ToolsClient.get("/Tools/GsCore/log?offset=" + offset, token);
    }

    public static JSONObject astrbotCredentials(String token) throws IOException {
        return ToolsClient.get("/Tools/AstrBot/credentials", token);
    }

    /** 读取 AstrBot 日志。offset 传上次返回的 nextOffset，实现增量拉取。 */
    public static JSONObject astrbotLog(String token, long offset) throws IOException {
        return ToolsClient.get("/Tools/AstrBot/log?offset=" + offset, token);
    }

    /** 登录 AstrBot 并取回会话，供内置浏览器打开面板。 */
    public static JSONObject openAstrbot(String token) throws IOException {
        return ToolsClient.postLong("/Tools/AstrBot/open", token);
    }

    // ------------------------------------------------------------------
    // 接口调试
    // ------------------------------------------------------------------

    /** OneBot 接口 schema，用于生成调试表单。 */
    public static JSONObject debugSchemas(String token) throws IOException {
        return ToolsClient.get("/Debug/schemas", token);
    }

    public static JSONObject createDebugAdapter(String token) throws IOException {
        return ToolsClient.post("/Debug/create", token);
    }

    public static JSONObject debugCall(String token, String adapterName, String action,
                                JSONObject params) throws IOException {
        String path = (adapterName == null || adapterName.isEmpty())
                ? "/Debug/call" : "/Debug/call/" + encode(adapterName);
        return ToolsClient.postJsonLong(path, token,
                body("action", action, "params", params == null ? new JSONObject() : params));
    }

    public static JSONObject closeDebugAdapter(String token, String adapterName) throws IOException {
        return ToolsClient.post("/Debug/close/" + encode(adapterName), token);
    }
}
