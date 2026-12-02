#!/bin/sh
# 首次启动时下载并解包 LinuxQQ（arm64），再把 hulibot 注入 QQ 的 app 目录。
# 由 /start.sh 在 /opt/QQ/qq 不存在时调用。
set -eu

export DEBIAN_FRONTEND=noninteractive

ARCH="arm64"
BASE="https://qqdl.gtimg.cn/qqfile/QQNT/9.9.37/beta/816b3c79"
DEB="linuxqq_3.2.35-54395_${ARCH}.deb"
URL="${QQ_DEB_URL:-$BASE/$DEB}"

echo "[hulibot] 下载 LinuxQQ: $URL"
curl -fL --retry 3 --retry-delay 3 --connect-timeout 30 -o /tmp/qq.deb "$URL"

echo "[hulibot] 安装 LinuxQQ（解析依赖）..."
if apt-get -o APT::Sandbox::User=root update \
   && apt-get -o APT::Sandbox::User=root install -y --no-install-recommends /tmp/qq.deb; then
  echo "[hulibot] apt 安装完成"
else
  echo "[hulibot] apt 安装失败，回退为直接解包（依赖需已在 rootfs 中）" >&2
  dpkg-deb -x /tmp/qq.deb /
fi
rm -f /tmp/qq.deb

if [ ! -x /opt/QQ/qq ]; then
  echo "[hulibot] LinuxQQ 安装失败：未找到 /opt/QQ/qq" >&2
  exit 1
fi

echo "[hulibot] 注入 hulibot 到 QQ app 目录 ..."
mkdir -p /opt/QQ/resources/app/app_launcher/hulibot
cp -a /opt/hulibot/shell/. /opt/QQ/resources/app/app_launcher/hulibot/
cp /opt/hulibot/loader.cjs /opt/QQ/resources/app/app_launcher/hulibot/loader.cjs

if [ -f /opt/QQ/resources/app/package.json ]; then
  if command -v jq >/dev/null 2>&1; then
    jq '.main = "./app_launcher/hulibot/loader.cjs"' \
      /opt/QQ/resources/app/package.json > /tmp/qq-package.json
    mv /tmp/qq-package.json /opt/QQ/resources/app/package.json
  else
    echo "[hulibot] 缺少 jq，无法改写 QQ package.json" >&2
    exit 1
  fi
fi

echo "[hulibot] LinuxQQ + hulibot 就绪"
