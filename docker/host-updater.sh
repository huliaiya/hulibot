#!/usr/bin/env bash
# hulibot 宿主机更新助手
# 由 systemd timer 定时触发，检查 /data/update-request 并执行 update.sh。
set -Eeuo pipefail

ROOT="${HULIBOT_ROOT:-}"
if [ -z "$ROOT" ]; then
  echo "[hulibot-updater] 未设置 HULIBOT_ROOT，无法确定部署目录" >&2
  exit 1
fi
ROOT="${ROOT%/}"
DATA_DIR="${HULIBOT_DATA_DIR:-$ROOT/data}"
REQUEST_FILE="$DATA_DIR/update-request"
STATUS_FILE="$DATA_DIR/update-status.json"
LOG_DIR="/var/log"
LOG_FILE="$LOG_DIR/hulibot-updater.log"
LOCK_FILE="/var/lock/hulibot-updater.lock"

[ -L "$DATA_DIR" ] && { echo "[hulibot-updater] data 目录不能是符号链接" >&2; exit 1; }

# 拒绝跟随 data 目录内由容器写入的符号链接，避免以 root 身份写入任意宿主文件
is_unsafe_entry () {
  [ -L "$1" ] && return 0
  [ -e "$1" ] && [ ! -f "$1" ] && return 0
  return 1
}
for f in "$REQUEST_FILE" "$STATUS_FILE"; do
  if is_unsafe_entry "$f"; then
    echo "[hulibot-updater] 拒绝处理非普通文件的 $f" >&2
    exit 1
  fi
done

[ -f "$REQUEST_FILE" ] || exit 0

mkdir -p "$DATA_DIR" "$LOG_DIR" /var/lock
exec 9>"$LOCK_FILE"
flock -n 9 || exit 0

# 只读取常规文件且有长度上限，避免容器放入设备/FIFO 造成阻塞
MODE="$(timeout 5 head -c 64 "$REQUEST_FILE" 2>/dev/null | head -n 1 | tr -d '[:space:]')"
case "$MODE" in
  pull|no-pull) ;;
  *) MODE="pull" ;;
esac
rm -f "$REQUEST_FILE"

write_status () {
  local state="$1"
  local message="$2"
  local tmp
  tmp="$(mktemp "$DATA_DIR/.update-status.XXXXXX")" || return 1
  printf '{"state":"%s","message":"%s","mode":"%s","updatedAt":"%s"}\n' \
    "$state" "$message" "$MODE" "$(date -Iseconds)" > "$tmp"
  mv -f "$tmp" "$STATUS_FILE"
}

# 限制日志大小，避免长期更新导致日志无限增长。
if [ -f "$LOG_FILE" ] && [ "$(stat -c%s "$LOG_FILE" 2>/dev/null || echo 0)" -gt 1048576 ]; then
  tail -n 200 "$LOG_FILE" > "${LOG_FILE}.tmp.$$" && mv -f "${LOG_FILE}.tmp.$$" "$LOG_FILE"
fi

write_status running "正在构建并重启容器，请稍候"
printf '[%s] 开始更新，模式: %s\n' "$(date '+%F %T')" "$MODE" >> "$LOG_FILE"

if [ "$MODE" = "no-pull" ]; then
  update_args=(--no-pull)
else
  update_args=()
fi

if ( cd "$ROOT" && ./update.sh "${update_args[@]}" ) >> "$LOG_FILE" 2>&1; then
  write_status success "更新完成，请刷新页面"
  printf '[%s] 更新完成\n' "$(date '+%F %T')" >> "$LOG_FILE"
else
  code=$?
  tail_text="$(tail -n 20 "$LOG_FILE" | tr '\n' ' ' | tr -d '"\\' | tr -cd '[:print:]' | cut -c1-500)"
  write_status failed "更新失败，退出码 ${code}：${tail_text}"
  printf '[%s] 更新失败，退出码 %s\n' "$(date '+%F %T')" "$code" >> "$LOG_FILE"
  exit "$code"
fi
