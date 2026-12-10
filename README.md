# hulibot

基于 Linux QQ NT 的 OneBot 11 协议端，当前版本 `1.0.0`。

不修改 QQ 二进制、不写 `LD_PRELOAD`、不做内存 patch：只替换 `resources/app` 的入口，复用 QQ 自带的 `wrapper.node` 内核，对外提供 OneBot 11 的 HTTP / 正向 WS / 反向 WS。

仓库：<https://github.com/huliaiya/hulibot>

> 上游仓库已于 2026-11-12 被清空（最后提交里出现 `DMCA notice`）。
> 本项目基于上游最后一份完整源码（commit `72912f29`）修改，当前版本 `1.0.0`。
> **仅供个人自用，请勿公开分发。**

---

## 快速开始

源码不包含 QQ 安装包，安装脚本会在安装时自动下载并安装 LinuxQQ。

`install.sh` 是唯一的安装入口，会自动识别系统环境并选择原生或 Docker 部署：

- 原生可用时默认原生安装；检测到 Docker 时，交互式安装会询问是否改用 Docker。
- 原生不可用（Alpine/musl、内存不足、无 apt/dnf）且已装 Docker 时自动改用 Docker。
- 也可用 `--native` / `--docker` 强制指定部署方式。

### 方式一：下载预编译包安装（推荐，免编译）

每个 `v*` 版本都会由 GitHub Actions 自动构建并发布，安装机器上不需要 Node.js / pnpm：

```bash
curl -sSL https://github.com/huliaiya/hulibot/releases/latest/download/install.sh | sudo bash
```

也可以先下载 `install.sh`，再显式走下载模式：

```bash
sudo bash install.sh --download
```

安装指定版本：

```bash
sudo HULIBOT_TAG=v1.0.0 bash install.sh --download
```

`--download` 会从 Release 下载 `Hulibot.Shell.zip` 并解压部署，跳过编译；内置插件与管理 CLI 也会一并安装。

### 方式二：源码安装（开发或自定义）

```bash
sudo bash install.sh --check   # 只检查环境与可用部署方式，不改动系统
sudo bash install.sh           # 自动选择原生/Docker：装 QQ + 编译 + 部署 + 注册 systemd（无 systemd 时用进程模式）
hulibot start                  # systemd 会自启动；无 systemd 时用这一步拉起
hulibot webui                  # 打印带 token 的 WebUI 地址
hulibot doctor                 # 安装后自检
```

### Docker 部署

在源码目录或独立脚本都可以直接走容器部署（自动生成 compose 配置并启动）：

```bash
sudo bash install.sh --docker
```

装完后 `--update`、`--uninstall`、`--doctor` 在 Docker 模式下同样可用；数据落在 `./data` 与 `./qq-config`，更新不会丢登录态。更详细的容器说明见 [docker/README.md](docker/README.md)。

### 更新与卸载

```bash
sudo bash install.sh --update   # 原生：下载模式重新下载、源码模式 git pull 重编；Docker：重新构建并重启
sudo bash install.sh --uninstall
```

---

## 一、整体架构

```
QQ 服务器
   ↕  私有协议
QQ NT 客户端（Electron 宿主）
   └─ resources/app/
        ├─ package.json   ← 入口注入点，指向 src/index.js
        ├─ wrapper.node   ← 腾讯内核（原生模块）
        └─ src/           ← hulibot 代码
   ↕
OneBot 11（HTTP / 正反向 WS）
   ↕
应用端框架（真寻 / NoneBot2 / Koishi / AstrBot ...）
```

启动链路：

```
qq 可执行文件（Electron）
  → resources/app/package.json 的 main
  → hulibot-shell（Linux QQ 宿主层）
      ├─ process.dlopen 加载 wrapper.node
      ├─ 初始化 LoginService / Session / 消息监听
      ├─ 启动 WebUI 服务（HTTP + SSE）
      └─ 初始化 OneBot 适配器
  → hulibot-core（内核封装：消息、群、好友、配置）
  → hulibot-onebot（协议适配：OneBot 11 action 分发与事件上报）
```

**一个 QQ 进程 = 一个账号 = 一个实例**。多个实例共享同一套配置与插件，QQ 数据通过独立 `HOME` 隔离；对外只有一个 WebUI 面板入口，由面板统一代理各实例。

