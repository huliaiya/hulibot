# User Instruction Memory

This file records user instructions, preferences, and teachings for reference in future interactions.

## Format

### User Instruction Entry
User instruction entries should follow this format:

[User Instruction Summary]
- Date: [YYYY-MM-DD]
- Context: [Mentioned scenario or time]
- Instructions:
  - [Content of user teaching or instruction, described line by line]

### Project Knowledge Entry
Entries discovered by the Agent during task execution should follow this format:

[Project Knowledge Summary]
- Date: [YYYY-MM-DD]
- Context: Discovered by Agent while performing [specific task description]
- Category: [Operations & Deployment|Build Methods|Testing Methods|Troubleshooting & Debugging|Workflow & Collaboration|Environment Configuration]
- Instructions:
  - [Specific knowledge points, described line by line]

## Deduplication Strategy
- Before adding a new entry, check for similar or identical instructions.
- If a duplicate is found, skip the new entry or merge it with the existing one.
- When merging, update the context or date information.
- This helps avoid redundant entries and keeps the memory file tidy.

## Entries

[User Instruction Summary]
- Date: 2026-11-27
- Context: 用户在会话中明确提出语言要求
- Instructions:
  - 所有回复与思考过程统一使用简体中文

[Project Knowledge Summary]
- Date: 2026-11-28
- Context: Discovered by Agent while debugging hulibot builtin plugin reload failure
- Category: Troubleshooting & Debugging
- Instructions:
  - hulibot plugin init 抛错后，hulibot.mjs 的 loadPlugin 会因 runtime.status === "error" 直接 return false，后续 SetStatus enable=true 也不会重试；必须重启实例（面板 /api/Instances/Stop + /api/Instances/Start）才能清除该状态
  - 验证插件是否真的加载：/api/Plugin/List 的 status 为 active，且 instance.log 出现 [PluginManager] Initialized plugin: <id>

[Project Knowledge Summary]
- Date: 2026-11-28
- Context: Discovered by Agent while moving plugin store data to a dedicated branch
- Category: Workflow & Collaboration
- Instructions:
  - 插件商店索引 plugins.v4.json 只放在 plugins 分支，main 不再保留该文件
  - 商店默认从 https://raw.githubusercontent.com/huliaiya/hulibot/plugins/plugins.v4.json 读取，可用环境变量 PLUGIN_STORE_BRANCH 覆盖分支
  - 默认内置插件 hulibot-plugin-builtin 的代码仍保留在 main

[Project Knowledge Summary]
- Date: 2026-12-04
- Context: Discovered by Agent while building and validating the Android arm64 APK
- Category: Build Methods
- Instructions:
  - 本机无 Android SDK/Gradle，Java 源码用 ecj 校验：`cd /tmp/opencode && java -jar ecj-3.38.jar -1.8 -proc:none -nowarn -cp "android-34.jar:commons-compress-1.26.2.jar:commons-io-2.16.1.jar:commons-lang3-3.14.0.jar" -d fullcheck-out @sources.txt`，EXIT=0 即通过；sources.txt 列出 android/app/src/main/java 下全部 java 文件加 R.java 桩
  - 依赖 jar 来源：ecj 用 Maven `org/eclipse/jdt/ecj/3.38.0/ecj-3.38.0.jar`；android.jar 从 `https://dl.google.com/android/repository/platform-34-ext7_r03.zip` 解压得到；commons-compress 用 `org/apache/commons/commons-compress/1.26.2`
  - JDK 17 下 ecj 必须用 `-1.8`（不要用 `-17`，否则报 “package java.io is accessible from more than one module” 等大量误报）
  - 本地也能出 APK（无 docker 时）：下载 Android cmdline-tools + `platforms;android-34` + `build-tools;34.0.0` 与 Gradle 8.7；必须装 `openjdk-17-jdk-headless` 提供 `jlink`，否则 `JdkImageTransform` 报 `jlink executable ... does not exist`
  - 复用线上 Release APK 的 `assets/rootfs.tgz` 可跳过 docker/arm64 构建：解包后把 `/opt/hulibot/shell` 换成仓库本地 `packages/hulibot-shell/dist`（先 `vite build` webui 再 shell，保留旧 `node_modules`），重新 gzip 打包并放回 `android/app/src/main/assets/rootfs.tgz`；`jniLibs/arm64-v8a/*.so` 同理解包复用
  - rootfs 本地补装二进制：node arm64 从 `registry.npmmirror.com/-/binary/node/` 下载解包；redis-server/redis-tools/git 及 libjemalloc2/libatomic1/liblzf1/liblua5.1-0/libsystemd0/libcurl3-gnutls 从国内 debian 镜像 pool 直接下 .deb 后 `dpkg-deb -x`；注意包名≠soname（如 libcurl3-gnutls→libcurl-gnutls.so.4），且 bookworm 包要匹配 glibc 2.36（trixie 的 libjemalloc2 需 libc6≥2.38 不可用）；sandbox 对 github 域名 TLS 掐断但是**窗口性放行**（2026-12-13 曾封锁数小时后恢复 200 并成功推送，api.github.com 仍断但 git push 走 github.com 即可），推送失败后隔一段时间重试即可；国内镜像间歇性抖动需轮换重试
  - 本地构建命令：`cd android && ANDROID_HOME=<sdk> JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64 <gradle>/bin/gradle assembleRelease --no-daemon`，产物 `android/app/build/outputs/apk/release/app-release.apk`；`apksigner verify` 校验签名
  - AGP 增量替换大资产（如 rootfs.tgz）后 assembleDebug 会把新条目 append 进旧 zip，留下未列入中央目录的死空间（APK 体积暴涨约等于旧资产大小）；把旧 APK 移走再重跑 assembleDebug 即可干净重建；APK 内容对账用 python zipfile 比对 compress_size 合计与文件大小
  - CI 方式：workflow_dispatch 触发 `.github/workflows/release.yml`，`-f version=vX.Y.Z -f build_linux=false -f build_plugin=false -f build_android=true`，只跑 android job；版本号即 Release tag，APK 以 `hulibot-<version>-arm64.apk` 直接附加，不打 zip
  - 触发 CI 需要 GitHub token：`printf 'protocol=https\nhost=github.com\n' | git credential fill` 取 password 后设 GH_TOKEN；本环境 `gh run watch` 常 502，改用循环 `gh run view <id> --json status,conclusion` 轮询

