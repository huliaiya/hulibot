package com.hulibot.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * 调用本机 WebUI 后端的内置工具接口。
 *
 * WebUI 的 Authorization 头需要登录后签发的凭证，所以这里先用 webui.json
 * 里的明文 token 调 /auth/login 换一次 Credential，再缓存复用。
 */
final class ToolsClient {

    static final String API_BASE = "http://127.0.0.1:1314/api";
    /** 插件运行时接口与 AstrBot 反代都挂在根路径下，不带 /api 前缀。 */
    static final String ROOT_BASE = "http://127.0.0.1:1314";
    static final int TIMEOUT_MS = 15000;
    static final int LONG_TIMEOUT_MS = 90000;

    private static String credential = "";

    private ToolsClient() {
    }

    static synchronized void resetCredential() {
        credential = "";
    }

    /**
     * 取一个可用凭证，供 SSE 这类需要自行拼请求头的调用使用。
     */
    static synchronized String ensureCredential(String plainToken) throws IOException {
        if (plainToken == null || plainToken.isEmpty()) {
            throw new IOException("未读取到面板令牌，请等待运行环境就绪");
        }
        if (credential.isEmpty()) {
            credential = login(plainToken);
        }
        return credential;
    }

    /**
     * 凭证失效时由调用方主动作废，下一次请求会重新登录。
     */
    static synchronized void invalidateCredential() {
        credential = "";
    }

    static JSONObject get(String path, String plainToken) throws IOException {
        return request("GET", path, plainToken, null);
    }

    static JSONObject post(String path, String plainToken) throws IOException {
        return request("POST", path, plainToken, "{}", TIMEOUT_MS);
    }

    /**
     * POST 一个 JSON 对象。body 允许为 null，等价于发送空对象。
     */
    static JSONObject postJson(String path, String plainToken, JSONObject body) throws IOException {
        return request("POST", path, plainToken,
                body == null ? "{}" : body.toString(), TIMEOUT_MS);
    }

    /**
     * 读取返回 JSON 数组的接口（插件商店列表等）。
     */
    static JSONArray getArray(String path, String plainToken) throws IOException {
        return requestArray("GET", path, plainToken, null);
    }

    static JSONArray postArray(String path, String plainToken, JSONObject body) throws IOException {
        return requestArray("POST", path, plainToken,
                body == null ? "{}" : body.toString());
    }

    static void delete(String path, String plainToken) throws IOException {
        request("DELETE", path, plainToken, null);
    }

    /**
     * 读取 data 字段本身就是字符串的接口（日志内容等）。
     */
    static String getRawString(String path, String plainToken) throws IOException {
        if (plainToken == null || plainToken.isEmpty()) {
            throw new IOException("未读取到面板令牌，请等待运行环境就绪");
        }
        synchronized (ToolsClient.class) {
            if (credential.isEmpty()) {
                credential = login(plainToken);
            }
        }
        JSONObject result = execute("GET", path, null, TIMEOUT_MS);
        if (result.optInt("code", -1) != 0
                && "Unauthorized".equals(result.optString("message"))) {
            synchronized (ToolsClient.class) {
                credential = login(plainToken);
            }
            result = execute("GET", path, null, TIMEOUT_MS);
        }
        if (result.optInt("code", -1) != 0) {
            throw new IOException(result.optString("message", "请求失败"));
        }
        Object data = result.opt("data");
        return data == null || JSONObject.NULL.equals(data) ? "" : String.valueOf(data);
    }

    /** 供 AstrBot 登录这类可能等待冷启动的任务使用更长的读取超时。 */
    static JSONObject postLong(String path, String plainToken) throws IOException {
        return request("POST", path, plainToken, "{}", LONG_TIMEOUT_MS);
    }

    /** 带请求体且需要长超时的 POST（实例创建、更新 hulibot 等）。 */
    static JSONObject postJsonLong(String path, String plainToken, JSONObject body) throws IOException {
        return request("POST", path, plainToken,
                body == null ? "{}" : body.toString(), LONG_TIMEOUT_MS);
    }

