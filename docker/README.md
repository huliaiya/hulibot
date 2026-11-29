# hulibot Docker 部署

hulibot 的 Docker 部署方式。另一种部署方式是原生一键脚本，见项目根目录的 `install.sh` 和 `README.md`。

`install.sh` 是统一入口，会自动识别系统环境：原生可用时默认原生部署，原生不可用（Alpine/musl、内存不足、无包管理器）且已装 Docker 时自动改用 Docker，也可用 `--docker` 强制容器部署。

```bash
sudo bash install.sh --docker   # 自动生成 compose 配置、构建并启动容器
sudo bash install.sh --update   # 重新构建并重启
sudo bash install.sh --uninstall
```

## 支持矩阵

| 目标 | 状态 | 说明 |
|---|---|---|
| `linux/amd64`（x86_64） | ✅ | 主架构 |
| `linux/arm64`（aarch64） | ✅ | 服务器 / 树莓派 / 鲲鹏等 |
| **宿主机是 Alpine** | ✅ | 容器内是 Debian，自带 glibc，Alpine 上的 Docker 正常跑 |
| **基础镜像是 Alpine** | ❌ | 见下方「为什么不做 Alpine 基础镜像」 |
| Windows / macOS | ❌ | 请用虚拟机或 WSL2 里的 Docker |

## 为什么不做 Alpine 基础镜像

LinuxQQ 是 Electron 应用，强依赖 glibc。实测（LinuxQQ 3.2.35 arm64 + Alpine 3.21 + `gcompat`）：

```
Error relocating /opt/QQ/qq: posix_fallocate64: symbol not found
Error relocating /opt/QQ/qq: unsupported relocation type 1032
```

`gcompat` 补不齐 glibc 的 `posix_fallocate64`，musl 的加载器也不支持 Electron 用到的
AArch64 TLS 重定位类型，进程直接起不来。这不是装几个 `.so` 能解决的问题。

因此镜像固定基于 `debian:bookworm-slim`。**Alpine 做宿主机没有任何问题**，
容器里跑的是完整 Debian 用户态，和宿主机发行版无关。

---

## 快速开始

```bash
# 1. 进入项目目录
cd hulibot

# 2. 构建并启动（首次构建 10~20 分钟，会编译 WebUI + 下载 QQ）
docker compose up -d --build

# 3. 看日志，拿 WebUI 地址和 token
docker logs -f hulibot
```

如果手里只有 `install.sh`（没有源码），执行 `sudo bash install.sh --docker` 即可：脚本会下载源码到 `/opt/hulibot-docker`（可用 `HULIBOT_DOCKER_DIR` 覆盖）并完成构建启动。

日志里会出现：

```
[hulibot] 启动中...
[hulibot] 数据目录: /data
[hulibot] [WebUi] WebUi Token: xxxxxxxx
[hulibot] [WebUi] WebUi User Panel Url: 127.0.0.1:1314/webui?token=xxxxxxxx
```

浏览器打开 `http://服务器IP:1314/webui?token=xxxxxxxx`：

1. 首次登录会强制修改 WebUI 密码；
2. 进入「QQ 登录」扫码；
3. 进入「网络配置 → 新建 → WebSocket 客户端」，填你机器人框架的地址。

Docker 与原生安装产出的 `Hulibot.Shell.zip` 使用同一份构建产物；WebUI 的「更新 hulibot」在容器模式下会写更新请求文件，由容器内的 `docker/host-updater.sh` 与 `hulibot-updater.timer` 在宿主机侧完成替换，容器本身不需要重新 `build`。

## 接入框架

在 WebUI 里新建 **WebSocket 客户端（反向 WS）**：

| 框架 | 地址 |
|---|---|
| NoneBot2 | `ws://127.0.0.1:8080/onebot/v11/ws` |
| Koishi | `ws://127.0.0.1:5140/onebot` |
| AstrBot | `ws://127.0.0.1:6199/ws` |
| LangBot | 按 LangBot 给出的 OneBot v11 地址 |

> 如果框架也在 Docker 里，`127.0.0.1` 要换成容器名，或让两个容器加入同一个 network。

## 端口

