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

# 应用(APK)升级后同步升级 AstrBot。
# rootfs 采用覆盖解压，而 AstrBot 安装在 /root/.local，不在镜像内，
# 因此必须按应用版本号触发一次单独升级，否则它会一直停留在旧版本。
upgrade_astrbot () {
  [ -x "$HOME/.local/bin/astrbot" ] || return 0
  [ -r /.version ] || return 0
  cur="$(tr -d '[:space:]' < /.version 2>/dev/null || true)"
  [ -n "$cur" ] || return 0
  last="$(tr -d '[:space:]' < "$HULIBOT_WORKDIR/.astrbot-env-version" 2>/dev/null || true)"
  [ "$cur" = "$last" ] && return 0

  failed="$HULIBOT_WORKDIR/.astrbot-upgrade-failed"
  if [ -f "$failed" ]; then
    last_fail="$(stat -c %Y "$failed" 2>/dev/null || echo 0)"
    now="$(date +%s)"
    if [ $((now - last_fail)) -lt 21600 ]; then
      echo "[hulibot] AstrBot 上次升级失败，6 小时内不重试" >&2
      return 0
    fi
  fi

  echo "[hulibot] 应用已更新到 $cur，正在升级 AstrBot…" >&2
  export PATH="$HOME/.local/bin:$PATH"
  if command -v uv >/dev/null 2>&1 && timeout 300 uv tool upgrade astrbot; then
    printf '%s\n' "$cur" > "$HULIBOT_WORKDIR/.astrbot-env-version" 2>/dev/null || true
    rm -f "$failed" 2>/dev/null || true
    echo "[hulibot] AstrBot 升级完成" >&2
  else
    touch "$failed" 2>/dev/null || true
    echo "[hulibot] AstrBot 升级失败，继续使用现有版本" >&2
  fi
}
upgrade_astrbot || true

# 云崽（TRSS-Yunzai）依赖本机 Redis/Valkey；镜像已预装 redis-server，这里拉起并仅监听回环。
# QQ 模式与面板模式都需要，因此定义提前到 QQ 分支判断之前。
start_redis () {
  command -v redis-server >/dev/null 2>&1 || return 0
  if command -v redis-cli >/dev/null 2>&1 \
    && redis-cli -h 127.0.0.1 -p 6379 ping 2>/dev/null | grep -q PONG; then
    return 0
  fi
  mkdir -p "$HULIBOT_WORKDIR/redis"
  redis-server --daemonize yes --bind 127.0.0.1 --port 6379 \
    --dir "$HULIBOT_WORKDIR/redis" --logfile "$HULIBOT_WORKDIR/logs/redis.log"
  echo "[hulibot] 已启动本机 Redis（127.0.0.1:6379）" >&2
}

# 管理面板默认随 QQ 协议端同进程启动（登录态为进程内单例，跨进程会失效）。
# hulibot.json 的 qqEnabled 控制协议端开关，qqInstalled 控制是否已安装；
# 两者都为 true 且 QQ 可执行时才启动 LinuxQQ；关闭或未安装时由独立 Node 面板兜底。
# 读取逻辑与面板 HulibotConfig API 一致：
# 优先 hulibot.json，缺失时回退到第一份 hulibot_<uin>.json（多实例软链）。
QQ_CONFIG=""
qq_config_path () {
  if [ -n "$QQ_CONFIG" ]; then
    echo "$QQ_CONFIG"
    return
  fi
  cfg="$HULIBOT_WORKDIR/config/hulibot.json"
  if [ ! -f "$cfg" ]; then
    alt="$(ls "$HULIBOT_WORKDIR"/config/hulibot_*.json 2>/dev/null | sort | head -n 1)"
    if [ -n "$alt" ]; then
      cfg="$alt"
    fi
  fi
  QQ_CONFIG="$cfg"
  echo "$cfg"
}

# jq 的 // 会把 false 当空值，故直接 jq -r 取值再比对字符串。
# 配置缺失时输出空字符串（不要 return 1）：脚本顶层 set -e，命令替换里的非零
# 返回会让裸赋值直接终止脚本（首次进入还没有 hulibot.json 时会 code=1 退出）。
qq_config_flag () {
  key="$1"
  cfg="$(qq_config_path)"
  [ -f "$cfg" ] || { echo ""; return 0; }
  jq -r ".$key" "$cfg" 2>/dev/null || true
}

