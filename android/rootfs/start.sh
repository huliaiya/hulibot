#!/bin/sh
# Android rootfs 启动入口，由 proot 执行。
set -eu

mkdir -p "$HULIBOT_WORKDIR"/config \
         "$HULIBOT_WORKDIR"/logs \
         "$HULIBOT_WORKDIR"/cache \
         "$HULIBOT_WORKDIR"/plugins

# 部署默认插件（代码每次启动刷新，配置保存在 /data/config/plugins.json）
if [ -d /opt/hulibot/default-plugins ]; then
  for src in /opt/hulibot/default-plugins/*; do
    [ -d "$src" ] || continue
    name="$(basename "$src")"
    dest="$HULIBOT_WORKDIR/plugins/$name"
    mkdir -p "$dest"
    cp -a "$src/." "$dest/"
    echo "[hulibot] 已部署默认插件: $name"
  done
fi

export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/runtime-root}"
mkdir -p "$XDG_RUNTIME_DIR"
chmod 700 "$XDG_RUNTIME_DIR"

mkdir -p "$HOME/.config/QQ"
rm -rf "$HOME/.config/QQ/crash_files" 2>/dev/null || true

# 首次启动下载 QQ；失败后 10 分钟内不再重试，避免反复下载上百 MB
QQ_FAILED_MARKER="$HULIBOT_WORKDIR/.qq-provision-failed"
if [ ! -x /opt/QQ/qq ]; then
  if [ -f "$QQ_FAILED_MARKER" ]; then
    last="$(stat -c %Y "$QQ_FAILED_MARKER" 2>/dev/null || echo 0)"
    now="$(date +%s)"
    if [ $((now - last)) -lt 600 ]; then
      echo "[hulibot] QQ 上次下载失败，10 分钟后重试；可在设置中手动重启运行环境" >&2
      exit 1
    fi
  fi
  if ! /usr/local/bin/provision-qq; then
    touch "$QQ_FAILED_MARKER"
    exit 1
  fi
  rm -f "$QQ_FAILED_MARKER"
fi

echo "[hulibot] 启动 QQ + WebUI（默认端口 1314）..."
exec xvfb-run -a --server-args="-screen 0 1280x800x24" \
  /opt/QQ/qq --no-sandbox --disable-gpu --disable-dev-shm-usage
