#!/usr/bin/env bash
#
# hulibot 一键安装脚本
#
# 一个脚本装完，自动识别系统环境并在原生 / Docker 两种部署方式中选择：
#   - 原生：直接用宿主机的 LinuxQQ，支持 Debian / Ubuntu、RHEL / Fedora / Rocky / AlmaLinux
#   - Docker：容器内自带 Debian 用户态与 glibc，Alpine/musl、内存较小或无 systemd 的机器都适用
#
# 自动判断规则：
#   - 原生可用时默认原生部署；检测到 Docker 时，交互式安装会询问是否改用 Docker
#   - 原生不可用（Alpine/musl、内存不足、缺包管理器）且已装 Docker 时自动改用 Docker
#   - 两种方式都不可用时报错并给出原因
#
# 用法:
#   sudo bash install.sh                # 自动选择部署方式：源码目录则编译，独立脚本则下载预编译包
#   sudo bash install.sh --download     # 原生：下载 Release 预编译包安装（免编译，推荐）
#   sudo bash install.sh --docker       # 强制用 Docker 部署（生成 compose 配置并启动容器）
#   sudo bash install.sh --native       # 强制原生部署
#   sudo bash install.sh --check        # 只检测系统与可用部署方式，不做任何改动（无需 root）
#   sudo bash install.sh --build        # 原生：强制从源码重新编译
#   sudo bash install.sh --no-build     # 原生：只用现成产物，不编译
#   sudo bash install.sh --update       # 更新（原生：下载/重编；Docker：重新构建并重启）
#   sudo bash install.sh --doctor       # 安装后环境自检
#   sudo bash install.sh --uninstall    # 卸载（保留数据）
#   sudo bash install.sh --uninstall --purge  # 卸载并删除数据
#
# 可选环境变量:
#   HULIBOT_VERSION       版本号，默认 0.0.1（源码编译时注入）
#   HULIBOT_DIR           原生数据目录，默认 /opt/hulibot
#   HULIBOT_REPO          预编译包仓库，默认 huliaiya/hulibot
#   HULIBOT_TAG           预编译包版本，默认 latest
#   HULIBOT_DOWNLOAD_URL  直接指定 Hulibot.Shell.zip 地址（优先级最高）
#   HULIBOT_DOCKER_DIR    Docker 部署目录（独立脚本无源码时），默认 /opt/hulibot-docker
#   HULIBOT_IMAGE         Docker 镜像名，默认 hulibot:0.0.1
#   QQ_ROOT               QQ 安装目录，默认 /opt/QQ
#   QQ_URL                手动指定 LinuxQQ 安装包地址
#   NPM_REGISTRY          npm 镜像，默认 https://registry.npmmirror.com
#   PNPM_HOME             pnpm 安装目录，默认 /opt/pnpm
#   GITHUB_PROXY          GitHub 下载加速前缀（预编译包与 QQ 安装包）
#   HULIBOT_VERIFY_HASHES  设为 1 时，下载产物哈希不符或缺少校验清单会直接中止安装（更严格）
#
set -Eeuo pipefail

VERSION="${HULIBOT_VERSION:-0.0.1}"
NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmmirror.com}"
INSTALL_DIR="${HULIBOT_DIR:-/opt/hulibot}"
QQ_ROOT="${QQ_ROOT:-/opt/QQ}"
SERVICE_NAME="hulibot"
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
CLI_FILE="/usr/local/bin/hulibot"
PNPM_HOME="${PNPM_HOME:-/opt/pnpm}"
HULIBOT_REPO="${HULIBOT_REPO:-huliaiya/hulibot}"
HULIBOT_TAG="${HULIBOT_TAG:-latest}"
DOCKER_DIR="${HULIBOT_DOCKER_DIR:-/opt/hulibot-docker}"
DOCKER_IMAGE="${HULIBOT_IMAGE:-hulibot:0.0.1}"

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST_DIR="$SRC_DIR/packages/hulibot-shell/dist"
CLI_SRC="$SRC_DIR/scripts/hulibot.sh"

DO_BUILD="auto"      # auto | force | never
INSTALL_MODE="auto"  # auto | source | download
DEPLOY_MODE="auto"   # auto | native | docker
ACTION="install"
PURGE="no"
DOWNLOAD_WORK_DIR=""

if [ -t 1 ]; then
  C_GREEN=$'\033[1;32m'; C_YELLOW=$'\033[1;33m'; C_RED=$'\033[1;31m'; C_OFF=$'\033[0m'
else
  C_GREEN=""; C_YELLOW=""; C_RED=""; C_OFF=""
fi

log ()  { printf '%s[hulibot]%s %s\n' "$C_GREEN" "$C_OFF" "$*"; }
warn () { printf '%s[hulibot]%s %s\n' "$C_YELLOW" "$C_OFF" "$*" >&2; }
die ()  { printf '%s[hulibot]%s %s\n' "$C_RED" "$C_OFF" "$*" >&2; exit 1; }

# 下载完整性校验：优先比对已发布的 SHA512 清单，缺失则告警。
# HULIBOT_VERIFY_HASHES=1 时哈希不匹配直接中止安装。
# 用法：verify_sha512 <file> <sha512-or-empty> [soft]
#   soft=1 表示这是可选组件：严格模式下校验失败/缺少清单时返回 1（由调用方跳过），不中止安装。
verify_sha512 () {
  local file="$1" expected="$2" soft="${3:-0}"
  [ -f "$file" ] || return 0
  if [ -n "$expected" ]; then
    local actual
    actual="$(sha512sum "$file" 2>/dev/null | awk '{print $1}')"
    if [ -n "$actual" ] && [ "$actual" = "$expected" ]; then
      return 0
    fi
    if [ "${HULIBOT_VERIFY_HASHES:-0}" = "1" ]; then
      if [ "$soft" = "1" ]; then
        warn "可选组件哈希不符，跳过安装：$file"
        return 1
      fi
      die "下载文件哈希校验失败：$file"
    fi
    warn "下载文件哈希不符（建议核对 SHA512）：$file"
    return 0
  fi
  if [ "${HULIBOT_VERIFY_HASHES:-0}" = "1" ]; then
    if [ "$soft" = "1" ]; then
      warn "可选组件缺少哈希清单，跳过安装：$file"
      return 1
    fi
    die "缺少哈希清单，无法校验：$file（设置 HULIBOT_SHA512_FILE 提供）"
  fi
  return 0
}

