package com.hulibot.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 内置 Clash（mihomo）代理管理器。
 *
 * 仅支持 Clash YAML 订阅：订阅文件由本类下载并校验后写入 proxy-provider，
 * 再通过 mihomo 的 RESTful 控制器切换节点。代理只监听 127.0.0.1，不会创建
 * 系统 VPN，因此不会与「禁止外部 VPN」规则冲突。
 */
final class ClashProxyManager {

    static final int MIXED_PORT = 17890;
    private static final int CONTROLLER_PORT = 19090;
    private static final String GROUP = "PROXY";
    private static final long ROTATE_INTERVAL_MS = 10 * 60_000L;
    private static final long HEALTH_INTERVAL_MS = 45_000L;
    private static final long HEALTH_START_DELAY_MS = 5_000L;
    private static final int HEALTH_PROBE_TIMEOUT_MS = 3_000;
    private static final int HEALTH_FAIL_THRESHOLD = 2;
    private static final int HEALTH_MAX_PROBES = 10;
    private static final String HEALTH_URL = "https://www.gstatic.com/generate_204";
    private static final String PREFS = "hulibot_prefs";
    private static final String KEY_ENABLED = "clash_enabled";
    private static final String KEY_SUB = "clash_subscription";
    private static final String KEY_NODE = "clash_node";
    private static final String KEY_ROTATE = "clash_auto_rotate";
    private static final String KEY_SECRET = "clash_secret";

    private static volatile Process process;
    private static volatile boolean ready;
    private static volatile String status = "未启用";
    private static volatile ScheduledExecutorService rotateExecutor;
    private static volatile ScheduledExecutorService healthExecutor;
    private static volatile int healthFailures = 0;
    private static final Random RANDOM = new Random();

    private ClashProxyManager() {
    }

    static int proxyPort() {
        return MIXED_PORT;
    }

    static boolean isEnabled(Context context) {
        return prefs(context).getBoolean(KEY_ENABLED, false);
    }

    static void setEnabled(Context context, boolean enabled) {
        prefs(context).edit().putBoolean(KEY_ENABLED, enabled).apply();
    }

    static String getSubscription(Context context) {
        return prefs(context).getString(KEY_SUB, "");
    }

    static void setSubscription(Context context, String url) {
        prefs(context).edit().putString(KEY_SUB, url == null ? "" : url.trim()).apply();
    }

    static String getSelectedNode(Context context) {
        return prefs(context).getString(KEY_NODE, "");
    }

    static void setSelectedNode(Context context, String node) {
        prefs(context).edit().putString(KEY_NODE, node == null ? "" : node).apply();
    }

    static boolean isAutoRotate(Context context) {
        return prefs(context).getBoolean(KEY_ROTATE, false);
    }

    static void setAutoRotate(Context context, boolean enabled) {
        prefs(context).edit().putBoolean(KEY_ROTATE, enabled).apply();
    }

    static String status() {
        return status;
    }

    static boolean isActive() {
        Process p = process;
        return p != null && p.isAlive() && ready;
    }

    /**
     * 启动/停止的串行化锁。
     *
     * 只用于保证同时刻只有一个 start 在跑，不加在 stop 上：
     * stop 必须在 start 等待内核就绪时也能立刻把进程杀掉，
     * 否则主线程会为了等锁而卡住二十秒（ANR）。
     */
    private static final Object START_LOCK = new Object();

    /**
     * 进程字段的短临界区。临界区里只做字段交换，不做任何阻塞操作。
     */
    private static final Object PROCESS_LOCK = new Object();

    /**
     * 启停代次计数。
     *
     * start() 内部会等待内核就绪（最长 20 秒），这期间 stop() 必须能把这次启动作废，
     * 否则 stop() 刚杀掉进程，正在等待的 start() 醒来后又会写回 ready=true、
     * 重启轮换与健康检查线程，并覆盖 stop 设置的状态文字。
     * 每次 stop() 递增该计数，start() 在关键节点检查自己持有的代次是否仍然有效。
     */
    private static final AtomicInteger GENERATION = new AtomicInteger(0);

    static void start(Context context) {
        synchronized (START_LOCK) {
            startInternal(context);
        }
    }

