#!/usr/bin/env bash
#
# hulibot 一键安装脚本（不使用 Docker）
#
# 支持:
#   - Debian / Ubuntu        (deb, apt)
#   - RHEL / Fedora / Rocky / AlmaLinux (rpm, dnf/yum)
#   - x86_64 (amd64)
#   - aarch64 (arm64)
#
# 不支持:
#   - Alpine / musl：LinuxQQ 是 Electron 应用，依赖 glibc，musl 上无法启动。
#     请改用本项目的 Docker 部署（docker compose up -d --build）。
#
# 用法:
#   sudo bash install.sh                # 自动判断：有产物就直接装，没有就编译
#   sudo bash install.sh --check        # 只检测当前系统能否安装，不做任何改动（无需 root）
#   sudo bash install.sh --build        # 强制重新编译
#   sudo bash install.sh --no-build     # 只用现成产物，不编译
#   sudo bash install.sh --update       # git pull 最新代码后重新编译并部署
#   sudo bash install.sh --doctor       # 安装后环境自检
#   sudo bash install.sh --uninstall    # 卸载（保留 /opt/hulibot 数据）
#   sudo bash install.sh --uninstall --purge  # 卸载并删除数据
#
# 可选环境变量:
#   HULIBOT_VERSION   版本号，默认 0.0.1
#   HULIBOT_DIR       数据目录，默认 /opt/hulibot
#   QQ_ROOT           QQ 安装目录，默认 /opt/QQ
#   QQ_URL            手动指定 LinuxQQ 安装包地址
#   NPM_REGISTRY      npm 镜像，默认 https://registry.npmmirror.com
#   PNPM_HOME         pnpm 安装目录，默认 /opt/pnpm
#   GITHUB_PROXY      QQ 安装包的 GitHub 加速前缀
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

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST_DIR="$SRC_DIR/packages/hulibot-shell/dist"
CLI_SRC="$SRC_DIR/scripts/hulibot.sh"

DO_BUILD="auto"    # auto | force | never
ACTION="install"
PURGE="no"

if [ -t 1 ]; then
  C_GREEN=$'\033[1;32m'; C_YELLOW=$'\033[1;33m'; C_RED=$'\033[1;31m'; C_OFF=$'\033[0m'
else
  C_GREEN=""; C_YELLOW=""; C_RED=""; C_OFF=""
fi

log ()  { printf '%s[hulibot]%s %s\n' "$C_GREEN" "$C_OFF" "$*"; }
warn () { printf '%s[hulibot]%s %s\n' "$C_YELLOW" "$C_OFF" "$*" >&2; }
die ()  { printf '%s[hulibot]%s %s\n' "$C_RED" "$C_OFF" "$*" >&2; exit 1; }

trap 'die "安装中断：第 ${LINENO} 行执行失败"' ERR

usage () {
  awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
  exit 0
}

for arg in "$@"; do
  case "$arg" in
    --check)      ACTION="check" ;;
    --doctor)     ACTION="doctor" ;;
    --build)      DO_BUILD="force" ;;
    --no-build)   DO_BUILD="never" ;;
    --update)     ACTION="update" ;;
    --uninstall)  ACTION="uninstall" ;;
    --purge)      PURGE="yes" ;;
    -h|--help)    usage ;;
    *) die "未知参数: $arg（用 --help 查看用法）" ;;
  esac
done

if [ "$ACTION" != "check" ] && [ "$ACTION" != "doctor" ]; then
  [ "$(id -u)" = "0" ] || die "请用 root 运行：sudo bash $0"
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