---

## 二、包结构

| 包 | 职责 |
|---|---|
| `hulibot-shell` | Linux QQ 宿主层，加载内核、管理登录与会话、启动 WebUI |
| `hulibot-core` | 内核能力封装：消息、群、好友、资料、配置加载、抓包 |
| `hulibot-onebot` | OneBot 11 适配层：action 分发、事件转换、网络端点 |
| `hulibot-adapter` | 适配器抽象与多协议管理 |
| `hulibot-webui-backend` | WebUI 后端：REST API、SSE、终端、文件管理、多实例 |
| `hulibot-webui-frontend` | WebUI 前端（React + HeroUI + Vite） |
| `hulibot-plugin-builtin` | 内置插件：状态查询、抢红包、通知、统计 |
| `hulibot-rpc` / `hulibot-protocol` | RPC 与协议定义 |
| `hulibot-protobuf` / `hulibot-protobuf-vendor` | protobuf 定义与生成 |
| `hulibot-native` / `hulibot-napi-loader` | 原生模块加载与桥接 |
| `hulibot-database` | QQ 数据库读取（`nt_msg.db` 等） |
| `hulibot-pty` / `hulibot-terminal` | WebUI 内嵌终端 |
| `hulibot-qrcode` | 二维码渲染 |
| `hulibot-types-vendor` | 上游类型定义副本 |
| `hulibot-test` | 单元测试（vitest） |
| `hulibot-develop` | 开发态启动器 |

---

## 三、构建与运行

### 3.1 环境要求

- Node.js 22 + pnpm
- Linux x86_64 / arm64
- Linux QQ NT（安装脚本会自动下载）

### 3.2 构建

```bash
pnpm install

pnpm build:webui           # WebUI 前端 → packages/hulibot-webui-frontend/dist
pnpm build:shell           # 后端 + 宿主层 → packages/hulibot-shell/dist/hulibot.mjs
pnpm build:framework       # Framework 宿主层 → packages/hulibot-framework/dist/hulibot.mjs
pnpm build:plugin-builtin  # 内置插件 → packages/hulibot-plugin-builtin/dist/index.mjs
pnpm build:openapi         # 生成 OpenAPI 文档
```

其它常用命令：

```bash
pnpm typecheck   # 全量类型检查
pnpm test        # 单元测试
pnpm lint        # ESLint
pnpm dev:shell   # 开发态启动
```

### 3.3 部署产物

| 产物 | 目标路径 |
|---|---|
| `dist/hulibot.mjs` | `/opt/QQ/resources/app/app_launcher/hulibot/hulibot.mjs` |
| 前端 `dist/*` | `/opt/QQ/resources/app/app_launcher/hulibot/static/` |
| 插件 `dist/index.mjs` | `<workdir>/plugins/<pluginId>/index.mjs` |

前端是纯静态资源，替换文件后刷新浏览器即可，不需要重启进程；后端与插件改动需要重启实例。

### 3.4 启动

原生方式（安装脚本会写好 systemd 服务）：

```bash
hulibot start | stop | restart | status
hulibot logs      # 实时日志
hulibot token     # 查看 WebUI token
hulibot webui     # 打印 WebUI 地址
```

手动启动某个实例：

```bash
cd /opt/QQ
DISPLAY=:99 HOME=/root HULIBOT_WORKDIR=/opt/hulibot \
  ./qq --no-sandbox --disable-gpu --disable-dev-shm-usage
```

首次启动时日志会打印随机生成的 token 与访问地址：

```
[WebUi] WebUi Token: <随机口令>
[WebUi] WebUi User Panel Url: http://127.0.0.1:1314/webui?token=<随机口令>
```

浏览器打开该地址，扫码登录即可。

安装脚本在首次安装时会**生成随机 WebUI token**；配置里已存在弱口令（空值、长度不足 16、
或命中历史公开弱口令摘要）时也会强制替换为随机值。
安装日志会提示新口令，可用 `hulibot token` 随时查看，或在 WebUI 设置里修改。
安装时也可用 `HULIBOT_WEBUI_SECRET_KEY=你的密码 sudo -E bash install.sh` 直接指定
（该值本身过弱时会被忽略并改用随机口令）。后续启动会沿用配置里的强口令。

### 3.5 Docker