trap 'die "安装中断：第 ${LINENO} 行执行失败"' ERR

# 退出时（含中途失败）清理下载临时目录，避免残留占用磁盘
cleanup_tmp () {
  if [ -n "${DOWNLOAD_WORK_DIR:-}" ] && [ -d "$DOWNLOAD_WORK_DIR" ]; then
    rm -rf "$DOWNLOAD_WORK_DIR" 2>/dev/null || true
  fi
}
trap cleanup_tmp EXIT

usage () {
  awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
  exit 0
}

for arg in "$@"; do
  case "$arg" in
    --check)      ACTION="check" ;;
    --doctor)     ACTION="doctor" ;;
    --build)      DO_BUILD="force"; INSTALL_MODE="source" ;;
    --no-build)   DO_BUILD="never" ;;
    --download)   INSTALL_MODE="download" ;;
    --docker)     DEPLOY_MODE="docker" ;;
    --native)     DEPLOY_MODE="native" ;;
    --update)     ACTION="update" ;;
    --uninstall)  ACTION="uninstall" ;;
    --purge)      PURGE="yes" ;;
    -h|--help)    usage ;;
    *) die "未知参数: $arg（用 --help 查看用法）" ;;
  esac
done

# 自动判断安装方式：源码目录（含 package.json 与 packages/）优先源码编译，
# 否则视为独立下载的安装脚本，改为下载 Release 预编译包。
if [ "$INSTALL_MODE" = "auto" ]; then
  if [ -f "$SRC_DIR/package.json" ] && [ -d "$SRC_DIR/packages" ]; then
    INSTALL_MODE="source"
  else
    INSTALL_MODE="download"
  fi
fi

if [ "$ACTION" != "check" ] && [ "$ACTION" != "doctor" ]; then
  [ "$(id -u)" = "0" ] || die "请用 root 运行：sudo bash $0"
  # 与 update.sh 串行，避免两个更新同时重建镜像
  if command -v flock >/dev/null 2>&1; then
    mkdir -p /var/lock 2>/dev/null || true
    exec 9>/var/lock/hulibot-install.lock
    flock -n 9 || die "已有安装或更新任务正在运行，请稍后重试"
  fi
fi

# ---------------- 系统识别 ----------------
# 检测失败时记录原因而不是直接退出，以便 --check 把所有问题一次报完
SUPPORT_OK=1
SUPPORT_REASONS=()

reject () { SUPPORT_OK=0; SUPPORT_REASONS+=("$1"); }

if [ -f /etc/alpine-release ] || (ldd --version 2>&1 | grep -qi musl); then
  reject "检测到 Alpine/musl：LinuxQQ 是 Electron 应用，依赖 glibc，musl 上无法启动。请改用 Docker 部署。"
fi

ARCH=""; NODE_ARCH=""; RPM_ARCH=""
case "$(uname -m)" in
  x86_64|amd64)  ARCH="amd64"; NODE_ARCH="x64";   RPM_ARCH="x86_64" ;;
  aarch64|arm64) ARCH="arm64"; NODE_ARCH="arm64"; RPM_ARCH="aarch64" ;;
  *) reject "不支持的 CPU 架构: $(uname -m)，仅支持 x86_64 / aarch64。" ;;
esac

PKG=""
if command -v apt-get >/dev/null 2>&1; then
  PKG="apt"
elif command -v dnf >/dev/null 2>&1; then
  PKG="dnf"
elif command -v yum >/dev/null 2>&1; then
  PKG="dnf"
else
  reject "不支持的发行版：找不到 apt-get / dnf / yum。请改用 Docker 部署。"
fi

OS_NAME="$(. /etc/os-release 2>/dev/null && echo "${PRETTY_NAME:-unknown}")"

# LinuxQQ 是 Electron 应用，内存太小的机器上 Chromium 渲染进程容易 OOM
MEM_MB="$(awk '/MemTotal/ { printf "%d", $2 / 1024 }' /proc/meminfo 2>/dev/null || echo 0)"
if [ "${MEM_MB:-0}" -lt 900 ]; then
  reject "内存不足：总内存 ${MEM_MB}MB，运行 LinuxQQ 建议至少 1GB。"
fi

# 磁盘空间：LinuxQQ + 依赖 + 产物通常需要 1GB 以上，空间太小安装会中途失败
DISK_CHECK_PATH="$(dirname "$INSTALL_DIR" 2>/dev/null)"
[ -d "$DISK_CHECK_PATH" ] || DISK_CHECK_PATH="/"
DISK_FREE_MB="$(df -Pk "$DISK_CHECK_PATH" 2>/dev/null | awk 'NR == 2 { printf "%d", $4 / 1024 }' || echo 0)"
DISK_FREE_MB="${DISK_FREE_MB:-0}"
if [ "$DISK_FREE_MB" -lt 500 ]; then
  reject "磁盘空间不足：可用 ${DISK_FREE_MB}MB，建议至少 2GB。"
fi

