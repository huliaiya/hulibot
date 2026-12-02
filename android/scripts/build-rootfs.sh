#!/usr/bin/env bash
# 构建 arm64 rootfs 并压缩为 APK 资源：android/app/src/main/assets/rootfs.tar.gz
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

echo ">>> 压缩 rootfs ..."
gzip -9 -f "$OUT_DIR/rootfs.tar"

echo ">>> 完成: $OUT_DIR/rootfs.tar.gz"
ls -lh "$OUT_DIR/rootfs.tar.gz"
