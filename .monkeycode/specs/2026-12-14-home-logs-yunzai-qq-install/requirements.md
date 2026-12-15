# Requirements: 首页日志聚合、云崽终端标签、QQ 协议端独立安装

## 1. Introduction

本需求调整 Android 客户端的日志呈现与 LinuxQQ 协议端的安装/启动编排：

1. 首页"实时输出"聚合全部运行日志，取消按来源分类。
2. 终端页新增"云崽"标签，查看 TRSS-Yunzai 运行日志。
3. 管理面板从 QQ 协议端解耦，始终独立启动。
4. LinuxQQ 协议端首次安装改为按需触发，首次进入只启动运行环境。

## 2. Glossary

- **运行环境（Runtime）**：Android 前台服务 `HulibotService` 在 proot 内启动的 rootfs 环境，含 Node、Python、Redis、WebUI 面板等。
- **管理面板（WebUI Panel）**：监听端口 1314 的 Web 管理服务，设置页读写配置、安装按钮、健康检查均依赖它。
- **LinuxQQ 协议端**：官方 LinuxQQ（QQNT）本体，hulibot Shell 注入其内运行，负责 QQ 登录与消息收发。
- **应用运行日志**：由 Android 和各组件写入 `hulibot.log` 的日志。
- **机器人运行日志**：hulibot Shell 的 `logSubscription` 通过 SSE `/Log/GetLogRealTime` 推送的日志。
- **软件运行日志**：运行环境内 shell/插件/工具进程产生的日志，含 `instance.log`。
- **云崽日志**：TRSS-Yunzai 运行日志 `logs/trss.log`。
- **QQ 安装**：`provision-qq` 下载并安装 LinuxQQ deb 包、注入 hulibot Shell 的过程。

## 3. Requirements

### Requirement 1: 首页实时输出聚合全部运行日志

**User Story:** AS 用户，I want 首页"实时输出"直接显示全部运行日志，so that 无需切换分类即可掌握软件与机器人状态。

- R1.1 首页"实时输出"区域 SHALL 同时呈现应用运行日志、机器人运行日志与软件运行日志，按时间顺序合并为单一时间线。
- R1.2 首页"实时输出"区域 SHALL NOT 提供"全部 / 应用运行日志 / 机器人运行日志"的分类切换。
- R1.3 当任一日志源产生新内容时，系统 SHALL 在 2 秒内将新内容刷新到首页"实时输出"区域。
- R1.4 系统 SHALL 保留现有的"自动滚动"与"清空"能力。
- R1.5 合并后的日志行数超过 `MAX_LOG_LINES` 时，系统 SHALL 仅保留最新 `MAX_LOG_LINES` 行。

### Requirement 2: 终端页新增云崽日志标签

**User Story:** AS 用户，I want 在终端页切换到"云崽"标签查看云崽运行日志，so that 无需离开软件即可排查云崽问题。

- R2.1 终端页 SHALL 提供三个标签：Shell、AstrBot、云崽。
- R2.2 用户选择"云崽"标签时，系统 SHALL 在 rootfs 的 `/data/tools/trss-yunzai` 目录启动一个可交互 PTY 终端，用户 SHALL 能通过输入框向该终端发送命令（如 `node .` 启动云崽、`node . stop` 停止）。
- R2.3 "云崽"标签 SHALL 保持输入框与快捷按钮可见（与 Shell 终端一致）；AstrBot 标签保持纯日志、隐藏输入框。
- R2.4 云崽终端 SHALL 实时回显命令输出（含颜色），复用 Shell 的 PTY 输出/清理机制。
- R2.5 切换到云崽标签 SHALL 停止 AstrBot 日志轮询；切换到 AstrBot SHALL 停止交互 PTY 会话，避免串台。
- R2.6 新增"随运行环境自动启动"开关（默认关闭），打开后面板就绪时 SHALL 自动启动已安装的云崽。

### Requirement 3: 管理面板从 QQ 协议端解耦，按需启动

**User Story:** AS 用户，I want 管理面板与 QQ 协议端相互解耦，且首次进入只安装运行环境，so that 我可以在需要时按需启动面板。

- R3.1 首次进入应用时 SHALL 只解压安装运行环境，SHALL NOT 启动管理面板、SHALL NOT 安装 QQ 协议端（仅安装模式）。
- R3.1a 用户点击首页「打开面板」按钮时，系统 SHALL 按需拉起运行环境与独立面板（Node 进程，端口 1314）。
- R3.1b 管理面板进程启动后 SHALL 在 rootfs 内以 Node 独立进程常驻，与 QQ 协议端的启停相互独立。
- R3.2 LinuxQQ 协议端的启停 SHALL 与管理面板的启停相互独立：协议端开关 SHALL NOT 影响面板进程。
- R3.3 Shell SHALL 保留 `HULIBOT_PANEL_ONLY` 分支供独立面板进程使用，并新增 `HULIBOT_NO_WEBUI` 分支供 QQ 协议端进程跳过其内的 WebUI。
- R3.4 健康检查 SHALL 继续以面板端口 1314 为判据。
- R3.5 协议端开启时，系统 SHALL 在面板独立运行的同时按需启动 LinuxQQ 协议端。
- R3.6 协议端关闭或安装前，QQ 登录与消息收发相关接口 SHALL 返回"协议端未就绪"，面板其余功能 SHALL 正常。

### Requirement 4: LinuxQQ 协议端按需安装，首次进入只启动运行环境

**User Story:** AS 用户，I want 首次进入软件不自动安装 LinuxQQ，so that 我可以在需要时通过设置页手动安装。

- R4.1 首次启动运行环境 SHALL NOT 自动下载或安装 LinuxQQ 协议端。
- R4.2 设置页 SHALL 提供"安装 / 重新安装 LinuxQQ 协议端"按钮。
- R4.3 用户点击安装按钮时，系统 SHALL 触发 `provision-qq` 安装流程，并显示安装进度或结果。
- R4.4 安装成功后，系统 SHALL 记录安装标志，后续启动 SHALL 直接启动已安装的协议端（在协议端开关开启的前提下）。
- R4.5 协议端开关关闭时，系统 SHALL NOT 启动 LinuxQQ 协议端进程，即使已安装。
- R4.6 协议端未安装时，协议端开关 SHALL 呈关闭状态；点击开关打开时 SHALL 提示"请先安装 LinuxQQ 协议端"。
- R4.7 安装按钮的安装触发 SHALL 通过面板 API 调用，面板在线与离线时 SHALL 给出明确状态提示。

## 4. Parser / Serializer Requirements

- P1 `hulibot.json` 的解析 SHALL 兼容现有 json5 带注释格式（沿用 `writeQqEnabledOffline` 的容错逻辑）。
- P2 新增的 `qqInstalled` 标志 SHALL 以布尔值写入 `hulibot.json`，解析缺省时 SHALL 视为 false。
- P3 云崽日志纯文本 SHALL 按行读取，日志不存在时 SHALL 返回空字符串而非抛错。

## 5. Traceability

| Requirement | 主要改动文件 |
| --- | --- |
| R1 | `MainActivity.java`（首页日志聚合、移除分类） |
| R2 | `MainActivity.java`（终端标签、云崽轮询） |
| R3 | `start.sh`、`base.ts`、`HulibotService.java` |
| R4 | `start.sh`、`provision-qq.sh`、`MainActivity.java`、`PanelClient.java`、后端 Tools API |