```bash
sudo bash install.sh --docker   # 自动生成 compose 配置、构建镜像并启动容器
sudo bash install.sh --update   # 重新构建并重启容器
sudo bash install.sh --doctor   # 查看容器状态与日志
```

也可以手动在源码目录执行：

```bash
docker compose up -d --build
docker logs -f hulibot
./update.sh          # 更新已部署容器
```

多架构构建、端口映射、数据卷说明见 [docker/README.md](docker/README.md)。

### 3.6 发布版本

正式版本由 `.github/workflows/release.yml` 自动构建并发布，无需本地打包。

触发方式二选一：

- 推送 `v*` 标签（推荐）：`git tag v1.0.0 && git push origin v1.0.0`
- 在 Actions 页面手动运行 `Release` 工作流，填写版本号并勾选构建目标（默认全选：Linux 发行包、插件、Android APK）

Linux 目标会依次执行 `typecheck` → `test` → `build:webui`/`build:shell`/`build:framework`/`build:plugin-builtin`，再用 `.github/scripts/package-release.mjs` 打包并创建 GitHub Release。发布产物：

| 产物 | 说明 |
|---|---|
| `Hulibot.Shell.zip` | Shell 预编译包（含 `loader.cjs` 与生产依赖），`install.sh --download` 和 WebUI 在线更新都用它 |
| `Hulibot.Framework.zip` | Framework 预编译包 |
| `hulibot-plugin-builtin.zip` | 内置插件包 |
| `hulibot-<version>-arm64.apk` | Android App（arm64，内置运行环境），由统一工作流的 Android 目标构建，直接以 `.apk` 文件附加到同一 Release（不再打成 zip） |
| `install.sh` | 已把 `HULIBOT_TAG` 固定到当前版本的安装脚本 |
| `hulibot.sh` | 管理 CLI |
| `*.zip.sha512` | 各 zip 产物的 SHA512 校验清单，`install.sh` 下载后自动校验 |

带 `-` 的版本号（如 `v1.0.0-beta.1`）会自动标记为预发布。WebUI 的「更新 hulibot」按钮下载的正是这些资产。

> 完整性校验：`install.sh` 下载 zip 时会同时拉取对应的 `.sha512` 清单并校验；哈希不符时告警，
> 设置 `HULIBOT_VERIFY_HASHES=1` 可让不匹配直接中止安装。

### 3.4 Android App（内置运行环境）

除 Linux 产物外，仓库还提供 Android App 构建：把 arm64 Debian + Xvfb + WebUI 打包进 APK，首次启动时下载 LinuxQQ arm64，装好即可在手机上直接运行，无需自备服务器。

- 工作流：`.github/workflows/release.yml` 的 Android 目标（推送 `v*` 标签或手动勾选 `build_android`），产物为 `hulibot-<version>-arm64.apk`
- 仅支持 `arm64-v8a`；APK 约 300–500MB，QQ 在首次启动时联网下载
- 构建脚本、目录结构与限制说明见 [android/README.md](android/README.md)

---

## 四、多实例

### 4.1 隔离模型

| 维度 | 是否共享 | 说明 |
|---|---|---|
| QQ 数据目录 | ❌ 独立 | 每个实例独立 `HOME`，如 `/root/.config-b` |
| WebUI 端口 / 令牌 | ✅ 单一入口 | 对外只有面板一个 WebUI（默认 1314），端口与 token 只需记这一份；实例内部监听端口由面板自动分配并代理 |
| `hulibot.json` | ✅ 共享 | 软链到主实例，改一处全部生效 |
| `onebot11.json` | ✅ 共享 | 同上 |
| `hulibot_protocol.json` | ✅ 共享 | 同上 |
| `plugins/`、`plugins.json` | ✅ 共享 | 插件与插件配置全平台一套 |
| `passkey.json` | ❌ 独立 | 通行密钥按实例保存 |

实例目录形如 `/opt/hulibot`、`/opt/hulibot-b`、`/opt/hulibot-e`，配置文件在 `<workdir>/config/`，插件代码在 `<workdir>/plugins/`。

用户只需要记住一个地址：`http://<服务器IP>:1314/webui`。切换账号在面板的「机器人实例」里选择，实例的后台进程会各自监听内部端口，由面板统一代理，无需分别访问。

### 4.2 创建与移除

通过 WebUI 的「机器人实例」页面，或直接调用接口：

