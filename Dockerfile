# syntax=docker/dockerfile:1.7
#
# hulibot —— 仅 Docker 部署
# 多架构: linux/amd64, linux/arm64
# 基础镜像用 Debian，容器内自带 glibc；宿主机是 Alpine 也能直接跑。
#
# 构建:
#   docker build -t hulibot:0.0.1 .
#   docker buildx build --platform linux/amd64,linux/arm64 -t hulibot:0.0.1 .
#
# 可选构建参数:
#   HULIBOT_VERSION   源码版本号，默认 0.0.1（会被写进 WebUI 显示）
#   NPM_REGISTRY     npm 镜像，默认 npmmirror
#   QQ_DEB_URL       手动指定 LinuxQQ 安装包地址（为空则自动获取最新版）
#   GITHUB_PROXY     下载 QQ 时使用的 GitHub 加速前缀，如 https://ghproxy.net/
#   TARGETARCH       buildx 自动注入，不需要手动传

# ============================================================
# 阶段 1：编译 hulibot
# ============================================================
FROM node:22-bookworm-slim AS builder

ARG HULIBOT_VERSION=0.0.1
ARG NPM_REGISTRY=https://registry.npmmirror.com

ENV CI=1 \
    HULIBOT_VERSION=${HULIBOT_VERSION}

WORKDIR /build

RUN npm config set registry "$NPM_REGISTRY" \
 && apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ git \
 && rm -rf /var/lib/apt/lists/* \
 && npm install -g pnpm@9.15.9

# 先只拷贝依赖清单，最大化利用构建缓存
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages ./packages

# 与仓库 .npmrc 保持一致使用 hoisted 布局；registry 仍由 NPM_REGISTRY 构建参数控制
RUN echo "node-linker=hoisted" > .npmrc

RUN pnpm install --frozen-lockfile

RUN pnpm build:webui \
 && pnpm build:shell \
 && pnpm build:plugin-builtin

# ws / express 是 external 依赖，不会被打进 hulibot.mjs，需要单独落到产物里
RUN mkdir -p /deps \
 && cd /deps \
 && npm init -y >/dev/null \
 && npm install --omit=dev --no-package-lock --registry="$NPM_REGISTRY" \
      ws@8.18.3 express@5.1.0 \
 && cp -r /deps/node_modules /build/packages/hulibot-shell/dist/node_modules

# ============================================================
# 阶段 2：运行环境
# ============================================================
FROM debian:bookworm-slim

ARG TARGETARCH
ARG QQ_DEB_URL=""
ARG GITHUB_PROXY=""

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=C.UTF-8 \
    LC_ALL=C.UTF-8 \
    TZ=Asia/Shanghai \
    HOME=/root \
    DISPLAY=:99 \
    HULIBOT_WORKDIR=/data \
    HULIBOT_DEPLOY_MODE=docker \
    HULIBOT_SUPERVISED=1 \
    HULIBOT_MAIN_PATH=/opt/QQ/resources/app/app_launcher/hulibot/hulibot.mjs

# QQ 运行依赖 + 无头 X + 排障工具
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates curl jq xz-utils tini xauth xvfb procps \
      libgtk-3-0 libnotify4 libnss3 libxss1 libxtst6 xdg-utils \
      libatspi2.0-0 libuuid1 libsecret-1-0 libasound2 libgbm1 \
      fontconfig fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/*

# 安装 LinuxQQ（按目标架构自动选择 amd64 / arm64）
# 依次尝试：手动指定的 URL -> GitHub 镜像 Release -> 腾讯内置直链
RUN set -eux; \
    arch="${TARGETARCH:-$(dpkg --print-architecture)}"; \
    case "$arch" in \
      amd64|arm64) ;; \
      *) echo "不支持的架构: $arch（仅支持 amd64 / arm64）" >&2; exit 1 ;; \
    esac; \
    api_url=""; \
    echo ">>> 查询 LinuxQQ 最新版本..."; \
    api_url="$(curl -fsSL --retry 2 --connect-timeout 15 \
        https://api.github.com/repos/a1515333102/QQ-Releases/releases/latest \
        | jq -r --arg a "$arch" \
          '[.assets[].browser_download_url | select(endswith("_" + $a + "_01.deb"))] | first // empty' \
        || true)"; \
    fallback_url="https://qqdl.gtimg.cn/qqfile/QQNT/9.9.37/beta/816b3c79/linuxqq_3.2.35-54395_${arch}.deb"; \
    urls="${QQ_DEB_URL:-} ${api_url} ${fallback_url}"; \
    ok=0; \
    for u in $urls; do \
      [ -n "$u" ] || continue; \
      case "$u" in http*) ;; *) continue ;; esac; \
      if [ -n "$GITHUB_PROXY" ]; then u="${GITHUB_PROXY}${u}"; fi; \
      echo ">>> 尝试下载: $u"; \
      if curl -fL --retry 2 --retry-delay 2 --connect-timeout 20 -o /tmp/qq.deb "$u"; then \
        ok=1; break; \
      fi; \
    done; \
    [ "$ok" = "1" ] || { echo "LinuxQQ 下载失败，请用 QQ_DEB_URL 指定安装包" >&2; exit 1; }; \
    apt-get update; \
    apt-get install -y --no-install-recommends /tmp/qq.deb; \
    rm -f /tmp/qq.deb; \
    rm -rf /var/lib/apt/lists/*; \
    test -x /opt/QQ/qq

# 放入 hulibot 产物
COPY --from=builder /build/packages/hulibot-shell/dist/ /opt/QQ/resources/app/app_launcher/hulibot/
COPY docker/loader.cjs /opt/QQ/resources/app/app_launcher/hulibot/loader.cjs

# 清掉 Windows 专用文件，并把 QQ 的入口指向 hulibot
RUN cd /opt/QQ/resources/app/app_launcher/hulibot \
 && rm -f launcher.bat launcher-elevate.ps1 launcher-user.bat \
          launcher-win10-user.bat launcher-win10.bat loadHulibot.js \
          qqnt.json quickLoginExample.bat KillQQ.bat \
          HulibotWinBootMain.exe HulibotWinBootHook.dll \
 && jq '.main = "./app_launcher/hulibot/loader.cjs"' \
      /opt/QQ/resources/app/package.json > /tmp/qq-package.json \
 && mv /tmp/qq-package.json /opt/QQ/resources/app/package.json \
 && mkdir -p /data/config /data/logs /data/cache /data/plugins

# 放入默认内置插件（首次启动时复制到 /data/plugins）
COPY --from=builder /build/packages/hulibot-plugin-builtin/dist/index.mjs /opt/hulibot/default-plugins/hulibot-plugin-builtin/index.mjs
COPY --from=builder /build/packages/hulibot-plugin-builtin/package.json /opt/hulibot/default-plugins/hulibot-plugin-builtin/package.json
COPY --from=builder /build/packages/hulibot-plugin-builtin/webui /opt/hulibot/default-plugins/hulibot-plugin-builtin/webui

COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

EXPOSE 1314 3000 3001 3002

ENTRYPOINT ["/usr/bin/tini", "--", "/entrypoint.sh"]
