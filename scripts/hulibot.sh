#!/usr/bin/env bash
#
# hulibot 管理命令行
#
# 用法: hulibot <命令> [参数]
#
#   服务控制
#     start                 启动服务
#     stop                  停止服务
#     restart               重启服务
#     status                查看运行状态
#     logs [-f]             查看日志（-f 持续跟随）
#
#   访问信息
#     token                 打印 WebUI 登录密钥
#     webui                 打印 WebUI 访问地址（含 token）
#     qrcode                打印当前登录二维码地址与图片路径
#
#   账号管理
#     account list          列出历史登录账号
#     account info          查看当前登录账号
#     account set <uin>     设置自动登录账号
#     account login <uin>   用历史账号快速登录
#
#   其他
#     version               查看 hulibot 与 QQ 版本
#     doctor                环境自检
#
# 环境变量:
#   HULIBOT_DIR  数据目录，默认 /opt/hulibot
#   QQ_ROOT      LinuxQQ 安装目录，默认 /opt/QQ
#
set -uo pipefail

DEFAULT_INSTALL_DIR=/opt/hulibot
DEFAULT_QQ_ROOT=/opt/QQ
SERVICE_NAME=hulibot

# 安装脚本会把实际路径写入 /etc/default/hulibot，仅在没有显式环境变量时读取
if [ -z "${HULIBOT_DIR:-}" ] && [ -f /etc/default/hulibot ]; then
  # shellcheck disable=SC1091
  . /etc/default/hulibot
fi

INSTALL_DIR="${HULIBOT_DIR:-$DEFAULT_INSTALL_DIR}"
QQ_ROOT="${QQ_ROOT:-$DEFAULT_QQ_ROOT}"
PAYLOAD_DIR="$QQ_ROOT/resources/app/app_launcher/hulibot"
WEBUI_CONFIG="$INSTALL_DIR/config/webui.json"
PID_FILE="$INSTALL_DIR/hulibot.pid"
OUT_LOG="$INSTALL_DIR/logs/hulibot.out"
QRCODE_FILE="$INSTALL_DIR/cache/qrcode.png"

if [ -t 1 ]; then
  C_GREEN=$'\033[1;32m'; C_YELLOW=$'\033[1;33m'; C_RED=$'\033[1;31m'; C_OFF=$'\033[0m'
else
  C_GREEN=""; C_YELLOW=""; C_RED=""; C_OFF=""
fi

log ()  { printf '%s[hulibot]%s %s\n' "$C_GREEN" "$C_OFF" "$*"; }
warn () { printf '%s[hulibot]%s %s\n' "$C_YELLOW" "$C_OFF" "$*" >&2; }
die ()  { printf '%s[hulibot]%s %s\n' "$C_RED" "$C_OFF" "$*" >&2; exit 1; }