```bash
POST /api/Instances/Create   {"name":"b","account":"8889114"}
POST /api/Instances/Remove   {"name":"hulibot-b"}
POST /api/Instances/GetInstances
```

创建时会自动完成：建目录、为实例分配内部监听端口、生成该实例独有的随机 token、写 `webui.json`、软链共享配置、创建独立 `HOME`、拉起 QQ 进程。创建弹窗提交后会立即关闭，启动过程在后台完成，列表轮询显示状态。

实例 token 相互独立且只监听 `127.0.0.1`，面板通过回环地址代管实例；存量实例若仍是历史弱口令或缺少 token，启动时会自动轮换为随机值，旧口令与旧链接立即失效。

新建实例的插件代码目录也会软链到主实例，避免出现「能收消息但没有插件响应」的情况。

### 4.3 跨实例代理

一个 WebUI 可以代为调用其他实例的接口，实现单页面管理所有账号：

```
ALL /api/Instances/Proxy/<实例名>/<原接口路径>
```

代理用自己的 token 向目标实例换取凭证，不暴露对方令牌；不允许代理当前实例自身。

---

## 五、WebUI 与鉴权

### 5.1 入口

| 路径 | 内容 |
|---|---|
| `/webui` | 前端静态资源（SPA） |
| `/api` | REST 接口 |
| `/api/Plugin/ext/<pluginId>` | 插件 API（需鉴权） |
| `/plugin/<pluginId>/api` | 插件 API（免鉴权） |
| `/plugin/<pluginId>/page/<path>` | 插件扩展页面（iframe） |

### 5.2 响应格式

所有接口统一返回 HTTP 200，业务状态在 `code`：

```json
{ "code": 0, "message": "success", "data": {} }
```

`code: 0` 成功，`code: -1` 失败（`message` 为原因）。

### 5.3 鉴权流程

```
1. 前端用 token 计算 hash：sha256(token + ".hulibot")
2. POST /api/auth/login  {"hash": "<hash>"}
   → {"code":0,"data":{"Credential":"<base64>"}}
3. 后续请求头：Authorization: Bearer <Credential>
```

- 凭证有效期 **1 小时**，过期需重新登录
- 免鉴权接口：`/auth/login`、`/auth/passkey/generate-authentication-options`、`/auth/passkey/verify-authentication`
- 也支持 `?webui_token=<Credential>` 查询参数
- 登录有频率限制（`loginRate`，默认 10 次/分钟），超限返回 `login rate limit`

---

## 六、HTTP 接口清单

