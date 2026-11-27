#!/bin/bash
# 允许实例名使用大写字母：改 hulibot 主包与前端校验
# 注意：hulibot 升级后需要重新执行本脚本
set -e
BASE=/opt/QQ/resources/app/app_launcher/hulibot
MAIN=$BASE/hulibot.mjs

if [ ! -f "$MAIN" ]; then
  echo "找不到 $MAIN"
  exit 1
fi

[ -f "$MAIN.bak" ] || cp "$MAIN" "$MAIN.bak"

python3 - <<'PY'
import glob

p = '/opt/QQ/resources/app/app_launcher/hulibot/hulibot.mjs'
s = open(p, encoding='utf-8').read()
s = s.replace('/^[a-z0-9][a-z0-9-]*$/', '/^[A-Za-z0-9][A-Za-z0-9-]*$/')
s = s.replace('/^hulibot(-[a-z0-9][a-z0-9-]*)?$/', '/^hulibot(-[A-Za-z0-9][A-Za-z0-9-]*)?$/')
open(p, 'w', encoding='utf-8').write(s)

n = 0
for f in glob.glob('/opt/QQ/resources/app/app_launcher/hulibot/static/assets/instances-*.js'):
    t = open(f, encoding='utf-8').read()
    b = t
    t = t.replace('/^[a-z0-9][a-z0-9-]*$/', '/^[A-Za-z0-9][A-Za-z0-9-]*$/')
    t = t.replace('/^hulibot(-[a-z0-9][a-z0-9-]*)?$/', '/^hulibot(-[A-Za-z0-9][A-Za-z0-9-]*)?$/')
    if t != b:
        open(f, 'w', encoding='utf-8').write(t)
        n += 1
print('frontend patched:', n)
PY

echo "完成，重启 QQ 生效"
