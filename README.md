# hulibot

基于上游最后一份完整源码修改的 QQ 机器人协议端，当前版本 `0.0.1`。
品牌、包名、环境变量、目录结构已整体改为 hulibot，功能逻辑与上游一致。

仓库：<https://github.com/huliaiya/hulibot>

提供两种部署方式：

- **Docker**：`linux/amd64` / `linux/arm64`，宿主机是 Alpine 也能跑
- **原生一键脚本**：Debian/Ubuntu、RHEL 系，`x86_64` / `aarch64`，自动配置 systemd

> 上游仓库已于 2026-11-12 被清空（最后提交里出现 `DMCA notice`）。
> 本项目基于上游最后一份完整源码（commit `72912f29`）修改，当前版本 `0.0.1`。
> **仅供个人自用，请勿公开分发。**

## 方式一：Docker

```bash
docker compose up -d --build
docker logs -f hulibot
```

日志里会打印 WebUI 地址和 token（默认端口 `1314`），浏览器打开后扫码登录即可。

更新已部署的容器：

```bash
./update.sh
```

多架构构建、端口、数据目录、Alpine 说明见 [docker/README.md](docker/README.md)。

## 方式二：原生一键脚本（不用 Docker）

支持：

| 系统 | 包管理器 |
|---|---|
| Debian / Ubuntu | apt |
| RHEL / Fedora / Rocky / AlmaLinux | dnf / yum |
| Alpine | ❌ 请用 Docker（LinuxQQ 依赖 glibc） |

```bash
# 在源码根目录执行
sudo bash install.sh

# 已经有编译产物，跳过编译
sudo bash install.sh --no-build

# 强制重新编译
sudo bash install.sh --build

# 拉取最新代码并重新编译部署
sudo bash install.sh --update

# 卸载（保留 /opt/hulibot 数据）
sudo bash install.sh --uninstall

# 卸载并删除数据
sudo bash install.sh --uninstall --purge
```

脚本会完成：

1. 安装 Xvfb、GTK3、NSS 等 LinuxQQ 运行依赖
2. 下载并安装 LinuxQQ（按 CPU 架构自动选择 deb/rpm）
3. 编译 WebUI + Shell（Node 22 / pnpm，缺 Node 时自动装到 `/opt/node-v22.23.5`）
4. 部署到 `/opt/QQ/resources/app/app_launcher/hulibot`
5. 把 QQ 启动入口指向 hulibot，并备份原始 `package.json`
6. 写入 `hulibot.service`，设置开机自启

安装后的管理命令：

```bash
hulibot start | stop | restart | status
hulibot logs      # 实时日志
hulibot token     # 查看 WebUI token
hulibot webui     # 打印 WebUI 地址
```

数据目录：`/opt/hulibot`（config / logs / cache / plugins）

## 目录

```
.
├── install.sh                 原生一键安装 / 卸载脚本
├── Dockerfile                 多阶段构建（编译 + QQ 运行环境）
├── docker-compose.yml         开箱即用的 compose
├── docker/
│   ├── build.sh               本机 / 多架构构建脚本
│   ├── entrypoint.sh          容器入口（Xvfb + QQ）
│   ├── loader.cjs             QQ 启动入口 → hulibot
│   └── README.md              Docker 部署文档
├── packages/                  上游 monorepo 源码
└── tools/rename-brand.mjs     品牌改名脚本
```

## 二次改名

```bash
node tools/rename-brand.mjs 新名字
```

脚本只替换显示层（日志前缀、WebUI 标题、页面文案、OneBot `app_name`）。
当前内部命名、包名、环境变量已经是 hulibot，`rename-brand.mjs` 不会动它们。

## 许可

本项目保留上游的原始 `LICENSE` 文件（Copyright © 2024 Mlikiowa），
包括其中的授权名称、版权声明和全部条款，未做任何修改。

主要约束：

- 禁止未经许可的使用、复制、修改、分发；
- 允许在保留完整协议与版权声明的前提下再分发；
- 允许为再分发做小幅修改，但**修改后的代码不得公开发布**；
- 禁止商用。

个人自用属于「不公开发布的小幅修改」，请勿上传到公开仓库或群文件。