qq_should_start () {
  # 两者都显式为 true 才启动 QQ；任一缺省/为 false 都不启动。
  # 首次进入未安装、未配置时只启动运行环境与面板，不安装/启动 QQ 协议端。
  installed="$(qq_config_flag qqInstalled)"
  if [ "$installed" != "true" ]; then
    return 1
  fi
  enabled="$(qq_config_flag qqEnabled)"
  if [ "$enabled" != "true" ]; then
    return 1
  fi
  return 0
}

start_redis || true

# 协议端开启且已安装时，管理面板由 QQ 进程内的 Shell 启动（登录回调与面板同进程，
# 否则二维码/快速登录/登录态跨不了进程）。协议端关闭或未安装时才启动独立 Node 面板。
PANEL_PID=""
QQ_PID=""

QQ_VERSION="3.2.34-53644"
QQ_FAILED_MARKER="$HULIBOT_WORKDIR/.qq-provision-failed"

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

if qq_should_start; then
  # 版本不匹配时重新部署（仅支持带原生发包偏移表的版本）。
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
  if [ "$QQ_NEED_PROVISION" = 1 ]; then
    if [ -f "$QQ_FAILED_MARKER" ]; then
      last_fail="$(stat -c %Y "$QQ_FAILED_MARKER" 2>/dev/null || echo 0)"
      now="$(date +%s)"
      if [ $((now - last_fail)) -lt 21600 ]; then
        echo "[hulibot] QQ 上次部署失败，6 小时内不自动重试；请在设置中手动安装" >&2
        QQ_NEED_PROVISION=0
      fi
    fi
    if [ "$QQ_NEED_PROVISION" = 1 ]; then
      if [ ! -x /usr/local/bin/provision-qq ]; then
        echo "[hulibot] 未找到 provision-qq，请在设置中安装 LinuxQQ 协议端" >&2
      elif /usr/local/bin/provision-qq; then
        rm -f "$QQ_FAILED_MARKER" 2>/dev/null || true
      else
        touch "$QQ_FAILED_MARKER" 2>/dev/null || true
        echo "[hulibot] QQ 部署失败，6 小时内不自动重试；请在设置中重新安装" >&2
      fi
    fi
  fi
  if [ -x /opt/QQ/qq ]; then
    inject_shell
    echo "[hulibot] 启动 LinuxQQ 协议端（管理面板在 QQ 进程内启动）..."
    xvfb-run -a --server-args="-screen 0 1280x800x24" \
      /opt/QQ/qq --no-sandbox --disable-gpu --disable-dev-shm-usage &
    QQ_PID=$!
  else
    echo "[hulibot] LinuxQQ 协议端未安装，启动独立管理面板；请在设置中点击安装" >&2
    HULIBOT_PANEL_ONLY=1 HULIBOT_DISABLE_MULTI_PROCESS=1 \
      node /opt/hulibot/shell/hulibot.mjs &
    PANEL_PID=$!
  fi
else
  installed="$(qq_config_flag qqInstalled || true)"
  if [ "$installed" != "true" ]; then
    echo "[hulibot] LinuxQQ 协议端未安装，只启动运行环境与面板；请在设置中点击安装" >&2
  else
    echo "[hulibot] LinuxQQ 协议端已关闭（qqEnabled=false），管理面板正常运行" >&2
  fi
  HULIBOT_PANEL_ONLY=1 HULIBOT_DISABLE_MULTI_PROCESS=1 \
    node /opt/hulibot/shell/hulibot.mjs &
  PANEL_PID=$!
fi

# 保持脚本存活：面板（以及可选的 QQ）在后台运行时 wait 会持续等待。
# QQ 进程内跑面板时 PANEL_PID 为空，改等 QQ_PID；用循环兜底避免信号中断退出。
while :; do
  if [ -n "$PANEL_PID" ]; then
    wait "$PANEL_PID" 2>/dev/null || true
  elif [ -n "$QQ_PID" ]; then
    wait "$QQ_PID" 2>/dev/null || true
  fi
  sleep 1
done
