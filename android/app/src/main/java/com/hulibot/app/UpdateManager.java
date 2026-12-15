package com.hulibot.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;

import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Set;

/**
 * 应用自更新：请求 GitHub 最新 Release，比较版本号，自动下载 arm64 APK，
 * 然后拉起系统安装器。Android 出于安全限制不允许静默安装，最后一步必须由用户确认。
 */
public final class UpdateManager {

    private static final String TAG = "HulibotUpdate";
    private static final String LATEST_RELEASE_API =
            "https://api.github.com/repos/huliaiya/hulibot/releases/latest";
    private static final String USER_AGENT = "Hulibot-Android-Updater";
    private static final int CONNECT_TIMEOUT_MS = 15000;
    private static final int READ_TIMEOUT_MS = 30000;
    private static final String PREFS = "hulibot_update";
    private static final String KEY_PENDING_APK = "pending_apk";

    /**
     * 正式发布签名的证书 SHA-256 指纹（十六进制小写，无分隔符）。
     * 必须与仓库内 android/keystore/hulibot-release.p12 的证书指纹一致，
     * 其他任何密钥签出的安装包都会被拒绝。
     *
     * 留空时 isSafeUpdate 一律拒绝，等同于关闭应用内更新——发布前必须填入真实指纹。
     */
    private static final String EXPECTED_SIGNATURE_SHA256 = "c2b6893ae6f67a93867b4ecb7b6b4744bfb67388ea59d2d0720ddc8e05c71197";

    public interface Callback {
        /** 所有回调都在主线程。 */
        void onStatus(String status);

        void onProgress(int percent);

        void onUpdateReady(File apk);

        void onNoUpdate(String currentVersion, String latestVersion);

        void onError(String message);
    }

    private final Context context;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private volatile boolean running;
    private volatile boolean cancelled;

    public UpdateManager(Context context) {
        this.context = context.getApplicationContext();
    }