SYSTEMD_AVAILABLE="no"
if [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1; then
  SYSTEMD_AVAILABLE="yes"
fi

# Docker 可用性：命令存在且守护进程能响应（compose 优先 v2，回退 v1）
DOCKER_AVAILABLE="no"
DOCKER_COMPOSE=""
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  if docker compose version >/dev/null 2>&1; then
    DOCKER_AVAILABLE="yes"; DOCKER_COMPOSE="docker compose"
  elif command -v docker-compose >/dev/null 2>&1; then
    DOCKER_AVAILABLE="yes"; DOCKER_COMPOSE="docker-compose"
  fi
fi

# 是否已存在 Docker 部署的容器（用于 update/uninstall/doctor 自动识别）
docker_deployed () {
  command -v docker >/dev/null 2>&1 \
    && docker ps -a --format '{{.Names}}' 2>/dev/null | grep -qx 'hulibot'
}

# 解析最终部署方式：
#   显式 --native / --docker 时只校验对应方式；
#   auto 时原生可用优先，原生不可用则回退 Docker。
resolve_deploy_mode () {
  case "$DEPLOY_MODE" in
    native)
      [ "$SUPPORT_OK" = "1" ] || {
        warn "强制原生部署，但当前环境不支持："
        printf '  - %s\n' "${SUPPORT_REASONS[@]}" >&2
        exit 1
      }
      ;;
    docker)
      [ "$DOCKER_AVAILABLE" = "yes" ] || die "强制 Docker 部署，但未检测到可用的 Docker（docker info 失败）。请先安装并启动 Docker。"
      [ -n "$ARCH" ] || die "Docker 部署同样只支持 x86_64 / aarch64，当前架构: $(uname -m)"
      ;;
    auto)
      # 已用 Docker 部署过时，update/uninstall/doctor 接管到 Docker，避免误操作原生文件
      if [ "$ACTION" != "install" ] && [ "$DOCKER_AVAILABLE" = "yes" ] && docker_deployed; then
        DEPLOY_MODE="docker"
        log "检测到已有 Docker 部署，本操作按 Docker 方式处理"
        return 0
      fi
      if [ "$SUPPORT_OK" = "1" ]; then
        DEPLOY_MODE="native"
        # 两种方式都可用且是交互式安装时，让用户选择是否改用 Docker
        if [ "$ACTION" = "install" ] && [ "$DOCKER_AVAILABLE" = "yes" ] && [ -t 0 ]; then
          local ans=""
          printf '%s[hulibot]%s 原生与 Docker 都可用。使用 Docker 部署？[y/N] ' "$C_GREEN" "$C_OFF"
          read -r ans || ans=""
          printf '\n'
          case "$ans" in
            y|Y|yes|YES) DEPLOY_MODE="docker" ;;
            *) DEPLOY_MODE="native" ;;
          esac
        fi
        if [ "$DEPLOY_MODE" = "native" ] && [ "$DOCKER_AVAILABLE" = "yes" ]; then
          log "将使用原生部署；如需容器部署请加 --docker"
        fi
      elif [ "$DOCKER_AVAILABLE" = "yes" ]; then
        DEPLOY_MODE="docker"
        log "原生部署不可用（${SUPPORT_REASONS[0]}），自动改用 Docker 部署"
      else
        printf '%s无法安装：%s\n' "[hulibot] " "${SUPPORT_REASONS[0]}" >&2
        [ ${#SUPPORT_REASONS[@]} -gt 1 ] && printf '  - %s\n' "${SUPPORT_REASONS[@]:1}" >&2
        printf '%s原生部署不可用，且未检测到可用的 Docker。请安装 Docker 后重试，或换用受支持的发行版。\n' "[hulibot] " >&2
        exit 1
      fi
      ;;
  esac
}

# --check：只报告，不做任何修改
if [ "$ACTION" = "check" ]; then
  echo "== hulibot 安装环境检测 =="
  echo "  系统    : ${OS_NAME:-unknown}"
  echo "  内核    : $(uname -r)"
  echo "  架构    : $(uname -m)${ARCH:+ -> $ARCH}"
  echo "  包管理器: ${PKG:-(未支持)}"
  echo "  内存    : ${MEM_MB}MB"
  echo "  systemd : ${SYSTEMD_AVAILABLE}"
  echo "  Docker  : ${DOCKER_AVAILABLE}${DOCKER_COMPOSE:+（$DOCKER_COMPOSE）}"
  echo "  磁盘    : $(df -h / 2>/dev/null | awk 'NR == 2 { print $4 " 可用（" $5 " 已用）" }')"
  [ -n "${QQ_ROOT:-}" ] && echo "  QQ 目录 : $QQ_ROOT"
  if [ -x "$QQ_ROOT/qq" ]; then
    if command -v jq >/dev/null 2>&1; then
      echo "  已装 QQ : $(jq -r '.version // "unknown"' "$QQ_ROOT/resources/app/package.json" 2>/dev/null || echo 已安装)"
    else
      echo "  已装 QQ : 已安装"
    fi
  fi
  echo
  if [ "$SUPPORT_OK" = "1" ]; then
    echo "  原生安装: 可用（安装方式: $INSTALL_MODE）"
    [ "$DOCKER_AVAILABLE" = "yes" ] && echo "  可选    : 加 --docker 用容器部署"
    if [ "$SYSTEMD_AVAILABLE" = "no" ]; then
      warn "当前环境没有 systemd，将使用进程模式托管（hulibot start/stop 可用）"
    fi
    log "检测通过：可以用 install.sh 自动安装"
    exit 0
  fi
  echo "  原生安装: 不可用"
  printf '    - %s\n' "${SUPPORT_REASONS[@]}"
  if [ "$DOCKER_AVAILABLE" = "yes" ]; then
    log "检测通过：原生不可用，但可用 Docker 部署（bash install.sh --docker）"
    exit 0
  fi
  warn "检测未通过：原生与 Docker 均不可用"
  exit 1
fi

resolve_deploy_mode

log "系统: ${OS_NAME:-unknown}"
log "架构: $ARCH    包管理器: ${PKG:-无}    版本: $VERSION"
log "部署方式: $DEPLOY_MODE"

# ---------------- 卸载 ----------------
uninstall () {
  log "停止服务 ..."
  systemctl disable --now "$SERVICE_NAME" >/dev/null 2>&1 || true
  # 没有 systemd 时实例由 CLI 以进程组方式托管，先按 PID 停掉
  if [ -x "$CLI_FILE" ]; then
    "$CLI_FILE" stop >/dev/null 2>&1 || true
  fi
  rm -f "$SERVICE_FILE" "$CLI_FILE" /etc/default/hulibot
  systemctl daemon-reload >/dev/null 2>&1 || true

  log "移除 hulibot 运行文件 ..."
  rm -rf "$QQ_ROOT/resources/app/app_launcher/hulibot"

  local backup="$QQ_ROOT/resources/app/package.json.hulibot.bak"
  if [ -f "$backup" ]; then
    mv -f "$backup" "$QQ_ROOT/resources/app/package.json"
    log "已还原 QQ 的 package.json"
  fi

  if [ "$PURGE" = "yes" ]; then
    log "删除数据目录 $INSTALL_DIR ..."
    rm -rf "$INSTALL_DIR"
  else
    log "保留数据目录: $INSTALL_DIR（加 --purge 可一并删除）"
  fi

  log "卸载完成，QQ 本体保留。"
  exit 0
}

[ "$ACTION" = "uninstall" ] && [ "$DEPLOY_MODE" = "native" ] && uninstall

# ---------------- 依赖 ----------------
install_deps () {
  log "安装系统依赖 ..."
  if [ "$PKG" = "apt" ]; then
    apt-get update
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ca-certificates curl xz-utils jq xauth xvfb procps tar unzip \
      libasound2 fontconfig fonts-dejavu-core
  else
    dnf install -y ca-certificates curl xz jq xorg-x11-server-Xvfb xorg-x11-xauth procps-ng tar unzip \
      alsa-lib fontconfig dejavu-sans-fonts
  fi
}

install_build_deps () {
  log "安装编译依赖 ..."
  if [ "$PKG" = "apt" ]; then
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      python3 make g++ git
  else
    dnf install -y python3 make gcc-c++ git
  fi
}

# ---------------- 下载 LinuxQQ ----------------
download_qq () {
  local ext="$1" urls=() api="" u ok=0 asset_arch
  if [ -n "${QQ_URL:-}" ]; then urls+=("$QQ_URL"); fi

  if [ "$ext" = "deb" ]; then
    asset_arch="$ARCH"
  else
    asset_arch="$RPM_ARCH"
  fi
  api="$(curl -fsSL --retry 2 --connect-timeout 15 \
    https://api.github.com/repos/a1515333102/QQ-Releases/releases/latest \
    | jq -r --arg a "$asset_arch" --arg s "$ext" \
      '[.assets[].browser_download_url | select(endswith("_" + $a + "_01." + $s))] | first // empty' \
    2>/dev/null || true)"
  [ -n "$api" ] && urls+=("$api")

  if [ "$ext" = "deb" ]; then
    urls+=("https://qqdl.gtimg.cn/qqfile/QQNT/9.9.37/beta/816b3c79/linuxqq_3.2.35-54395_${ARCH}.deb")
  else
    urls+=("https://qqdl.gtimg.cn/qqfile/QQNT/9.9.37/beta/816b3c79/linuxqq_3.2.35-54395_${RPM_ARCH}.rpm")
  fi

  for u in "${urls[@]}"; do
    [ -n "$u" ] || continue
    if [ -n "${GITHUB_PROXY:-}" ]; then u="${GITHUB_PROXY}${u}"; fi
    log "尝试下载 LinuxQQ: $u" >&2
    if curl -fL --retry 2 --retry-delay 2 --connect-timeout 20 -o "/tmp/linuxqq.$ext" "$u"; then
      ok=1; break
    fi
  done

  [ "$ok" = "1" ] || die "LinuxQQ 下载失败。可用 QQ_URL=... 手动指定安装包地址。"
  echo "/tmp/linuxqq.$ext"
}

install_qq () {
  if [ -x "$QQ_ROOT/qq" ] && [ -f "$QQ_ROOT/resources/app/package.json" ]; then
    log "检测到已安装的 LinuxQQ: $(timeout 5 "$QQ_ROOT/qq" --version 2>/dev/null | head -n1 || echo unknown)"
    return 0
  fi
  local pkg
  if [ "$PKG" = "apt" ]; then
    pkg="$(download_qq deb)"
    log "安装 LinuxQQ (deb) ..."
    DEBIAN_FRONTEND=noninteractive apt-get install -y "$pkg"
  else
    pkg="$(download_qq rpm)"
    log "安装 LinuxQQ (rpm) ..."
    dnf install -y "$pkg"
  fi
  rm -f /tmp/linuxqq.*
  [ -x "$QQ_ROOT/qq" ] || die "LinuxQQ 安装失败：找不到 $QQ_ROOT/qq"
}

# ---------------- Node / pnpm ----------------
ensure_node () {
  if command -v node >/dev/null 2>&1; then
    local major
    major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
    if [ "${major:-0}" -ge 20 ]; then return 0; fi
    warn "Node.js 版本过低（需要 >= 20），将安装独立版本"
  fi

  local ver="22.23.5"
  local dir="/opt/node-v${ver}"
  if [ ! -x "$dir/bin/node" ]; then
    log "下载 Node.js v${ver} ..."
    curl -fL --retry 3 -o /tmp/node.tar.xz \
      "https://npmmirror.com/mirrors/node/v${ver}/node-v${ver}-linux-${NODE_ARCH}.tar.xz"
    mkdir -p "$dir"
    tar -xJf /tmp/node.tar.xz -C "$dir" --strip-components=1
    rm -f /tmp/node.tar.xz
  fi
  export PATH="$dir/bin:$PATH"
  log "使用 Node.js: $("$dir/bin/node" -v)"
}

ensure_pnpm () {
  local ver major
  ver="$(pnpm --version 2>/dev/null | head -n1 || true)"
  major="${ver%%.*}"
  case "$major" in
    ''|*[!0-9]*) ;;
    *) [ "$major" -ge 9 ] && return 0 ;;
  esac

  if [ -x "$PNPM_HOME/node_modules/.bin/pnpm" ] \
     && "$PNPM_HOME/node_modules/.bin/pnpm" --version >/dev/null 2>&1; then
    export PATH="$PNPM_HOME/node_modules/.bin:$PATH"
    return 0
  fi

  log "安装 pnpm 9.15.9 到 $PNPM_HOME ..."
  npm config set registry "$NPM_REGISTRY"
  npm install --prefix "$PNPM_HOME" --registry="$NPM_REGISTRY" pnpm@9.15.9
  export PATH="$PNPM_HOME/node_modules/.bin:$PATH"
  pnpm --version >/dev/null 2>&1 || die "pnpm 安装失败，请检查 npm 与网络"
}

