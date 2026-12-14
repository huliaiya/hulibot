# Design: 首页日志聚合、云崽终端标签、QQ 协议端独立安装

Feature Name: home-logs-yunzai-qq-install
Updated: 2026-12-14

## 1. Description

本设计落实 requirements.md 的 15 项需求，分三条主线：

1. 首页"实时输出"从三态分类改为单一聚合时间线。
2. 终端页新增"云崽"标签，读取 `logs/trss.log`。
3. 管理面板从 QQ 进程解耦为常驻独立 Node 进程；LinuxQQ 协议端改为按安装标志 + 开关按需启动；Android 设置页新增安装按钮。

## 2. Architecture

### 2.1 进程模型（改动核心）

改动前：协议端开 → QQ 进程内启动面板；协议端关 → Node 独立面板。二者互斥。

改动后：面板始终由独立 Node 进程托管，QQ 进程只做协议端。

```mermaid
graph TD
    A[HulibotService.bootRuntime] --> B[ProotLauncher.start /start.sh]
    B --> C[start.sh 启动编排]
    C --> D[启动 Redis]
    C --> E[Node 独立进程: hulibot.mjs]
    E --> F[WebUI 面板 端口1314 常驻]
    C --> G{qqInstalled 且 qqEnabled?}
    G -- 是 --> H[启动 QQ 协议端 设置 HULIBOT_NO_WEBUI=1]
    G -- 否 --> I[不启动 QQ, 保持面板]
    H --> J[QQ 进程仅做登录/消息, 不再 InitWebUi]
    F --> K[首页聚合日志 / 设置页 / 安装 API 均可用]
```

### 2.2 日志共享模型

进程拆分后，日志不再依赖进程内 `logSubscription` 跨模块传递，统一以文件为媒介：

- 应用日志：`hulibot.log`（Android 与各组件写入）。
- 机器人日志：Shell/QQ 进程的 `logSubscription` 写入日志文件；面板 SSE `/Log/GetLogRealTime` 由独立面板进程从日志文件 tail 推送。
- 云崽日志：`logs/trss.log`。
- 首页聚合：在客户端把 `hulibot.log` + 机器人日志 + 软件日志按时间戳合并去重。

## 3. Components and Interfaces

### 3.1 Android: MainActivity.java

- **首页日志聚合（R1）**
  - 删除 `homeLogMode` 及 `HOME_LOG_MODE_NAMES` 分类逻辑（`showHomeLogModePicker`、`buildHomeLogText` 的三态分支）。
  - 新增 `buildMergedHomeLogText(appLog, botLog)`：按行时间戳排序合并，去重，截断到 `MAX_LOG_LINES`。
  - `tick()` 始终读取 `RuntimeLog.tail` 并消费 `botLogBuffer`，不再按模式跳过。
  - 保留"自动滚动""清空"；首页设置行的"首页日志输出"入口移除。

- **终端第三标签（R2）**
  - 新增 `terminalTrssTab`，`terminalSessionTab("云崽", ...)`。
  - `switchTerminalMode` 从 boolean 改为枚举 `TerminalMode { SHELL, ASTRBOT, TRSS }`。
  - 新增 `trssLogBuffer`、`trssLogOffset`、`ensureTrssLogPolling()`、`trssLogTick()`，仿 `astrbotLogTick`，请求新增的 `/Tools/TRSS/log`。
  - 切换标签时停掉其余两路的轮询（R2.6）。

- **安装按钮（R4）**
  - 在"LinuxQQ 协议端"开关行下新增 `Miui.pillButton("安装 / 重新安装 LinuxQQ 协议端")`。
  - 点击调用 `PanelClient.installQqProtocol(token)`（新增，`POST /Tools/qq-protocol/install`）；面板离线时提示"请先启动运行环境"。
  - `applyQqProtocolEnabled(true)` 前若 `!qqInstalled` 则提示先安装并把开关复位。

### 3.2 rootfs: start.sh

- 拆掉 `qq_protocol_enabled` 的 panel-only 分支，改为无条件启动面板：
  ```
  start_redis || true
  node /opt/hulibot/shell/hulibot.mjs &   # 独立面板进程，端口1314
  PANEL_PID=$!
  ```
- 新增 `qq_should_start()`：读取 `hulibot.json` 的 `qqInstalled` 与 `qqEnabled`，两者皆为 true 才启动 QQ。
- QQ 启动命令注入 `HULIBOT_NO_WEBUI=1`，并把 `exec` 改为后台启动 + `wait`（保持前台服务存活）。
- QQ 未安装时写日志提示"请在设置中安装 LinuxQQ 协议端"，`start.sh` 正常退出前 `wait $PANEL_PID` 保持面板存活。