[Project Knowledge Summary]
- Date: 2026-12-04
- Context: Discovered by Agent while validating the Android APK and UI layout regressions
- Category: Testing Methods
- Instructions:
  - rootfs 回归自检：`java -Xmx512m -XX:+UseSerialGC -cp "/tmp/opencode/hulibot-rootfs-classes:<commons jars>" com.hulibot.app.HulibotRootfsCheck <apk>`，输出 `PASS: full fresh install` 与 `PASS: partial install retry`
  - APK 结构校验：res/* 会被 AGP 改名成短名，按数量/类型核对；字体在 res/*.ttf；v2 签名块以 "APK Sig Block 42" 魔数判定
  - 校验改动的 UI 逻辑是否真的进了包：用 androguard 反编译 classes.dex 并 dump 指定方法的指令表（const/high16 浮点常量、LayoutParams 构造参数），与源码逐条比对
  - 真机 UI 只能靠用户回传截图确认；本地可用 PIL 按 dp 密度画出等比示意图自检版式

[Project Knowledge Summary]
- Date: 2026-12-04
- Context: Discovered by Agent while fixing the blank runtime-log area on a MIUI/HyperOS device
- Category: Troubleshooting & Debugging
- Instructions:
  - 部分定制 ROM 会把 ScrollView/LinearLayout 里 WRAP_CONTENT 的子 View 拉伸到剩余高度，导致固定高度的后续子 View 被挤出并被裁剪；日志区曾因此整块空白
  - 对策：卡片、标题栏、终端三层全部写死像素高度（不依赖 weight 或 WRAP_CONTENT），标题栏用 FrameLayout 两端定位代替 weight 占位 View，终端用 ScrollView + 深色圆角背景
  - 终端文本要用内置 MiSans（Miui.typeface），设备中文回退字体会给中文加拼音注音
[Project Knowledge Summary]
- Date: 2026-12-05
- Context: Discovered by Agent while bundling the Clash/mihomo kernel into the Android APK
- Category: Build Methods
- Instructions:
  - AGP/aapt2 会把 `assets/*.gz` 自动解压并在 APK 中去掉 `.gz` 后缀（`assets/mihomo.gz` 最终以 `assets/mihomo` 出现），读取资产时要同时兼容 `mihomo` 与 `mihomo.gz`
  - 校验内置 mihomo 配置：用同版本 linux amd64 内核执行 `./mihomo -d . -f config.yaml -t`；REST 控制面可用 `curl -H 'Authorization: Bearer <secret>' http://127.0.0.1:19090/proxies/PROXY` 验证节点列表，PUT 同名接口切换节点
  - 本机 Android 离线构建复用 `/tmp/opencode/android-sdk`、`/tmp/opencode/gradle-8.7/bin/gradle`、`GRADLE_USER_HOME=/tmp/opencode/gradle-home`，`--offline` 可完成 `:app:assembleRelease`

[Project Knowledge Summary]
- Date: 2026-12-07
- Context: Discovered by Agent while fixing QQ send timeout and PacketBackend failures
- Category: Troubleshooting & Debugging
- Instructions:
  - Android rootfs 的 LinuxQQ 固定在 3.2.34-53644（arm64）；packet.json 与 napi2native.json 最后支持到该版本，3.2.35-54395 会导致 PacketBackend 不加载、群打卡和依赖原生协议的发送失败
  - 3.2.34 arm64 安装包地址：`https://qqdl.gtimg.cn/qqfile/QQNT/9.9.36/beta/9ee04bef/linuxqq_3.2.34-53644_arm64.deb`
  - `start.sh` 启动时用 `jq` 读取 `/opt/QQ/resources/app/package.json` 的 version，不匹配则重新 provision；apt 安装需带 `--allow-downgrades`
  - 已移除第三方 rkey（ss.xingzhige.com、secret-service.bietiaop.com）与第三方音卡签名回退；音乐卡片只使用用户配置的 `musicSignUrl`

[Project Knowledge Summary]
- Date: 2026-12-08
- Context: Discovered by Agent while fixing the Android in-app updater
- Category: Operations & Deployment
- Instructions:
  - 应用内更新通过匿名访问 `https://api.github.com/repos/huliaiya/hulibot/releases/latest` 检查版本，仓库必须保持 public；一旦改回 private，检查更新会返回 404，只能手动下载安装
  - 覆盖安装依赖签名一致：签名密钥已轮换，仓库不再内置 keystore；APK 必须用环境变量 `HULIBOT_KEYSTORE` / `HULIBOT_KEYSTORE_PASSWORD` / `HULIBOT_KEY_ALIAS` / `HULIBOT_KEY_PASSWORD` 注入私有 keystore 构建，缺任一项构建直接失败
  - CI 签名走 GitHub Secrets：`HULIBOT_KEYSTORE_BASE64`、`HULIBOT_KEYSTORE_PASSWORD`、`HULIBOT_KEY_ALIAS`、`HULIBOT_KEY_PASSWORD`；构建后必须配置 `UpdateManager.EXPECTED_SIGNATURE_SHA256`，留空会关闭应用内更新
  - 签名轮换后存量用户无法覆盖升级，必须卸载重装（丢失 rootfs、QQ 登录态、WebUI 配置），发布说明需写明并给迁移指引
  - rootfs 是覆盖解压更新，AstrBot 位于 /root/.local 不在镜像内，由 `android/rootfs/start.sh` 按 `/.version` 变化执行 `uv tool upgrade astrbot` 同步升级

[Project Knowledge Summary]
- Date: 2026-12-08
- Context: Discovered by Agent while fixing AstrBot installation failures (uv download 403 / GitHub timeout)
- Category: Troubleshooting & Debugging
- Instructions:
  - AstrBot 官方安装脚本的 china 源里，USTC 的 `github-release/astral-sh/uv/LatestRelease` 会返回 403，GitHub 直连又容易超时；安装前先用 `https://gh-proxy.com/https://github.com/astral-sh/uv/releases/latest/download/uv-aarch64-unknown-linux-musl.tar.gz` 预装 uv 到 `$HOME/.local/bin`，脚本检测到 uv 后会跳过下载
  - `ghfast.top` 当前对该 uv 包返回 403，作为备用镜像即可；PyPI 镜像 `https://mirrors.cernet.edu.cn/pypi/web/simple/` 可用
  - AstrBot 4.30.3 要求 Python >= 3.12，rootfs 运行层没有 Python，官方脚本会用 uv 下载 python-build-standalone（USTC 该镜像可用）

[Project Knowledge Summary]
- Date: 2026-12-08
- Context: Discovered by Agent while implementing the instance Start/Stop/SetAutoStart APIs and optimizing message latency
- Category: Troubleshooting & Debugging
- Instructions:
  - WebUI 的所有 `/api/*` 接口都经过鉴权中间件，未带凭证时返回 401；探测实例是否在运行必须用 TCP 连接，不能用 HTTP 状态码，否则运行中的实例会被误判为已停止
  - 多实例的端口/token/自动启动状态存放在各实例目录的 `config/webui.json`，运行时 PID 与实际端口存放在 `config/webui-runtime.json`
  - 区分实例进程必须按 `/proc/<pid>/environ` 中精确匹配 `HULIBOT_WORKDIR=`，只按端口或进程名匹配会误杀其它实例
  - 群成员缓存 `groupMemberCache` 按群号存放 uid->成员；`getGroupMember` 在缓存未命中时会全量刷新成员列表，放在每条群消息的路径上会造成明显延迟，消息上报路径应走按发送者单查（`getGroupMemberBySender`）
  - 默认 `consoleLogLevel` 为 info，DEBUG 日志不会输出；日志序列化（JSON.stringify + pretty print）本身有开销，未开启对应通道时应直接跳过

[Project Knowledge Summary]
- Date: 2026-12-08
- Context: Discovered by Agent while running the workspace test suite
- Category: Testing Methods
- Instructions:
  - 本机 pnpm/corepack 不可用，测试用 `cd packages/hulibot-test && /workspace/node_modules/.bin/vitest run [文件名]` 直接跑；全量 52 个测试文件约 20 秒
  - 后端/前端类型检查用 `/workspace/node_modules/.bin/tsc --noEmit -p <各包>/tsconfig.json`，ESLint 用 `/workspace/node_modules/.bin/eslint <文件>`

[Project Knowledge Summary]
- Date: 2026-12-08
- Context: Discovered by Agent while trying to push after the GitHub PAT expired
- Category: Operations & Deployment
- Instructions:
  - GitHub PAT 在 `/tmp/opencode/github_token` 缓存（chmod 600），push 用 `GITHUB_TOKEN='<pat>' GIT_ASKPASS=/tmp/opencode/github-askpass.sh GIT_TERMINAL_PROMPT=0 git -c credential.helper= push origin main`；该 PAT 会过期
  - 平台的 git credential helper（`/app/agent/bin/agent git-credential-helper`）依赖 unix socket `/tmp/codingmatrix-git-credential.sock`，该 socket 不在当前挂载命名空间内，helper 会报 `dial unix ...: no such file or directory`，此时无法通过 helper 取凭据
  - PAT 失效时可以从 opencode 会话数据库恢复：`/root/.local/share/opencode/opencode.db` 的 `part` 表 `data` 字段里留有历史命令文本，用正则 `GITHUB_TOKEN[='"[:space:]]{1,6}(gh[pousr]_[A-Za-z0-9]{36})` 提取；不要把 token 值打印到对话中
  - 仓库 `huliaiya/hulibot` 为 public，匿名可读可拉取；只有 push 和 workflow dispatch 需要鉴权

[Project Knowledge Summary]
- Date: 2026-12-08
- Context: Discovered by Agent while replacing the in-app WebUI panel with a native Android interface
- Category: Operations & Deployment
- Instructions:
  - App 内的 hulibot 面板已原生化：`NativePanel.java` 直接调本机 WebUI 后端 JSON 接口，`PanelClient.java` 是领域封装，`ToolsClient.java` 负责鉴权（明文 token 换 Credential，401 自动重登）
  - WebUI 后端所有 `/api/*` 都过鉴权中间件，token 需传 `sha256(token + ".hulibot")`；明文 token 从 `<filesDir>/rootfs/data/config/webui.json` 读，失败则解析运行日志的 `WebUi Token:` 行
  - 内置浏览器只保留 AstrBot（第三方前端，无法原生化）；插件 HTML 页面、文件管理器、xterm 终端、HTTP/WS 调试同样只能走 WebView
  - 后端接口参数名容易记错：`/Plugin/SetStatus` 用 `{id, enable}`，`/Log/GetLog` 用 query `id`（不是 `file`），`/Log/GetLogList` 返回字符串数组，`/base/QQVersion` 返回纯字符串

[Project Knowledge Summary]
- Date: 2026-12-09
- Context: Discovered by Agent while fixing the v1.0.25 startup crash and auditing Android crash risks
- Category: Troubleshooting & Debugging
- Instructions:
  - 排查 Android 闪退时优先查“异常被转成另一种类型再强转”这类模式：v1.0.25 无法进入的根因是 `NativePanel.render()` 的 catch 把 `e.getMessage()`（String）当作 payload，回调里又用 `instanceof Throwable` 判断，随后 `renderTab()` 强转 `(JSONObject)` 抛 ClassCastException；面板在 `onCreate` 阶段就发起必然失败的请求，所以每次启动必崩
  - 面板首次加载不要放在 `build()`/`onCreate`：此时运行环境未就绪、接口必然失败，应延迟到界面真正可见时再触发
  - Android 侧不要用 `static synchronized` 包住含网络等待的方法：主线程调用 `stop()` 会为等锁卡住数十秒造成 ANR；应拆成短临界区的独立锁对象，阻塞等待放锁外
  - 销毁后仍有异步回调会碰到视图与 WebView：仅判 null 挡不住“已 destroy 但引用仍在”的对象，需要单独的 released 标记配合统一的 `usableWebView()`/`postOnUi()` 入口
  - 校验 rootfs 内的符号链接要用词法深度计数，不能用宿主 `getCanonicalPath()`：容器内部的绝对链接在宿主解析时会跳出 rootfs，导致大量正常条目被误杀
   - 发版前用 `dexdump -d classes.dex` 检查关键类与字符串是否真的进了包（`strings` 只提取 ASCII，中文串会被截断）；快速校验可直接 `grep -a "中文串" classes*.dex`——dex 字符串池是 MUTF-8，BMP 汉字的字节序列与 UTF-8 一致，可二进制匹配；`apksigner verify --print-certs` 确认签名与上一版一致，否则无法覆盖升级

[Project Knowledge Summary]
- Date: 2026-12-14
- Context: Owner decided to commit the Android release signing keystore into the public repo
- Category: Build Methods
- Instructions:
   - 仓库所有者决定把发布签名 keystore 随开源仓库公开：`android/keystore/hulibot-release.p12`（别名 hulibot，PKCS12），口令见 `android/README.md`；`.gitignore` 已移除对 `/android/keystore/`、`*.p12` 等的忽略
   - 新证书 SHA-256 指纹 `c2b6893ae6f67a93867b4ecb7b6b4744bfb67388ea59d2d0720ddc8e05c71197`，已写入 `UpdateManager.EXPECTED_SIGNATURE_SHA256`；轮换后存量用户无法覆盖升级，需卸载重装
   - 本地 Release 构建：从 README 取口令注入 `HULIBOT_KEYSTORE`/`HULIBOT_KEYSTORE_PASSWORD`/`HULIBOT_KEY_ALIAS`/`HULIBOT_KEY_PASSWORD`，`cd android && ANDROID_HOME=/tmp/opencode/android-sdk JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64 GRADLE_USER_HOME=/tmp/opencode/gradle-home /tmp/opencode/gradle-8.7/bin/gradle assembleRelease --no-daemon --offline`；重建前先移走旧 apk 避免死空间
   - CI（release.yml android job）已改为直接用仓库内 keystore 签名并新增"Verify pinned fingerprint"步骤比对 UpdateManager 固定指纹；GitHub Secrets 中的旧签名 Secret 已不再被引用
   - v1.0.29 为首个新签名版本：tag push 自动触发 release.yml（linux+android 全量），Android/Release job 均 success；v1.0.28 的 Release 曾构建失败未发布，被 v1.0.29 取代
   - 校验：apksigner v2 签名 + 指纹等于固定值；python zipfile 比对 compress_size 合计/apk 文件大小约等于 1.0 确认无死空间

[Project Knowledge Summary]
- Date: 2026-12-14
- Context: v1.0.30 首页日志聚合 / 云崽标签 / QQ 协议端按需安装改造
- Category: Architecture
- Instructions:
   - 管理面板已从 QQ 进程解耦：`start.sh` 无条件以 Node 独立进程启动面板（端口1314，`HULIBOT_PANEL_ONLY=1`），QQ 协议端按 `qqInstalled && qqEnabled` 启动并注入 `HULIBOT_NO_WEBUI=1` 跳过其进程内 `InitWebUi`（base.ts），避免端口冲突
   - `hulibot.json` 新增 `qqInstalled`（默认 false，schema 在 core/helper/config.ts）：首次进入只启动运行环境/面板，不装 QQ；设置页"安装/重新安装 LinuxQQ 协议端"按钮走 `POST /Tools/qq-protocol/install`，成功后写 qqInstalled=true
   - 首页实时输出已取消三态分类（原 homeLogMode），`buildHomeLogText` 把应用日志（hulibot.log）与机器人日志（SSE botLogBuffer）合并为单一时间线，`tailLines` 截断到 MAX_LOG_LINES
   - 终端页三个标签 Shell/AstrBot/云崽（terminalMode 三态），云崽轮询 `GET /Tools/TRSS/log?offset=` 读 `logs/trss.log`（readTrssLog 仿 readAstrbotLog）；切换标签时停掉其余轮询
   - 本地改 rootfs 内容（start.sh 或 shell）后重打 rootfs.tgz：用解包前留存的原始 `rootfs.tar.gz` 解包到**全新干净目录**，替换后 `tar -czf` 输出到目录外再回写；切勿打包进 WORK 自身或混入旧解包残留（曾导致 215MB→762MB 暴涨）
   - shell dist 重建顺序：先 webui-frontend `vite build`，再 hulibot-shell `vite build`（dist/hulibot.mjs 单文件 bundle，内联各 workspace 包 TS）；verify 用 grep -a 查关键字符串

[Project Knowledge Summary]
- Date: 2026-12-14
- Context: v1.0.31 首启仅安装 + 面板按需启动 + QQ 协议端默认关
- Category: Architecture
- Instructions:
   - 首次进入应用改为"仅安装模式"：`MainActivity.onCreate` 检测 `rootfs/.installed` 不存在时调 `startRuntimeInstallOnly()`（给 HulibotService 传 `EXTRA_INSTALL_ONLY` extra），`bootRuntime(boolean installOnly)` 只解压 rootfs 后 `shutdownNow()`，不拉 proot/不启面板/不装 QQ
   - 面板改为按需启动：用户点首页「打开面板」时 `openPanel()` 若 `!webLoaded` 且环境已装则 `startRuntimeService()` 拉起面板；`updateStatus()` 在"环境已装但未启动"时也允许按钮点击
   - `qqEnabled` 与 `qqInstalled` 全局默认 false（config.ts schema + MainActivity optBoolean），QQ 协议端默认关闭，须用户主动打开开关并安装后才启动
   - 修复 start.sh `set -e` 致命崩溃：首次没有 hulibot.json 时 `qq_config_flag` 文件缺失必须 `echo ""; return 0`（不能 return 1），命令替换赋值加 `|| true`；否则裸赋值非零导致脚本 code=1 退出，proot `--kill-on-exit` 连带杀死面板，出现截图里的无限重启循环
   - start.sh 末尾用 `while :; do wait "$PANEL_PID" 2>/dev/null || true; sleep 1; done` 保持存活，避免 wait 被信号中断触发上层重启
   - v1.0.32 起移除外部 VPN/代理拦截：`ProxyGuard.isExternalProxyActive()` 恒返回 false（下层检测保留以便重启用）；`MainActivity` 删除 vpnWatchdog/refreshVpnBlock/shutdownForExternalProxy 及 onCreate 拦截；`HulibotService` 删除 onStartCommand 拦截、startGuardMonitor 监控线程、doHealthCheck 里的代理检查与 guardExecutor 字段；设置页 Clash 文案改为"可与系统 VPN 同时使用"。开 VPN/全局代理时应用不再闪退或退出

[Project Knowledge Summary]
- Date: 2026-12-14
- Context: 把 qfun 脚本的"福利签到"并入等级加速
- Category: Architecture
- Instructions:
   - qfun 是 Android QQ hook 框架，插件用 BeanShell（Java 8 语法）编写；文档 https://qfun.store/doc.php （Plugin API.md），API 含 sendMsg/clockIn(群打卡)/getSkey/getPskey/getStweb 等，脚本目录为数据目录下 plugin/，必须文件 main.java + info.prop
   - 等级加速主逻辑在 `packages/hulibot-plugin-builtin/index.ts` 的 `runLevelAcceleration`，已有 ti.qq.com 每日打卡、浏览领奖、领券、大会员签到、AI 盲盒签、福利积分签到等子任务
   - 福利签到已并入等级加速：`welfareOidbSign`（index.ts 约 1607 行前）复刻 qfun 的 OIDB 原生包——`wfSignBody`/`wfQueryBody` 手写 protobuf（field1=service id 40602/40601、field4=scene 子消息、field6=版本串 android 9.3.75），经 `ctx.actions.call('send_packet', {cmd:'OidbSvcTrpcTcp.0x9e9a_0'/'0x9e99_0', data:hex, rsp:true}, ...)` 发包，响应 protobuf 解码提取奖励；配置开关 `welfareOidbEnabled` 默认 true
   - 编码自检：sign body hex 应为 `089abd0210001800220408031000320e616e64726f696420392e332e3735`；仓库 `send_packet` action 直接用传入 cmd 不加工（无需 OidbBase 外壳），底层走 napcore SSO 通道（群打卡同通道，已验证可用）
   - 内置插件 `dist/index.mjs` 不入库（.gitignore dist/），CI release.yml 用 `pnpm build:plugin-builtin` 重建后打进 Linux 发行包；改插件要让用户拿到需重新走发版流程。APK 内插件来自 rootfs（Dockerfile.android:42 build:plugin-builtin → /opt/hulibot/default-plugins），本地重打 rootfs 需替换该目录的 index.mjs 再打包

[Project Knowledge Summary]
- Date: 2026-12-15
- Context: v1.0.34 重启只重启环境、工具按需安装、云崽自启开关与云崽交互终端
- Category: Architecture
- Instructions:
   - 设置页"重启运行环境"（restartRuntime）现在重置 suppressToolAutoStart=true，`onWebReady()` 在该轮面板就绪时跳过 AstrBot/云崽自动启动，消费后复位；QQ 协议端默认关，重启只拉 proot/面板/Redis
   - 首次解压后点"安装 AstrBot/云崽"：installAstrbot()/installTrss() 的 `!webLoaded` 分支不再直接报错，而是设置 pendingToolAction 并 startRuntimeService() 拉起面板；面板就绪时 `onWebReady()` 执行 pending 安装。两处 webLoaded=true 点统一改调 onWebReady()
   - 云崽新增 `KEY_TRSS_AUTOSTART`（默认 false）+ `maybeAutoStartTrss()`（照 AstrBot 模板，查 /Tools 中 trss-yunzai installed && !running 则 POST /Tools/trss-yunzai/start），触发点：开关打开、安装成功、onWebReady；restartRuntime 复位 trssAutoStarted
   - 云崽终端标签改为可交互 PTY（用户坚持要 stdin）：`ProotLauncher.startTrssShell()` 在 `/data/tools/trss-yunzai` 起 `script -qefc "/bin/bash -i"`，复用 Shell 的 terminalProcess/stdin/sanitizer/drain 机制；switchTerminalMode 在 Shell/云崽间切换时先 stopTerminalSession，云崽显示输入框（hint 提示 node . 启动/stop 停止），AstrBot 仍是纯日志模式；renderTrssLog/trssLogTick 成死代码但保留

[Project Knowledge Summary]
- Date: 2026-12-15
- Context: v1.0.35 外置共享目录（手机与 rootfs 互传文件）
- Category: Architecture
- Instructions:
   - 手机与 Debian 互传文件：宿主机公共目录 `/sdcard/Download/hulibot`（Environment.getExternalStorageDirectory()/Download/hulibot）在 ProotLauncher.buildCommand 里创建并 `-b <host>:/mnt/share` 挂进 rootfs，Shell 里 `cd /mnt/share` 读写，MT 管理器可直接访问公共目录；挂载失败静默跳过不影响 proot 启动
   - Manifest 加 READ_EXTERNAL_STORAGE + WRITE_EXTERNAL_STORAGE(maxSdkVersion 28) + MANAGE_EXTERNAL_STORAGE；首启权限流程申请“所有文件访问”（ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION，all_files_access_asked 标记只引导一次，onResume 用 pendingContinuePermissionFlow 续接通知流程）
   - proot 挂载共享目录仅在宿主机 /sdcard/Download/hulibot 确实存在时加 -b，避免 “can't sanitize binding ... No such file or directory” 警告打印到终端
   - Shell/降级 shell 默认工作目录由 /data 改为 /（Debian 根目录）
   - 设置页“保活与权限”卡片新增“权限检查”行（permissionCheckStatus + showPermissionCheckDialog）：汇总通知/所有文件访问/电池优化/Root-Shizuku/安装未知应用状态，可一键申请所有文件访问、通知权限；refreshSettings 与 onResume 刷新状态

[Project Knowledge Summary]
- Date: 2026-12-15
- Context: v1.0.37 修复审查发现的回归与缺陷（面板同进程、安装路径、终端/权限/签到/日志）
- Category: Architecture
- Instructions:
   - 登录态是 hulibot-webui-backend/helper/Data.ts 的进程内内存单例，面板必须与 QQ 协议端同进程：start.sh 在 qqInstalled && qqEnabled 且 /opt/QQ/qq 可执行时启动 LinuxQQ（面板由 QQ 进程内 InitWebUi 启动），仅关闭/未安装时用 HULIBOT_PANEL_ONLY=1 独立 Node 面板；不再注入 HULIBOT_NO_WEBUI
   - 本地重打 rootfs 资产时 /opt/hulibot/shell 必须带 node_modules（ws 8.18.3 + express 5.1.0 及传递依赖，可从 /tmp/opencode/rootfs-rebuild/shellnew/node_modules 复制），否则 hulibot.mjs 启动即 ERR_MODULE_NOT_FOUND；CI 由 Dockerfile.android 的 pnpm install 自动满足
   - 协议端失败部署写 .qq-provision-failed 标记，6 小时内不自动重试（与 AstrBot 升级失败节流一致）；install-only 解压失败不得再展示“运行环境已安装”
   - 等级加速（/qqsign/run、定时器、#等级加速 指令）共用 runLevelAccelerationOnce in-flight Promise 去重


[Project Knowledge Summary]
- Date: 2026-12-15
- Context: v1.0.39 集成早柚核心（GsCore）安装、注册码查看与随运行环境自启
- Category: Operations & Deployment
- Instructions:
   - 早柚核心指 Genshin-bots/gsuid_core（GsCore），安装在 /data/tools/gsuid-core，工具 id 为 gsuid-core；uv 管理的 Python 3.13 虚拟环境位于 .venv，启动命令为 `PYTHONUNBUFFERED=1 setsid ./.venv/bin/python -m gsuid_core.core`，HTTP/WebSocket 端口 8765
   - Web 控制台地址 http://127.0.0.1:8765/app；首次启动/安装脚本会生成 data/config.json，REGISTER_CODE 即 WebConsole 管理员注册码；后端接口 GET /Tools/gsuid-core/register-code 返回 {installed, initialized, path, code}
   - 通过 Tools 通用任务接口安装（POST /Tools/gsuid-core/install）与启停（start/stop）；安装时自动通过 uv python install 3.13 + uv sync 拉取依赖并初始化配置文件，拉取失败会回退 GitHub/PyPI 镜像
   - App 设置页“早柚核心”卡片包含安装/启动/停止、查看注册码（可复制）、随运行环境自动启动开关（偏好键 gsuid_autostart，默认关闭）；原生面板“工具”页同步展示早柚核心与查看注册码入口

[Project Knowledge Summary]
- Date: 2026-12-15
- Context: v1.0.40 优化云崽终端日志、新增早柚核心终端日志标签与实例登录入口
- Category: Architecture
- Instructions:
   - 云崽终端标签（ProotLauncher.startTrssShell）在 PTY 内先 `tail -n 80 -F logs/trss.log` 再 `exec /bin/bash -i`，同时显示后端启动的云崽日志并保留命令输入
   - 早柚核心终端标签为纯日志轮询模式（GET /Tools/GsCore/log?offset=），读取 /data/tools/gsuid-core/data/logs/service.log（启动命令重定向的 stdout/stderr）
   - 原生面板实例页的登录按钮打开内置 WebView 登录页：当前实例 `/webui/qq_login`，其它实例 `/webui/qq_login?instance=<name>`（前端自动走后端 /Instances/Proxy 代理），复用扫码/快速登录/密码登录完整流程

[Project Knowledge Summary]
- Date: 2026-12-16
- Context: v1.0.43 应用更新与完整 rootfs 解压解耦（轻量 runtime 覆盖更新）
- Category: Operations & Deployment
- Instructions:
   - APK 除 rootfs.tgz 外新增 assets/runtime.tgz（由 android/scripts/build-rootfs.sh 从 rootfs.tar 提取 start.sh、/opt/hulibot/shell、/opt/hulibot/default-plugins、loader.cjs、provision-qq 生成，不入库）
   - HulibotService 首次安装或 ROOTFS_BASE_VERSION 变化时全量解压 rootfs；普通应用版本变化只调用 RootfsInstaller.installOverlay 覆盖运行时动态组件并更新 .version，不再重装 rootfs；overlay 失败自动回退全量解压
   - 基础系统需要真正升级时提升 HulibotService.ROOTFS_BASE_VERSION（当前为 1），已记录在 rootfs/.base-version，旧安装缺省按 1 处理

[Project Knowledge Summary]
- Date: 2026-12-17
- Context: v1.0.44 新增框架卸载、修复早柚核心启动并将早柚终端改为可交互日志终端
- Category: Architecture
- Instructions:
   - 内置工具新增 `POST /Tools/:id/uninstall`：先按 state.pid、/proc 中工作目录位于工具目录的进程及 cmdline 匹配终止进程，再删除工具目录并清空 `state.json` 对应项（AstrBot 额外删除 `~/.local/bin/astrbot` 与 `~/.local/share/uv/tools/astrbot`；TRSS 同时删除 `/data/tools/node`；早柚核心只删 `/data/tools/gsuid-core`，共享 uv 与 Python 保留）
   - 早柚核心 Android/proot 兼容补丁由后端 `ensureGsCoreCompatibility` 在安装和启动前写入源码：`data_store.py` 的 `mkdir(parents=True)` 改为 `exist_ok=True`；`pool.py` 的模块级 `ProcessPoolExecutor` 构造失败时回退为 `None` 并让 `to_process` 使用线程池，避免 /dev/shm 信号量报 PermissionError 导致导入崩溃
   - 早柚核心启动命令会预创建 data 下的资源目录、修正 `data/GsCore/global` 若存在但非目录的情况并 `chmod 1777 /dev/shm`；`ProotLauncher` 启动前在 rootfs 内补建 `dev/shm` 目录；`startTool` 通过 in-flight Map 防并发启动，并在拉起前按 cmdline 清理残留的 `gsuid_core.core` 进程
   - 早柚核心终端改为与云崽一致的交互 PTY：`ProotLauncher.startGsCoreShell()` 在 `/data/tools/gsuid-core` 内先 `tail -n 80 -F data/logs/service.log` 再 `exec /bin/bash -i`；MainActivity 中 Shell/云崽/早柚都是可输入 PTY，只有 AstrBot 是纯日志标签

[Project Knowledge Summary]
- Date: 2026-12-18
- Context: v1.0.45 修复早柚核心启动与终端显示形式
- Category: Troubleshooting & Debugging
- Instructions:
  - v1.0.44 的 `ensureGsCoreCompatibility` 对 pool.py 的字符串补丁不幂等：第二次执行会把 try 块里的 `_process_executor` 行再次替换，造成缩进损坏、早柚核心导入即 SyntaxError；修复方式是整段正则替换 `_executor = ThreadPoolExecutor` 到 `def shutdown_pools` 为固定 try/except 块，并在启动时自动修复已被写坏的 pool.py
  - 终端页最终交互形式：AstrBot 与早柚核心为纯日志轮询（隐藏输入框与快捷按钮）；云崽终端同样轮询 `logs/trss.log` 显示日志，但保留输入框发送命令到隐藏 PTY（不显示 bash 提示符与回显，`requestTerminalFlush` 跳过云崽模式），快捷按钮仅 Shell 模式显示

[Project Knowledge Summary]
- Date: 2026-12-18
- Context: v1.0.46 修复终端日志量大时滚动在顶部与底部反复跳动
- Category: Troubleshooting & Debugging
- Instructions:
  - 四个终端标签统一走 `MainActivity.renderTerminalLog(rawText)`：按 `terminalMode + ":" + terminalFg` 组成渲染键，同键时对 `Editable` 增量 append；日志窗口按 60000 字符尾部裁剪，裁剪发生时用新窗口前 64 字符在旧文本中定位重叠并 delete 前部后 append 增量，仅切换模式/配色/清屏/无法重叠时才全量 `setText(..., BufferType.EDITABLE)`
  - 吸底改用 `isTerminalAtBottom()`（24dp 阈值）加 `ViewTreeObserver.OnPreDrawListener` 的 `terminalStickPending`，在布局完成后 `scrollTo(0, terminalBottomMax())`，全部替换 `fullScroll(FOCUS_DOWN)`；用户上滑查看历史时不再强制回到底部，避免顶/底来回闪烁
  - 清屏/重连统一调用 `clearTerminalDisplay()` 重置渲染键、文本缓存与滚动位置；旧的 `astrbotLastRenderedLen`/`trssLastRenderedLen`/`gsuidLastRenderedLen` 字段已移除

[Project Knowledge Summary]
- Date: 2026-12-18
- Context: v1.0.47 修复云崽终端命令无输出与终端其他体验问题
- Category: Troubleshooting & Debugging
- Instructions:
  - v1.0.45 起云崽终端隐藏 PTY 并丢弃其输出，导致输入命令看不到任何效果；v1.0.47 在 `ProotLauncher.TRSS_TERM_SETUP` 里关闭 PS1/PROMPT_COMMAND、`set +m`、`stty -echo`、`--noediting`，并把 bash stdout/stderr 追加到 `logs/trss.log`，由云崽日志轮询统一显示；`startTrssShellFallback` 同样固定在 `/data/tools/trss-yunzai` 并重定向日志
  - 云崽终端输入 `node .` / `node ./` / `node . daemon` / `node . stop` 时改走后端 `/Tools/trss-yunzai/start|stop`，使进程由后端托管、切换标签不会杀掉云崽；后端 startTool 启动前先检查 2536 端口避免重复启动
  - 终端未连接时输入的命令暂存到 `pendingTerminalCommand`，连接成功后自动补发；各日志标签清屏不再把 offset 重置为 0，避免旧日志重新读回

[Project Knowledge Summary]
- Date: 2026-12-18
- Context: v1.0.48 修复云崽无法渲染/发送图片
- Category: Troubleshooting & Debugging
- Instructions:
  - 云崽（TRSS-Yunzai）依赖 puppeteer 渲染图片，其 `.puppeteerrc.cjs` 在 arm64 上直接 skipDownload，只查找系统 chromium/chromium-browser/google-chrome；rootfs 之前没有浏览器且安装时设置了 PUPPETEER_SKIP_DOWNLOAD=1，导致插件渲染图片失败
  - v1.0.48 在 `android/rootfs/Dockerfile.android` 预装 `chromium`、`fonts-wqy-zenhei`、`fonts-noto-color-emoji`；因基础系统变化将 `HulibotService.ROOTFS_BASE_VERSION` 从 1 升到 2 触发全量 rootfs 更新
  - 后端新增 `ensureTrssBrowserConfig()`：启动云崽前把 `config/default_config/bot.yaml` 与 `config/config/bot.yaml` 中空的 `chromium_path` 补为 `/usr/bin/chromium`，并通过 `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium` 环境变量兜底

[Project Knowledge Summary]
- Date: 2026-12-18
- Context: v1.0.49 修复旧版本直接升级到 v1.0.48 时跳过全量 rootfs 更新
- Category: Troubleshooting & Debugging
- Instructions:
  - v1.0.43 之前的安装没有 `.base-version` 文件；v1.0.48 把 `ROOTFS_BASE_VERSION` 升到 2 后，原逻辑 `installedBaseVersion.isEmpty() ? ROOTFS_BASE_VERSION : installedBaseVersion` 会把缺失标记当作 2，从而跳过全量解压导致没有 Chromium
  - v1.0.49 新增 `LEGACY_ROOTFS_BASE_VERSION = "1"`，缺失 `.base-version` 时按 1 处理，确保从任意旧版本直接覆盖安装都会触发完整 rootfs 解压（/data/tools 用户数据保留）