# ---------------- 编译 ----------------
build_shell () {
  ensure_node
  ensure_pnpm
  log "安装项目依赖 ..."
  ( cd "$SRC_DIR" && pnpm install --frozen-lockfile )
  log "编译 WebUI ..."
  ( cd "$SRC_DIR" && HULIBOT_VERSION="$VERSION" pnpm build:webui )
  log "编译 Shell ..."
  ( cd "$SRC_DIR" && HULIBOT_VERSION="$VERSION" pnpm build:shell )
  log "编译内置插件 ..."
  ( cd "$SRC_DIR" && HULIBOT_VERSION="$VERSION" pnpm build:plugin-builtin )
}

install_runtime_deps () {
  [ -d "$DIST_DIR/node_modules/ws" ] && return 0
  ensure_node
  log "安装运行时依赖 (ws / express) ..."
  local tmp
  tmp="$(mktemp -d)"
  ( cd "$tmp" \
    && npm init -y >/dev/null \
    && npm install --omit=dev --no-package-lock --registry="$NPM_REGISTRY" \
         ws@8.18.3 express@5.1.0 )
  cp -a "$tmp/node_modules" "$DIST_DIR/node_modules"
  rm -rf "$tmp"
}

# ---------------- 下载预编译包 ----------------
release_base () {
  if [ "$HULIBOT_TAG" = "latest" ]; then
    echo "https://github.com/${HULIBOT_REPO}/releases/latest/download"
  else
    echo "https://github.com/${HULIBOT_REPO}/releases/download/${HULIBOT_TAG}"
  fi
}

