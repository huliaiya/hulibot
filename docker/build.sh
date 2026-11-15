#!/usr/bin/env bash
# hulibot 镜像构建脚本
#
# 本机构建当前架构:
#   ./docker/build.sh
#
# 指定架构:
#   PLATFORMS=linux/arm64 ./docker/build.sh
#
# 构建多架构并推送到仓库:
#   PUSH=1 TAG=registry.example.com/you/hulibot:0.0.1 ./docker/build.sh
#
set -euo pipefail

cd "$(dirname "$0")/.."

TAG="${TAG:-hulibot:0.0.1}"
PLATFORMS="${PLATFORMS:-linux/amd64,linux/arm64}"
HULIBOT_VERSION="${HULIBOT_VERSION:-0.0.1}"
NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmmirror.com}"

BUILD_ARGS=(
  --build-arg "HULIBOT_VERSION=${HULIBOT_VERSION}"
  --build-arg "NPM_REGISTRY=${NPM_REGISTRY}"
)

if [ -n "${QQ_DEB_URL:-}" ]; then
  BUILD_ARGS+=(--build-arg "QQ_DEB_URL=${QQ_DEB_URL}")
fi
if [ -n "${GITHUB_PROXY:-}" ]; then
  BUILD_ARGS+=(--build-arg "GITHUB_PROXY=${GITHUB_PROXY}")
fi

if [ "${PUSH:-0}" = "1" ]; then
  echo ">>> buildx 多架构构建并推送: ${PLATFORMS} -> ${TAG}"
  docker buildx build \
    --platform "${PLATFORMS}" \
    "${BUILD_ARGS[@]}" \
    -t "${TAG}" \
    --push \
    .
else
  # 本机构建：只构建当前 CPU 架构，并加载到本地 docker
  echo ">>> 本机构建: ${TAG}"
  docker build \
    "${BUILD_ARGS[@]}" \
    -t "${TAG}" \
    .
fi

echo
echo "完成: ${TAG}"
echo "启动: docker compose up -d"
