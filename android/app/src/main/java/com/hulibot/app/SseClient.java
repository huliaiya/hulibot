package com.hulibot.app;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * 读取本机 WebUI 后端的 SSE 流。
 *
 * 实时日志、系统状态、插件安装进度、镜像测速和插件配置 schema 都走
 * text/event-stream，原生面板直接消费事件即可，不需要 WebView。
 *
 * 订阅在独立守护线程里读流，{@link Subscription#cancel()} 会断开连接让读循环自然结束。
 */
public final class SseClient {

    private SseClient() {
    }

    public interface Listener {
        /** 收到一条 data 事件。已在后台线程调用，调用方自行切线程。 */
        void onData(String data);

        /** 流结束。reason 为 null 表示正常结束或主动取消，否则是失败原因。 */
        void onClosed(String reason);
    }

    public static final class Subscription {
        private volatile boolean cancelled;
        private volatile HttpURLConnection connection;

        public void cancel() {
            cancelled = true;
            HttpURLConnection target = connection;
            if (target != null) {
                target.disconnect();
            }
        }

        public boolean isCancelled() {
            return cancelled;
        }
    }

    /**
     * 订阅一个 SSE 端点。path 需要带好查询参数，例如
     * {@code /Plugin/Store/Install/SSE?id=xxx}。
     */
    public static Subscription subscribe(String path, String plainToken, Listener listener) {
        Subscription subscription = new Subscription();
        Thread worker = new Thread(() -> run(subscription, path, plainToken, listener),
                "hulibot-sse");
        worker.setDaemon(true);
        worker.start();
        return subscription;
    }

    private static void run(Subscription subscription, String path, String plainToken,
                            Listener listener) {
        try {
            String credential = ToolsClient.ensureCredential(plainToken);
            if (!pump(subscription, path, credential, listener)) {
                // 凭证过期：重登一次再试，避免面板长时间停在旧连接上。
                ToolsClient.invalidateCredential();
                credential = ToolsClient.ensureCredential(plainToken);
                pump(subscription, path, credential, listener);
            }
            if (!subscription.isCancelled()) {
                listener.onClosed(null);
            }
        } catch (Exception e) {
            if (!subscription.isCancelled()) {
                listener.onClosed(describe(e));
            }
        }
    }

    /**
     * 读一条 SSE 流直到结束。返回 false 表示凭证失效需要重登。
     */
    private static boolean pump(Subscription subscription, String path, String credential,
                                Listener listener) throws IOException {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(ToolsClient.API_BASE + path);
            conn = (HttpURLConnection) url.openConnection();
            subscription.connection = conn;
            conn.setConnectTimeout(ToolsClient.TIMEOUT_MS);
            // SSE 是长连接，读超时只用来发现死连接，不能按普通接口设置。
            conn.setReadTimeout(0);
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Authorization", "Bearer " + credential);
            conn.setRequestProperty("Accept", "text/event-stream");
            conn.setRequestProperty("Cache-Control", "no-cache");

            int code = conn.getResponseCode();
            if (code == 401 || code == 403) {
                return false;
            }
            InputStream stream = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            if (stream == null) {
                throw new IOException("SSE 连接失败 (HTTP " + code + ")");
            }
            if (code >= 400) {
                String payload = readAll(stream);
                if (isUnauthorized(payload)) {
                    return false;
                }
                throw new IOException("SSE 连接失败 (HTTP " + code + ")");
            }
            readEvents(subscription, stream, listener);
            return true;
        } finally {
            subscription.connection = null;
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private static void readEvents(Subscription subscription, InputStream stream,
                                   Listener listener) throws IOException {
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            StringBuilder data = new StringBuilder();
            String line;
            while (!subscription.isCancelled() && (line = reader.readLine()) != null) {
                if (line.isEmpty()) {
                    flush(data, listener);
                    continue;
                }
                if (line.startsWith(":")) {
                    // 注释行（心跳），跳过。
                    continue;
                }
                if (line.startsWith("data:")) {
                    if (data.length() > 0) {
                        data.append('\n');
                    }
                    data.append(stripLeadingSpace(line.substring(5)));
                    continue;
                }
                // event: / id: / retry: 字段当前用不到，忽略。
            }
            flush(data, listener);
        }
    }

    private static void flush(StringBuilder data, Listener listener) {
        if (data.length() == 0) {
            return;
        }
        String payload = data.toString();
        data.setLength(0);
        listener.onData(payload);
    }

    private static String stripLeadingSpace(String value) {
        return value.startsWith(" ") ? value.substring(1) : value;
    }

    private static String readAll(InputStream stream) throws IOException {
        try (InputStream in = stream) {
            StringBuilder builder = new StringBuilder();
            byte[] buffer = new byte[4096];
            int n;
            int total = 0;
            while ((n = in.read(buffer)) > 0) {
                total += n;
                if (total > 64 * 1024) {
                    break;
                }
                builder.append(new String(buffer, 0, n, StandardCharsets.UTF_8));
            }
            return builder.toString();
        }
    }

    private static boolean isUnauthorized(String payload) {
        if (payload == null || payload.isEmpty()) {
            return false;
        }
        try {
            JSONObject result = new JSONObject(payload);
            return "Unauthorized".equals(result.optString("message"));
        } catch (Exception e) {
            return false;
        }
    }

    private static String describe(Exception e) {
        String message = e.getMessage();
        if (message == null || message.isEmpty()) {
            return e.getClass().getSimpleName();
        }
        return message;
    }
}
