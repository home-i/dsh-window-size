# 更新记录 / Changelog

## 1.2.2

- 将默认窗口尺寸从 `1440 × 900` 统一改为 `1580 × 980`，作为后续版本的默认标准。
- 内置回退值与 bundle 默认配置保持一致；首次启动和「恢复默认」使用新标准，已有记录与自定义配置继续生效。
- 同步中英文说明、配置示例、工具示例及默认尺寸测试。

English:

- Make `1580 × 980` the standard default window size, replacing `1440 × 900`.
- Align built-in fallback values and bundle configuration; first launch and Restore default use the new standard while saved sizes and custom configuration remain effective.
- Update both READMEs, configuration and tool examples, and the existing default-size test.

## 1.2.1

- 设置页改用与 DSH 官方「通用设置」一致的页面标题、分组标题、主题卡片、细分隔线和行间距。
- 窗口状态、尺寸设置和窗口偏好分组显示；相关动作放在对应设置行，保留全部原有操作。
- 按钮和输入框统一为 36px 高、主题灰底和标准圆角；开关采用与官方相同的尺寸、颜色与焦点反馈。
- 为窄窗口提供控件换行；宽高输入支持回车应用，加载、错误和重试提示沿用同一页面样式。
- 发布带版本标签的 GitHub Release 和独立 `.tgz` 安装包，附 SHA-256 校验文件；中英文安装说明补充失效本地 `link:` 的恢复步骤。

English:

- Match General Settings with the same page and group headings, themed cards, dividers, row spacing, and control geometry.
- Group window status, size settings, and preferences, keeping every operation beside its related setting.
- Use standard filled controls and switches, narrow-container wrapping, keyboard submission, and consistent loading and error feedback.
- Ship a tagged GitHub Release with a standalone `.tgz` and SHA-256 checksum; document how to recover a broken local `link:` installation in both languages.

## 1.2.0

- 适配 DSH `0.3.0-rc.1`，声明 `engines.dsh: ^0.3.0-rc.1`。旧版 DSH 请继续使用 `v1.1.2`。
- 设置页增加明确的加载状态、可见错误和重试按钮；读取失败时保留已有状态并提示，恢复后清除读取错误。请求超时或连接异常不再只剩标题。
- 使用 DSH 的 `connection.rpc.handle` 注册独立 RPC 通道，由宿主管理认证、信封、取消和释放；仅允许 Host owner 操作窗口。
- 无参数操作发送显式 `payload: null`，满足 DSH 0.3 的严格请求校验，修复 `invalid client-request message` 导致状态无法读取的问题。
- 复用 Win32 API 和已注册的 koffi 类型，避免重新启用、热重载和直接升级时出现 `Duplicate type name`。
- 用可调整大小的窗口样式和 owner 关系识别主窗口，支持宽度小于 1000 像素时重新加载，避免误选欢迎页和登录窗口；多个候选时不操作。
- 设置页使用框架的 locale 参数，跟随语言切换；恢复默认按钮显示配置中的实际默认尺寸。
- 新增 `dsh_window_size` 工具，供 Agent 读取状态和执行与设置页一致的操作。
- 保留原来的状态文件、已记录尺寸和开关，无需数据迁移。

English:

- Target DSH `0.3.0-rc.1` with `engines.dsh: ^0.3.0-rc.1`. Keep `v1.1.2` for earlier DSH versions.
- Show initial loading, request errors, stale-state notices, and Retry; clear read errors after recovery and bound requests to eight seconds.
- Register the private RPC channel with `connection.rpc.handle`, retaining owner-only access.
- Send explicit `payload: null` for argument-free calls to satisfy the current request schema and avoid `invalid client-request message`.
- Reuse native bindings and koffi types across activations and upgrades; find narrow main windows through native frame styles and ownership rather than a 1000-pixel threshold.
- Follow the renderer's locale updates, report configured defaults accurately, and add the `dsh_window_size` agent tool.
- Preserve existing saved sizes and preferences without a data migration.
