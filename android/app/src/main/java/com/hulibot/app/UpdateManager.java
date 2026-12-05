package com.hulibot.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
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

    public void checkAndUpdate(final Callback callback) {
        if (running) {
            return;
        }
        running = true;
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
                    try {
                        download(url, part, expected, callback);
                    } catch (Exception e) {
                        if (part.exists()) {
                            part.delete();
                        }
                        throw e;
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
                    callback.onStatus("下载完成，准备安装…");
                    callback.onUpdateReady(apk);
                });
            } catch (Exception e) {
                fail(callback, "更新失败：" + safeMessage(e));
            }
        }, "hulibot-update").start();
    }

    private void download(String url, File part, long expected, Callback callback) throws Exception {
        HttpURLConnection conn = open(url);
        try {
            long total = expected > 0 ? expected : conn.getContentLengthLong();
            try (InputStream in = new BufferedInputStream(conn.getInputStream());
                 FileOutputStream out = new FileOutputStream(part)) {
                byte[] buffer = new byte[64 * 1024];
                long written = 0;
                int lastPercent = -1;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                    written += read;
                    if (total > 0) {
                        int percent = (int) (written * 100 / total);
                        if (percent != lastPercent) {
                            lastPercent = percent;
                            final int p = percent;
                            mainHandler.post(() -> callback.onProgress(p));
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
            Set<String> currentSignatures = signatureDigests(current);
            Set<String> nextSignatures = signatureDigests(next);
            return !currentSignatures.isEmpty() && currentSignatures.equals(nextSignatures);
        } catch (Exception e) {
            return false;
        }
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
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
        conn.setReadTimeout(READ_TIMEOUT_MS);
        conn.setInstanceFollowRedirects(true);
        conn.setRequestProperty("User-Agent", USER_AGENT);
        conn.setRequestProperty("Accept", "application/vnd.github+json");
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
        mainHandler.post(() -> callback.onStatus(text));
    }

    private void fail(Callback callback, final String message) {
        mainHandler.post(() -> {
            running = false;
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
        Uri uri = FileProvider.getUriForFile(context,
                context.getPackageName() + ".fileprovider", apk);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        context.startActivity(intent);
        return true;
    }
}
