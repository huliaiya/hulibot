# 需求实施计划

- [x] 1. 后端：新增云崽日志与 QQ 协议端安装 API
   - [x] 1.1 在 `tools_manager.ts` 新增 `readTrssLog(offset, maxBytes)`，路径 `TRSS_DIR/logs/trss.log`，仿 `readAstrbotLog`（R2.2、P3）
   - [x] 1.2 在 `api/Tools.ts` 新增 `GetTrssLogHandler`，在 `router/Tools.ts` 挂载 `GET /Tools/TRSS/log`（R2.2）
   - [x] 1.3 在 `tools_manager.ts` 新增 `installQqProtocol()`：调用 `provision-qq`，成功后写 `qqInstalled=true` 到 `hulibot.json`（R4.3、R4.4、P2）
   - [x] 1.4 在 `api/Tools.ts`/`router/Tools.ts` 新增 `POST /Tools/qq-protocol/install`（R4.3、R4.7）
   - [ ]* 1.5 为 `readTrssLog` 的 offset 边界（0、超过文件大小、文件不存在）编写单元测试（P3、Correctness 6）

- [x] 2. Shell 与 rootfs：面板独立常驻 + QQ 按需启动
   - [x] 2.1 修改 `base.ts`：移除 `HULIBOT_PANEL_ONLY` 分支，新增 `HULIBOT_NO_WEBUI=1` 时跳过进程内 `InitWebUi`（R3.3、R3.2）
   - [x] 2.2 修改 `start.sh`：无条件以 Node 独立进程启动面板（端口 1314），`wait` 保持存活（R3.1、R3.4）
   - [x] 2.3 新增 `qq_should_start()`：读取 `qqInstalled` && `qqEnabled`，真值表驱动 QQ 启动（R4.4、R4.5、P2）
   - [x] 2.4 QQ 启动命令注入 `HULIBOT_NO_WEBUI=1`，避免与独立面板争用 1314（R3.2、Correctness 2）
   - [x] 2.5 QQ 未安装时写日志提示"请在设置中安装 LinuxQQ 协议端"，不 exit（R4.1）
   - [x]* 2.6 脚本级验证四种 (qqInstalled, qqEnabled) 组合下的进程启动情况（Correctness 3）
   - [x] 3. 检查点：确认面板独立启动、QQ 不争用端口、四种开关组合行为正确，如有疑问请询问用户

- [x] 4. Android PanelClient：新增 API 封装
   - [x] 4.1 新增 `trssLog(token, offset)` 封装 `GET /Tools/TRSS/log`（R2.2）
   - [x] 4.2 新增 `installQqProtocol(token)` 封装 `POST /Tools/qq-protocol/install`（R4.3）

- [x] 5. Android MainActivity：首页日志聚合
   - [x] 5.1 移除 `homeLogMode`/`HOME_LOG_MODE_NAMES` 及分类选择器 `showHomeLogModePicker`（R1.2）
   - [x] 5.2 新增 `buildMergedHomeLogText(appLog, botLog)`：按时间戳合并排序、去重、截断至 `MAX_LOG_LINES`（R1.1、R1.5、Correctness 4）
   - [x] 5.3 修改 `tick()`：始终读取 `RuntimeLog.tail` 并消费 `botLogBuffer`，按 2 秒上限刷新（R1.1、R1.3）
   - [x] 5.4 移除设置页"首页日志输出"行，保留"自动滚动""清空"（R1.2、R1.4）
   - [x]* 5.5 为合并排序/去重/截断编写单元测试（Correctness 4）

- [x] 6. Android MainActivity：终端云崽标签
   - [x] 6.1 新增 `terminalTrssTab`，`switchTerminalMode` 改为 `TerminalMode` 枚举（SHELL/ASTRBOT/TRSS）（R2.1）
   - [x] 6.2 新增 `trssLogBuffer`/`trssLogOffset`/`ensureTrssLogPolling()`/`trssLogTick()`，仿 AstrBot 轮询（R2.2、R2.5）
   - [x] 6.3 切换标签时停掉其余两路轮询，任一时刻最多一路运行（R2.6、Correctness 5）
   - [x] 6.4 云崽未安装/日志不存在时显示"云崽未安装或暂无日志"提示（R2.4）
   - [ ] 7. 检查点：确认首页日志聚合与三标签切换行为正确，如有疑问请询问用户

- [x] 8. Android MainActivity：QQ 协议端安装按钮
   - [x] 8.1 在"LinuxQQ 协议端"开关行下新增"安装 / 重新安装 LinuxQQ 协议端"按钮（R4.2）
   - [x] 8.2 点击调用 `PanelClient.installQqProtocol`，面板离线时提示先启动运行环境（R4.3、R4.7）
   - [x] 8.3 `applyQqProtocolEnabled(true)` 前校验 `qqInstalled`，未安装则提示并把开关复位（R4.6）
   - [x] 8.4 读取 `qqInstalled` 状态回填安装按钮文案与开关可用性（R4.6）

- [x] 9. 构建与验证
   - [x] 9.1 重建 rootfs.tgz（更新 start.sh、base.ts 编译产物）并放回 assets（按既有本地构建流程）
   - [x] 9.2 `gradle assembleRelease --offline` 构建 APK，校验版本/签名指纹与现有一致
   - [x] 9.3 按既有 dex 校验法确认新增方法进入 classes.dex，按 zipfile 对账确认无死空间