SYSTEMD_AVAILABLE="no"
if [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1; then
  SYSTEMD_AVAILABLE="yes"
fi

# --check：只报告，不做任何修改
if [ "$ACTION" = "check" ]; then
  echo "== hulibot 安装环境检测 =="
  echo "  系统    : ${OS_NAME:-unknown}"
  echo "  内核    : $(uname -r)"
  echo "  架构    : $(uname -m)${ARCH:+ -> $ARCH}"
  echo "  包管理器: ${PKG:-(未支持)}"
  echo "  内存    : ${MEM_MB}MB"
  echo "  systemd : ${SYSTEMD_AVAILABLE}"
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
    log "检测通过：可以用 install.sh 自动安装"
    if [ "$SYSTEMD_AVAILABLE" = "no" ]; then
      warn "当前环境没有 systemd，将使用进程模式托管（hulibot start/stop 可用）"
    fi
    exit 0
  fi
  warn "检测未通过，原因："
  printf '  - %s\n' "${SUPPORT_REASONS[@]}"
  exit 1
fi

if [ "$SUPPORT_OK" != "1" ]; then
  printf '%s无法安装：%s\n' "[hulibot] " "${SUPPORT_REASONS[0]}" >&2
  [ ${#SUPPORT_REASONS[@]} -gt 1 ] && printf '  - %s\n' "${SUPPORT_REASONS[@]:1}" >&2
  exit 1
fi

log "系统: ${OS_NAME:-unknown}"
log "架构: $ARCH    包管理器: $PKG    版本: $VERSION"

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

[ "$ACTION" = "uninstall" ] && uninstall

# ---------------- 依赖 ----------------
install_deps () {
  log "安装系统依赖 ..."
  if [ "$PKG" = "apt" ]; then
    apt-get update
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ca-certificates curl xz-utils jq xauth xvfb procps tar \
      libasound2 fontconfig fonts-dejavu-core
  else
    dnf install -y ca-certificates curl xz jq xorg-x11-server-Xvfb xorg-x11-xauth procps-ng tar \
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

# ---------------- 部署 ----------------
deploy_payload () {
  local payload="$QQ_ROOT/resources/app/app_launcher/hulibot"
  log "部署 hulibot 到 $payload ..."
  rm -rf "$payload"
  mkdir -p "$payload"
  cp -a "$DIST_DIR/." "$payload/"
  cp -a "$SRC_DIR/docker/loader.cjs" "$payload/loader.cjs"

  rm -f "$payload/launcher.bat" "$payload/launcher-elevate.ps1" \
        "$payload/launcher-user.bat" "$payload/launcher-win10-user.bat" \
        "$payload/launcher-win10.bat" "$payload/loadHulibot.js" \
        "$payload/qqnt.json" "$payload/quickLoginExample.bat" \
        "$payload/KillQQ.bat" "$payload/HulibotWinBootMain.exe" \
        "$payload/HulibotWinBootHook.dll"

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
  tmp="$(mktemp)"
  jq '.main = "./app_launcher/hulibot/loader.cjs"' "$pkg" > "$tmp"
  mv "$tmp" "$pkg"
  log "已把 QQ 启动入口指向 hulibot"
}

install_builtin_plugin () {
  local src="$SRC_DIR/packages/hulibot-plugin-builtin"
  local dst="$INSTALL_DIR/plugins/hulibot-plugin-builtin"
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

# 固定 WebUI token，避免首次启动时随机生成导致每次重装后登录地址变化。
# 已存在的自定义 token 不覆盖；HULIBOT_WEBUI_SECRET_KEY 优先。
ensure_webui_token () {
  local cfg="$INSTALL_DIR/config/webui.json"
  local token="${HULIBOT_WEBUI_SECRET_KEY:-hulibot123}"
  mkdir -p "$INSTALL_DIR/config"
  if [ ! -f "$cfg" ]; then
    printf '{\n  "token": "%s"\n}\n' "$token" > "$cfg"
    log "已初始化 WebUI Token 为固定值"
    return 0
  fi
  local cur
  cur="$(jq -r '.token // empty' "$cfg" 2>/dev/null || true)"
  if [ -n "${HULIBOT_WEBUI_SECRET_KEY:-}" ] || [ -z "$cur" ] || [ "$cur" = "hulibot" ]; then
    if jq --arg t "$token" '.token = $t' "$cfg" > "$cfg.tmp" 2>/dev/null; then
      mv "$cfg.tmp" "$cfg"
      log "已设置 WebUI Token 为固定值"
    fi
  fi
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

# ---------------- 主流程 ----------------
[ -f "$SRC_DIR/package.json" ] || die "请在源码目录中运行本脚本（找不到 package.json）。"

# --doctor：直接转发给 CLI 做环境自检
if [ "$ACTION" = "doctor" ]; then
  if [ -f "$CLI_SRC" ]; then
    exec bash "$CLI_SRC" doctor
  fi
  die "找不到 CLI 脚本: $CLI_SRC"
fi

install_deps

if [ "$ACTION" = "update" ]; then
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