fetch_asset () {
  local name="$1" dest="$2" required="${3:-1}" url
  url="$(release_base)/${name}"
  if [ -n "${GITHUB_PROXY:-}" ]; then url="${GITHUB_PROXY}${url}"; fi
  log "下载 ${name} ..." >&2
  curl -fL --retry 3 --retry-delay 2 --connect-timeout 20 -o "$dest" "$url"
  # 尽力获取同名 .sha512 清单并校验；required=0 表示可选组件，严格模式校验失败时跳过而非中止
  local sidecar_url="${url}.sha512"
  local sidecar="${dest}.sha512"
  local expected=""
  if curl -fsL --retry 2 --connect-timeout 15 -o "$sidecar" "$sidecar_url" 2>/dev/null && [ -s "$sidecar" ]; then
    expected="$(head -1 "$sidecar" | awk '{print $1}')"
  fi
  if [ "$required" = "1" ]; then
    verify_sha512 "$dest" "$expected"
  else
    verify_sha512 "$dest" "$expected" 1 || return 1
  fi
}

download_shell () {
  DOWNLOAD_WORK_DIR="$(mktemp -d)"
  local work="$DOWNLOAD_WORK_DIR"
  local zip="$work/Hulibot.Shell.zip"

  if [ -n "${HULIBOT_DOWNLOAD_URL:-}" ]; then
    local url="$HULIBOT_DOWNLOAD_URL"
    [ -n "${GITHUB_PROXY:-}" ] && url="${GITHUB_PROXY}${url}"
    log "下载预编译包: $url"
    curl -fL --retry 3 --retry-delay 2 --connect-timeout 20 -o "$zip" "$url" \
      || die "预编译包下载失败：$url"
  else
    fetch_asset "Hulibot.Shell.zip" "$zip" \
      || die "预编译包下载失败。可用 HULIBOT_DOWNLOAD_URL=... 手动指定地址。"
  fi

  log "解压预编译包 ..."
  mkdir -p "$work/shell"
  unzip -q -o "$zip" -d "$work/shell" || die "预编译包解压失败：$zip"
  [ -f "$work/shell/hulibot.mjs" ] || die "预编译包内容异常：缺少 hulibot.mjs"
  DIST_DIR="$work/shell"

  # 内置插件包（可选，缺失时跳过）
  if fetch_asset "hulibot-plugin-builtin.zip" "$work/plugin.zip" 0 2>/dev/null; then
    mkdir -p "$work/plugin"
    unzip -q -o "$work/plugin.zip" -d "$work/plugin" || warn "内置插件解压失败，跳过"
    [ -f "$work/plugin/index.mjs" ] && PLUGIN_ZIP_DIR="$work/plugin"
  else
    warn "未获取到内置插件包，跳过内置插件安装"
  fi

  # 管理 CLI（可选）
  if fetch_asset "hulibot.sh" "$work/hulibot.sh" 0 2>/dev/null; then
    chmod 755 "$work/hulibot.sh"
    CLI_SRC="$work/hulibot.sh"
  else
    warn "未获取到管理 CLI，跳过 hulibot 命令安装"
  fi
}

# ---------------- 部署 ----------------
deploy_payload () {
  local payload="$QQ_ROOT/resources/app/app_launcher/hulibot"
  local loader="$DIST_DIR/loader.cjs"
  local staging="${payload}.staging-$$"
  local backup="${payload}.backup-$$"
  [ -f "$loader" ] || loader="$SRC_DIR/docker/loader.cjs"
  log "部署 hulibot 到 $payload ..."

  # 先完整写入临时目录，成功后再原子替换，避免复制中断导致旧版本被破坏。
  rm -rf "$staging"
  mkdir -p "$staging"
  cp -a "$DIST_DIR/." "$staging/"
  if [ -f "$loader" ]; then
    cp -a "$loader" "$staging/loader.cjs"
  else
    warn "找不到 loader.cjs，QQ 将无法启动 hulibot"
  fi

  rm -f "$staging/launcher.bat" "$staging/launcher-elevate.ps1" \
        "$staging/launcher-user.bat" "$staging/launcher-win10-user.bat" \
        "$staging/launcher-win10.bat" "$staging/loadHulibot.js" \
        "$staging/qqnt.json" "$staging/quickLoginExample.bat" \
        "$staging/KillQQ.bat" "$staging/HulibotWinBootMain.exe" \
        "$staging/HulibotWinBootHook.dll"

  rm -rf "$backup"
  if [ -e "$payload" ]; then
    mv "$payload" "$backup" || { rm -rf "$staging"; die "备份旧版本失败: $payload"; }
  fi
  if ! mv "$staging" "$payload"; then
    [ -e "$backup" ] && mv "$backup" "$payload"
    rm -rf "$staging"
    die "部署新版本失败，已恢复旧版本"
  fi
  rm -rf "$backup"

  mkdir -p "$INSTALL_DIR"/config "$INSTALL_DIR"/logs \
           "$INSTALL_DIR"/cache "$INSTALL_DIR"/plugins
}

