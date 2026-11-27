#!/bin/bash
# 脱离当前会话启动面板守护循环
if pgrep -f "^bash /opt/panel/run.sh" >/dev/null 2>&1; then
  exit 0
fi
setsid bash /opt/panel/run.sh >> /opt/panel/run.out 2>&1 &
disown
