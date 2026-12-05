#!/usr/bin/env bash
# hulibot 已部署环境更新脚本（Docker）
set -Eeuo pipefail

cd "$(dirname "$0")"

MODE="rebuild"
PULL_GIT=1
INSTALL_UPDATER_ONLY=0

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
  {
    printf 'HULIBOT_ROOT=%s\n' "$PWD"
    if [ -n "${HULIBOT_IMAGE:-}" ]; then
      printf 'HULIBOT_IMAGE=%s\n' "$HULIBOT_IMAGE"
    fi
    if [ -n "${HULIBOT_VERSION:-}" ]; then
      printf 'HULIBOT_VERSION=%s\n' "$HULIBOT_VERSION"
    fi
    if [ -n "${HULIBOT_REPO:-}" ]; then
      printf 'HULIBOT_REPO=%s\n' "$HULIBOT_REPO"
    fi
    if [ -n "${HULIBOT_TAG:-}" ]; then
      printf 'HULIBOT_TAG=%s\n' "$HULIBOT_TAG"
    fi
    if [ -n "${GITHUB_PROXY:-}" ]; then
      printf 'GITHUB_PROXY=%s\n' "$GITHUB_PROXY"
    fi
  } > /etc/default/hulibot-updater
  systemctl daemon-reload
  systemctl enable --now hulibot-updater.timer >/dev/null 2>&1 || true
  echo "[hulibot] WebUI 更新助手已安装"
}

for arg in "$@"; do
  case "$arg" in
    --pull)            MODE="pull" ;;
    --no-pull)         PULL_GIT=0 ;;
    --install-updater) INSTALL_UPDATER_ONLY=1 ;;
    -h|--help)
      cat <<'EOF'
用法: ./update.sh [选项]

  (无参数)            git pull + 重新构建镜像 + 重启容器
  --no-pull           不执行 git pull，只用当前源码重新构建
  --pull              从 HULIBOT_IMAGE 指定的仓库拉取镜像并重启
  --install-updater   只安装/刷新 WebUI 宿主机更新助手后退出

示例:
  ./update.sh
  ./update.sh --no-pull
  HULIBOT_IMAGE=ghcr.io/huliaiya/hulibot:0.0.1 ./update.sh --pull
EOF
      exit 0 ;;
    *) echo "未知参数: $arg" >&2; exit 1 ;;
  esac
done

if [ "$INSTALL_UPDATER_ONLY" = "1" ]; then
  install_host_updater
  exit 0
fi

# 串行化手动更新与 WebUI 触发的更新，避免同时重建镜像
if command -v flock >/dev/null 2>&1; then
  mkdir -p /var/lock 2>/dev/null || true
  LOCK_FILE="${HULIBOT_UPDATE_LOCK:-/var/lock/hulibot-update.lock}"
  exec 9>"$LOCK_FILE" 2>/dev/null || exec 9>"${TMPDIR:-/tmp}/hulibot-update.lock"
  if ! flock -n 9; then
    echo "[hulibot] 已有更新任务正在运行，请稍后重试" >&2
    exit 1
  fi
fi

DETECTED_VERSION=""

# 解析最新 Release tag，失败时返回空
resolve_latest_tag () {
  local repo="$1" base location tag
  base="https://github.com/${repo}/releases/latest"
  if [ -n "${GITHUB_PROXY:-}" ]; then
    base="${GITHUB_PROXY}${base}"
  fi
  location="$(curl -fsSI --connect-timeout 15 "$base" 2>/dev/null \
    | awk 'tolower($1) == "location:" { print $2 }' \
    | tr -d '\r' \
    | tail -n 1)" || return 0
  tag="${location##*/}"
  case "$tag" in
    v[0-9]*|[0-9]*) printf '%s' "$tag" ;;
  esac
}

# 独立脚本部署没有 .git，按最新源码包覆盖更新（保留 data/ 与 qq-config/）
refresh_source_from_archive () {
  local repo="${HULIBOT_REPO:-huliaiya/hulibot}"
  local tag="${HULIBOT_TAG:-latest}"
  local url tmp entry name latest_tag
  if [ "$tag" = "latest" ]; then
    latest_tag="$(resolve_latest_tag "$repo")"
    if [ -n "$latest_tag" ]; then
      DETECTED_VERSION="${latest_tag#v}"
      url="https://github.com/${repo}/archive/refs/tags/${latest_tag}.tar.gz"
    else
      url="https://github.com/${repo}/archive/refs/heads/main.tar.gz"
    fi
  else
    url="https://github.com/${repo}/archive/refs/tags/${tag}.tar.gz"
    DETECTED_VERSION="${tag#v}"
  fi
  if [ -n "${GITHUB_PROXY:-}" ]; then
    url="${GITHUB_PROXY}${url}"
  fi
  tmp="$(mktemp -d)"
  echo "[hulibot] 下载最新源码: $url"
  if ! curl -fL --retry 3 --retry-delay 2 --connect-timeout 20 -o "$tmp/src.tar.gz" "$url"; then
    rm -rf "$tmp"
    echo "[hulibot] 源码下载失败；如需用当前源码重建，请改用 --no-pull" >&2
    return 1
  fi
  mkdir -p "$tmp/src"
  if ! tar -xzf "$tmp/src.tar.gz" -C "$tmp/src" --strip-components=1; then
    rm -rf "$tmp"
    echo "[hulibot] 源码包解压失败" >&2
    return 1
  fi
  for entry in "$tmp/src"/* "$tmp/src"/.[!.]*; do
    [ -e "$entry" ] || continue
    name="$(basename "$entry")"
    case "$name" in
      data|qq-config) continue ;;
    esac
    # 顶层普通文件用重命名替换，避免覆盖正在执行的 update.sh 触发 Text file busy。
    if [ -f "$entry" ] && [ ! -L "$entry" ]; then
      cp -a "$entry" "./.${name}.update.$$"
      mv -f "./.${name}.update.$$" "./$name"
    elif [ -d "$entry" ] && [ -d "./$name" ]; then
      cp -a "$entry/." "./$name/"
    else
      cp -a "$entry" ./
    fi
  done
  rm -rf "$tmp"
}

if [ "$MODE" = "pull" ]; then
  [ -n "${HULIBOT_IMAGE:-}" ] || { echo "请先设置 HULIBOT_IMAGE=仓库/镜像:tag" >&2; exit 1; }
  install_host_updater
  docker compose pull hulibot
  docker compose up -d
else
  if [ "$PULL_GIT" = "1" ]; then
    if [ -d .git ]; then
      git pull --ff-only
    else
      refresh_source_from_archive || exit 1
    fi
  fi
  if [ -z "$DETECTED_VERSION" ] && [ -d .git ]; then
    DETECTED_VERSION="$(git describe --tags --abbrev=0 2>/dev/null | sed 's/^v//')" || true
  fi
  HULIBOT_VERSION="${DETECTED_VERSION:-${HULIBOT_VERSION:-0.0.1}}"
  # 源码刷新后再安装一次，确保更新助手本身也升级到最新版本。
  install_host_updater
  HULIBOT_VERSION="$HULIBOT_VERSION" docker compose up -d --build
fi

docker image prune -f >/dev/null 2>&1 || true
echo "[hulibot] 更新完成"