patch_qq_entry () {
  local pkg="$QQ_ROOT/resources/app/package.json"
  [ -f "$pkg" ] || die "找不到 QQ 的 package.json: $pkg"
  if [ ! -f "$pkg.hulibot.bak" ]; then
    cp -a "$pkg" "$pkg.hulibot.bak"
    log "已备份 QQ package.json"
  fi
  local tmp
  tmp="$(mktemp "${pkg}.XXXXXX")"
  jq '.main = "./app_launcher/hulibot/loader.cjs"' "$pkg" > "$tmp" || { rm -f "$tmp"; die "改写 QQ package.json 失败"; }
  # 同目录原子替换，避免中断后留下不完整的 package.json
  mv "$tmp" "$pkg"
  log "已把 QQ 启动入口指向 hulibot"
}

install_builtin_plugin () {
  local src="$SRC_DIR/packages/hulibot-plugin-builtin"
  local dst="$INSTALL_DIR/plugins/hulibot-plugin-builtin"
  if [ -n "${PLUGIN_ZIP_DIR:-}" ]; then
    src="$PLUGIN_ZIP_DIR"
    [ -f "$src/index.mjs" ] || { warn "预编译内置插件缺少 index.mjs，跳过部署"; return 0; }
    rm -rf "$dst"
    mkdir -p "$dst"
    cp -a "$src/index.mjs" "$dst/index.mjs"
    [ -f "$src/package.json" ] && cp -a "$src/package.json" "$dst/package.json"
    [ -d "$src/webui" ] && cp -a "$src/webui" "$dst/webui"
    log "已部署内置插件 (预编译): hulibot-plugin-builtin"
    return 0
  fi
  [ -f "$src/dist/index.mjs" ] || { warn "内置插件未编译，跳过部署"; return 0; }
  rm -rf "$dst"
  mkdir -p "$dst"
  cp -a "$src/dist/index.mjs" "$dst/index.mjs"
  cp -a "$src/package.json" "$dst/package.json"
  [ -d "$src/webui" ] && cp -a "$src/webui" "$dst/webui"
  log "已部署内置插件: hulibot-plugin-builtin"
}

migrate_webui_port () {
  local cfg="$INSTALL_DIR/config/webui.json"
  [ -f "$cfg" ] || return 0
  local old
  old="$(jq -r '.port // empty' "$cfg" 2>/dev/null || true)"
  if [ "$old" = "6099" ]; then
    jq '.port = 1314' "$cfg" > "$cfg.tmp" && mv "$cfg.tmp" "$cfg"
    log "WebUI 端口已从 6099 迁移到 1314"
  fi
}

# WebUI token：HULIBOT_WEBUI_SECRET_KEY 优先（本身过弱时忽略）；
# 未配置时已存在的强 token 不覆盖；首次安装或现有 token 属于弱口令时生成随机 token。
# 弱口令判定与后端保持一致：空值、长度不足 16 或命中历史公开弱口令摘要。
ensure_webui_token () {
  local cfg="$INSTALL_DIR/config/webui.json"
  local token="${HULIBOT_WEBUI_SECRET_KEY:-}"
  local weak_a="b446ab10adfd233b307bb3088f59c735c1268613991981f803656412c5390078"
  local weak_b="5096ca0c4e66f13d9585ade27a7712ce0ee80d704759d4c0053fc697f5243f74"
  mkdir -p "$INSTALL_DIR/config"

  # 判断 token 是否必须轮换
  is_weak_token () {
    local t="$1"
    [ -n "$t" ] || return 0
    [ "${#t}" -ge 16 ] || return 0
    local digest
    digest="$(printf '%s' "$t" | sha256sum | cut -d' ' -f1)"
    [ "$digest" = "$weak_a" ] || [ "$digest" = "$weak_b" ]
  }

  gen_token () {
    head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'
  }

  if [ ! -f "$cfg" ]; then
    if [ -z "$token" ] || is_weak_token "$token"; then
      token="$(gen_token)"
      log "已生成随机 WebUI Token（请从日志或 webui.json 获取）"
    fi
    printf '{\n  "token": "%s"\n}\n' "$token" > "$cfg"
    chmod 600 "$cfg"
    return 0
  fi
  local cur
  cur="$(jq -r '.token // empty' "$cfg" 2>/dev/null || true)"
  if [ -n "$token" ] && ! is_weak_token "$token"; then
    if jq --arg t "$token" '.token = $t' "$cfg" > "$cfg.tmp" 2>/dev/null; then
      mv "$cfg.tmp" "$cfg"
      log "已按环境变量设置 WebUI Token"
    fi
  elif [ -n "$token" ]; then
    log "环境变量中的 WebUI Token 过弱，已忽略"
    if is_weak_token "$cur"; then
      token="$(gen_token)"
      if jq --arg t "$token" '.token = $t' "$cfg" > "$cfg.tmp" 2>/dev/null; then
        mv "$cfg.tmp" "$cfg"
        log "已替换弱口令 WebUI Token 为随机值"
      fi
    fi
  elif is_weak_token "$cur"; then
    token="$(gen_token)"
    if jq --arg t "$token" '.token = $t' "$cfg" > "$cfg.tmp" 2>/dev/null; then
      mv "$cfg.tmp" "$cfg"
      log "已替换弱口令 WebUI Token 为随机值"
    fi
  fi
  chmod 600 "$cfg" 2>/dev/null || true
}