    /**
     * 读取 POST 接口里 data 字段本身就是字符串的返回（QQ 版本、终端列表等）。
     */
    static String postRawString(String path, String plainToken, JSONObject body) throws IOException {
        Object data = requestRaw("POST", path, plainToken,
                body == null ? "{}" : body.toString(), TIMEOUT_MS);
        return data == null || JSONObject.NULL.equals(data) ? "" : String.valueOf(data);
    }

    /** 读取 GET 接口里 data 字段本身就是字符串的返回。 */
    static String getRawStringFrom(String path, String plainToken) throws IOException {
        Object data = requestRaw("GET", path, plainToken, null, TIMEOUT_MS);
        return data == null || JSONObject.NULL.equals(data) ? "" : String.valueOf(data);
    }

    /**
     * 取二进制响应（配置导出、错误日志导出、文件下载）。
     * 这些接口返回的不是 JSON 包装，所以不能走 execute 的解析逻辑。
     */
    static byte[] getBytes(String path, String plainToken) throws IOException {
        return requestBytes("GET", path, plainToken, null);
    }

    static byte[] postBytes(String path, String plainToken, JSONObject body) throws IOException {
        return requestBytes("POST", path, plainToken, body == null ? "{}" : body.toString());
    }

    /**
     * 上传单个文件字段（配置导入、自定义字体）。后端用 multer 的 single(fieldName) 接收。
     */
    static JSONObject upload(String path, String plainToken, String fieldName,
                             String fileName, String contentType, byte[] content)
            throws IOException {
        if (plainToken == null || plainToken.isEmpty()) {
            throw new IOException("未读取到面板令牌，请等待运行环境就绪");
        }
        String boundary = "----hulibot" + Long.toHexString(System.nanoTime());
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        writeAscii(buffer, "--" + boundary + "\r\n");
        writeAscii(buffer, "Content-Disposition: form-data; name=\"" + fieldName
                + "\"; filename=\"" + fileName + "\"\r\n");
        writeAscii(buffer, "Content-Type: " + contentType + "\r\n\r\n");
        buffer.write(content);
        writeAscii(buffer, "\r\n--" + boundary + "--\r\n");

        String credential = ensureCredential(plainToken);
        JSONObject result = executeMultipart(path, credential, boundary, buffer.toByteArray());
        if (result.optInt("code", -1) != 0
                && "Unauthorized".equals(result.optString("message"))) {
            invalidateCredential();
            credential = ensureCredential(plainToken);
            result = executeMultipart(path, credential, boundary, buffer.toByteArray());
        }
        if (result.optInt("code", -1) != 0) {
            throw new IOException(result.optString("message", "上传失败"));
        }
        return result.optJSONObject("data") == null
                ? new JSONObject() : result.optJSONObject("data");
    }

    private static void writeAscii(ByteArrayOutputStream out, String text) throws IOException {
        out.write(text.getBytes(StandardCharsets.UTF_8));
    }

    private static byte[] requestBytes(String method, String path, String plainToken,
                                       String body) throws IOException {
        if (plainToken == null || plainToken.isEmpty()) {
            throw new IOException("未读取到面板令牌，请等待运行环境就绪");
        }
        String credential = ensureCredential(plainToken);
        byte[] result = executeBytes(method, path, credential, body);
        if (result == null) {
            invalidateCredential();
            credential = ensureCredential(plainToken);
            result = executeBytes(method, path, credential, body);
        }
        if (result == null) {
            throw new IOException("下载失败");
        }
        return result;
    }

    private static JSONObject request(String method, String path, String plainToken,
                                      String body) throws IOException {
        return request(method, path, plainToken, body, TIMEOUT_MS);
    }

    private static JSONObject request(String method, String path, String plainToken,
                                      String body, int timeoutMs) throws IOException {
        Object data = requestRaw(method, path, plainToken, body, timeoutMs);
        if (data instanceof JSONObject) {
            return (JSONObject) data;
        }
        return new JSONObject();
    }