### 6.1 基础信息 `/base`

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/QQVersion` | QQ 版本 |
| GET | `/GetHulibotVersion` | hulibot 版本 |
| GET | `/DeployMode` | 部署模式 |
| GET | `/getLatestTag` | 最新版本号 |
| GET | `/getAllReleases` | 全部版本 |
| GET | `/getMirrors` | 镜像列表 |
| GET | `/GetSysStatusRealTime` | 实时系统状态（SSE） |
| GET | `/proxy` | 网络代理探测 |
| GET | `/Theme` | 读取主题 |
| POST | `/SetTheme` | 保存主题 |

### 6.2 登录鉴权 `/auth`

| 方法 | 路径 | 作用 |
|---|---|---|
| POST | `/login` | token 换凭证 |
| POST | `/check` | 检查凭证 |
| POST | `/logout` | 退出 |
| POST | `/update_token` | 修改 token |
| POST | `/passkey/generate-registration-options` | 生成 Passkey 注册参数 |
| POST | `/passkey/verify-registration` | 校验 Passkey 注册 |
| POST | `/passkey/generate-authentication-options` | 生成 Passkey 登录参数 |
| POST | `/passkey/verify-authentication` | 校验 Passkey 登录 |
| GET | `/2fa/status` | 2FA 状态 |
| POST | `/2fa/generate-secret` | 生成 2FA 密钥 |
| POST | `/2fa/enable` | 启用 2FA |
| POST | `/2fa/disable` | 关闭 2FA |

### 6.3 QQ 登录 `/QQLogin`

| 方法 | 路径 | 作用 |
|---|---|---|
| POST | `/CheckLoginStatus` | 登录状态 / 阶段 / 二维码 |
| POST | `/GetQQLoginQrcode` | 获取二维码 |
| POST | `/RefreshQRcode` | 刷新二维码（重启登录服务） |
| POST | `/GetQQLoginInfo` | 当前登录账号信息 |
| ALL | `/GetQuickLoginList` | 快捷登录列表（原始） |
| ALL | `/GetQuickLoginListNew` | 快捷登录列表（含本地名单补齐） |
| POST | `/SetQuickLogin` | 用指定账号快速登录 |
| POST | `/GetQuickLoginQQ` | 读取实例绑定账号 |
| POST | `/SetQuickLoginQQ` | 设置实例绑定账号 |
| POST | `/PasswordLogin` | 密码登录 |
| POST | `/CaptchaLogin` | 验证码登录 |
| POST | `/NewDeviceLogin` | 新设备验证登录 |
| POST | `/GetNewDeviceQRCode` | 新设备验证二维码 |
| POST | `/PollNewDeviceQR` | 轮询新设备验证结果 |
| POST | `/ResetDeviceID` | 重置设备信息 |
| POST | `/RestartHulibot` | 重启实例 |
| POST | `/GetDeviceGUID` / `/SetDeviceGUID` | 读取 / 设置设备 GUID |
| POST | `/GetGUIDBackups` / `/CreateGUIDBackup` / `/RestoreGUIDBackup` | GUID 备份管理 |
| POST | `/GetPlatformInfo` | 平台信息 |
| POST | `/GetLinuxMAC` / `/SetLinuxMAC` | Linux MAC 读写 |
| POST | `/GetLinuxMachineId` | Linux machine-id |
| POST | `/ComputeLinuxGUID` | 计算 Linux GUID |
| POST | `/GetLinuxMachineInfoBackups` / `/CreateLinuxMachineInfoBackup` / `/RestoreLinuxMachineInfoBackup` | Linux 设备信息备份 |
| POST | `/ResetLinuxDeviceID` | 重置 Linux 设备标识 |
| POST | `/GetMacGUIDInfo` / `/GetMacHardwareInfo` | macOS 设备信息 |
| POST | `/SetMacMachineId` | 设置 macOS machine-id |
| POST | `/GetMacInfoBackups` / `/CreateMacInfoBackup` / `/RestoreMacInfoBackup` | macOS 设备信息备份 |
| POST | `/ResetMacDeviceID` | 重置 macOS 设备标识 |

### 6.4 OneBot 配置 `/OB11Config`

| 方法 | 路径 | 作用 |
|---|---|---|
| POST | `/GetConfig` | 读取配置 |
| POST | `/SetConfig` | 保存配置 |
| GET | `/ExportConfig` | 导出配置 |
| POST | `/ImportConfig` | 导入配置 |

### 6.5 核心配置 `/HulibotConfig`

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/GetConfig` | 读取主配置 `hulibot.json` |
| POST | `/SetConfig` | 保存主配置 |
| GET | `/GetUinConfig` | 读取账号配置 `hulibot_<uin>.json` |
| POST | `/SetUinConfig` | 保存账号配置 |

未登录时读写回退到主配置，修改会同时写入所有已存在的账号配置，保证登录后不丢改动。写入采用「临时文件 + rename」的原子方式，并解析软链目标。

### 6.6 WebUI 配置 `/WebUIConfig`

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/GetConfig` | 读取端口 / 访问控制 / 限流等 |
| POST | `/UpdateConfig` | 更新配置 |
| GET | `/GetDisableWebUI` | 查询是否禁用 WebUI |
| POST | `/UpdateDisableWebUI` | 启用 / 禁用 WebUI |
| GET | `/GetClientIP` | 当前客户端 IP |
| GET | `/GetSSLStatus` | SSL 证书状态 |
| POST | `/UploadSSLCert` | 上传证书 |
| POST | `/DeleteSSLCert` | 删除证书 |

### 6.7 日志与终端 `/Log`

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/GetLog` | 读取日志文件 |
| GET | `/GetLogList` | 日志文件列表 |
| GET | `/GetLogRealTime` | 实时日志（SSE） |
| GET | `/terminal/list` | 终端会话列表 |
| POST | `/terminal/create` | 新建终端 |
| POST | `/terminal/:id/close` | 关闭终端 |