has_systemd () { [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1; }

require_tools () {
  local missing=()
  command -v curl >/dev/null 2>&1 || missing+=(curl)
  command -v jq >/dev/null 2>&1 || missing+=(jq)
  [ ${#missing[@]} -eq 0 ] || die "缺少依赖: ${missing[*]}（重新运行 install.sh 可补齐）"
}

webui_port () {
  local p=""
  [ -f "$WEBUI_CONFIG" ] && p="$(jq -r '.port // empty' "$WEBUI_CONFIG" 2>/dev/null)"
  echo "${p:-1314}"
}

webui_token () {
  [ -f "$WEBUI_CONFIG" ] || return 1
  jq -r '.token // empty' "$WEBUI_CONFIG" 2>/dev/null
}

# 用 WebUI 密钥换取访问凭证（HMAC 签名，1 小时内有效）
api_credential () {
  local port token hash resp
  port="$(webui_port)"
  token="$(webui_token)" || return 1
  [ -n "$token" ] || return 1
  hash="$(printf '%s' "${token}.hulibot" | sha256sum | cut -d' ' -f1)"
  resp="$(curl -sS -m 10 -X POST -H 'Content-Type: application/json' \
    -d "{\"hash\":\"$hash\"}" "http://127.0.0.1:$port/api/auth/login" 2>/dev/null)" || return 1
  printf '%s' "$resp" | jq -r '.data.Credential // empty' 2>/dev/null
}

# api <路径> [JSON 请求体]
api () {
  local path="$1" body="${2:-}" port cred
  port="$(webui_port)"
  [ -n "$body" ] || body='{}'
  cred="$(api_credential)" || return 1
  [ -n "$cred" ] || return 1
  curl -sS -m 20 -X POST \
    -H "Authorization: Bearer $cred" \
    -H 'Content-Type: application/json' \
    -d "$body" "http://127.0.0.1:$port/api$path" 2>/dev/null
}

api_ready () {
  local port code
  port="$(webui_port)"
  code="$(curl -s -m 3 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/webui" 2>/dev/null)"
  [ "$code" = "301" ] || [ "$code" = "200" ]
}

pid_of () {
  cat "$PID_FILE" 2>/dev/null
}

pid_alive () {
  local pid="${1:-}"
  [ -n "$pid" ] || return 1
  kill -0 "$pid" 2>/dev/null
}

# ---------------- 服务控制 ----------------
cmd_start () {
  if has_systemd; then
    systemctl start "$SERVICE_NAME" || die "启动失败，用 hulibot logs 查看日志"
    log "已启动（systemd）"
    return 0
  fi

  if pid_alive "$(pid_of)"; then
    log "已在运行（pid $(pid_of)）"
    return 0
  fi

  [ -x "$QQ_ROOT/qq" ] || die "找不到 LinuxQQ: $QQ_ROOT/qq（先运行 install.sh）"
  command -v xvfb-run >/dev/null 2>&1 || die "缺少 xvfb-run（先运行 install.sh 安装依赖）"

  mkdir -p "$INSTALL_DIR/logs"
  log "启动中 ..."
  (
    cd "$QQ_ROOT" || exit 1
    setsid env \
      HULIBOT_WORKDIR="$INSTALL_DIR" \
      HOME="${HOME:-/root}" \
      TZ="${TZ:-Asia/Shanghai}" \
      xvfb-run -a --server-args="-screen 0 1280x800x24" \
      "$QQ_ROOT/qq" --no-sandbox --disable-gpu --disable-dev-shm-usage \
      >>"$OUT_LOG" 2>&1 &
    echo $! >"$PID_FILE"
  )

  local waited=0
  while [ "$waited" -lt 30 ]; do
    if api_ready; then
      log "已启动（pid $(pid_of)），WebUI 就绪"
      return 0
    fi
    sleep 1
    waited=$((waited + 1))
  done
  warn "进程已拉起但 WebUI 尚未响应，稍后用 hulibot status 复查"
}

cmd_stop () {
  if has_systemd; then
    systemctl stop "$SERVICE_NAME" || die "停止失败"
    log "已停止（systemd）"
    return 0
  fi

  local pid waited=0
  pid="$(pid_of)"
  if ! pid_alive "$pid"; then
    rm -f "$PID_FILE"
    log "未在运行"
    return 0
  fi

  # 启动时用 setsid 建立了独立进程组，整组一起停，避免留下 QQ 子进程
  kill -TERM -"$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null
  while [ "$waited" -lt 20 ]; do
    pid_alive "$pid" || break
    sleep 1
    waited=$((waited + 1))
  done
  if pid_alive "$pid"; then
    warn "优雅退出超时，强制结束"
    kill -KILL -"$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null
  fi
  rm -f "$PID_FILE"
  log "已停止"
}

cmd_restart () {
  cmd_stop
  cmd_start
}

cmd_status () {
  if has_systemd; then
    systemctl --no-pager --lines=0 status "$SERVICE_NAME"
    return 0
  fi

  local pid
  pid="$(pid_of)"
  if pid_alive "$pid"; then
    log "运行中（pid $pid）"
  elif api_ready; then
    # 不是由本 CLI 启动的（如 systemd 迁移过来或手动运行），只能从端口判断
    log "运行中（非 CLI 启动，无 pid 记录）"
  else
    log "未运行"
    return 0
  fi

  if api_ready; then
    log "WebUI: 就绪  http://127.0.0.1:$(webui_port)/webui"
  else
    log "WebUI: 无响应"
  fi

  local ver
  ver="$(jq -r '.version // empty' "$PAYLOAD_DIR/package.json" 2>/dev/null)"
  [ -n "$ver" ] && log "版本: $ver"
}

cmd_logs () {
  local follow=0
  [ "${1:-}" = "-f" ] && follow=1

  if has_systemd; then
    if [ "$follow" -eq 1 ]; then
      journalctl -u "$SERVICE_NAME" -f --no-pager
    else
      journalctl -u "$SERVICE_NAME" -n 100 --no-pager
    fi
    return 0
  fi

  [ -f "$OUT_LOG" ] || die "没有日志文件：$OUT_LOG"
  if [ "$follow" -eq 1 ]; then
    tail -n 100 -f "$OUT_LOG"
  else
    tail -n 100 "$OUT_LOG"
  fi
}

# ---------------- 访问信息 ----------------
cmd_token () {
  local t
  t="$(webui_token)" || die "找不到配置文件：$WEBUI_CONFIG"
  [ -n "$t" ] || die "配置里没有 token"
  printf '%s\n' "$t"
}

cmd_webui () {
  local port t ip
  port="$(webui_port)"
  t="$(webui_token)" || true
  # 优先取 IPv4，IPv6 地址直接拼到 URL 里会缺方括号无法访问
  ip="$(hostname -I 2>/dev/null | tr ' ' '\n' | awk '/^[0-9]+\./ { print; exit }')"
  printf 'http://%s:%s/webui?token=%s\n' "${ip:-127.0.0.1}" "$port" "${t:-}"
}

cmd_qrcode () {
  local resp url
  resp="$(api /QQLogin/CheckLoginStatus)" || die "无法连接 WebUI，服务可能未运行"
  url="$(printf '%s' "$resp" | jq -r '.data.qrcodeurl // empty' 2>/dev/null)"
  if [ -n "$url" ]; then
    log "二维码地址:"
    printf '%s\n' "$url"
  else
    warn "当前没有可用的登录二维码（可能已登录或正在生成）"
  fi
  [ -f "$QRCODE_FILE" ] && log "二维码图片: $QRCODE_FILE"
}

# ---------------- 账号管理 ----------------
cmd_account () {
  local sub="${1:-list}"
  shift || true

  case "$sub" in
    list)
      local resp code count
      resp="$(api /QQLogin/GetQuickLoginListNew)" || die "无法连接 WebUI，服务可能未运行"
      code="$(printf '%s' "$resp" | jq -r '.code // -1' 2>/dev/null)"
      [ "$code" = "0" ] || die "接口返回错误: $(printf '%s' "$resp" | jq -r '.message // "unknown"' 2>/dev/null)"
      count="$(printf '%s' "$resp" | jq -r '.data | length' 2>/dev/null)"
      if [ "${count:-0}" = "0" ]; then
        log "暂无历史登录账号（先扫码登录一次）"
        return 0
      fi
      printf '%s' "$resp" | jq -r '.data[] | "\(.uin)\t\(.nickName // "-")\t\(if .isAutoLogin then "自动登录" elif .isQuickLogin then "可快速登录" else "需重新登录" end)"' \
        | while IFS=$'\t' read -r uin nick flag; do
            printf '  %-12s %s  [%s]\n' "$uin" "$nick" "$flag"
          done
      ;;
    info)
      local resp
      resp="$(api /QQLogin/GetQQLoginInfo)" || die "无法连接 WebUI，服务可能未运行"
      printf '%s' "$resp" | jq -r 'if .code == 0 then "  QQ: \(.data.uin // "-")\n  昵称: \(.data.nick // "-")" else "  读取失败: \(.message)" end' 2>/dev/null
      ;;
    set)
      local uin="${1:-}"
      [ -n "$uin" ] || die "用法: hulibot account set <QQ号>"
      local resp
      resp="$(api /QQLogin/SetQuickLoginQQ "{\"uin\":\"$uin\"}")" || die "无法连接 WebUI，服务可能未运行"
      printf '%s' "$resp" | jq -e '.code == 0' >/dev/null 2>&1 || die "设置失败: $(printf '%s' "$resp" | jq -r '.message // "unknown"' 2>/dev/null)"
      log "已把 $uin 设为自动登录账号（下次启动自动登录）"
      ;;
    login)
      local uin="${1:-}"
      [ -n "$uin" ] || die "用法: hulibot account login <QQ号>"
      local resp
      resp="$(api /QQLogin/SetQuickLogin "{\"uin\":\"$uin\"}")" || die "无法连接 WebUI，服务可能未运行"
      printf '%s' "$resp" | jq -e '.code == 0' >/dev/null 2>&1 || die "登录失败: $(printf '%s' "$resp" | jq -r '.message // "unknown"' 2>/dev/null)"
      log "已向 $uin 发起快速登录，稍后用 hulibot account info 确认"
      ;;
    *)
      die "未知子命令: $sub（可用 list / info / set / login）"
      ;;
  esac
}

