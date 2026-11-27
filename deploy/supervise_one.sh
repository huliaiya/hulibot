#!/bin/bash
# 单实例守护：Xvfb 不在就起，QQ 不在就拉起，日志超 200MB 截断
cd /opt/QQ || exit 1
# 单实例锁：防止重复启动守护
exec 9>/tmp/hulibot-supervise.lock
flock -n 9 || exit 0
pgrep -f 'Xvfb :99' >/dev/null 2>&1 || {
  rm -f /tmp/.X99-lock /tmp/.X11-unix/X99
  Xvfb :99 -screen 0 640x480x8 -nolisten tcp > /opt/QQ/xvfb.out 2>&1 &
}
# 起一个 session dbus，让客户端看到正常的桌面总线
if ! pgrep -f "dbus-daemon --session --address=unix:path=/tmp/dbus-session.sock" >/dev/null 2>&1; then
  dbus-daemon --session --address=unix:path=/tmp/dbus-session.sock --fork > /dev/null 2>&1
fi
export DBUS_SESSION_BUS_ADDRESS=unix:path=/tmp/dbus-session.sock
mkdir -p /opt/hulibot
# 插件配置目录指向面板外置目录，实例重建/删号不影响配置
mkdir -p /opt/panel/config/plugins/hulibot-plugin-builtin
mkdir -p /opt/hulibot/config/plugins
if [ ! -e /opt/hulibot/config/plugins/hulibot-plugin-builtin ]; then
  ln -s /opt/panel/config/plugins/hulibot-plugin-builtin /opt/hulibot/config/plugins/hulibot-plugin-builtin
fi
# 实例目录被重建时，从面板目录同步插件回来
if [ -d /opt/panel/plugins ]; then
  mkdir -p /opt/hulibot/plugins
  cp -rn /opt/panel/plugins/. /opt/hulibot/plugins/ 2>/dev/null
fi
sleep 2
while true; do
  # 独立控制面板（1314），不依赖实例进程
  if ! pgrep -f "^bash /opt/panel/run.sh" >/dev/null 2>&1 && ! pgrep -f "^node /opt/panel/panel.mjs" >/dev/null 2>&1; then
    setsid bash /opt/panel/run.sh >> /opt/panel/run.out 2>&1 9>&- &
    sleep 2
  fi
  if ! pgrep -f "\./qq --no-sandbox" >/dev/null 2>&1; then
    echo "[supervise $(date '+%F %T')] start qq" >> /opt/hulibot/qq.out
    # 每次启动随机一个空闲端口，面板靠 webui-runtime.json 自动发现
    python3 - <<'PY'
import json, os, random, socket
p = '/opt/hulibot/config/webui.json'
os.makedirs(os.path.dirname(p), exist_ok=True)
try:
    d = json.load(open(p))
except Exception:
    d = {}
if not d.get('token'):
    d['token'] = 'hulibot123'
if not d.get('host'):
    d['host'] = '::'
for _ in range(40):
    port = random.randint(20000, 29999)
    s = socket.socket()
    try:
        s.bind(('0.0.0.0', port))
        s.close()
        d['port'] = port
        json.dump(d, open(p, 'w'), indent=4, ensure_ascii=False)
        break
    except OSError:
        s.close()
PY
    rm -f /opt/hulibot/config/webui-runtime.json
    DISPLAY=:99 HOME=/root HULIBOT_WORKDIR=/opt/hulibot TZ=Asia/Shanghai \
      DBUS_SESSION_BUS_ADDRESS=unix:path=/tmp/dbus-session.sock \
      setsid ./qq --no-sandbox --disable-gpu --disable-dev-shm-usage \
      >> /opt/hulibot/qq.out 2>&1 < /dev/null 9>&- &
    sleep 5
  fi
  s=$(stat -c %s /opt/hulibot/qq.out 2>/dev/null || echo 0)
  [ "${s:-0}" -gt 209715200 ] && truncate -s 0 /opt/hulibot/qq.out
  sleep 10
done