### 3.3 Shell: packages/hulibot-shell/base.ts

- 保留 `HULIBOT_PANEL_ONLY === '1'` 分支：独立面板进程据此只启动 WebUI、不加载 QQ 原生模块（`start.sh` 给面板进程注入该变量）。
- 新增 `HULIBOT_NO_WEBUI === '1'` 判断：QQ 进程跳过其内的 `InitWebUi`（`base.ts:734`），只做协议端，避免与独立面板争用 1314。
- QQ 进程保留 `logSubscription` 与控制台输出；`ProotLauncher` 把两进程 stdout 统一写入 `hulibot.log`，供首页聚合。

### 3.4 后端: tools_manager.ts / api/Tools.ts / router/Tools.ts

- 新增 `readTrssLog(offset, maxBytes)`，仿 `readAstrbotLog`，路径 `TRSS_DIR/logs/trss.log`，未安装时返回空 chunk。
- 新增 `TRSS_DIR` 已存在（`tools_manager.ts:48`）。
- `Tools.ts` 新增 `GetTrssLogHandler`，路由 `GET /Tools/TRSS/log`。
- 新增 `installQqProtocol()` 与 `POST /Tools/qq-protocol/install`：调用 `provision-qq`，写 `qqInstalled=true` 到 `hulibot.json`，返回任务状态。

### 3.5 Android: PanelClient.java

- 新增 `trssLog(token, offset)`、`installQqProtocol(token)` 封装上述 API。

## 4. Data Models

`hulibot.json` 新增字段（沿用现有 schema 容错）：

| 字段 | 类型 | 默认 | 含义 |
| --- | --- | --- | --- |
| `qqInstalled` | Boolean | false | LinuxQQ 协议端是否已安装 |
| `qqEnabled` | Boolean | true（现有） | 协议端开关 |

- 首次进入：`qqInstalled=false` → 只启动面板/运行环境，不装 QQ。
- 点安装按钮：`qqInstalled=true`。
- 启动 QQ 条件：`qqInstalled && qqEnabled`。

## 5. Correctness Properties

1. 面板端口 1314 在正常运行环境下始终可达，与 qqEnabled/qqInstalled 无关。
2. QQ 进程与面板进程不争用 1314 端口（QQ 进程 `HULIBOT_NO_WEBUI=1`）。
3. QQ 进程启动的充要条件是 `qqInstalled=true && qqEnabled=true`。
4. 首页日志时间线单调递增、无重复行、行数 ≤ `MAX_LOG_LINES`。
5. 终端三标签在任一时刻最多一路日志轮询在运行。
6. 云崽未安装/无日志时，云崽标签稳定显示提示，不抛异常。

## 6. Error Handling

- 面板启动失败：Shell 保持进程存活并记录日志（沿用现有 panel-only 的兜底策略）。
- QQ 下载失败：写 `.qq-provision-failed` 标记，10 分钟内不重试，安装按钮反馈失败原因。
- 配置文件 json5 解析失败：沿用 `writeQqEnabledOffline` 的容错，提示"启动运行环境后在设置中修改"。
- 日志 API 失败：对应标签显示"日志读取失败"，不影响其他标签。

## 7. Test Strategy

- **单元**：`buildMergedHomeLogText` 的合并排序/去重/截断；`qq_should_start` 的真值表；`readTrssLog` 的 offset 边界。
- **集成**：脚本级验证 `start.sh` 在四种 (qqInstalled, qqEnabled) 组合下的进程启动情况。
- **APK 校验**：按既有流程 dexdump/grep 确认新方法进入 classes.dex；`apksigner verify` 确认签名指纹不变。
- **真机**：首页聚合日志刷新、云崽标签切换、首次安装流程需用户回传截图确认（本地仅能按 dp 画示意图自检版式）。

## 8. References

[^1]: `android/app/src/main/java/com/hulibot/app/MainActivity.java:L89-L90, L995-L996, L1152, L1341, L3432` - 首页日志模式、终端标签、日志拼接、协议端开关
[^2]: `android/rootfs/start.sh:L89-L199` - 协议端开关与进程编排
[^3]: `packages/hulibot-shell/base.ts:L654-L672, L734` - panel-only 分支与进程内 WebUI 启动
[^4]: `packages/hulibot-webui-backend/src/tools/tools_manager.ts:L284-L304` - readAstrbotLog 参考实现
[^5]: `android/app/src/main/java/com/hulibot/app/PanelClient.java:L824` - installTool 参考封装