### 6.8 文件管理 `/File`

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/list` | 列目录 |
| GET | `/read` | 读文件 |
| POST | `/write` | 写文件 |
| POST | `/create` | 新建文件 |
| POST | `/mkdir` | 新建目录 |
| POST | `/delete` / `/batchDelete` | 删除 |
| POST | `/rename` | 重命名 |
| POST | `/move` / `/batchMove` | 移动 |
| POST | `/download` / `/batchDownload` | 下载 |
| POST | `/upload` | 上传 |
| POST | `/font/upload/webui` / `/font/delete/webui` | WebUI 自定义字体 |
| GET | `/font/exists/webui` | 字体是否存在 |

### 6.9 插件 `/Plugin`

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/List` | 插件列表（含扩展页面） |
| POST | `/SetStatus` | 启用 / 停用 |
| POST | `/Uninstall` | 卸载 |
| GET | `/Config` | 读取插件配置 |
| POST | `/Config` | 保存插件配置 |
| GET | `/Config/SSE` | 配置变更推送 |
| POST | `/Config/Change` | 单个字段变更 |
| POST | `/RegisterManager` | 注册插件管理器 |
| POST | `/Import` | 导入本地插件 |
| GET | `/Icon/:pluginId` | 插件图标 |
| GET | `/Store/List` | 插件商店列表 |
| GET | `/Store/Detail/:id` | 插件详情 |
| POST | `/Store/Install` | 安装商店插件 |
| GET | `/Store/Install/SSE` | 安装进度 |
| GET | `/page/:pluginId/:pagePath` | 打开扩展页面 |