    private static JSONArray requestArray(String method, String path, String plainToken,
                                          String body) throws IOException {
        Object data = requestRaw(method, path, plainToken, body, TIMEOUT_MS);
        if (data instanceof JSONArray) {
            return (JSONArray) data;
        }
        return new JSONArray();
    }

    /**
     * 统一请求入口：负责登录、401 重登与错误抛出，
     * 返回 data 字段对应的 JSONArray 或 JSONObject。
     */
    private static Object requestRaw(String method, String path, String plainToken,
                                     String body, int timeoutMs) throws IOException {
        if (plainToken == null || plainToken.isEmpty()) {
            throw new IOException("未读取到面板令牌，请等待运行环境就绪");
        }
        synchronized (ToolsClient.class) {
            if (credential.isEmpty()) {
                credential = login(plainToken);
            }
        }
        JSONObject result = execute(method, path, body, timeoutMs);
        if (result.optInt("code", -1) != 0
                && "Unauthorized".equals(result.optString("message"))) {
            synchronized (ToolsClient.class) {
                credential = login(plainToken);
            }
            result = execute(method, path, body, timeoutMs);
        }
        if (result.optInt("code", -1) != 0) {
            throw new IOException(result.optString("message", "请求失败"));
        }
        Object data = result.opt("data");
        return data == null ? new JSONObject() : data;
    }

    private static String login(String plainToken) throws IOException {
        JSONObject body = new JSONObject();
        try {
            // 后端 /auth/login 期望的是 sha256(token + ".hulibot")，而非明文 token。
            body.put("hash", passwordHash(plainToken));
        } catch (Exception e) {
            throw new IOException("登录参数无效");
        }
        JSONObject result = execute("POST", "/auth/login", body.toString(), TIMEOUT_MS);
        if (result.optInt("code", -1) != 0) {
            throw new IOException(result.optString("message", "登录失败"));
        }
        JSONObject data = result.optJSONObject("data");
        if (data == null) {
            throw new IOException("登录响应缺少数据");
        }
        if (data.optBoolean("require2FA", false)) {
            throw new IOException("WebUI 已启用两步验证，请在 WebUI 中操作");
        }
        String value = data.optString("Credential", "");
        if (value.isEmpty()) {
            throw new IOException("登录响应缺少凭证");
        }
        return value;
    }

