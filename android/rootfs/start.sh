#!/bin/sh
# Android rootfs 启动入口，由 proot 执行。
set -eu

mkdir -p "$HULIBOT_WORKDIR"/config \
         "$HULIBOT_WORKDIR"/logs \
         "$HULIBOT_WORKDIR"/cache \
         "$HULIBOT_WORKDIR"/plugins

# DNS 兜底：App 启动前会按手机当前网络重写 resolv.conf，这里只补齐缺失项，
# 避免镜像内置的 1.1.1.1 在部分移动网络下不可达导致解析超时。
if ! grep -qs '^[[:space:]]*nameserver' /etc/resolv.conf 2>/dev/null; then
  printf 'nameserver 223.5.5.5\nnameserver 119.29.29.29\n' > /etc/resolv.conf
fi
if ! grep -qs 'localhost' /etc/hosts 2>/dev/null; then
  printf '127.0.0.1 localhost\n::1 localhost ip6-localhost\n' >> /etc/hosts
fi
if ! grep -qs '^[[:space:]]*precedence[[:space:]]*::ffff:0:0/96' /etc/gai.conf 2>/dev/null; then
  printf 'precedence ::ffff:0:0/96  100\n' >> /etc/gai.conf
fi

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

# 仅支持带原生发包偏移表的 QQ 版本；首次启动或版本不匹配时重新部署
QQ_VERSION="3.2.34-53644"
QQ_FAILED_MARKER="$HULIBOT_WORKDIR/.qq-provision-failed"
QQ_NEED_PROVISION=0

if [ ! -x /opt/QQ/qq ]; then
  QQ_NEED_PROVISION=1
elif [ -f /opt/QQ/resources/app/package.json ] && command -v jq >/dev/null 2>&1; then
  installed="$(jq -r '.version // empty' /opt/QQ/resources/app/package.json 2>/dev/null || true)"
  if [ "$installed" != "$QQ_VERSION" ]; then
    echo "[hulibot] 当前 QQ 版本 $installed 不受支持，准备切换到 $QQ_VERSION" >&2
    QQ_NEED_PROVISION=1
  fi
fi

provision_qq () {
  if [ -f "$QQ_FAILED_MARKER" ]; then
    last="$(stat -c %Y "$QQ_FAILED_MARKER" 2>/dev/null || echo 0)"
    now="$(date +%s)"
    if [ $((now - last)) -lt 600 ]; then
      echo "[hulibot] QQ 上次下载失败，10 分钟后重试；可在设置中手动重启运行环境" >&2
      return 1
    fi
  fi
  if /usr/local/bin/provision-qq; then
    rm -f "$QQ_FAILED_MARKER"
    return 0
  fi
  touch "$QQ_FAILED_MARKER"
  return 1
}

# 每次启动都刷新注入到 QQ 的 hulibot Shell。
# rootfs 升级采用覆盖解压，/opt/QQ 由运行时下载、不随 rootfs 一起更新，
# 因此这里必须主动覆盖，否则升级后仍会运行旧版本 Shell。
inject_shell () {
  [ -d /opt/hulibot/shell ] || return 0
  [ -d /opt/QQ/resources/app ] || return 0
  mkdir -p /opt/QQ/resources/app/app_launcher/hulibot
  cp -a /opt/hulibot/shell/. /opt/QQ/resources/app/app_launcher/hulibot/
  cp /opt/hulibot/loader.cjs /opt/QQ/resources/app/app_launcher/hulibot/loader.cjs
  if [ -f /opt/QQ/resources/app/package.json ] && command -v jq >/dev/null 2>&1; then
    main="$(jq -r '.main // empty' /opt/QQ/resources/app/package.json 2>/dev/null || true)"
    if [ "$main" != "./app_launcher/hulibot/loader.cjs" ]; then
      jq '.main = "./app_launcher/hulibot/loader.cjs"' \
        /opt/QQ/resources/app/package.json > /tmp/qq-package.json
      mv /tmp/qq-package.json /opt/QQ/resources/app/package.json
    fi
  fi
  echo "[hulibot] 已刷新 QQ 内的 hulibot Shell"
}

if [ "$QQ_NEED_PROVISION" = 1 ]; then
  if ! provision_qq; then
    if [ ! -x /opt/QQ/qq ]; then
      exit 1
    fi
    echo "[hulibot] QQ 版本切换失败，继续使用现有版本运行" >&2
  fi
fi

inject_shell

echo "[hulibot] 启动 QQ + WebUI（默认端口 1314）..."
exec xvfb-run -a --server-args="-screen 0 1280x800x24" \
  /opt/QQ/qq --no-sandbox --disable-gpu --disable-dev-shm-usage