### 6.10 镜像 `/Mirror`

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/List` | 镜像源列表 |
| POST | `/SetCustom` | 设置自定义镜像 |
| POST | `/Test` | 测速 |
| GET | `/Test/SSE` | 测速进度 |

### 6.11 进程与更新

| 方法 | 路径 | 作用 |
|---|---|---|
| POST | `/Process/Restart` | 重启 QQ 进程 |
| POST | `/UpdateHulibot/update` | 更新 hulibot |
| GET/POST/DELETE | `/UpdateHulibot/auth` | 更新源鉴权 |
| POST | `/UpdateHulibot/request` | 发起更新请求 |
| GET | `/UpdateHulibot/status` | 更新状态 |

### 6.12 多实例 `/Instances`

| 方法 | 路径 | 作用 |
|---|---|---|
| POST | `/GetInstances` | 实例列表（端口、运行、登录、昵称） |
| POST | `/Create` | 新建实例并启动 |
| POST | `/Remove` | 停止并移除（目录移到 `/tmp/hulibot-removed/`） |
| ALL | `/Proxy/:name/*` | 代理调用其他实例接口 |

---

## 七、插件系统

### 7.1 目录

```
<workdir>/plugins/<pluginId>/
├── index.mjs          插件入口（构建产物）
├── package.json
└── webui/             扩展页面静态资源

<workdir>/config/plugins/
├── plugins.json       启用状态
└── <pluginId>/
    ├── config.json    插件配置
    └── *.log          插件运行数据
```

### 7.2 生命周期

插件可导出以下钩子，由插件管理器调用：

| 导出 | 作用 |
|---|---|
| `plugin_init(ctx)` | 初始化：挂监听、注册路由、读配置 |
| `plugin_onmessage(ctx, event)` | 收到 OneBot 消息事件 |
| `plugin_onevent(ctx, event)` | 收到其他事件 |
| `plugin_get_config` / `plugin_set_config` | 配置读写 |
| `plugin_config_ui` | 配置界面 schema |
| `plugin_config_controller` / `plugin_on_config_change` | 响应式配置 UI |
| `plugin_cleanup(ctx)` | 卸载清理（应移除监听器、释放资源） |

启用 / 停用插件会触发卸载与重新加载，**清理钩子必须把注册到内核的监听器摘掉**，否则重载后同一个事件会被重复处理。

### 7.3 内置插件

`hulibot-plugin-builtin` 提供：

| 指令 / 功能 | 说明 |
|---|---|
| `#hu` | 查询 hulibot 运行状态 |
| `#红包统计` | 累计 / 今日抢红包数据 |
| 自动抢红包 | 多类型开关、黑白名单、延迟、去重、限流 |
| 抢包通知 | 抢到后私聊通知指定 QQ（可多个） |
| 空间秒赞 | 定时检查好友动态，给新说说点赞（入口在红包设置页下方） |

实现细节见 [docs/抢红包插件实现说明.md](docs/抢红包插件实现说明.md)。

#### 7.3.1 运行稳定性与热重载

内置插件为长期驻留（24×7）设计，所有周期任务都做了防重复、防泄漏与异常兜底：

| 机制 | 说明 |
|---|---|
| 定时器统一登记 | 所有 `setInterval` 都经 `trackTimer` 登记；`plugin_init` / `plugin_cleanup` 调用 `clearLoopTimers()` 统一清理，热重载不会残留多套循环 |
| 重入保护 | 秒赞、发说说、打卡、热门评论、定时删说说、抢红包队列等都用 `running` 标志或 globalThis 共享锁互斥，上一轮未完成时跳过本轮 |
| 异常隔离 | 每个定时器回调、消息监听、事件回调都有 try/catch，单条消息或单轮任务抛错不会中断整体运行或冒泡到内核 |
| 容量上限 | 红包去重 `seen`、已结算 `settled`、`vipLevelCache`、抢包队列等均有上限，长期运行不会无限增长 |
| 日志裁剪 | 红包探针日志等按大小截断（超 2MB 只保留末尾），避免写满磁盘 |
| 会话自愈 | 未登录时每 5 秒探测一次会话，登录后自动挂载监听并激活群会话，探测失败只记录不抛出 |

修改插件源码后无需重启整个 QQ，可在 WebUI 或面板对插件执行「禁用 → 启用」触发热重载（会重新 import 模块并重跑 `plugin_init`）。

### 7.4 插件商店与发布

插件商店索引存放在本仓库的 `plugins` 分支，文件为 `plugins.v4.json`：

```json
{
  "version": "1",
  "updateTime": "2026-11-16T00:00:00.000Z",
  "plugins": [
    {
      "id": "hulibot-plugin-builtin",
      "name": "内置插件",
      "version": "1.0.0",
      "description": "hulibot 内置插件",
      "author": "hulibot",
      "downloadUrl": "https://github.com/huliaiya/hulibot/releases/download/plugin-xxx/hulibot-plugin-builtin.zip",
      "tags": ["官方", "内置"],
      "minVersion": "0.0.1"
    }
  ]
}
```

WebUI 的插件商店从 `https://raw.githubusercontent.com/huliaiya/hulibot/plugins/plugins.v4.json` 读取索引（GitHub 不可达时自动走镜像），点击安装会下载 `downloadUrl` 指向的 zip 并解压到 `<workdir>/plugins/<id>/`，插件自带的 `data/` 目录在升级时会保留。

发布插件到商店有两种方式：

- 自动：在 Actions 页面运行 `Release` 工作流并勾选插件目标，填写 id / 名称 / 版本 / 描述等。留空下载地址时，工作流会构建内置插件、上传到 `plugin-<id>-v<version>` 标签的 Release，再调用 `.github/scripts/update-plugin-index.mjs` 更新 `plugins` 分支索引。
- 手动：把插件 zip 上传到你自己的 Release，然后运行同一个工作流的插件目标并在「自定义下载地址」里填 zip 地址，工作流只更新索引。

工作流提交索引时会直接推送 `plugins` 分支，索引更新后各实例在插件商店刷新即可看到新版本。

完整机制、字段说明与手动发布步骤见 [docs/插件商店与plugins分支.md](docs/插件商店与plugins分支.md)。

---

## 八、配置与数据

### 8.1 文件清单

| 文件 | 位置 | 说明 |
|---|---|---|
| `webui.json` | `<workdir>/config/` | 端口、token、主题、访问控制（面板对外唯一入口使用主实例的这份） |
| `webui-runtime.json` | `<workdir>/config/` | 实例内部运行时端口与进程号 |
| `hulibot.json` | `<workdir>/config/` | 核心配置（日志级别、抓包后端、bypass） |
| `hulibot_<uin>.json` | `<workdir>/config/` | 账号级核心配置 |
| `onebot11_<uin>.json` | `<workdir>/config/` | OneBot 网络端点配置 |
| `plugins.json` | `<workdir>/config/` | 插件启用状态 |
| `passkey.json` | `<workdir>/config/` | Passkey 公钥 |
| `login-roster.json` | `<workdir>/config/` | 登录过的账号名单（快捷登录兜底） |

`hulibot.json`、`onebot11.json`、`hulibot_protocol.json`、`plugins/`、`plugins.json` 在多实例间是软链接关系，指向主实例的那一份。

### 8.2 环境变量

| 变量 | 作用 |
|---|---|
| `HULIBOT_WORKDIR` | 实例工作目录（配置、插件、缓存） |
| `HULIBOT_QUICK_ACCOUNT` | 启动时快速登录的账号 |
| `HULIBOT_QUICK_PASSWORD` | 密码登录回退（明文，仅内存使用） |
| `HULIBOT_QUICK_PASSWORD_MD5` | 密码登录回退（MD5） |
| `HULIBOT_DISABLE_BYPASS` | 设为 `1` 时跳过 bypass 启用 |
| `HULIBOT_QQ_BINARY` | QQ 可执行文件路径 |
| `HULIBOT_ENABLE_VERBOSE_LOG` | 设为 `1` 打开原生层详细日志 |

安装脚本相关变量（仅 `install.sh` 使用）：

| 变量 | 作用 |
|---|---|
| `HULIBOT_DIR` | 数据目录，默认 `/opt/hulibot` |
| `HULIBOT_REPO` | 预编译包仓库，默认 `huliaiya/hulibot` |
| `HULIBOT_TAG` | 预编译包版本，默认 `latest`；Release 内的 `install.sh` 会固定为当前版本 |
| `HULIBOT_DOWNLOAD_URL` | 直接指定 `Hulibot.Shell.zip` 地址，优先级最高 |
| `HULIBOT_DOCKER_DIR` | Docker 部署目录（独立脚本无源码时），默认 `/opt/hulibot-docker` |
| `HULIBOT_IMAGE` | Docker 镜像名，默认 `hulibot:0.0.1` |
| `GITHUB_PROXY` | GitHub 下载加速前缀，作用于预编译包与 QQ 安装包 |
| `NPM_REGISTRY` / `PNPM_HOME` | npm 镜像与 pnpm 安装目录 |
| `HULIBOT_VERIFY_HASHES` | 设为 `1` 时下载产物哈希不符或缺少校验清单直接中止（更严格） |
| `HULIBOT_WEBUI_SECRET_KEY` | 安装时指定 WebUI token；默认随机生成（不再使用弱口令） |

### 8.3 运行数据

| 目录 | 内容 |
|---|---|
| `<workdir>/logs` | 实例日志 |
| `<workdir>/cache` | 二维码等缓存 |
| `$HOME/.config/QQ` | QQ 账号数据（按实例隔离） |

---

## 九、常见问题

**日志出现「未找到对应版本的偏移数据」**

说明当前 QQ 版本没有内置发包/收包偏移表，只影响抓包与原生发包能力，登录和普通收发不受影响。此时 bypass 类开关会被自动跳过，不会导致崩溃。

**开了「反检测」后实例起不来**

旧版本会因为缺少偏移数据让 worker 段错误退出。当前版本已在启用前检查偏移表，缺失时只打一条警告并跳过。

**实例显示「未登录」但机器人还在回消息**

QQ 推送 `status=20` 时只代表客户端状态展示变化（隐身、后台休眠等），不代表会话失效。判断在线应以是否能正常收发消息为准。

**快速登录点了失败**

QQ 在令牌失效后会把账号从本地快捷登录列表里删掉。hulibot 会用 `login-roster.json` 把账号补回列表，点击后如果服务端仍拒绝，会提示「登录态已失效，请重新登录」，此时需要扫码。

**端口被占用**

实例内部监听端口由面板自动分配，被占用时会顺延，实际端口写在 `webui-runtime.json`；对外访问始终是面板的 1314 入口，实例页显示的只是内部端口，不影响使用。

---

## 十、许可

本项目保留上游的原始 `LICENSE` 文件（Copyright © 2024 Mlikiowa），
包括其中的授权名称、版权声明和全部条款，未做任何修改。

主要约束：

- 禁止未经许可的使用、复制、修改、分发；
- 允许在保留完整协议与版权声明的前提下再分发；
- 允许为再分发做小幅修改，但**修改后的代码不得公开发布**；
- 禁止商用。

个人自用属于「不公开发布的小幅修改」，请勿上传到公开仓库或群文件。