    private static String passwordHash(String token) throws IOException {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest((token + ".hulibot").getBytes(StandardCharsets.UTF_8));
            StringBuilder builder = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                builder.append(Character.forDigit((b >> 4) & 0xF, 16));
                builder.append(Character.forDigit(b & 0xF, 16));
            }
            return builder.toString();
        } catch (Exception e) {
            throw new IOException("令牌摘要计算失败");
        }
    }

    private static JSONObject execute(String method, String path, String body, int timeoutMs) throws IOException {
        return execute(method, API_BASE, path, body, timeoutMs);
    }

    /**
     * 插件运行时接口走根路径（不带 /api 前缀），响应只保证有 data 字段，
     * 不一定带 code，所以这里返回整份响应由调用方自行取用。
     */
    static JSONObject pluginGet(String path, String plainToken) throws IOException {
        return pluginRequest("GET", path, plainToken, null);
    }

    static JSONObject pluginPost(String path, String plainToken, JSONObject body) throws IOException {
        return pluginRequest("POST", path, plainToken, body == null ? "{}" : body.toString());
    }

    private static JSONObject pluginRequest(String method, String path, String plainToken,
                                           String body) throws IOException {
        if (plainToken == null || plainToken.isEmpty()) {
            throw new IOException("未读取到面板令牌，请等待运行环境就绪");
        }
        String credential = ensureCredential(plainToken);
        JSONObject result = execute(method, ROOT_BASE, path, body, LONG_TIMEOUT_MS, credential);
        if (result.optInt("code", 0) != 0
                && "Unauthorized".equals(result.optString("message"))) {
            invalidateCredential();
            credential = ensureCredential(plainToken);
            result = execute(method, ROOT_BASE, path, body, LONG_TIMEOUT_MS, credential);
        }
        if (result.optInt("code", 0) != 0) {
            throw new IOException(result.optString("message", "请求失败"));
        }
        return result;
    }

    private static JSONObject execute(String method, String base, String path, String body,
                                      int timeoutMs) throws IOException {
        return execute(method, base, path, body, timeoutMs, credential);
    }

    private static JSONObject execute(String method, String base, String path, String body,
                                      int timeoutMs, String credential) throws IOException {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(base + path);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(TIMEOUT_MS);
            conn.setReadTimeout(timeoutMs);
            conn.setRequestMethod(method);
            if (credential != null && !credential.isEmpty()) {
                conn.setRequestProperty("Authorization", "Bearer " + credential);
            }
            if (body != null) {
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json");
                try (OutputStream out = conn.getOutputStream()) {
                    out.write(body.getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = conn.getResponseCode();
            InputStream stream = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            String payload = read(stream);
            try {
                return new JSONObject(payload);
            } catch (Exception e) {
                throw new IOException("接口返回格式错误 (HTTP " + code + ")");
            }
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private static JSONObject executeMultipart(String path, String credential, String boundary,
                                               byte[] payload) throws IOException {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(API_BASE + path);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(TIMEOUT_MS);
            conn.setReadTimeout(LONG_TIMEOUT_MS);
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Authorization", "Bearer " + credential);
            conn.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
            conn.setDoOutput(true);
            try (OutputStream out = conn.getOutputStream()) {
                out.write(payload);
            }
            int code = conn.getResponseCode();
            InputStream stream = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            try {
                return new JSONObject(read(stream));
            } catch (Exception e) {
                throw new IOException("接口返回格式错误 (HTTP " + code + ")");
            }
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    /**
     * 取二进制响应。返回 null 表示凭证失效，需要调用方重登后重试。
     */
    private static byte[] executeBytes(String method, String path, String credential,
                                       String body) throws IOException {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(API_BASE + path);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(TIMEOUT_MS);
            conn.setReadTimeout(LONG_TIMEOUT_MS);
            conn.setRequestMethod(method);
            conn.setRequestProperty("Authorization", "Bearer " + credential);
            if (body != null) {
                conn.setDoOutput(true);
                conn.setRequestProperty("Content-Type", "application/json");
                try (OutputStream out = conn.getOutputStream()) {
                    out.write(body.getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = conn.getResponseCode();
            InputStream stream = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            byte[] payload = readBytes(stream, MAX_DOWNLOAD_BYTES);
            String type = conn.getContentType();
            if (type != null && type.toLowerCase().contains("json")) {
                JSONObject result;
                try {
                    result = new JSONObject(new String(payload, StandardCharsets.UTF_8));
                } catch (Exception e) {
                    throw new IOException("接口返回格式错误 (HTTP " + code + ")");
                }
                if (result.optInt("code", -1) != 0) {
                    if ("Unauthorized".equals(result.optString("message"))) {
                        return null;
                    }
                    throw new IOException(result.optString("message", "下载失败"));
                }
                return payload;
            }
            if (code >= 400) {
                throw new IOException("下载失败 (HTTP " + code + ")");
            }
            return payload;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    /**
 * 单次响应体最大字节数。日志文件可能很大，超过上限直接报错，
 * 避免把整个响应读进内存导致 OOM。
 */
    private static final int MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

    /**
     * 下载类响应的上限。配置包和日志包都可能很大，超过上限直接报错。
     */
    private static final int MAX_DOWNLOAD_BYTES = 64 * 1024 * 1024;

    private static String read(InputStream stream) throws IOException {
        if (stream == null) {
            return "";
        }
        return new String(readBytes(stream, MAX_RESPONSE_BYTES), StandardCharsets.UTF_8);
    }

    private static byte[] readBytes(InputStream stream, int limit) throws IOException {
        if (stream == null) {
            return new byte[0];
        }
        try (InputStream in = stream) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            int total = 0;
            while ((n = in.read(buf)) > 0) {
                total += n;
                if (total > limit) {
                    throw new IOException("响应体过大（超过 " + (limit / 1024 / 1024)
                            + " MB），已中止读取");
                }
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }
}
