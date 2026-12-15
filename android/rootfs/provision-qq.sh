#!/bin/sh
# 首次启动时下载并解包 LinuxQQ（arm64），再把 hulibot 注入 QQ 的 app 目录。
# 由 /start.sh 在 /opt/QQ/qq 不存在时调用。
set -eu

export DEBIAN_FRONTEND=noninteractive

ARCH="arm64"
BASE="https://qqdl.gtimg.cn/qqfile/QQNT/9.9.36/beta/9ee04bef"
DEB="linuxqq_3.2.34-53644_${ARCH}.deb"
URL="${QQ_DEB_URL:-$BASE/$DEB}"

echo "[hulibot] 开始下载 LinuxQQ（约 100MB，首次启动最慢的一步，请保持联网）"
echo "[hulibot] 下载地址: $URL"
# 设置总超时，避免网络卡死时进程无限期挂在“等待面板端口”阶段。
curl -fL --retry 3 --retry-delay 3 --connect-timeout 30 --max-time 900 -o /tmp/qq.deb "$URL"
# 输出下载结果，方便在应用内终端里看到进度
if [ -f /tmp/qq.deb ]; then
  echo "[hulibot] 下载完成: $(du -h /tmp/qq.deb 2>/dev/null | awk '{print $1}')"
else
  echo "[hulibot] 下载失败: 未生成 /tmp/qq.deb" >&2
  exit 1
fi

echo "[hulibot] 安装 LinuxQQ（解析依赖，可能较久）..."
# 给 apt 加网络超时和并发配置项，避免镜像无响应时安装任务无限期挂起。
APT_NET="-o Acquire::http::Timeout=30 -o Acquire::https::Timeout=30 -o Acquire::Retries=2"
if apt-get -o APT::Sandbox::User=root $APT_NET update \
   && apt-get -o APT::Sandbox::User=root $APT_NET \
        -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold \
        install -y --allow-downgrades --no-install-recommends /tmp/qq.deb; then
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
