# dsh-window-size

**简体中文** · [English](README.en.md)

记住 **DeepSeek Harness 桌面版**的窗口尺寸：重启后自动恢复、默认水平垂直居中，并且可以在设置页里直接改，不用手动拖窗口。

![平台：Windows](https://img.shields.io/badge/platform-Windows-0078D4)
![宿主：DSH 桌面版](https://img.shields.io/badge/host-DSH%20Desktop-4f6ef7)
![许可证：MIT](https://img.shields.io/badge/license-MIT-green)

- **默认标准**：1.2.2 起使用 **1580 × 980**；没有记录时以此尺寸首次启动，并居中。
- **每次手动调整**：自动记录，下次启动恢复。
- **默认居中**：每次启动都把窗口放在当前显示器工作区正中；可在设置页关闭，改为沿用上次位置。
- **不会记错**：最大化、最小化、隐藏状态一律不记录，避免下次以超大尺寸打开；恢复时会按当前显示器工作区收缩，换显示器也能用。
- **设置页**：`设置 → 窗口尺寸` 可手动设定尺寸、记住当前尺寸、立即居中、恢复默认。
- **DSH 0.3 支持**：1.2.0 起适用于 `0.3.0-rc.1` 起的 0.3 系列；读取失败会显示具体错误和重试入口。
- 在非桌面版 Host（`dsh` 命令行、服务器）上仍可加载，但设置页会提示不可用。

## 为什么必须做成 Host 插件

桌面版创建主窗口时把尺寸写死为 `1280 × 820`，也不持久化任何窗口状态。渲染端改不了它：在 Electron 里，`window.resizeTo()` 会被路由到 `WebContentsDelegate::SetContentsBounds`，Electron 只把它转发成 `content-bounds-updated` 事件，**并不会真的改变 `BrowserWindow` 的大小**。

所以真正干活的是 Host 进程：它通过 `koffi`（`@deepseek-ai/dsh-desktop-host` 本来就依赖它）调用 `FindWindowExW` / `GetWindowRect` / `GetDpiForWindow` / `SetWindowPos`，并且**抢在窗口显示前**完成设置，避免先闪一下旧尺寸。

## 设置页

`设置 → 窗口尺寸` 是一个 `settings.section` 条目。页面上会显示当前窗口尺寸、已记录尺寸和上次动作（含时间），并提供：

1.2.1 起，页面沿用官方通用设置的标题、卡片、分隔行和控件样式，分为「窗口状态」「尺寸设置」「窗口偏好」。宽高输入后也可按回车应用，窄窗口下控件会自动换行。

| 控件 | 作用 |
|---|---|
| 宽度 / 高度 + **应用并记住** | 立刻改变窗口尺寸并保存 |
| **记住当前尺寸** | 把你现在手动拖出来的尺寸存下来 |
| **重新应用** | 用记录值再应用一次（含当前居中设置） |
| **恢复默认** | 回到配置的默认 `1580 × 980` |
| **启动时居中** 开关 | 决定恢复时是否居中 |
| **立即居中** | 只居中，不改尺寸 |
| **启用尺寸记忆** 开关 | 关闭后既不恢复也不记录 |

页面本身不碰窗口，它通过包私有 RPC 通道 `/dsh-window-size` 调用 Host 端，Host 端用与启动恢复同一个控制器来执行。插件页中该插件对应的配置入口也会打开同一设置页。

首次打开时显示「正在读取窗口状态…」。请求失败会显示错误并提供「重试」；后续刷新失败时保留上次数据并提示，恢复连接后自动清除读取错误。请求在 8 秒后超时，关闭设置页会取消页面请求。

## 安装

适用于 DSH 0.3 的稳定发布版：在桌面版 **插件 → 添加插件** 中填写带标签的 GitHub 地址：

```
github:home-i/dsh-window-size#v1.2.2
```

也可以直接填写 Release 安装包地址：

```text
https://github.com/home-i/dsh-window-size/releases/download/v1.2.2/dsh-window-size-1.2.2.tgz
```

发布包不依赖本机源码目录，移动或删除下载后的 `.tgz` 不影响已安装的插件。[Releases](https://github.com/home-i/dsh-window-size/releases) 同时提供安装包和 SHA-256 校验文件。

也可以在同一入口填写本地源码目录的绝对路径，或本地 `.tgz` 安装包路径。由插件管理器保存安装来源和启用状态。

```text
C:\path\to\dsh-window-size
```

本地目录安装会链接该目录。修改源码后，在插件管理器重新启用对应插件行以触发重新加载；已打开的页面如果仍保留旧版代码，刷新页面后再打开设置。

从其他目录或旧标签升级时，先在插件页移除旧包，再添加上面的发布版地址或安装包；插件管理器不删除本插件保存的尺寸记录和开关，重新安装后会继续使用。需要跟随开发版时使用 `github:home-i/dsh-window-size`；较早的 DSH 版本请使用 `github:home-i/dsh-window-size#v1.1.2`。

> 不要把这个 `link:` 换成手工建的 Windows junction 再执行 `pnpm install`：pnpm 安装时会移除该条目，而 Windows 会顺着 junction 进入目标目录，导致源码目录被清空。

## 配置

Loader 行里配置首次启动的默认值：

```yaml
# cordis.patch.yml
- insert:
    - id: dsh-window-size
      name: dsh-window-size
      config:
        width: 1580        # 首次启动宽度，CSS 像素
        height: 980        # 首次启动高度，CSS 像素
        center: true       # 每次恢复都居中
        enabled: true      # 是否启用恢复与记录
```

尺寸单位是 CSS 像素；宽高最小被限制为 `520 × 600`，恢复时还会被当前显示器工作区限制。

## 状态文件

记录放在 harness home 下，跟随 profile 而不是 Electron 的 `userData`：

```
~/.dsh/dsh-window-size/window-size.json
```

```json
{
  "size": { "width": 1580, "height": 980 },
  "center": true,
  "enabled": true,
  "last": { "action": "restore", "source": "remembered", "at": 0 },
  "updatedAt": 0
}
```

`last` 记录最近一次动作（`restore`、`resize`、`apply`、`remember`、`center`、`center-on`、`center-off`、`enabled`、`disabled`），包含实际达成的尺寸、DPI 缩放和窗口标题——设置页显示的就是它，出问题时也靠它定位。删除这个文件即回到配置默认值。旧版（只有 size + last）的记录会自动升级：尺寸保留，新开关取配置默认。

## RPC 约定

Host 通过 `connection.rpc.handle('/dsh-window-size', handler)` 注册独立通道。DSH 负责路由认证、请求解析和响应信封，插件还检查准入 Peer 必须是 Host owner：

```
POST /dsh-window-size/<endpoint>
content-type: application/json

{ "type": "client-request", "rpcId": "…", "method": "<endpoint>", "payload": … }
```

端点：`status`、`apply`（`{width,height}`）、`reapply`、`reset`、`center`、`remember`、`set-center`（`true|false`）、`set-enabled`（`true|false`）。返回使用 Connection 的 `server-response` 信封；业务失败以 `{ ok: false, error: { code, message, details } }` 返回。认证和传输错误由 DSH 处理。

Agent 可以通过 `dsh_window_size` 工具执行相同操作，例如 `{"action":"status"}` 只读状态，`{"action":"apply","width":1580,"height":980}` 调整并记录。工具与设置页共用操作分发器和控制器。

## 文件

| 文件 | 作用 |
|---|---|
| `index.js` | Host 插件入口；启动控制器与 RPC，并负责释放 |
| `window-memory.js` | 控制器：查找窗口、恢复、居中、跟踪缩放、处理页面动作 |
| `rpc.js` | DSH RPC 注册、owner 检查、共用操作分发 |
| `tools.js` | Agent 工具，调用同一操作分发器 |
| `win32.js` | koffi 绑定、DPI、显示器工作区、窗口查找 |
| `state.js` | harness home 下的原子 JSON 记录 |
| `client.js` | 设置页（`settings.section`），中英双语 |
| `cordis.patch.yml` | bundle 层插入的 Loader 行 |

## 环境要求

- Windows 10/11 x64 或 arm64。
- DeepSeek Harness **桌面版** `0.3.0-rc.1` 起的 0.3 系列（Electron shell 的 Host 进程）。窗口 API 是 Win32 的，其它环境不生效。

## 开发验证

```sh
npm test
npm pack --pack-destination artifacts
```

纯 JavaScript，无需构建，也不附带另一份 React。验证界面时，在 DSH 中安装并打开 `设置 → 窗口尺寸`；分别检查加载失败后的重试、恢复连接、尺寸应用和语言切换。发布变更见 [CHANGELOG.md](CHANGELOG.md)。

## 常见问题

**报 `dsh: cannot resolve profile bundle "dsh-window-size"`**：profile 仍记录了这个 bundle，但包已不可读取。常见原因是之前用本地目录安装，随后移动或删除了该目录，留下失效的 `link:` 依赖；仅重试安装依赖无法恢复已丢失的源码。

在 **插件** 中找到 `dsh-window-size`（可能显示为未运行），先选择 **移除**，再通过 **添加插件** 安装上面的 `v1.2.2` 发布包。尺寸和开关记录会保留；完成后刷新页面，打开 **设置 → 窗口尺寸**。继续使用本地目录安装时，必须保留该目录及其 `package.json`。

如果安装成功后仍报已删除的旧目录下 `index.js` 不存在，且重新启用仍无效，请完全退出并重新启动 DSH 桌面版。当前 Host 可能缓存了旧链接的模块路径，仅刷新页面不能清除 Host 缓存。

**设置页显示不可用**：当前 Host 不是桌面版，或 `koffi` / `user32` 加载失败；具体原因会显示在提示下方。

**有入口但只显示标题**：1.1.x 在首次 RPC 失败时隐藏了错误。升级到 1.2.0 后刷新页面，设置页会显示具体失败原因和「重试」。如果插件页仍显示 1.1.x，请检查是否仍安装了旧目录或旧标签。

**`invalid client-request message`**：当前 DSH 的请求校验要求存在 `payload` 字段。1.2.0 对无参数操作统一发送 `payload: null`；若升级后仍看到此错误，刷新页面以加载新版前端。

**窗口恢复后的尺寸不对**：查看状态文件里的 `last`，它记录了请求值、实际达成值、DPI 缩放与窗口标题。

## 许可证

[MIT](LICENSE) © home-i

---

[English version →](README.en.md)
