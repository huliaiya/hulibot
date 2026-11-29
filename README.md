# hulibot plugins 分支

这个分支只用来存放插件商店索引，不放代码。

`main` 分支是源码与文档；插件索引单独放在这里，插件上架、升级不会污染主代码历史，WebUI 读取索引时也不需要拉取整个仓库。

## 分支内容

| 文件 | 说明 |
|---|---|
| `plugins.v4.json` | 插件商店索引，WebUI 插件商店的数据源 |
| `README.md` | 本说明 |

WebUI 读取地址：

```
https://raw.githubusercontent.com/huliaiya/hulibot/plugins/plugins.v4.json
```

后端在 `packages/hulibot-webui-backend/src/api/PluginStore.ts` 中维护仓库/分支常量，直链不可达时会自动切换镜像。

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

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 是 | 插件唯一标识，等于插件 `package.json` 的 `name`，也是安装目录名 |
| `name` | 是 | 商店展示名称 |
| `version` | 是 | 插件版本 |
| `description` | 是 | 简介 |
| `author` | 是 | 作者 |
| `downloadUrl` | 是 | 插件 zip 下载地址，GitHub Release 地址会自动走镜像 |
| `tags` | 否 | 分类标签 |
| `minVersion` | 否 | 允许安装的最低 hulibot 版本 |
| `homepage` | 否 | 项目主页；缺省时从 `downloadUrl` 的 GitHub 用户推断头像 |

## 插件 zip 结构

解压后直接是插件目录内容，没有额外根目录：

```
index.mjs       插件入口（构建产物）
package.json    插件元数据
webui/          扩展页面静态资源（可选）
```

与 `install.sh` 部署内置插件的目录结构一致。

## 如何更新索引

### 方式一：Actions 工作流（推荐）

在 `main` 分支的 Actions 页面运行 `Publish Plugin`（`.github/workflows/publish-plugin.yml`）：

- 填写 `id` / `name` / `version` / `description` / `author`
- `download_url` 留空则自动构建内置插件、上传 Release 并更新本分支索引
- `download_url` 填你自己的 zip 地址时，只更新索引

工作流通过 `.github/scripts/update-plugin-index.mjs` 写入 `plugins.v4.json`，然后提交并推送本分支。

### 方式二：本地直接改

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
git add plugins.v4.json
git commit -m "chore: publish plugin my-plugin v1.0.0"
git push origin HEAD:plugins
```

脚本对相同 `id` 做字段覆盖，重复执行是幂等的，可用于升级版本。

也可以直接编辑 `plugins.v4.json` 后提交，注意保持 JSON 合法、`updateTime` 用 ISO 时间。

## 安装与升级行为

- 安装：下载 `downloadUrl` 指向的 zip，解压到 `<workdir>/plugins/<id>/`。
- 升级：先备份插件目录下的 `data/`，删除旧目录后重新解压，再恢复 `data/`，运行数据不丢。
- 索引更新后，在 WebUI 插件商店刷新即可看到新版本。

## 注意

- 本分支不接收源码提交，代码请提到 `main`。
- 修改索引时保持 `plugins` 数组为数组类型，空商店用 `"plugins": []`。