    public String currentVersion() {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            return info.versionName == null ? "0.0.0" : info.versionName;
        } catch (Exception e) {
            return "0.0.0";
        }
    }

    public boolean isRunning() {
        return running;
    }

    /**
     * 取消当前更新流程。
     *
     * Activity 销毁后必须调用：回调持有 Activity 的强引用，
     * 下载线程会一直持有直到下载结束，导致 Activity 泄漏；
     * 同时回调里对已销毁的界面写状态会抛异常。
     *
     * 这里不清 running：下载线程会自行退出，running 由它结束时复位。
     * 提前置 false 会让新的检查与仍在写的下载线程并发操作同一个缓存目录。
     */
    public void cancel() {
        cancelled = true;
    }

    private boolean isCancelled() {
        return cancelled;
    }

    public void checkAndUpdate(final Callback callback) {
        if (running) {
            return;
        }
        running = true;
        cancelled = false;
        final String current = currentVersion();
        status(callback, "正在检查更新…");

        new Thread(() -> {
            try {
                String body = httpGet(LATEST_RELEASE_API);
                JSONObject release = new JSONObject(body);
                String tag = release.optString("tag_name", "").trim();
                String latest = normalizeVersion(tag);
                if (latest.isEmpty()) {
                    fail(callback, "未找到可用的版本号");
                    return;
                }
                if (compareVersion(latest, current) <= 0) {
                    final String currentCopy = current;
                    final String latestCopy = latest;
                    mainHandler.post(() -> {
                        running = false;
                        if (isCancelled()) {
                            return;
                        }
                        callback.onNoUpdate(currentCopy, latestCopy);
                    });
                    return;
                }

                JSONObject asset = pickApkAsset(release.optJSONArray("assets"));
                if (asset == null) {
                    fail(callback, "最新版本没有 arm64 APK");
                    return;
                }
                String url = asset.optString("browser_download_url", "");
                String name = asset.optString("name", "hulibot-" + latest + "-arm64.apk");
                long expected = asset.optLong("size", 0L);

                status(callback, "发现新版本 " + latest + "，开始下载…");
                File dir = new File(context.getCacheDir(), "update");
                if (!dir.exists() && !dir.mkdirs()) {
                    fail(callback, "无法创建更新缓存目录");
                    return;
                }
                File target = new File(dir, sanitizeFileName(name));
                if (target.exists() && expected > 0 && target.length() == expected) {
                    status(callback, "安装包已下载，准备安装…");
                } else {
                    File part = new File(dir, target.getName() + ".part");
                    if (expected > 0 && part.length() > expected) {
                        part.delete();
                    }
                    if (!(part.exists() && expected > 0 && part.length() == expected)) {
                        downloadWithFallback(url, part, expected, callback);
                    }
                    if (target.exists() && !target.delete()) {
                        fail(callback, "无法替换旧的安装包");
                        return;
                    }
                    if (!part.renameTo(target)) {
                        fail(callback, "无法保存安装包");
                        return;
                    }
                }

                if (!isSafeUpdate(target)) {
                    fail(callback, "安装包校验失败，已阻止安装以保护现有配置和登录状态");
                    return;
                }

                cleanupOldApks(dir, target);

                final File apk = target;
                mainHandler.post(() -> {
                    running = false;
                    if (isCancelled()) {
                        return;
                    }
                    callback.onStatus("下载完成，准备安装…");
                    callback.onUpdateReady(apk);
                });
            } catch (Exception e) {
                fail(callback, "更新失败：" + safeMessage(e));
            }
        }, "hulibot-update").start();
    }

    /**
     * GitHub 在部分网络下直连不稳定，下载失败时依次尝试公共加速镜像。
     * 安装前仍会校验包名、版本与签名，镜像无法替换成其他签名的安装包。
     */
    private void downloadWithFallback(String url, File part, long expected, Callback callback)
            throws Exception {
        String[] candidates;
        if (url.startsWith("https://github.com/")) {
            candidates = new String[]{
                    url,
                    "https://gh-proxy.com/" + url,
                    "https://ghfast.top/" + url,
            };
        } else {
            candidates = new String[]{url};
        }
        Exception last = null;
        for (String candidate : candidates) {
            if (isCancelled()) {
                // 已取消：不再尝试其他镜像。
                throw new IOException("更新已取消");
            }
            try {
                download(candidate, part, expected, callback);
                return;
            } catch (Exception e) {
                last = e;
            }
        }
        throw last == null ? new IllegalStateException("下载失败") : last;
    }

    private void download(String url, File part, long expected, Callback callback) throws Exception {
        long already = part.exists() ? part.length() : 0L;
        if (expected > 0 && already >= expected) {
            return;
        }
        HttpURLConnection conn = open(url, already);
        try {
            boolean resumed = already > 0 && conn.getResponseCode() == HttpURLConnection.HTTP_PARTIAL;
            if (!resumed) {
                already = 0L;
            }
            long total = expected > 0 ? expected : already + conn.getContentLengthLong();
            try (InputStream in = new BufferedInputStream(conn.getInputStream());
                 FileOutputStream out = new FileOutputStream(part, resumed)) {
                byte[] buffer = new byte[64 * 1024];
                long written = already;
                int lastPercent = -1;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    if (isCancelled()) {
                        // Activity 已销毁：停止下载，不再往缓存目录写文件。
                        throw new IOException("更新已取消");
                    }
                    out.write(buffer, 0, read);
                    written += read;
                    if (total > 0) {
                        int percent = (int) (written * 100 / total);
                        if (percent != lastPercent) {
                            lastPercent = percent;
                            final int p = percent;
                            mainHandler.post(() -> {
                                if (isCancelled()) {
                                    return;
                                }
                                callback.onProgress(p);
                            });
                        }
                    }
                }
                out.flush();
                if (total > 0 && written != total) {
                    throw new IllegalStateException("安装包下载不完整：" + written + "/" + total);
                }
            }
        } finally {
            conn.disconnect();
        }
    }

    /**
     * 覆盖安装会保留应用私有数据（rootfs、QQ 登录态、WebUI 配置）。
     * 这里先校验包名、版本号和签名，避免安装失败后被迫卸载重装导致数据丢失。
     *
     * 签名校验以 {@link #EXPECTED_SIGNATURE_SHA256} 固定指纹为准：
     * 只接受由新私有 keystore 签出的安装包，已泄露的旧密钥与任何第三方密钥一律拒绝。
     */
    private boolean isSafeUpdate(File apk) {
        try {
            PackageManager pm = context.getPackageManager();
            int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? PackageManager.GET_SIGNING_CERTIFICATES
                    : PackageManager.GET_SIGNATURES;
            PackageInfo current = pm.getPackageInfo(context.getPackageName(), flags);
            PackageInfo next = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
            if (next == null || !context.getPackageName().equals(next.packageName)) {
                return false;
            }
            long currentCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? current.getLongVersionCode()
                    : current.versionCode;
            long nextCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? next.getLongVersionCode()
                    : next.versionCode;
            if (nextCode <= currentCode) {
                return false;
            }
            if (!hasExpectedSignature(context, apk)) {
                Log.w(TAG, "安装包签名指纹与固定指纹不符，已拒绝");
                return false;
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** 统一成小写无分隔符的十六进制形式，容忍带冒号或空格的写法。 */
    private static String normalizeDigest(String digest) {
        if (digest == null) {
            return "";
        }
        return digest.replaceAll("[^0-9a-fA-F]", "").toLowerCase();
    }

    @SuppressWarnings("deprecation")
    private static Signature[] signaturesOf(PackageInfo info) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            if (info.signingInfo != null) {
                return info.signingInfo.getApkContentsSigners();
            }
            if (info.signatures != null) {
                return info.signatures;
            }
            return new Signature[0];
        }
        return info.signatures == null ? new Signature[0] : info.signatures;
    }

    private static Set<String> signatureDigests(PackageInfo info) throws Exception {
        Set<String> result = new HashSet<>();
        for (Signature signature : signaturesOf(info)) {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(signature.toByteArray());
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                hex.append(String.format("%02x", b & 0xff));
            }
            result.add(hex.toString());
        }
        return result;
    }

    private static void cleanupOldApks(File dir, File keep) {
        File[] files = dir.listFiles();
        if (files == null) {
            return;
        }
        for (File file : files) {
            if (file.equals(keep)) {
                continue;
            }
            String name = file.getName();
            if (name.endsWith(".apk") || name.endsWith(".apk.part")) {
                file.delete();
            }
        }
    }

    private static JSONObject pickApkAsset(JSONArray assets) {
        if (assets == null) {
            return null;
        }
        JSONObject fallback = null;
        for (int i = 0; i < assets.length(); i++) {
            JSONObject asset = assets.optJSONObject(i);
            if (asset == null) {
                continue;
            }
            String name = asset.optString("name", "");
            if (!name.toLowerCase().endsWith(".apk")) {
                continue;
            }
            if (name.contains("arm64")) {
                return asset;
            }
            if (fallback == null) {
                fallback = asset;
            }
        }
        return fallback;
    }

    private static HttpURLConnection open(String url) throws Exception {
        return open(url, 0L);
    }

    private static HttpURLConnection open(String url, long rangeStart) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
        conn.setReadTimeout(READ_TIMEOUT_MS);
        conn.setInstanceFollowRedirects(true);
        conn.setRequestProperty("User-Agent", USER_AGENT);
        conn.setRequestProperty("Accept", "application/vnd.github+json");
        if (rangeStart > 0) {
            conn.setRequestProperty("Range", "bytes=" + rangeStart + "-");
        }
        int code = conn.getResponseCode();
        if (code < 200 || code >= 300) {
            throw new IllegalStateException("HTTP " + code);
        }
        return conn;
    }

    private static String httpGet(String url) throws Exception {
        HttpURLConnection conn = open(url);
        try (InputStream in = conn.getInputStream()) {
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int read;
            while ((read = in.read(buffer)) != -1) {
                out.write(buffer, 0, read);
            }
            return out.toString(StandardCharsets.UTF_8.name());
        } finally {
            conn.disconnect();
        }
    }

    private void status(Callback callback, final String text) {
        mainHandler.post(() -> {
            if (isCancelled()) {
                return;
            }
            callback.onStatus(text);
        });
    }

    private void fail(Callback callback, final String message) {
        mainHandler.post(() -> {
            running = false;
            if (isCancelled()) {
                return;
            }
            callback.onError(message);
        });
    }

    private static String safeMessage(Exception e) {
        String message = e.getMessage();
        return message == null || message.isEmpty() ? e.getClass().getSimpleName() : message;
    }

    private static String sanitizeFileName(String name) {
        return name.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private static String normalizeVersion(String tag) {
        if (tag == null) {
            return "";
        }
        String version = tag.trim();
        if (version.startsWith("v") || version.startsWith("V")) {
            version = version.substring(1);
        }
        return version.replaceAll("[^0-9.].*$", "");
    }

    static int compareVersion(String left, String right) {
        String[] a = left.split("\\.");
        String[] b = right.split("\\.");
        int count = Math.max(a.length, b.length);
        for (int i = 0; i < count; i++) {
            int av = i < a.length ? parsePart(a[i]) : 0;
            int bv = i < b.length ? parsePart(b[i]) : 0;
            if (av != bv) {
                return av > bv ? 1 : -1;
            }
        }
        return 0;
    }

    private static int parsePart(String part) {
        try {
            return Integer.parseInt(part.replaceAll("[^0-9]", ""));
        } catch (Exception e) {
            return 0;
        }
    }

    /** 记录已下载好的安装包，进程被杀后下次启动仍可继续安装。 */
    static void rememberApk(Context context, File apk) {
        preferences(context).edit().putString(KEY_PENDING_APK, apk.getAbsolutePath()).apply();
    }

    static void clearPendingApk(Context context) {
        preferences(context).edit().remove(KEY_PENDING_APK).apply();
    }

    /**
     * 取出上次下载但尚未安装成功的安装包。
     * 已经安装过（版本号不再更新）、文件丢失或签名指纹与固定值不符时返回 null。
     */
    static File consumePendingApk(Context context) {
        String path = preferences(context).getString(KEY_PENDING_APK, null);
        if (path == null || path.isEmpty()) {
            return null;
        }
        File apk = new File(path);
        clearPendingApk(context);
        if (!apk.isFile() || apk.length() == 0 || !isNewerApk(context, apk)) {
            return null;
        }
        if (!hasExpectedSignature(context, apk)) {
            Log.w(TAG, "待安装包的签名指纹与固定指纹不符，已丢弃");
            return null;
        }
        return apk;
    }

    /** 校验 APK 的签名集合恰好等于固定指纹；未配置固定指纹时一律拒绝。 */
    private static boolean hasExpectedSignature(Context context, File apk) {
        String expected = normalizeDigest(EXPECTED_SIGNATURE_SHA256);
        if (expected.isEmpty()) {
            return false;
        }
        try {
            int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? PackageManager.GET_SIGNING_CERTIFICATES
                    : PackageManager.GET_SIGNATURES;
            PackageInfo next = context.getPackageManager()
                    .getPackageArchiveInfo(apk.getAbsolutePath(), flags);
            if (next == null || !context.getPackageName().equals(next.packageName)) {
                return false;
            }
            Set<String> digests = signatureDigests(next);
            return digests.size() == 1 && digests.contains(expected);
        } catch (Exception e) {
            return false;
        }
    }

    private static boolean isNewerApk(Context context, File apk) {
        try {
            PackageInfo next = context.getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
            if (next == null) {
                return false;
            }
            PackageInfo current = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            long currentCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? current.getLongVersionCode()
                    : current.versionCode;
            long nextCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? next.getLongVersionCode()
                    : next.versionCode;
            return nextCode > currentCode;
        } catch (Exception e) {
            return false;
        }
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static boolean canInstall(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return true;
        }
        return context.getPackageManager().canRequestPackageInstalls();
    }

    /** 跳转“安装未知应用”授权页。 */
    public static void openInstallPermission(Context context) {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
            intent.setData(Uri.parse("package:" + context.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Exception ignored) {
            // 部分 ROM 没有这个系统页，交给用户手动处理。
        }
    }

    /** 返回 true 表示已经拉起安装器；false 表示当前没有安装权限或文件不存在。 */
    public boolean install(Context context, File apk) {
        if (!apk.exists() || !canInstall(context)) {
            return false;
        }
        Uri uri;
        try {
            uri = FileProvider.getUriForFile(context,
                    context.getPackageName() + ".fileprovider", apk);
        } catch (Exception e) {
            // 路径不在 fileprovider 的声明范围内时会抛 IllegalArgumentException。
            Log.w(TAG, "生成安装 URI 失败：" + e.getMessage());
            return false;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Exception e) {
            // 设备上没有可处理该 Intent 的应用。
            Log.w(TAG, "拉起安装器失败：" + e.getMessage());
            return false;
        }
        return true;
    }
}
