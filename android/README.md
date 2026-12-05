# Hulibot Android App（内置运行环境的 APK）

在现有 Linux 构建产物（`Hulibot.Shell.zip` / `Hulibot.Framework.zip` / `hulibot-plugin-builtin.zip`）之外，额外产出一个 **Android App 构建产物**：把整套 hulibot 运行环境（Debian arm64 + Xvfb + Node 面板 + WebUI）打包进 APK，下载安装后即可在手机上直接运行，无需自己准备服务器。

## 形态

- **APK 内置**：Debian arm64 rootfs（含 Xvfb、QQ 运行依赖库、Node 面板、hulibot Shell、内置插件）
- **首次启动下载 QQ**：`LinuxQQ arm64` 不在 APK 内，首次打开时由 App 从腾讯官方源下载并解包，APK 约 300–500MB（全量内置约 1.5GB+）
- **内置代理**：设置页可启用内置 Clash（mihomo）内核，填写 Clash 订阅并选择节点，支持定时自动轮换；只允许内置代理，检测到外部 VPN/系统代理会立即退出并终止运行环境
- **免 root**：通过 `proot` 在用户态进入 rootfs，默认不需要手机 root
- **Root / Shizuku 增强**：检测到可用 Root 或 Shizuku 时自动加入电池白名单、允许后台运行并拉起前台服务；两者同时存在时优先 Root，未授权时保持免 root 运行
- **外壳**：原生 Android（Java + WebView），前台 Service 常驻运行，WebView 打开本地 WebUI（`http://127.0.0.1:1314`）
- **界面**：MIUI 风格（MIUI 蓝 `#3482FF`、18dp 圆角卡片、分组列表、胶囊按钮、MIUI 开关），首启显示控制台页，内置环境就绪后切换到 WebUI 面板；设置里可开启实时背景模糊的「液态玻璃导航栏」

## 目录结构

```
android/
├── settings.gradle / build.gradle / gradle.properties
├── app/
│   ├── build.gradle
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── java/com/hulibot/app/
│       │   ├── MainActivity.java       # 液态玻璃底部导航：主页 / 浏览器 / 设置
│       │   ├── HulibotService.java     # 前台服务，负责解压与启动
│       │   ├── RootfsInstaller.java    # 解压 rootfs.tgz（保留软链/权限）
│       │   ├── ClashProxyManager.java  # 内置 mihomo 代理、订阅节点与自动轮换
│       │   ├── ProxyGuard.java         # 检测外部 VPN/系统代理
│       │   ├── PrivilegeManager.java   # Root / Shizuku 探测与后台保活加固
│       │   ├── ProotLauncher.java      # 组装 proot 命令并启动
│       │   ├── RuntimeLog.java         # 原生侧与 proot 共用的日志文件
│       │   ├── BootReceiver.java       # 开机自启
│       │   └── ui/                     # MIUI 基础件（卡片/列表/开关/玻璃导航/回弹）
│       ├── res/values/                 # MIUI 配色与主题
│       ├── assets/                     # rootfs.tgz / mihomo.gz（构建生成，不入库）
│       └── jniLibs/arm64-v8a/          # proot/loader/libtalloc（构建生成，不入库）
├── rootfs/
│   ├── Dockerfile.android              # arm64 rootfs 镜像（不预装 QQ）
│   ├── start.sh                        # rootfs 内启动入口（proot 执行）
│   └── provision-qq.sh                 # 首次启动下载并解包 QQ
└── scripts/
    ├── build-rootfs.sh                 # 构建 rootfs.tgz
    ├── fetch-proot.sh                  # 拉取 Termux proot 二进制
    └── fetch-mihomo.sh                 # 拉取 arm64 mihomo 内核
```

## 构建

构建需要 **Docker（buildx + qemu 跨架构）** 与 **Android SDK / JDK 17 / Gradle**，因此放在 GitHub Actions 里完成（本仓库无本地安卓工具链）。

### 方式一：GitHub Actions（推荐）

统一工作流 `.github/workflows/release.yml` 的 Android 目标：

- push `v*` tag，或手动触发 `workflow_dispatch` 并勾选 `build_android`
- 依次执行：构建 arm64 rootfs → 拉取 proot → 拉取 mihomo → `gradle assembleRelease`（正式签名）
- 产物：`hulibot-<version>-arm64.apk`（直接作为 .apk 文件附加到同一 Release，不再打包成 zip）

### 方式二：本地构建（需自备工具链）