# ---------------- 命令行工具 ----------------
# 把仓库里的管理 CLI 装到 PATH，同时记录实际路径供 CLI 读取
install_cli () {
  [ -f "$CLI_SRC" ] || { warn "找不到 CLI 脚本: $CLI_SRC（跳过安装）"; return 0; }
  install -m 755 "$CLI_SRC" "$CLI_FILE"
  mkdir -p /etc/default
  {
    echo "HULIBOT_DIR=$INSTALL_DIR"
    echo "QQ_ROOT=$QQ_ROOT"
    if [ -n "${HULIBOT_WEBUI_SECRET_KEY:-}" ]; then
      echo "HULIBOT_WEBUI_SECRET_KEY=$HULIBOT_WEBUI_SECRET_KEY"
    fi
  } > /etc/default/hulibot
  chmod 600 /etc/default/hulibot 2>/dev/null || true
  log "已安装命令行工具: hulibot"
}

# ---------------- systemd ----------------
install_service () {
  log "配置 systemd 服务 ..."
  cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=hulibot QQ Bot
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
Environment=HULIBOT_WORKDIR=$INSTALL_DIR
Environment=HOME=/root
Environment=TZ=Asia/Shanghai
EnvironmentFile=-/etc/default/hulibot
WorkingDirectory=$QQ_ROOT
ExecStart=/usr/bin/xvfb-run -a --server-args="-screen 0 1280x800x24" $QQ_ROOT/qq --no-sandbox --disable-gpu --disable-dev-shm-usage
Restart=always
RestartSec=5
LimitNOFILE=65535
KillSignal=SIGTERM
TimeoutStopSec=20

[Install]
WantedBy=multi-user.target
EOF

  install_cli

  systemctl daemon-reload
  systemctl enable "$SERVICE_NAME" >/dev/null 2>&1 || true
  systemctl restart "$SERVICE_NAME"
}

# ---------------- Docker 部署 ----------------
compose_cmd () { $DOCKER_COMPOSE "$@"; }

# 准备 Docker 构建上下文：源码目录直接用；独立脚本则下载源码包到 $DOCKER_DIR
DOCKER_SRC=""
# 把最新源码包解压到指定目录（不触碰已有的挂载数据）
download_docker_src_to () {
  local target="$1" url tmp
  if [ "$HULIBOT_TAG" = "latest" ]; then
    url="https://github.com/${HULIBOT_REPO}/archive/refs/heads/main.tar.gz"
  else
    url="https://github.com/${HULIBOT_REPO}/archive/refs/tags/${HULIBOT_TAG}.tar.gz"
  fi
  [ -n "${GITHUB_PROXY:-}" ] && url="${GITHUB_PROXY}${url}"
  tmp="$(mktemp -d)"
  curl -fL --retry 3 --retry-delay 2 --connect-timeout 20 -o "$tmp/src.tar.gz" "$url" \
    || { rm -rf "$tmp"; die "源码包下载失败：$url。也可在项目根目录运行 install.sh，或手动 git clone。"; }
  mkdir -p "$target"
  tar -xzf "$tmp/src.tar.gz" -C "$target" --strip-components=1 \
    || { rm -rf "$tmp"; die "源码包解压失败"; }
  rm -rf "$tmp"
  [ -f "$target/Dockerfile" ] || die "源码包内容异常：缺少 Dockerfile"
}

prepare_docker_src () {
  if [ -f "$SRC_DIR/Dockerfile" ] && [ -f "$SRC_DIR/docker-compose.yml" ]; then
    DOCKER_SRC="$SRC_DIR"
    return 0
  fi
  DOCKER_SRC="$DOCKER_DIR"
  if [ -f "$DOCKER_SRC/Dockerfile" ] && [ -f "$DOCKER_SRC/docker-compose.yml" ]; then
    return 0
  fi
  log "下载源码用于构建镜像 ..."
  download_docker_src_to "$DOCKER_SRC"
}

