package com.hulibot.app;

import android.content.Context;

import org.apache.commons.compress.archivers.tar.TarArchiveEntry;
import org.apache.commons.compress.archivers.tar.TarArchiveInputStream;
import org.apache.commons.compress.compressors.gzip.GzipCompressorInputStream;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermission;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;

/**
 * 把内置 rootfs 解压到应用私有目录。
 * 需要保留符号链接与可执行位，否则 proot 里的 Debian 无法正常启动。
 *
 * 资源名可能是 rootfs.tgz（构建产物），也可能被 AAPT 解压成 rootfs.tar。
 * 这里按候选名依次尝试，并根据 gzip 魔数（1F 8B）决定是否需要解压。
 */
final class RootfsInstaller {

    private static final String[] ASSET_NAMES = {"rootfs.tgz", "rootfs.tar.gz", "rootfs.tar"};
    private static final String[] OVERLAY_ASSET_NAMES = {"runtime.tgz"};

    private RootfsInstaller() {
    }

    /** 首次安装或基础运行环境升级：完整解压 rootfs。 */
    static void install(Context context, File dest) throws IOException {
        extract(context, dest, ASSET_NAMES, false, true);
    }

    /**
     * 应用更新时的轻量更新：只覆盖面板 Shell、内置插件、启动脚本等动态组件，
     * 不重装 Debian 基础系统与用户数据。
     */
    static void installOverlay(Context context, File dest) throws IOException {
        extract(context, dest, OVERLAY_ASSET_NAMES, true, false);
    }

    private static void extract(Context context, File dest, String[] assetNames,
                                boolean overlayOnly, boolean writeInstalledMarker) throws IOException {
        if (!dest.exists() && !dest.mkdirs()) {
            throw new IOException("无法创建 rootfs 目录: " + dest);
        }
        File destCanonical = dest.getCanonicalFile();
        RuntimeLog.append(context, overlayOnly
                ? "[install] 开始快速更新面板与内置组件"
                : "[install] 开始解压内置环境到 " + dest.getAbsolutePath());

        String assetName = null;
        InputStream opened = null;
        IOException lastError = null;
        for (String candidate : assetNames) {
            try {
                opened = context.getAssets().open(candidate);
                assetName = candidate;
                break;
            } catch (IOException e) {
                lastError = e;
            }
        }
        if (opened == null) {
            throw new IOException("找不到内置资源（已尝试 "
                    + String.join(", ", assetNames) + "）", lastError);
        }
        RuntimeLog.append(context, "[install] 使用资源 " + assetName);

        int entryCount = 0;
        List<TarArchiveEntry> hardLinks = new ArrayList<>();
        try (InputStream raw = opened;
             BufferedInputStream buffered = new BufferedInputStream(raw, 64 * 1024)) {
            buffered.mark(2);
            int b0 = buffered.read();
            int b1 = buffered.read();
            buffered.reset();
            boolean gzipped = b0 == 0x1f && b1 == 0x8b;
            InputStream data = gzipped ? new GzipCompressorInputStream(buffered) : buffered;
            if (!gzipped) {
                RuntimeLog.append(context, "[install] 资源未压缩，按原始 tar 处理");
            }
            TarArchiveInputStream tar = new TarArchiveInputStream(data);

            TarArchiveEntry entry;
            byte[] buffer = new byte[64 * 1024];
            while ((entry = tar.getNextEntry()) != null) {
                entryCount++;
                if (overlayOnly && !isOverlayEntry(entry.getName())) {
                    continue;
                }
                if (entryCount % 500 == 0) {
                    RuntimeLog.append(context, "[install] 解压中… 已处理 " + entryCount + " 个条目");
                }
                File target = safeResolve(destCanonical, entry.getName(), false);
                if (target == null) {
                    continue;
                }
                if (entry.isDirectory()) {
                    ensureDir(target);
                    applyMode(target, entry.getMode(), true);
                } else if (entry.isSymbolicLink()) {
                    String linkName = entry.getLinkName();
                    if (linkName == null || linkName.trim().isEmpty()) {
                        // 缺少链接目标的条目直接跳过：Paths.get(null) 会抛空指针。
                        continue;
                    }
                    // 链接目标必须留在 rootfs 内部，否则容器内的写入会落到宿主目录上。
                    if (!isSafeLinkTarget(destCanonical, target, linkName)) {
                        RuntimeLog.append(context, "[install] 跳过指向 rootfs 外部的符号链接：" + linkName);
                        continue;
                    }
                    ensureParent(target);
                    Files.deleteIfExists(target.toPath());
                    Files.createSymbolicLink(target.toPath(), Paths.get(linkName));
                } else if (entry.isLink()) {
                    Files.deleteIfExists(target.toPath());
                    hardLinks.add(entry);
                } else if (entry.isFile()) {
                    ensureParent(target);
                    if (Files.isSymbolicLink(target.toPath())) {
                        Files.delete(target.toPath());
                    }
                    try (OutputStream out = new FileOutputStream(target)) {
                        int n;
                        while ((n = tar.read(buffer)) != -1) {
                            out.write(buffer, 0, n);
                        }
                    }
                    applyMode(target, entry.getMode(), false);
                }
            }
        }

        // Android can deny link(2) in app storage. Resolve aliases after the file data is present.
        while (!hardLinks.isEmpty()) {
            int remaining = hardLinks.size();
            for (Iterator<TarArchiveEntry> it = hardLinks.iterator(); it.hasNext(); ) {
                TarArchiveEntry link = it.next();
                File target = safeResolve(destCanonical, link.getName(), false);
                File source = safeResolve(destCanonical, link.getLinkName(), true);
                if (target == null || source == null) {
                    throw new IOException("无效的 rootfs 硬链接: " + link.getName());
                }
                if (!source.isFile()) {
                    continue;
                }
                ensureParent(target);
                Files.copy(source.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING);
                Files.setPosixFilePermissions(target.toPath(), Files.getPosixFilePermissions(source.toPath()));
                it.remove();
            }
            if (hardLinks.size() == remaining) {
                TarArchiveEntry link = hardLinks.get(0);
                throw new IOException("找不到 rootfs 硬链接目标: " + link.getName() + " -> " + link.getLinkName());
            }
        }

        if (writeInstalledMarker) {
            File marker = new File(dest, ".installed");
            if (!marker.exists() && !marker.createNewFile()) {
                throw new IOException("无法写入安装标记: " + marker);
            }
        }
        RuntimeLog.append(context, overlayOnly
                ? "[install] 面板与内置组件更新完成"
                : "[install] 解压完成，共 " + entryCount + " 个条目");
    }