```bash
# 1) 构建 rootfs（需要 docker buildx + qemu 支持 linux/arm64）
./android/scripts/build-rootfs.sh

# 2) 拉取 proot / loader / libtalloc 到 jniLibs（需要 curl/xz/dpkg/patchelf）
./android/scripts/fetch-proot.sh

# 3) 拉取 arm64 mihomo 内核到 assets（需要 curl）
./android/scripts/fetch-mihomo.sh

# 4) 构建 APK（需要 Android SDK + JDK 17 + Gradle 8.7）
cd android
gradle assembleRelease
# 产物：android/app/build/outputs/apk/release/app-release.apk
```

签名说明：`app/build.gradle` 的 `signingConfigs.release` 默认使用仓库内置的
`android/keystore/hulibot-release.p12`（PKCS12，别名 `hulibot`）。CI 或本地可用环境变量覆盖：
`HULIBOT_KEYSTORE`、`HULIBOT_KEYSTORE_PASSWORD`、`HULIBOT_KEY_ALIAS`、`HULIBOT_KEY_PASSWORD`。

> 内置 keystore 的口令随仓库公开，仅用于自托管/直链分发。若要上架应用商店或防止他人用同一签名伪造更新，请用上述环境变量替换为私有 keystore，并把内置文件移出仓库。

可调环境变量：

- `HULIBOT_VERSION`：写入 WebUI 显示的版本
- `NPM_REGISTRY`：rootfs 构建时的 npm 镜像
- `QQ_DEB_URL`：覆盖首启下载的 LinuxQQ 安装包地址
- `TERMUX_REPO`：proot 二进制来源仓库
- `MIHOMO_VERSION` / `MIHOMO_BASE_URL`：mihomo 内核版本与下载地址

## 资源命名注意

内置环境资源的文件名不能以 `.gz` 结尾：AAPT 会自动把 `.gz` 结尾的 asset 解压并去掉后缀，
导致 APK 内变成 `assets/rootfs.tar`（体积暴涨且与代码里的名字不一致）。因此构建脚本产出
`rootfs.tgz`；`RootfsInstaller` 会依次尝试 `rootfs.tgz` / `rootfs.tar.gz` / `rootfs.tar`，
并按 gzip 魔数判断是否需要解压，兼容历史 APK。mihomo 采用同样的兼容策略：APK 内实际为
`assets/mihomo`，`ClashProxyManager` 会同时尝试 `mihomo` 与 `mihomo.gz` 并按魔数判断。

## 运行流程

1. 首次启动：`HulibotService` 调用 `RootfsInstaller` 把 `assets/rootfs.tgz` 解压到应用私有目录（保留软链与可执行位）
2. 若设置里启用了内置代理，先把 `assets/mihomo` 安装到私有目录并启动本地 mixed-port（127.0.0.1:17890），同时每 3 秒检测外部 VPN/系统代理
3. `ProotLauncher` 以 `proot -0 -r <rootfs> -b /dev -b /proc -b /sys` 进入根环境，执行 `/start.sh`
4. `/start.sh`：部署默认插件 → 检测 `/opt/QQ/qq`，不存在则调用 `provision-qq` 下载解包 QQ 并注入 hulibot → `xvfb-run` 启动 QQ
5. QQ 的主进程加载 hulibot Shell，WebUI 监听 `1314`
6. `MainActivity` 轮询 `127.0.0.1:1314`，就绪后用 WebView 展示

## 已知限制

- **仅 arm64**：只构建 `arm64-v8a`（绝大多数现代安卓机）。x86_64 模拟器需另行适配
- **需真机验证**：proot 中运行 Electron（QQ）对个别 ROM 的 seccomp/命名空间较敏感，已在启动参数中加入 `PROOT_NO_SECCOMP=1` 等兼容项，仍建议多机型实测
- **首启需联网**：首次启动要下载 LinuxQQ（约 200MB）
- **分发注意**：APK 内含 Debian 等开源组件；LinuxQQ 由用户在首启时从腾讯官方源下载，APK 不直接重分发 QQ 二进制。若改为全量内置 QQ，请自行评估腾讯的授权条款
- **无法上架应用商店**：体积大、含自启前台服务与本地 Linux 运行时，仅适合官网/直链分发

## 安全说明

- App 仅监听本机 `127.0.0.1:1314`，未对外暴露端口
- WebUI 的登录口令沿用 hulibot 自身机制，首次使用请尽快在 WebUI 内修改密码
- `jniLibs` 中的 proot 来自 Termux 官方仓库，构建时拉取，不入库