# 独立脚本更新：把新源码覆盖进部署目录，但保留 data/ 与 qq-config/ 挂载数据
refresh_docker_src () {
  local staging
  staging="$(mktemp -d)"
  log "下载最新源码 ..."
  download_docker_src_to "$staging"
  mkdir -p "$DOCKER_SRC"
  # 逐项覆盖，跳过持久化数据目录，避免更新时误删配置与登录态
  local entry name
  for entry in "$staging"/* "$staging"/.[!.]*; do
    [ -e "$entry" ] || continue
    name="$(basename "$entry")"
    case "$name" in
      data|qq-config) continue ;;
    esac
    cp -a "$entry" "$DOCKER_SRC/"
  done
  rm -rf "$staging"
}

# 安装 WebUI 宿主机更新助手，使面板可以直接触发 Docker 更新
install_docker_host_updater () {
  if [ ! -f "$DOCKER_SRC/update.sh" ]; then
    warn "未找到 $DOCKER_SRC/update.sh，跳过安装 WebUI 更新助手"
    return 0
  fi
  ( cd "$DOCKER_SRC" && HULIBOT_IMAGE="$DOCKER_IMAGE" HULIBOT_VERSION="$VERSION" \
      HULIBOT_REPO="$HULIBOT_REPO" HULIBOT_TAG="$HULIBOT_TAG" GITHUB_PROXY="${GITHUB_PROXY:-}" \
      bash ./update.sh --install-updater ) \
    || warn "安装 WebUI 更新助手失败（非 root 或无 systemd 时属正常）"
}

docker_deploy () {
  prepare_docker_src
  log "构建并启动容器（首次构建约 10~20 分钟）..."
  ( cd "$DOCKER_SRC" && HULIBOT_VERSION="$VERSION" HULIBOT_IMAGE="$DOCKER_IMAGE" compose_cmd up -d --build ) \
    || die "docker compose 启动失败"
  install_docker_host_updater
  log "容器已启动"
  ( cd "$DOCKER_SRC" && compose_cmd ps ) || true
  log "查看日志: cd $DOCKER_SRC && $DOCKER_COMPOSE logs -f hulibot"
  log "WebUI:   http://<服务器IP>:1314/webui"
  log "Token:   在容器日志中查找「WebUi Token」"
  log "Docker 部署完成。数据目录: $DOCKER_SRC/data"
}

docker_update () {
  prepare_docker_src
  if [ "$DOCKER_SRC" = "$SRC_DIR" ] && [ -d "$SRC_DIR/.git" ]; then
    log "拉取最新代码 ..."
    ( cd "$SRC_DIR" && git pull --ff-only ) || warn "git pull 失败，直接用现有源码重新构建"
  elif [ "$DOCKER_SRC" = "$DOCKER_DIR" ]; then
    # 独立脚本更新：覆盖源码，保留 data/ 与 qq-config/
    refresh_docker_src
  fi
  log "重新构建并重启容器 ..."
  ( cd "$DOCKER_SRC" && HULIBOT_VERSION="$VERSION" HULIBOT_IMAGE="$DOCKER_IMAGE" compose_cmd up -d --build ) \
    || die "docker compose 更新失败"
  install_docker_host_updater
  log "Docker 更新完成"
}

docker_uninstall () {
  local dir="$SRC_DIR"
  [ -f "$dir/docker-compose.yml" ] || dir="$DOCKER_DIR"
  if [ -f "$dir/docker-compose.yml" ]; then
    log "停止并移除容器 ..."
    ( cd "$dir" && HULIBOT_IMAGE="$DOCKER_IMAGE" compose_cmd down ) || warn "docker compose down 失败（可能本就未运行）"
  else
    warn "未找到 docker-compose.yml，跳过容器停止"
  fi
  if [ "$PURGE" = "yes" ]; then
    log "删除 Docker 数据目录 $dir/data 与 $dir/qq-config ..."
    rm -rf "$dir/data" "$dir/qq-config"
  else
    log "保留数据目录: $dir/data（加 --purge 可一并删除）"
  fi
  log "Docker 卸载完成。"
}

docker_doctor () {
  local dir="$SRC_DIR"
  [ -f "$dir/docker-compose.yml" ] || dir="$DOCKER_DIR"
  if [ ! -f "$dir/docker-compose.yml" ]; then
    warn "未找到 docker-compose.yml，仅查看容器状态"
    docker ps -a --filter name=hulibot 2>/dev/null || true
    return 0
  fi
  DOCKER_SRC="$dir"
  log "Docker 状态:"
  ( cd "$DOCKER_SRC" && compose_cmd ps ) || true
  log "最近日志:"
  ( cd "$DOCKER_SRC" && docker logs --tail 30 hulibot 2>&1 ) || true
  log "WebUI 端口映射:"
  ( cd "$DOCKER_SRC" && docker port hulibot 2>/dev/null ) || true
}

# ---------------- 主流程 ----------------
# 源码模式必须有完整工程；下载模式只需要本脚本即可。
if [ "$INSTALL_MODE" = "source" ] && [ ! -f "$SRC_DIR/package.json" ]; then
  die "源码安装需要在项目根目录运行（找不到 package.json）。可改用：bash install.sh --download"
fi

# Docker 分支：部署 / 更新 / 卸载 / 自检各自处理
if [ "$DEPLOY_MODE" = "docker" ]; then
  case "$ACTION" in
    uninstall) docker_uninstall; exit 0 ;;
    doctor)    docker_doctor; exit 0 ;;
    update)    docker_update; exit 0 ;;
    *)         docker_deploy; exit 0 ;;
  esac
fi

# --doctor：直接转发给 CLI 做环境自检
if [ "$ACTION" = "doctor" ]; then
  if [ -f "$CLI_SRC" ]; then
    exec bash "$CLI_SRC" doctor
  fi
  die "找不到 CLI 脚本: $CLI_SRC"
fi

install_deps

if [ "$ACTION" = "update" ]; then
  if [ "$INSTALL_MODE" = "source" ]; then
    install_build_deps
    if [ -d "$SRC_DIR/.git" ]; then
      log "拉取最新代码 ..."
      ( cd "$SRC_DIR" && git pull --ff-only ) || die "git pull 失败，请先处理本地修改"
    else
      warn "当前目录不是 git 仓库，跳过 git pull，直接用现有源码重新编译"
    fi
    log "重新执行更新后的安装脚本 ..."
    exec bash "$SRC_DIR/install.sh" --build
  fi
  log "下载模式更新：重新下载最新预编译包 ..."
  INSTALL_MODE="download"
fi

if [ "$INSTALL_MODE" = "download" ]; then
  download_shell
else
  need_build="no"
  case "$DO_BUILD" in
    force) need_build="yes" ;;
    auto)
      if [ ! -f "$DIST_DIR/hulibot.mjs" ] \
         || [ ! -f "$DIST_DIR/static/index.html" ] \
         || [ ! -f "$SRC_DIR/packages/hulibot-plugin-builtin/dist/index.mjs" ]; then
        need_build="yes"
      fi
      ;;
    never) [ -f "$DIST_DIR/hulibot.mjs" ] || die "--no-build 需要已有产物：$DIST_DIR/hulibot.mjs" ;;
  esac

  if [ "$need_build" = "yes" ]; then
    install_build_deps
    build_shell
  fi
fi

install_runtime_deps
install_qq

systemctl stop "$SERVICE_NAME" >/dev/null 2>&1 || true
deploy_payload
install_builtin_plugin
migrate_webui_port
ensure_webui_token
patch_qq_entry
install_cli

if [ "$SYSTEMD_AVAILABLE" = "yes" ]; then
  install_service
  sleep 3
  log "服务状态:"
  systemctl --no-pager --lines=0 status "$SERVICE_NAME" || true
else
  warn "当前环境没有 systemd，使用进程模式托管（安装已完成）"
  log "启动: hulibot start"
fi

log "WebUI: $(hulibot webui 2>/dev/null || echo 'hulibot webui')"
log "Token:  hulibot token"
log "日志:   hulibot logs"
log "自检:   hulibot doctor"
log "安装完成。数据目录: $INSTALL_DIR"

if [ -n "${DOWNLOAD_WORK_DIR:-}" ] && [ -d "$DOWNLOAD_WORK_DIR" ]; then
  rm -rf "$DOWNLOAD_WORK_DIR"
fi
