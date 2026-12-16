#!/usr/bin/env bash
# 构建 arm64 rootfs 并压缩为 APK 资源：android/app/src/main/assets/rootfs.tgz
#
# 依赖：docker buildx（能在 CI 或本地用 qemu 构建 linux/arm64）
#
# 用法：
#   ./android/scripts/build-rootfs.sh
#   HULIBOT_VERSION=1.0.0 NPM_REGISTRY=https://registry.npmmirror.com ./android/scripts/build-rootfs.sh
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$REPO_ROOT"

OUT_DIR="${OUT_DIR:-$REPO_ROOT/android/app/src/main/assets}"
mkdir -p "$OUT_DIR"

HULIBOT_VERSION="${HULIBOT_VERSION:-1.0.0}"
NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmmirror.com}"
PLATFORM="${PLATFORM:-linux/arm64}"

echo ">>> 构建 arm64 rootfs ($PLATFORM) ..."
docker buildx build \
  --platform "$PLATFORM" \
  --build-arg "HULIBOT_VERSION=$HULIBOT_VERSION" \
  --build-arg "NPM_REGISTRY=$NPM_REGISTRY" \
  -f android/rootfs/Dockerfile.android \
  -o "type=tar,dest=$OUT_DIR/rootfs.tar" \
  .

echo ">>> 生成轻量更新包 runtime.tgz（面板 Shell / 内置插件 / 启动脚本）..."
RUNTIME_TMP="$(mktemp -d)"
trap 'rm -rf "$RUNTIME_TMP"' EXIT
# 只提取动态组件，应用更新时覆盖这些文件即可，无需重装整个运行环境。
# buildx 导出的 tar 条目可能带或不带 ./ 前缀，两种格式都兼容。
if ! tar -xf "$OUT_DIR/rootfs.tar" -C "$RUNTIME_TMP" \
  ./start.sh \
  ./opt/hulibot/shell \
  ./opt/hulibot/default-plugins \
  ./opt/hulibot/loader.cjs \
  ./usr/local/bin/provision-qq; then
  tar -xf "$OUT_DIR/rootfs.tar" -C "$RUNTIME_TMP" \
    start.sh \
    opt/hulibot/shell \
    opt/hulibot/default-plugins \
    opt/hulibot/loader.cjs \
    usr/local/bin/provision-qq
fi
tar -C "$RUNTIME_TMP" -cf "$OUT_DIR/runtime.tar" .
gzip -9 -f "$OUT_DIR/runtime.tar"
mv "$OUT_DIR/runtime.tar.gz" "$OUT_DIR/runtime.tgz"

echo ">>> 压缩 rootfs ..."
# 注意：资源不能以 .gz 结尾。AAPT 会把以 .gz 结尾的 asset 自动解压并去掉后缀，
# 导致 APK 内变成 assets/rootfs.tar（体积暴涨且与代码里的名字不一致）。
# 因此这里改成 .tgz，再用 gzip 压缩，运行时按 gzip 魔数识别。
gzip -9 -f "$OUT_DIR/rootfs.tar"
mv "$OUT_DIR/rootfs.tar.gz" "$OUT_DIR/rootfs.tgz"

echo ">>> 完成: $OUT_DIR/rootfs.tgz"
ls -lh "$OUT_DIR/rootfs.tgz" "$OUT_DIR/runtime.tgz"
