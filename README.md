# dsh-archive-cleaner

[![test](https://github.com/dongfangxy/dsh-archive-cleaner/actions/workflows/ci.yml/badge.svg)](https://github.com/dongfangxy/dsh-archive-cleaner/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**DeepSeek Harness（DSH）插件：清理已归档的对话/会话，释放磁盘空间。**

[中文说明](#中文说明) · [English](#english) · [更新日志](CHANGELOG.md) · [MIT License](LICENSE)

> DSH 里的「归档」只是把对话从侧栏藏起来，`session.v4.jsonl.zstd` 一个字节都不会删，
> 而且界面上**没有任何删除入口**。用久了，几百 MB 没人会再打开的会话就一直躺在磁盘上。
> 这个插件在 **设置 → 通用** 里加一行，列出全部已归档会话（工作区、创建时间、占用大小），
> 勾选后把它们移进隔离区——或者，如果你明确勾选，直接删除。

适用关键词：DeepSeek Harness 插件 / DSH plugin / 会话归档清理 / 对话清理 / 磁盘空间 / archive cleaner / session cleanup / cordis bundle。

---

## 中文说明

### 问题：归档 ≠ 删除

DSH 把每个会话的完整日志写在：

```
$DSH_HOME/sessions/<工作区>/<session-id>/session.v4.jsonl.zstd
```

「归档」只是把 id 记进 `$DSH_HOME/storages/workspace.json` 的 `global.archivedSessionIds`，
界面上从此看不见它——但文件、统计缓存 `session_projcache.json` 里的记录，全都还在。
官方的右键菜单只有「置顶 / 归档 / 取消归档 / 重命名 / 派生 / 复制 Session ID」，**没有删除**。

实测一个用了几个月的 profile：**38 个已归档会话，合计 133.9 MB**，其中一个单会话就有 10.2 MB。

### 它做什么

| 步骤 | 结果 |
|---|---|
| 打开 **设置 → 通用** | 多出一行「清理已归档工作区」 |
| 点「开始清理」 | 弹窗列出全部已归档会话：工作区路径、创建时间、会话 id、占用大小、勾选框 |
| 勾选后点「下一步」 | 进入**确认页**：条数、合计大小、隔离目录，以及「直接删除文件」选项 |
| 确认 | 所选会话被移到 `$DSH_HOME/.session-trash/<时间戳>/`，并在旁边写 `restore-map.json` |
| 勾选「直接删除文件（不保留隔离区）」 | 同上，但目录被真正删除：没有隔离区、没有 restore-map，**不可恢复** |
| 清理完成 | 当前侧栏立即移除这些会话，无需重启 DSH |

### 界面

**1. 选择要清理的会话**——工作区路径、会话 id、占用大小；磁盘上已无文件的会标注
「磁盘上已不存在，选中只清登记」。

![清理弹窗：列出全部已归档会话](docs/dialog-list.png)

**2. 二次确认**——条数、合计大小、隔离目录，以及「直接删除文件」选项。默认不删除，
按钮是「确认清理」；勾选删除后按钮变成「彻底删除」。

![确认清理：条数、大小、隔离目录与删除选项](docs/dialog-confirm.png)

### 两种清理模式

| 模式 | 行为 | 可否恢复 |
|---|---|---|
| **隔离**（默认） | `rename()` 到 `.session-trash/<时间戳>/<id>`，写 `restore-map.json` 记录原路径与工作区 | 可以：把目录搬回 `restore-map.json` 里的路径，重启即可 |
| **直接删除**（需在确认页显式勾选） | `rm -rf` 会话目录，只保留注册表裁剪 | 不可以 |

两种模式都通过 DSH 的实时 `workspaceRegistry` 清理：对每个成功处理的 id 调用
`unarchiveSession`、`unpinSession`，并从所属工作区 `detachSession`，然后发出
`api-session/removed` 让当前侧栏的会话列表立即移除该行。插件不再直接读写
`workspace.json`；`session_projcache.json` 只用于读取显示所需的创建时间与 cwd。

### 安装

最省事的方式（会把依赖写进 profile，之后 `pnpm install` 不会把它清掉）：

```bash
dsh plugin add github:dongfangxy/dsh-archive-cleaner
```

应用内同样可以：**设置 → 插件 → Add plugin**，填同一串。

**不要**把仓库目录手工拷进 `node_modules`——下一次 `pnpm install` 会把它当多余包删除。
要改源码，就声明一个 `link:` 依赖：

```jsonc
// <profile>/package.json
"dependencies": {
  "dsh-archive-cleaner": "link:<本仓库的绝对路径>"
}
```

然后 `pnpm install --dir <profile>`，重启 DSH。

本版本在 `package.json` 里声明 `engines.dsh: ^0.3.0-rc.4`，适用于
DSH 0.3.0-rc.4 及之后的 0.3.x。

### 安全设计

- **只认「已归档」的 id**：会话必须出现在实时 `workspaceRegistry` 的 `archivedSessionIds` 里，否则跳过并说明原因；
- **客户端不传路径**：前端只发 id 与模式，目录由宿主自己解析；
- **路径越界拒绝**：解析后的目录必须仍在 `$DSH_HOME/sessions/` 之内；
- **未知模式直接拒绝**：`mode` 只接受 `quarantine` / `purge`，其他值在任何文件被碰之前返回错误；
- **注册表只走实时 API**：清理通过 `workspaceRegistry` 的 `unarchiveSession` / `unpinSession` / `detachSession` 完成，不直接改写 `workspace.json`；
- **只剩登记的空会话也可清**：磁盘上已无文件的已归档 id 会标成「磁盘上已不存在，选中只清登记」，
  选中后只删登记、不动文件——这正是手工清理留下的残留条目。

### 已知限制

- 入口在 **设置 → 通用**，不在侧栏账号菜单里：那个菜单编译在
  `@deepseek-ai/dsh-client-ui-settings-account` 里，没有留给第三方的插槽；
- `session_projcache.json` 只用于显示用的创建时间与 cwd；该缓存缺失时，列表仍来自实时注册表，这些字段留空；
- Windows / macOS / Linux 通用，单元测试不依赖平台。

### 开发

```bash
npm test        # node --test "test/*.test.mjs"
```

测试会在系统临时目录里搭一个假 profile，覆盖：列目录与统计、隔离、实时注册表清理与 `api-session/removed` 通知、
直接删除、非法 id、路径穿越、空选择、空归档集。`client.js` 由宿主的模块加载器执行，
可以 `require('react')`、`require('react-dom')`。

### 许可

MIT © Chengxi Zhang

---

## English

**A DeepSeek Harness (DSH) plugin that cleans up archived conversations and frees disk space.**

### The problem: archiving is not deleting

DSH keeps every session log at `$DSH_HOME/sessions/<workspace>/<session-id>/session.v4.jsonl.zstd`.
Archiving only appends the id to `global.archivedSessionIds` in
`$DSH_HOME/storages/workspace.json`, which hides the row from the sidebar — the bytes, and the
entry in `session_projcache.json`, stay exactly where they were. The row menu offers pin,
archive, unarchive, rename, fork and copy-session-id, but **no delete**.

On one profile in daily use this added up to **38 archived sessions, 133.9 MB**, with a single
session taking 10.2 MB.

### What it does

| Step | Result |
|---|---|
| Open **Settings → General** | One extra row: *Clean archived workspaces* |
| Click **Open** | A dialog lists every archived session: workspace, creation time, id, size, checkbox |
| Select rows, click **Next** | A confirmation page repeats the count, the total size and the quarantine folder |
| Confirm | Selected sessions move to `$DSH_HOME/.session-trash/<timestamp>/` with a `restore-map.json` |
| Tick **Delete the files instead of quarantining them** | Same flow, but the directories are removed: no quarantine, no restore map, **irreversible** |
| Cleanup finishes | The current sidebar drops those rows immediately — no DSH restart needed |

### Screenshots

**1. Choose what to clean** — workspace path, session id, size. Sessions whose files are
already gone are marked *no longer on disk* and only lose their registry entry.

![Cleanup dialog listing archived sessions](docs/dialog-list.png)

**2. Confirm** — count, total size, quarantine folder, and the delete option. With the box
unticked the button reads *Confirm cleanup*; ticking it switches the button to *Delete
permanently*.

![Confirmation page with count, size, quarantine folder and the delete option](docs/dialog-confirm.png)

### Two modes

| Mode | Behaviour | Reversible |
|---|---|---|
| **Quarantine** (default) | `rename()` into `.session-trash/<timestamp>/<id>`, with a `restore-map.json` recording the original path and workspace | Yes — move the directory back and restart |
| **Delete** (opt-in on the confirm page) | `rm -rf` the session directory; only the registry entries are pruned | No |

Both modes use DSH's live `workspaceRegistry`: for each successfully cleaned id the plugin calls
`unarchiveSession` and `unpinSession`, detaches it from its owning workspace with
`detachSession`, and emits `api-session/removed` so the current sidebar's session list drops the
row immediately. The plugin no longer reads or writes `workspace.json`; `session_projcache.json`
is read only for the creation time and cwd it displays.

### Install

```bash
dsh plugin add github:dongfangxy/dsh-archive-cleaner
```

The same string works in the app: **Settings → Plugins → Add plugin**.

Do **not** copy the checkout into `node_modules`: the next `pnpm install` prunes it. For a local
checkout declare a `link:` dependency in `<profile>/package.json` and run
`pnpm install --dir <profile>`.

This release declares `engines.dsh: ^0.3.0-rc.4` and supports DSH 0.3.0-rc.4
and later 0.3.x builds.

### Safety

- Only ids that the live `workspaceRegistry` calls **archived** are actionable; anything else is skipped with a reason.
- The client sends ids and a mode, never a path — the host resolves every directory itself.
- A resolved directory must still live under `$DSH_HOME/sessions/`, or it is refused.
- `mode` accepts `quarantine` or `purge` only; an unknown value is rejected before any file is touched.
- Registry updates go through the live API only (`unarchiveSession`, `unpinSession`, `detachSession`); `workspace.json` is never edited directly.
- Archived ids whose files are already gone are listed as *no longer on disk* and only lose their
  registry entry — the usual leftover after a manual cleanup.

### Known limitations

- The entry lives in **Settings → General**, not the sidebar account menu: that menu is compiled
  into `@deepseek-ai/dsh-client-ui-settings-account` and exposes no slot.
- Archived ids and workspace membership come from the live `workspaceRegistry`;
  `session_projcache.json` only supplies the displayed creation time and cwd, which stay empty
  when the cache is missing.
- Windows, macOS and Linux; the unit tests are platform independent.

### Development

```bash
npm test        # node --test "test/*.test.mjs"
```

The tests build a throwaway profile under the OS temp directory and cover listing,
quarantine, live-registry cleanup and `api-session/removed` notification, purge, malformed ids, path traversal, empty selection and an
empty archive set. `client.js` runs under the host module loader and may `require('react')`
and `require('react-dom')`.

### License

MIT © Chengxi Zhang
