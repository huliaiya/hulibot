#!/usr/bin/env bash
# hulibot 已部署环境更新脚本（Docker）
set -Eeuo pipefail

cd "$(dirname "$0")"

MODE="rebuild"
PULL_GIT=1

install_host_updater () {
  if [ "$(id -u)" -ne 0 ]; then
    echo "[hulibot] 非 root，跳过安装 WebUI 更新助手"
    return 0
  fi
  if ! command -v systemctl >/dev/null 2>&1; then
    echo "[hulibot] 未检测到 systemd，跳过安装 WebUI 更新助手"
    return 0
  fi
  install -m 755 docker/host-updater.sh /usr/local/bin/hulibot-updater
  install -m 644 docker/hulibot-updater.service /etc/systemd/system/hulibot-updater.service
  install -m 644 docker/hulibot-updater.timer /etc/systemd/system/hulibot-updater.timer
  printf 'HULIBOT_ROOT=%s\n' "$PWD" > /etc/default/hulibot-updater
  systemctl daemon-reload
  systemctl enable --now hulibot-updater.timer >/dev/null 2>&1 || true
  echo "[hulibot] WebUI 更新助手已安装"
}

for arg in "$@"; do
  case "$arg" in
    --pull)      MODE="pull" ;;
    --no-pull)   PULL_GIT=0 ;;
    -h|--help)
      cat <<'EOF'
用法: ./update.sh [选项]

  (无参数)      git pull + 重新构建镜像 + 重启容器
  --no-pull     不执行 git pull，只用当前源码重新构建
  --pull        从 HULIBOT_IMAGE 指定的仓库拉取镜像并重启

示例:
  ./update.sh
  ./update.sh --no-pull
  HULIBOT_IMAGE=ghcr.io/huliaiya/hulibot:0.0.1 ./update.sh --pull
EOF
      exit 0 ;;
    *) echo "未知参数: $arg" >&2; exit 1 ;;
  esac
done

install_host_updater

if [ "$MODE" = "pull" ]; then
  [ -n "${HULIBOT_IMAGE:-}" ] || { echo "请先设置 HULIBOT_IMAGE=仓库/镜像:tag" >&2; exit 1; }
  docker compose pull hulibot
  docker compose up -d
else
  if [ "$PULL_GIT" = "1" ] && [ -d .git ]; then
    git pull --ff-only
  fi
  docker compose up -d --build
fi

docker image prune -f >/dev/null 2>&1 || true
echo "[hulibot] 更新完成"
