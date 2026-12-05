#!/usr/bin/env bash
# 拉取 Android arm64 版 mihomo（Clash Meta）内核，放入 assets。
#
# 来源：MetaCubeX/mihomo GitHub Releases。
# 产物：android/app/src/main/assets/mihomo.gz（已被 .gitignore 忽略，构建时生成）。
#
# 说明：Android 资源打包会把 .gz 自动解压并去掉后缀，ClashProxyManager 同时兼容
#       assets/mihomo 与 assets/mihomo.gz 两种形态。
#
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$REPO_ROOT"

ASSET_DIR="${ASSET_DIR:-$REPO_ROOT/android/app/src/main/assets}"
DEST="$ASSET_DIR/mihomo.gz"
MIHOMO_VERSION="${MIHOMO_VERSION:-v1.19.34}"
MIHOMO_BASE_URL="${MIHOMO_BASE_URL:-https://github.com/MetaCubeX/mihomo/releases/download}"
ASSET="mihomo-android-arm64-v8-${MIHOMO_VERSION}.gz"
URL="$MIHOMO_BASE_URL/$MIHOMO_VERSION/$ASSET"

mkdir -p "$ASSET_DIR"

if [ -f "$DEST" ] && gzip -t "$DEST" 2>/dev/null; then
  echo ">>> 复用已有 $DEST ($(du -h "$DEST" | cut -f1))"
  exit 0
fi

TMP="$(mktemp "$ASSET_DIR/mihomo.gz.XXXXXX")"
echo ">>> 下载 $URL"
curl -fL --retry 3 --connect-timeout 60 -o "$TMP" "$URL"
gzip -t "$TMP"
mv "$TMP" "$DEST"
chmod 644 "$DEST"
echo ">>> 已写入 $DEST ($(du -h "$DEST" | cut -f1))"
