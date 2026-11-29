# 插件商店与 plugins 分支

hulibot 的插件商店索引不放在 `main` 分支，而是单独放在 `plugins` 分支的 `plugins.v4.json`。这样插件上架、升级不会污染主代码历史，WebUI 读取索引时也不需要拉取源码。

## 索引位置

| 项目 | 值 |
|---|---|
| 仓库 | `huliaiya/hulibot` |
| 分支 | `plugins` |
| 文件 | `plugins.v4.json` |
| 直链 | `https://raw.githubusercontent.com/huliaiya/hulibot/plugins/plugins.v4.json` |

后端在 `packages/hulibot-webui-backend/src/api/PluginStore.ts` 中维护分支/仓库常量；GitHub 直链不可达时会自动切换到镜像。

## 索引结构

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
      "downloadUrl": "https://github.com/huliaiya/hulibot/releases/download/plugin-hulibot-plugin-builtin-v1.0.0/hulibot-plugin-builtin.zip",
      "tags": ["官方", "内置"],
      "minVersion": "0.0.1"
    }
  ]
}
```

字段说明：

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 是 | 插件唯一标识，等于插件 `package.json` 的 `name`，也是安装目录名 |
| `name` | 是 | 商店展示名称 |
| `version` | 是 | 插件版本 |
| `description` | 是 | 简介 |
| `author` | 是 | 作者 |
| `downloadUrl` | 是 | 插件 zip 的下载地址，支持 GitHub Release 地址（自动走镜像） |
| `tags` | 否 | 分类标签 |
| `minVersion` | 否 | 允许安装的最低 hulibot 版本 |
| `homepage` | 否 | 项目主页；缺省时从 `downloadUrl` 的 GitHub 用户推断头像 |

## 插件 zip 结构

插件 zip 解压后直接就是插件目录内容，**没有额外根目录**：

```
index.mjs       插件入口（构建产物）
package.json    插件元数据
webui/          扩展页面静态资源（可选）
```

与 `install.sh` 部署内置插件的目录结构一致。

## 发布到商店

### 自动（推荐）

在 Actions 页面运行 `Publish Plugin` 工作流（`.github/workflows/publish-plugin.yml`），填写：

- `id`：默认 `hulibot-plugin-builtin`
- `name` / `version` / `description` / `author`
- `tags` / `min_version` / `homepage`（可留空）
- `download_url`：留空则构建内置插件并上传 Release

留空 `download_url` 时工作流会：

1. 安装依赖并构建 `hulibot-plugin-builtin`
2. 打包为 `<id>.zip` 并上传到 `plugin-<id>-v<version>` 标签的 Release
3. 调用 `.github/scripts/update-plugin-index.mjs` 更新 `plugins` 分支的 `plugins.v4.json`
4. 提交并推送 `plugins` 分支

### 手动（自有插件）

把插件 zip 上传到你自己的 Release，然后运行同一个工作流，在 `download_url` 填入 zip 地址。工作流只更新索引，不构建也不上传。

### 本地直接改索引

```bash
git fetch origin plugins
git worktree add -B plugins-publish ../hulibot-plugins origin/plugins
node .github/scripts/update-plugin-index.mjs \
  --file ../hulibot-plugins/plugins.v4.json \
  --id my-plugin \
  --name 我的插件 \
  --version 1.0.0 \
  --description "示例插件" \
  --author me \
  --download-url https://github.com/me/my-plugin/releases/download/v1.0.0/my-plugin.zip
cd ../hulibot-plugins
git add plugins.v4.json && git commit -m "chore: publish plugin my-plugin v1.0.0"
git push origin HEAD:plugins
```

`update-plugin-index.mjs` 对相同 `id` 的插件做字段覆盖，因此重复执行是幂等的，可用于升级版本。

## 安装与升级行为

- 安装：下载 `downloadUrl` 指向的 zip，解压到 `<workdir>/plugins/<id>/`。
- 升级：先备份插件目录下的 `data/`，删除旧目录后重新解压，再恢复 `data/`，插件运行数据不会丢。
- 索引更新后，在 WebUI 插件商店刷新即可看到新版本。