    /** 快速更新只覆盖动态组件，基础 Debian 系统与 kernel 等不动。 */
    private static boolean isOverlayEntry(String name) {
        if (name == null) {
            return false;
        }
        String path = name.replace('\\', '/');
        while (path.startsWith("./")) {
            path = path.substring(2);
        }
        while (path.startsWith("/")) {
            path = path.substring(1);
        }
        return path.equals("start.sh")
                || path.equals("opt/hulibot/loader.cjs")
                || path.equals("usr/local/bin/provision-qq")
                || path.equals("opt/hulibot/shell")
                || path.startsWith("opt/hulibot/shell/")
                || path.equals("opt/hulibot/default-plugins")
                || path.startsWith("opt/hulibot/default-plugins/");
    }

    private static File safeResolve(File root, String name, boolean followFinalLink) throws IOException {
        if (name == null) {
            return null;
        }
        String normalized = name.replace('\\', '/');
        while (normalized.startsWith("./")) {
            normalized = normalized.substring(2);
        }
        while (normalized.startsWith("/")) {
            normalized = normalized.substring(1);
        }
        if (normalized.isEmpty()) {
            return null;
        }
        Path relative;
        try {
            relative = Paths.get(normalized).normalize();
        } catch (InvalidPathException e) {
            // 路径含非法字符：直接判定为不安全条目。
            return null;
        }
        if (relative.toString().isEmpty() || relative.startsWith("..")) {
            return null;
        }
        File entryPath = new File(root, relative.toString());
        File candidate = followFinalLink ? entryPath.getCanonicalFile()
                : new File(entryPath.getParentFile().getCanonicalFile(), entryPath.getName());
        String rootPath = root.getPath();
        String candidatePath = candidate.getPath();
        if (!candidatePath.equals(rootPath) && !candidatePath.startsWith(rootPath + File.separator)) {
            return null;
        }
        return candidate;
    }

    private static void ensureParent(File target) throws IOException {
        File parent = target.getParentFile();
        if (parent != null) {
            ensureDir(parent);
        }
    }

