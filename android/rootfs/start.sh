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
    cp -a "$src" "$HULIBOT_WORKDIR/plugins/$name"
    echo "[hulibot] 已部署默认插件: $name"
  done
fi

export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/runtime-root}"
mkdir -p "$XDG_RUNTIME_DIR"
chmod 700 "$XDG_RUNTIME_DIR"

mkdir -p "$HOME/.config/QQ"
rm -rf "$HOME/.config/QQ/crash_files" 2>/dev/null || true

# 首次启动下载 QQ
if [ ! -x /opt/QQ/qq ]; then
  /usr/local/bin/provision-qq
fi

echo "[hulibot] 启动 QQ + WebUI（默认端口 1314）..."
exec xvfb-run -a --server-args="-screen 0 1280x800x24" \
  /opt/QQ/qq --no-sandbox --disable-gpu --disable-dev-shm-usage
