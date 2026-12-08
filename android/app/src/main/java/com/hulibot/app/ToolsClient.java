package com.hulibot.app;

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

    private static final String API_BASE = "http://127.0.0.1:1314/api";
    private static final int TIMEOUT_MS = 15000;
    private static final int LONG_TIMEOUT_MS = 90000;

    private static String credential = "";

    private ToolsClient() {
    }

    static synchronized void resetCredential() {
        credential = "";
    }

    static JSONObject get(String path, String plainToken) throws IOException {
        return request("GET", path, plainToken, null);
    }

    static JSONObject post(String path, String plainToken) throws IOException {
        return request("POST", path, plainToken, "{}", TIMEOUT_MS);
    }

    /** 供 AstrBot 登录这类可能等待冷启动的任务使用更长的读取超时。 */
    static JSONObject postLong(String path, String plainToken) throws IOException {
        return request("POST", path, plainToken, "{}", LONG_TIMEOUT_MS);
    }

    private static JSONObject request(String method, String path, String plainToken,
                                      String body) throws IOException {
        return request(method, path, plainToken, body, TIMEOUT_MS);
    }

    private static JSONObject request(String method, String path, String plainToken,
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
        JSONObject data = result.optJSONObject("data");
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
        HttpURLConnection conn = null;
        try {
            URL url = new URL(API_BASE + path);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(TIMEOUT_MS);
            conn.setReadTimeout(timeoutMs);
            conn.setRequestMethod(method);
            if (!credential.isEmpty()) {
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

    private static String read(InputStream stream) throws IOException {
        if (stream == null) {
            return "";
        }
        try (InputStream in = stream) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
            return out.toString(StandardCharsets.UTF_8.name());
        }
    }
}