| 端口 | 用途 |
|---|---|
| 1314 | WebUI（扫码、配置、日志） |
| 3000 / 3001 / 3002 | OneBot HTTP / WS，按你的配置使用 |

## 数据持久化

`docker-compose.yml` 默认挂载：

| 宿主机 | 容器内 | 内容 |
|---|---|---|
| `./data` | `/data` | 配置、日志、插件、缓存 |
| `./qq-config` | `/root/.config/QQ` | QQ 登录态 |

不挂 `qq-config` 的话，容器重建就要重新扫码。

## 多架构构建

```bash
# 当前机器架构，本地使用
bash docker/build.sh

# 指定架构
PLATFORMS=linux/arm64 bash docker/build.sh

# 多架构 + 推到自己的 registry
PUSH=1 TAG=registry.example.com/you/hulibot:0.0.1 bash docker/build.sh
```

多架构构建需要 `docker buildx`，并且 `--push` 不能和本地 `--load` 同时用。

## 更新

在项目目录执行：

```bash
./update.sh
```

它会 `git pull`、重新构建镜像并重启容器，`./data` 和 `./qq-config` 不会动。

`update.sh` 会顺带安装一个 systemd timer（`hulibot-updater.timer`）。安装后也可以直接在 WebUI 的
「系统信息 → hulibot 版本」里点击版本号，选择更新方式后一键触发宿主机更新。更新任务通过
`./data/update-request` 和 `./data/update-status.json` 传递，不需要把 Docker socket 暴露给容器。

首次手动执行一次 `sudo ./update.sh` 即可完成更新助手的安装。

```bash
# 不改代码，只用当前源码重新构建
./update.sh --no-pull

# 以后把镜像推到 registry 后，可直接拉取
HULIBOT_IMAGE=registry.example.com/you/hulibot:0.0.1 ./update.sh --pull
```

原生安装的更新：

```bash
# 下载模式：重新拉取最新预编译包（免编译）
sudo bash install.sh --update

# 源码模式：拉取源码后重新编译
git pull --ff-only
sudo bash install.sh --update

# 安装指定版本
sudo HULIBOT_TAG=v1.0.0 bash install.sh --download
```

## 构建参数

| 参数 | 默认值 | 说明 |
|---|---|---|
| `HULIBOT_VERSION` | `0.0.1` | 写进 WebUI 的版本号 |
| `NPM_REGISTRY` | `https://registry.npmmirror.com` | npm 镜像 |
| `QQ_DEB_URL` | 空 | 手动指定 LinuxQQ 安装包 |
| `GITHUB_PROXY` | 空 | QQ 安装包的 GitHub 加速前缀 |

QQ 安装包获取逻辑：

1. 有 `QQ_DEB_URL` 就用它；
2. 否则查 `a1515333102/QQ-Releases` 最新 Release，按 `amd64` / `arm64` 选 `.deb`；
3. 再失败就用内置直链 `qqdl.gtimg.cn`。

服务器拉 GitHub 慢时：

```bash
QQ_DEB_URL="https://你的镜像/linuxqq_3.2.35-54395_amd64.deb" docker compose build
```

## 常见问题

**Q: 构建时 `pnpm install` 报 `ttf2woff2` gyp 错误？**
不影响，那是字体压缩的可选依赖，WebUI 构建不依赖它。

**Q: 容器起来后一直重启？**
先看 `docker logs hulibot`。常见原因：
- QQ 安装包下载不完整（重新 build）
- 内存不足（建议 ≥ 1.5G，`shm_size: 256mb` 已配置）
- 端口被占用

**Q: WebUI 打不开？**
- 确认 `docker ps` 里端口映射存在
- 云服务器安全组放行 1314
- 不要直接暴露公网，至少设置强密码，最好套 Nginx + HTTPS

**Q: 能不用 `--no-sandbox` 吗？**
容器内以 root 运行，Electron 必须关沙箱，否则起不来。

**Q: 更新怎么办？**
在项目目录执行 `./update.sh`，会拉取最新代码、重新构建并重启，数据目录不变。
原生安装用 `git pull --ff-only && sudo bash install.sh --update`。