# ---------------- 其他 ----------------
cmd_version () {
  local ver qqver
  ver="$(jq -r '.version // empty' "$PAYLOAD_DIR/package.json" 2>/dev/null)"
  qqver="$(jq -r '.version // empty' "$QQ_ROOT/resources/app/package.json" 2>/dev/null)"
  echo "hulibot: ${ver:-未部署}"
  echo "LinuxQQ: ${qqver:-未安装}"
}

cmd_doctor () {
  local ok=0

  echo "== 环境 =="
  echo "  数据目录: $INSTALL_DIR"
  echo "  LinuxQQ : $QQ_ROOT"
  echo "  systemd : $(has_systemd && echo 可用 || echo 不可用（使用进程模式）)"

  echo "== 检查项 =="
  if [ -x "$QQ_ROOT/qq" ]; then
    echo "  [ok] LinuxQQ 可执行文件"
  else
    echo "  [!!] 找不到 $QQ_ROOT/qq"; ok=1
  fi

  if [ -f "$PAYLOAD_DIR/hulibot.mjs" ]; then
    echo "  [ok] hulibot 主程序"
  else
    echo "  [!!] 缺少 $PAYLOAD_DIR/hulibot.mjs"; ok=1
  fi

  if [ -f "$QQ_ROOT/resources/app/package.json" ]; then
    local main
    main="$(jq -r '.main // empty' "$QQ_ROOT/resources/app/package.json" 2>/dev/null)"
    if [ "$main" = "./app_launcher/hulibot/loader.cjs" ]; then
      echo "  [ok] QQ 启动入口已指向 hulibot"
    else
      echo "  [!!] QQ 启动入口未接管（当前: ${main:-空}）"; ok=1
    fi
  fi

  if api_ready; then
    echo "  [ok] WebUI 响应正常（端口 $(webui_port)）"
  else
    echo "  [!!] WebUI 无响应"; ok=1
  fi

  if command -v xvfb-run >/dev/null 2>&1; then
    echo "  [ok] xvfb-run 可用"
  else
    echo "  [!!] 缺少 xvfb-run（无头环境必需）"; ok=1
  fi

  # 原生包处理依赖 QQ 版本与架构精确匹配的偏移表，缺失会导致红包等能力不可用
  local qqver arch key
  qqver="$(jq -r '.version // empty' "$QQ_ROOT/resources/app/package.json" 2>/dev/null)"
  case "$(uname -m)" in
    x86_64|amd64) arch=x64 ;;
    aarch64|arm64) arch=arm64 ;;
    *) arch="$(uname -m)" ;;
  esac
  if [ -n "$qqver" ] && [ -f "$PAYLOAD_DIR/hulibot.mjs" ]; then
    key="${qqver}-${arch}"
    if grep -q "\"${key}\"" "$PAYLOAD_DIR/hulibot.mjs" 2>/dev/null; then
      echo "  [ok] 原生包偏移数据包含 $key"
    else
      echo "  [!!] 原生包偏移数据缺少 $key（红包等依赖原生包的功能不可用，可降级 LinuxQQ 到受支持版本）"
      ok=1
    fi
  fi

  echo
  if [ "$ok" -eq 0 ]; then
    log "自检通过"
  else
    warn "自检发现问题，见上方 [!!] 项"
    return 1
  fi
}

usage () {
  sed -n '2,32p' "$0" | sed 's/^# \{0,1\}//'
}

# ---------------- 主入口 ----------------
cmd="${1:-}"
[ -n "$cmd" ] || { usage; exit 1; }
shift || true

case "$cmd" in
  start)          require_tools; cmd_start ;;
  stop)           cmd_stop ;;
  restart)        require_tools; cmd_restart ;;
  status)         cmd_status ;;
  logs)           cmd_logs "${1:-}" ;;
  token)          cmd_token ;;
  webui)          cmd_webui ;;
  qrcode)         require_tools; cmd_qrcode ;;
  account)        require_tools; cmd_account "$@" ;;
  version)        cmd_version ;;
  doctor)         cmd_doctor ;;
  -h|--help|help) usage ;;
  *)              die "未知命令: $cmd（用 hulibot --help 查看用法）" ;;
esac
