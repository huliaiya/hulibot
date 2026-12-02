#!/usr/bin/env bash
# 拉取 Android arm64 版 proot + loader + libtalloc + libandroid-shmem，放入 jniLibs。
#
# 来源：Termux 官方仓库（proot / libtalloc / libandroid-shmem）。
# 依赖：curl、dpkg、patchelf（CI 中安装）。patchelf 用于修正 proot 的 RUNPATH 与 NEEDED。
#
# 说明：Android 只把 jniLibs 里 lib*.so 形式的文件解压到 nativeLibraryDir，
#       因此把 proot/loader 重命名为 lib*.so，并在运行时通过 PROOT_LOADER 指回去。
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$REPO_ROOT"

JNI_DIR="${JNI_DIR:-$REPO_ROOT/android/app/src/main/jniLibs/arm64-v8a}"
mkdir -p "$JNI_DIR"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

REPO_URL="${TERMUX_REPO:-https://packages.termux.dev/apt/termux-main}"
ARCH="${TERMUX_ARCH:-aarch64}"

echo ">>> 拉取 Termux Packages 索引 ..."
curl -fL --retry 3 --connect-timeout 60 -o "$WORK/Packages" \
  "$REPO_URL/dists/stable/main/binary-$ARCH/Packages"

filename_of() {
  awk -v want="$1" -v mode="$2" '
    function flush() {
      if (name != "") {
        if ((mode == "exact" && name == want) || (mode == "regex" && name ~ want)) print file
      }
      name = ""; file = ""
    }
    /^Package: / { name = $2 }
    /^Filename: / { file = $2 }
    /^$/ { flush() }
    END { flush() }
  ' "$WORK/Packages"
}

fetch_pkg() {
  local pkg_name="$1" match_mode="$2" out_dir="$3"
  local file
  file="$(filename_of "$pkg_name" "$match_mode" | head -1)"
  [ -n "$file" ] || { echo "未在 Termux 仓库找到包: $pkg_name" >&2; exit 1; }
  echo ">>> 下载 $pkg_name: $file"
  curl -fL --retry 3 --connect-timeout 60 -o "$WORK/$out_dir.deb" "$REPO_URL/$file"
  dpkg-deb -x "$WORK/$out_dir.deb" "$WORK/$out_dir"
}

fetch_pkg proot exact proot
fetch_pkg '^libtalloc' regex talloc
fetch_pkg libandroid-shmem exact shmem

# proot 主程序
PROOT_BIN="$(find "$WORK/proot" -type f -path '*/bin/proot' | head -1)"
[ -n "$PROOT_BIN" ] || PROOT_BIN="$(find "$WORK/proot" -type f -name proot | head -1)"
[ -n "$PROOT_BIN" ] || { echo "proot 包中未找到可执行文件" >&2; exit 1; }
cp "$PROOT_BIN" "$JNI_DIR/libproot.so"
chmod +x "$JNI_DIR/libproot.so"

# proot loader（Termux 里命名为 libexec/proot/loader 与 loader32）
LOADER="$(find "$WORK/proot" -type f -path '*/proot/loader' | head -1)"
LOADER32="$(find "$WORK/proot" -type f -path '*/proot/loader32' | head -1)"
if [ -n "$LOADER" ]; then
  cp "$LOADER" "$JNI_DIR/libproot-loader.so"
  chmod +x "$JNI_DIR/libproot-loader.so"
fi
if [ -n "$LOADER32" ]; then
  cp "$LOADER32" "$JNI_DIR/libproot-loader32.so"
  chmod +x "$JNI_DIR/libproot-loader32.so"
fi
[ -n "$LOADER" ] || { echo "proot 包中未找到 loader" >&2; exit 1; }

# libtalloc：Termux 内为 libtalloc.so.2.x，重命名为 libtalloc.so
TALLOC_LIB="$(find "$WORK/talloc" -type f -name 'libtalloc.so*' ! -name '*.a' | head -1)"
[ -n "$TALLOC_LIB" ] || { echo "libtalloc 包中未找到共享库" >&2; exit 1; }
cp "$TALLOC_LIB" "$JNI_DIR/libtalloc.so"
chmod +x "$JNI_DIR/libtalloc.so"

# libandroid-shmem：Termux 内为 libandroid-shmem.so
SHMEM_LIB="$(find "$WORK/shmem" -type f -name 'libandroid-shmem.so*' ! -name '*.a' | head -1)"
[ -n "$SHMEM_LIB" ] || { echo "libandroid-shmem 包中未找到共享库" >&2; exit 1; }
cp "$SHMEM_LIB" "$JNI_DIR/libandroid-shmem.so"
chmod +x "$JNI_DIR/libandroid-shmem.so"

# 修正 proot：RUNPATH 指向 $ORIGIN，NEEDED 的 libtalloc.so.2 改名为 libtalloc.so
if command -v patchelf >/dev/null 2>&1; then
  patchelf --set-rpath '$ORIGIN' "$JNI_DIR/libproot.so" || true
  while IFS= read -r need; do
    [ -n "$need" ] || continue
    case "$need" in
      libtalloc.so.2*) patchelf --replace-needed "$need" libtalloc.so "$JNI_DIR/libproot.so" ;;
    esac
  done < <(patchelf --print-needed "$JNI_DIR/libproot.so")
else
  echo "警告：未找到 patchelf，proot 的 RUNPATH/NEEDED 未修正，运行时可能找不到库。" >&2
fi

echo ">>> jniLibs 内容："
ls -lh "$JNI_DIR"
if command -v patchelf >/dev/null 2>&1; then
  echo ">>> proot NEEDED："
  patchelf --print-needed "$JNI_DIR/libproot.so" || true
fi
echo ">>> 完成。"