    private static void startInternal(Context context) {
        // 本次启动的代次快照：后续任何 stop() 都会让这个快照失效。
        final int generation = GENERATION.get();
        stopProcess();
        if (!isEnabled(context)) {
            status = "未启用";
            return;
        }
        String subscription = getSubscription(context);
        if (subscription.isEmpty()) {
            status = "未配置订阅链接";
            return;
        }
        File dir = new File(context.getFilesDir(), "clash");
        if (!dir.exists() && !dir.mkdirs()) {
            status = "无法创建代理目录";
            return;
        }
        File provider = new File(dir, "providers/sub.yaml");
        File providerDir = provider.getParentFile();
        if (providerDir != null && !providerDir.exists() && !providerDir.mkdirs()) {
            status = "无法创建订阅目录";
            return;
        }
        if (!provider.exists()) {
            try {
                writeText(provider, "proxies: []\n");
            } catch (IOException e) {
                status = "无法写入订阅占位文件";
                return;
            }
        }
        File binary;
        try {
            binary = ensureBinary(context);
        } catch (IOException e) {
            status = "Clash 内核缺失：" + e.getMessage();
            RuntimeLog.append(context, "[clash] " + status);
            return;
        }
        File config = new File(dir, "config.yaml");
        try {
            writeText(config, buildConfig(context));
        } catch (IOException e) {
            status = "无法写入 Clash 配置";
            return;
        }
        status = "正在启动 Clash 内核…";
        try {
            ProcessBuilder builder = new ProcessBuilder(
                    binary.getAbsolutePath(),
                    "-d", dir.getAbsolutePath(),
                    "-f", config.getAbsolutePath());
            builder.directory(dir);
            builder.redirectErrorStream(true);
            Process p = builder.start();
            synchronized (PROCESS_LOCK) {
                process = p;
            }
            pumpLogs(context, p);
            if (!waitReady(context, 20_000L)) {
                if (GENERATION.get() != generation) {
                    // 等待期间用户已经停掉了 Clash，不要覆盖状态。
                    return;
                }
                status = "Clash 启动超时";
                RuntimeLog.append(context, "[clash] 启动超时，请检查订阅是否可用");
                stopProcess();
                return;
            }
            if (GENERATION.get() != generation) {
                // 等待期间被 stop() 作废：直接收尾，不写状态也不重启后台线程。
                stopProcess();
                return;
            }
            ready = true;
            status = "运行中 · 127.0.0.1:" + MIXED_PORT;
            RuntimeLog.append(context, "[clash] 内核已就绪，本地代理端口 " + MIXED_PORT);
            applySelectedNode(context);
            if (GENERATION.get() != generation) {
                stopProcess();
                return;
            }
            startRotation(context);
            startHealthWatchdog(context);
        } catch (Throwable t) {
            if (GENERATION.get() != generation) {
                return;
            }
            status = "Clash 启动失败：" + t.getMessage();
            RuntimeLog.append(context, "[clash] Clash 启动失败: " + t);
            stopProcess();
        }
    }

    static void stop(Context context) {
        // 递增代次，让正在等待内核就绪的 start() 立刻作废。
        GENERATION.incrementAndGet();
        stopProcess();
        if (context != null) {
            status = isEnabled(context) ? "已停止" : "未启用";
        }
    }

    private static void stopProcess() {
        stopRotation();
        stopHealthWatchdog();
        ready = false;
        Process p;
        synchronized (PROCESS_LOCK) {
            p = process;
            process = null;
        }
        if (p != null) {
            p.destroy();
            try {
                if (!p.waitFor(2, TimeUnit.SECONDS)) {
                    p.destroyForcibly();
                }
            } catch (InterruptedException ignored) {
                p.destroyForcibly();
                Thread.currentThread().interrupt();
            }
        }
    }

    static void restart(Context context) {
        start(context);
    }

