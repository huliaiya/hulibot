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

    private RootfsInstaller() {
    }

    static void install(Context context, File dest) throws IOException {
        if (!dest.exists() && !dest.mkdirs()) {
            throw new IOException("无法创建 rootfs 目录: " + dest);
        }
        File destCanonical = dest.getCanonicalFile();
        RuntimeLog.append(context, "[install] 开始解压内置环境到 " + dest.getAbsolutePath());

        String assetName = null;
        InputStream opened = null;
        IOException lastError = null;
        for (String candidate : ASSET_NAMES) {
            try {
                opened = context.getAssets().open(candidate);
                assetName = candidate;
                break;
            } catch (IOException e) {
                lastError = e;
            }
        }
        if (opened == null) {
            throw new IOException("找不到内置环境资源（已尝试 "
                    + String.join(", ", ASSET_NAMES) + "）", lastError);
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
                    ensureParent(target);
                    Files.deleteIfExists(target.toPath());
                    Files.createSymbolicLink(target.toPath(), Paths.get(entry.getLinkName()));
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

        File marker = new File(dest, ".installed");
        if (!marker.exists() && !marker.createNewFile()) {
            throw new IOException("无法写入安装标记: " + marker);
        }
        RuntimeLog.append(context, "[install] 解压完成，共 " + entryCount + " 个条目");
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
        Path relative = Paths.get(normalized).normalize();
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
