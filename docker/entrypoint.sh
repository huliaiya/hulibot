#!/bin/sh
# hulibot 容器入口
set -eu

# 数据目录（挂载到宿主机后可以持久化）
mkdir -p "$HULIBOT_WORKDIR"/config \
         "$HULIBOT_WORKDIR"/logs \
         "$HULIBOT_WORKDIR"/cache \
         "$HULIBOT_WORKDIR"/plugins

# 部署默认插件（代码每次启动刷新，配置保存在 /data/config/plugins.json）
if [ -d /opt/hulibot/default-plugins ]; then
  for src in /opt/hulibot/default-plugins/*; do
    [ -d "$src" ] || continue
    name="$(basename "$src")"
    rm -rf "$HULIBOT_WORKDIR/plugins/$name"
    cp -a "$src" "$HULIBOT_WORKDIR/plugins/$name"
    echo "[hulibot] 已部署默认插件: $name"
  done
fi

# Electron / X11 需要一个可写的 runtime 目录
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/tmp/runtime-root}"
mkdir -p "$XDG_RUNTIME_DIR"
chmod 700 "$XDG_RUNTIME_DIR"

# QQ 崩溃后偶尔会反复闪退，启动前清一次崩溃记录
rm -rf "$HOME/.config/QQ/crash_files" 2>/dev/null || true

# 旧版本默认端口 6099 -> 1314 自动迁移
if [ -f "$HULIBOT_WORKDIR/config/webui.json" ]; then
  old_port="$(jq -r '.port // empty' "$HULIBOT_WORKDIR/config/webui.json" 2>/dev/null || true)"
  if [ "$old_port" = "6099" ]; then
    jq '.port = 1314' "$HULIBOT_WORKDIR/config/webui.json" > "$HULIBOT_WORKDIR/config/webui.json.tmp"
    mv "$HULIBOT_WORKDIR/config/webui.json.tmp" "$HULIBOT_WORKDIR/config/webui.json"
    echo "[hulibot] WebUI 端口已从 6099 迁移到 1314"
  fi
fi

echo "[hulibot] 启动中..."
echo "[hulibot] 数据目录: $HULIBOT_WORKDIR"
echo "[hulibot] WebUI 默认端口: 1314"
echo "[hulibot] 首次启动请查看下方 WebUi Token 并尽快修改密码"

# 无头 X + 关闭沙箱（容器内 root 运行必须）
exec xvfb-run -a --server-args="-screen 0 1280x800x24" \
  /opt/QQ/qq --no-sandbox --disable-gpu --disable-dev-shm-usage
