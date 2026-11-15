#!/bin/sh
# hulibot 容器入口
set -eu

# 数据目录（挂载到宿主机后可以持久化）
mkdir -p "$HULIBOT_WORKDIR"/config \
         "$HULIBOT_WORKDIR"/logs \
         "$HULIBOT_WORKDIR"/cache \
         "$HULIBOT_WORKDIR"/plugins

# Electron / X11 需要一个可写的 runtime 目录
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/runtime-root}"
mkdir -p "$XDG_RUNTIME_DIR"
chmod 700 "$XDG_RUNTIME_DIR"

# QQ 崩溃后偶尔会反复闪退，启动前清一次崩溃记录
rm -rf "$HOME/.config/QQ/crash_files" 2>/dev/null || true

echo "[hulibot] 启动中..."
echo "[hulibot] 数据目录: $HULIBOT_WORKDIR"
echo "[hulibot] WebUI 默认端口: 6099"
echo "[hulibot] 首次启动请查看下方 WebUi Token 并尽快修改密码"

# 无头 X + 关闭沙箱（容器内 root 运行必须）
exec xvfb-run -a --server-args="-screen 0 1280x800x24" \
  /opt/QQ/qq --no-sandbox --disable-gpu --disable-dev-shm-usage
