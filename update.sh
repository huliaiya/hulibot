#!/usr/bin/env bash
# hulibot 已部署环境更新脚本（Docker）
set -Eeuo pipefail

cd "$(dirname "$0")"

MODE="rebuild"
PULL_GIT=1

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
