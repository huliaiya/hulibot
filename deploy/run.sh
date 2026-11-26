#!/bin/bash
# 面板常驻：脱离守护进程组，被杀后自恢复
while true; do
  node /opt/panel/panel.mjs >> /opt/panel/panel.log 2>&1
  echo "[panel] exited, restart in 3s" >> /opt/panel/panel.log
  sleep 3
done