    /**
     * 下载并校验 Clash 订阅。只接受含 proxies: / proxy-providers: 的 YAML，
     * 其他内核（V2Ray/SSR 链接、Sing-box 等）直接拒绝。
     */
    static void updateSubscription(Context context, String url) throws IOException {
        if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) {
            throw new IOException("订阅地址必须以 http:// 或 https:// 开头");
        }
        String body = httpGet(url);
        String yaml = normalizeSubscription(body);
        File dir = new File(context.getFilesDir(), "clash/providers");
        if (!dir.exists() && !dir.mkdirs()) {
            throw new IOException("无法创建订阅目录");
        }
        writeText(new File(dir, "sub.yaml"), yaml);
    }

    static List<String> listNodes(Context context) {
        if (!isActive()) {
            return Collections.emptyList();
        }
        try {
            String text = api("GET", "/proxies/" + enc(GROUP), null);
            JSONObject group = new JSONObject(text);
            JSONArray all = group.optJSONArray("all");
            List<String> nodes = new ArrayList<>();
            if (all != null) {
                for (int i = 0; i < all.length(); i++) {
                    String name = all.optString(i, "");
                    if (!name.isEmpty()) {
                        nodes.add(name);
                    }
                }
            }
            return nodes;
        } catch (Throwable t) {
            RuntimeLog.append(context, "[clash] 读取节点失败: " + t.getMessage());
            return Collections.emptyList();
        }
    }

    static String currentNode(Context context) {
        if (!isActive()) {
            return "";
        }
        try {
            JSONObject group = new JSONObject(api("GET", "/proxies/" + enc(GROUP), null));
            return group.optString("now", "");
        } catch (Throwable ignored) {
            return "";
        }
    }

    static boolean selectNode(Context context, String name) {
        if (!isActive() || name == null || name.isEmpty()) {
            return false;
        }
        try {
            JSONObject body = new JSONObject();
            body.put("name", name);
            api("PUT", "/proxies/" + enc(GROUP), body.toString());
            setSelectedNode(context, name);
            return true;
        } catch (Throwable t) {
            RuntimeLog.append(context, "[clash] 切换节点失败: " + t.getMessage());
            return false;
        }
    }

    private static void applySelectedNode(Context context) {
        String selected = getSelectedNode(context);
        List<String> nodes = waitForNodes(context, 10_000L);
        if (nodes.isEmpty()) {
            return;
        }
        String target = selected;
        if (target == null || target.isEmpty() || !nodes.contains(target)) {
            target = nodes.get(0);
            setSelectedNode(context, target);
        }
        selectNode(context, target);
    }

    private static List<String> waitForNodes(Context context, long timeoutMs) {
        long deadline = System.currentTimeMillis() + timeoutMs;
        while (System.currentTimeMillis() < deadline) {
            List<String> nodes = listNodes(context);
            if (!nodes.isEmpty()) {
                return nodes;
            }
            try {
                Thread.sleep(300L);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return Collections.emptyList();
            }
        }
        return Collections.emptyList();
    }

    private static void startRotation(Context context) {
        final Context app = context.getApplicationContext();
        stopRotation();
        ScheduledExecutorService executor = Executors.newSingleThreadScheduledExecutor(runnable -> {
            Thread thread = new Thread(runnable, "hulibot-clash-rotate");
            thread.setDaemon(true);
            return thread;
        });
        synchronized (PROCESS_LOCK) {
            rotateExecutor = executor;
        }
        executor.scheduleWithFixedDelay(() -> {
            try {
                if (!isActive() || !isAutoRotate(app)) {
                    return;
                }
                List<String> nodes = listNodes(app);
                if (nodes.size() < 2) {
                    return;
                }
                String current = currentNode(app);
                String next = null;
                for (int i = 0; i < 6; i++) {
                    String candidate = nodes.get(RANDOM.nextInt(nodes.size()));
                    if (candidate.equals(current) || candidate.equals(next)) {
                        continue;
                    }
                    if (delayOf(app, candidate) > 0) {
                        next = candidate;
                        break;
                    }
                }
                if (next != null && selectNode(app, next)) {
                    RuntimeLog.append(app, "[clash] 自动切换节点 -> " + next);
                }
            } catch (Throwable t) {
                RuntimeLog.append(app, "[clash] 自动轮换异常: " + t.getMessage());
            }
        }, ROTATE_INTERVAL_MS, ROTATE_INTERVAL_MS, TimeUnit.MILLISECONDS);
    }

    private static void stopRotation() {
        // 原子地取出并清空，避免与 startRotation 并发时漏掉刚装上的执行器。
        ScheduledExecutorService executor;
        synchronized (PROCESS_LOCK) {
            executor = rotateExecutor;
            rotateExecutor = null;
        }
        if (executor != null) {
            executor.shutdownNow();
        }
    }

    /**
     * 节点健康看门狗：订阅里的节点会随时失效，而 PROXY 是手工 select 组，
     * 一旦选中节点宕机，所有流量（含 QQ 登录）都会 dial 超时。这里周期性探测
     * 当前节点，连续失败达到阈值后自动切换到可用的节点，保证登录网络不中断。
     */
    private static void startHealthWatchdog(Context context) {
        final Context app = context.getApplicationContext();
        stopHealthWatchdog();
        healthFailures = 0;
        ScheduledExecutorService executor = Executors.newSingleThreadScheduledExecutor(runnable -> {
            Thread thread = new Thread(runnable, "hulibot-clash-health");
            thread.setDaemon(true);
            return thread;
        });
        synchronized (PROCESS_LOCK) {
            healthExecutor = executor;
        }
        executor.scheduleWithFixedDelay(() -> {
            try {
                if (!isActive()) {
                    return;
                }
                String current = currentNode(app);
                if (current == null || current.isEmpty()) {
                    return;
                }
                if (isSpecialNode(current)) {
                    return;
                }
                if (delayOf(app, current) > 0) {
                    healthFailures = 0;
                    return;
                }
                healthFailures++;
                RuntimeLog.append(app, "[clash] 节点 " + current + " 健康检查失败 ("
                        + healthFailures + "/" + HEALTH_FAIL_THRESHOLD + ")");
                if (healthFailures < HEALTH_FAIL_THRESHOLD) {
                    return;
                }
                healthFailures = 0;
                String next = pickHealthyNode(app, listNodes(app), current);
                if (next != null && selectNode(app, next)) {
                    RuntimeLog.append(app, "[clash] 当前节点不可用，已自动切换到 " + next);
                } else if (next == null) {
                    RuntimeLog.append(app, "[clash] 未找到可用节点，请检查订阅或网络");
                }
            } catch (Throwable t) {
                RuntimeLog.append(app, "[clash] 健康检查异常: " + t.getMessage());
            }
        }, HEALTH_START_DELAY_MS, HEALTH_INTERVAL_MS, TimeUnit.MILLISECONDS);
    }

    private static void stopHealthWatchdog() {
        // 同 stopRotation：原子取出，避免漏关。
        ScheduledExecutorService executor;
        synchronized (PROCESS_LOCK) {
            executor = healthExecutor;
            healthExecutor = null;
        }
        if (executor != null) {
            executor.shutdownNow();
        }
    }

    /** 探测节点延迟，返回毫秒；失败返回 -1。 */
    private static int delayOf(Context context, String node) {
        if (!isActive() || node == null || node.isEmpty()) {
            return -1;
        }
        try {
            String text = api("GET", "/proxies/" + enc(node) + "/delay?timeout="
                    + HEALTH_PROBE_TIMEOUT_MS + "&url=" + enc(HEALTH_URL), null);
            int delay = new JSONObject(text).optInt("delay", -1);
            return delay > 0 ? delay : -1;
        } catch (Throwable t) {
            return -1;
        }
    }

    private static String pickHealthyNode(Context context, List<String> nodes, String exclude) {
        if (nodes == null || nodes.isEmpty()) {
            return null;
        }
        int tested = 0;
        for (String node : nodes) {
            if (node == null || node.isEmpty() || isSpecialNode(node)) {
                continue;
            }
            if (exclude != null && node.equals(exclude)) {
                continue;
            }
            if (tested >= HEALTH_MAX_PROBES) {
                break;
            }
            tested++;
            if (delayOf(context, node) > 0) {
                return node;
            }
        }
        return null;
    }

    private static boolean isSpecialNode(String node) {
        return "DIRECT".equals(node) || "REJECT".equals(node)
                || GROUP.equals(node) || "AUTO".equals(node);
    }

    private static String buildConfig(Context context) {
        String secret = secret(context);
        return "mixed-port: " + MIXED_PORT + "\n"
                + "allow-lan: false\n"
                + "bind-address: 127.0.0.1\n"
                + "mode: rule\n"
                + "log-level: warning\n"
                + "ipv6: false\n"
                + "external-controller: 127.0.0.1:" + CONTROLLER_PORT + "\n"
                + "secret: \"" + secret + "\"\n"
                + "dns:\n"
                + "  enable: true\n"
                + "  ipv6: false\n"
                + "  nameserver:\n"
                + "    - 223.5.5.5\n"
                + "    - 119.29.29.29\n"
                + "proxy-providers:\n"
                + "  sub:\n"
                + "    type: file\n"
                + "    path: ./providers/sub.yaml\n"
                + "    health-check:\n"
                + "      enable: true\n"
                + "      url: https://www.gstatic.com/generate_204\n"
                + "      interval: 300\n"
                + "proxy-groups:\n"
                + "  - name: " + GROUP + "\n"
                + "    type: select\n"
                + "    use:\n"
                + "      - sub\n"
                + "  - name: AUTO\n"
                + "    type: url-test\n"
                + "    use:\n"
                + "      - sub\n"
                + "    url: https://www.gstatic.com/generate_204\n"
                + "    interval: 300\n"
                + "rules:\n"
                + "  - MATCH," + GROUP + "\n";
    }

    private static File ensureBinary(Context context) throws IOException {
        File binDir = new File(context.getFilesDir(), "bin");
        if (!binDir.exists() && !binDir.mkdirs()) {
            throw new IOException("无法创建 bin 目录");
        }
        File binary = new File(binDir, "mihomo");
        File marker = new File(binDir, "mihomo.ver");
        String expected = appVersionCode(context);
        String installed = marker.exists() ? readText(marker).trim() : "";
        if (binary.exists() && expected.equals(installed)) {
            binary.setExecutable(true, false);
            return binary;
        }
        File tmp = new File(binDir, "mihomo.tmp");
        try (InputStream in = openMihomoAsset(context);
             OutputStream out = new FileOutputStream(tmp)) {
            byte[] buffer = new byte[64 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) {
                out.write(buffer, 0, read);
            }
        }
        if (binary.exists() && !binary.delete()) {
            throw new IOException("无法替换旧内核");
        }
        if (!tmp.renameTo(binary)) {
            throw new IOException("无法安装内核");
        }
        binary.setReadable(true, true);
        binary.setExecutable(true, true);
        writeText(marker, expected);
        return binary;
    }

    /**
     * Android 资源打包会把 .gz 自动解压并把文件名改成 mihomo；不同 AGP 版本行为可能不同，
     * 因此同时兼容「已解压」和「原始 gzip」两种形态。
     */
    private static InputStream openMihomoAsset(Context context) throws IOException {
        try {
            InputStream raw = context.getAssets().open("mihomo");
            java.io.PushbackInputStream pushback = new java.io.PushbackInputStream(raw, 2);
            byte[] magic = new byte[2];
            int read = pushback.read(magic);
            if (read == 2) {
                pushback.unread(magic, 0, 2);
            }
            if (read == 2 && (magic[0] & 0xff) == 0x1f && (magic[1] & 0xff) == 0x8b) {
                return new java.util.zip.GZIPInputStream(pushback);
            }
            return pushback;
        } catch (IOException missingRaw) {
            return new java.util.zip.GZIPInputStream(context.getAssets().open("mihomo.gz"));
        }
    }

    private static void pumpLogs(Context context, Process p) {
        Thread pump = new Thread(() -> {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                    p.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    RuntimeLog.append(context, "[clash] " + line);
                }
            } catch (Throwable ignored) {
            }
        }, "hulibot-clash-log");
        pump.setDaemon(true);
        pump.start();
    }

    private static boolean waitReady(Context context, long timeoutMs) {
        long deadline = System.currentTimeMillis() + timeoutMs;
        while (System.currentTimeMillis() < deadline) {
            Process p = process;
            if (p == null || !p.isAlive()) {
                return false;
            }
            try {
                api("GET", "/version", null);
                return true;
            } catch (Throwable ignored) {
                try {
                    Thread.sleep(300L);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    return false;
                }
            }
        }
        return false;
    }

    private static String api(String method, String path, String body) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(
                "http://127.0.0.1:" + CONTROLLER_PORT + path).openConnection();
        connection.setConnectTimeout(2000);
        connection.setReadTimeout(4000);
        connection.setRequestMethod(method);
        connection.setRequestProperty("Authorization", "Bearer " + secret(null));
        if (body != null) {
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json");
            try (OutputStream out = connection.getOutputStream()) {
                out.write(body.getBytes(StandardCharsets.UTF_8));
            }
        }
        int code = connection.getResponseCode();
        InputStream stream = code >= 400 ? connection.getErrorStream() : connection.getInputStream();
        String text = stream == null ? "" : readText(stream);
        connection.disconnect();
        if (code >= 400) {
            throw new IOException("controller " + code + " " + text);
        }
        return text;
    }

    private static String secret(Context context) {
        Context app = context;
        if (app == null) {
            return currentSecret;
        }
        SharedPreferences preferences = prefs(app);
        String value = preferences.getString(KEY_SECRET, "");
        if (value == null || value.isEmpty()) {
            value = UUID.randomUUID().toString().replace("-", "");
            preferences.edit().putString(KEY_SECRET, value).apply();
        }
        currentSecret = value;
        return value;
    }

    private static volatile String currentSecret = "";

    private static SharedPreferences prefs(Context context) {
        SharedPreferences preferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (currentSecret.isEmpty()) {
            currentSecret = preferences.getString(KEY_SECRET, "");
        }
        return preferences;
    }

    private static String httpGet(String url) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(15_000);
        connection.setReadTimeout(30_000);
        connection.setInstanceFollowRedirects(true);
        connection.setRequestProperty("User-Agent", "clash.meta");
        connection.setRequestProperty("Accept", "*/*");
        int code = connection.getResponseCode();
        if (code >= 400) {
            throw new IOException("订阅下载失败 HTTP " + code);
        }
        try (InputStream in = connection.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[32 * 1024];
            int read;
            int total = 0;
            while ((read = in.read(buffer)) != -1) {
                total += read;
                if (total > 8 * 1024 * 1024) {
                    throw new IOException("订阅内容超过 8MB，已拒绝");
                }
                out.write(buffer, 0, read);
            }
            return out.toString(StandardCharsets.UTF_8.name());
        } finally {
            connection.disconnect();
        }
    }

    private static String normalizeSubscription(String body) throws IOException {
        String text = body == null ? "" : body.trim();
        if (isClashYaml(text)) {
            return text + "\n";
        }
        String decoded = tryBase64(text);
        if (decoded != null && isClashYaml(decoded)) {
            return decoded + "\n";
        }
        throw new IOException("订阅不是 Clash YAML（仅支持 Clash 内核订阅）");
    }

    private static boolean isClashYaml(String text) {
        if (text == null || text.isEmpty()) {
            return false;
        }
        String lower = text.toLowerCase(Locale.US);
        return lower.contains("\nproxies:")
                || lower.startsWith("proxies:")
                || lower.contains("\nproxy-providers:")
                || lower.startsWith("proxy-providers:");
    }

    private static String tryBase64(String text) {
        if (text.isEmpty() || text.contains(":")) {
            return null;
        }
        try {
            byte[] decoded = android.util.Base64.decode(text, android.util.Base64.DEFAULT);
            return new String(decoded, StandardCharsets.UTF_8);
        } catch (Throwable ignored) {
            return null;
        }
    }

    private static String enc(String value) {
        try {
            return URLEncoder.encode(value, "UTF-8");
        } catch (Throwable ignored) {
            return value;
        }
    }

    private static String appVersionCode(Context context) {
        try {
            android.content.pm.PackageInfo info = context.getPackageManager()
                    .getPackageInfo(context.getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return String.valueOf(info.getLongVersionCode());
            }
            return String.valueOf(info.versionCode);
        } catch (Throwable ignored) {
            return "0";
        }
    }

    private static String readText(File file) throws IOException {
        try (InputStream in = new java.io.FileInputStream(file)) {
            return readText(in);
        }
    }

    private static String readText(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[16 * 1024];
        int read;
        while ((read = in.read(buffer)) != -1) {
            out.write(buffer, 0, read);
        }
        return out.toString(StandardCharsets.UTF_8.name());
    }

    private static void writeText(File file, String text) throws IOException {
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }
}