    /**
     * 判断符号链接的目标是否安全。
     *
     * 关键点：链接是在 proot 容器里解析的，语义与宿主机不同。
     * - 相对链接（etc/ssl/certs/x.0 -> x.pem）按链接自己所在的目录解析，
     *   指向的仍然是 rootfs 内部。
     * - 绝对链接（var/run -> /run）在 proot 里解析为容器根目录下的 /run，
     *   也就是 rootfs 内部的 /run。
     *
     * 因此这里用纯词法的方式判断“向上跳的层数”，不用宿主的 getCanonicalPath()：
     * 宿主解析会把容器内部的绝对符号链接（如 etc/ssl/certs/*.pem -> /usr/share/...）
     * 错误地当成宿主路径，导致大量正常条目被误判为越界。
     *
     * @param root     rootfs 根目录
     * @param link     链接自身将要创建的位置
     * @param linkName 链接目标原文
     */
    private static boolean isSafeLinkTarget(File root, File link, String linkName) {
        String normalized = linkName.replace('\\', '/');
        if (normalized.isEmpty()) {
            return false;
        }
        if (normalized.startsWith("/")) {
            // 绝对链接：proot 解析到容器根目录，等价于 rootfs 内部，永远安全。
            return true;
        }
        // 相对链接：从链接所在目录出发，逐段计算向上跳的层数。
        // 允许跳到 rootfs 根目录为止；再往上就指向宿主目录，必须拒绝。
        File parent = link.getParentFile();
        if (parent == null) {
            return false;
        }
        String rootPath = root.getPath();
        String current = parent.getPath();
        // 从链接所在目录到 rootfs 根的深度（按路径段计）。
        int depth = 0;
        if (current.equals(rootPath)) {
            // 链接就放在 rootfs 根目录下：深度为 0。
            depth = 0;
        } else if (current.startsWith(rootPath + File.separator)) {
            String rest = current.substring(rootPath.length() + 1);
            depth = rest.isEmpty() ? 0 : rest.split("/").length;
        } else {
            // 链接所在目录不在 rootfs 内：无法保证安全。
            return false;
        }
        for (String segment : normalized.split("/")) {
            if (segment.isEmpty() || ".".equals(segment)) {
                continue;
            }
            if ("..".equals(segment)) {
                depth--;
                if (depth < 0) {
                    // 跳出了 rootfs 根目录。
                    return false;
                }
                continue;
            }
            depth++;
        }
        return true;
    }

    private static void ensureDir(File dir) throws IOException {
        if (!Files.isDirectory(dir.toPath(), java.nio.file.LinkOption.NOFOLLOW_LINKS) && !dir.mkdirs()) {
            throw new IOException("无法创建目录: " + dir);
        }
    }

    private static void applyMode(File file, int mode, boolean isDir) {
        if (mode == 0) {
            mode = isDir ? 0755 : 0644;
        }
        Set<PosixFilePermission> perms = EnumSet.noneOf(PosixFilePermission.class);
        add(perms, mode, 0400, PosixFilePermission.OWNER_READ);
        add(perms, mode, 0200, PosixFilePermission.OWNER_WRITE);
        add(perms, mode, 0100, PosixFilePermission.OWNER_EXECUTE);
        add(perms, mode, 0040, PosixFilePermission.GROUP_READ);
        add(perms, mode, 0020, PosixFilePermission.GROUP_WRITE);
        add(perms, mode, 0010, PosixFilePermission.GROUP_EXECUTE);
        add(perms, mode, 0004, PosixFilePermission.OTHERS_READ);
        add(perms, mode, 0002, PosixFilePermission.OTHERS_WRITE);
        add(perms, mode, 0001, PosixFilePermission.OTHERS_EXECUTE);
        if (isDir) {
            perms.add(PosixFilePermission.OWNER_READ);
            perms.add(PosixFilePermission.OWNER_WRITE);
            perms.add(PosixFilePermission.OWNER_EXECUTE);
        }
        try {
            Path path = file.toPath();
            Files.setPosixFilePermissions(path, perms);
        } catch (Exception ignored) {
            // 某些文件系统不支持 POSIX 权限，忽略
        }
    }

    private static void add(Set<PosixFilePermission> perms, int mode, int bit, PosixFilePermission perm) {
        if ((mode & bit) != 0) {
            perms.add(perm);
        }
    }
}
