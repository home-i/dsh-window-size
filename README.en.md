# dsh-window-size

[简体中文](README.md) · **English**

Remember the **DeepSeek Harness Desktop** window size across restarts, keep it
centered, and change it from a settings page instead of dragging the frame.

![platform: Windows](https://img.shields.io/badge/platform-Windows-0078D4)
![host: DSH Desktop](https://img.shields.io/badge/host-DSH%20Desktop-4f6ef7)
![license: MIT](https://img.shields.io/badge/license-MIT-green)

- **Standard default**: **1580 × 980** since 1.2.2; the first launch uses this size, centered, when no size is recorded.
- **Every manual resize** is recorded and restored on the next launch.
- **Centered by default**: each launch places the window in the middle of the
  current display's work area. Turn it off to keep the last position instead.
- **Forgiving**: maximized, minimized, and hidden states are never recorded, so a
  maximized window does not reopen oversized; sizes are clamped to the monitor's
  work area, so a window remembered on a bigger display still fits.
- **Settings page**: `Settings → Window size` sets the size by hand, records the
  current window, re-centers, or resets to the default.
- **DSH 0.3 support**: version 1.2.0 targets the 0.3 series from `0.3.0-rc.1` and
  shows request failures with a Retry action.
- On non-Desktop Hosts (`dsh` CLI, servers) the bundle loads but reports the
  settings page as unavailable.

## Why a Host plugin

The Desktop shell creates its main window at a fixed `1280 × 820` and persists no
window state. A renderer-side plugin cannot fix that: in Electron,
`window.resizeTo()` is routed to `WebContentsDelegate::SetContentsBounds`, which
Electron only forwards as the `content-bounds-updated` event — it does **not**
resize the `BrowserWindow`.

So the Host process does the work. It uses `koffi` (already a dependency of
`@deepseek-ai/dsh-desktop-host`) to call `FindWindowExW` / `GetWindowRect` /
`GetDpiForWindow` / `SetWindowPos` on the shell's window, and applies the
remembered size **while the window is still hidden**, before the first paint.

## Settings page

`Settings → Window size` is a `settings.section` entry. It shows the live size,
the recorded size, and the last action (with a timestamp), and offers:

Since 1.2.1, the page follows General Settings typography, cards, dividers, and
controls, grouped into Window status, Size settings, and Window preferences.
Press Enter in the size form to apply; controls wrap in narrow windows.

| Control | Effect |
|---|---|
| Width / Height + **Apply and remember** | resizes the window now and stores that size |
| **Remember current size** | stores the size the window has right now |
| **Re-apply** | applies the recorded size again, with the current centering |
| **Restore default** | applies the configured default `1580 × 980` |
| **Center on launch** toggle | whether restores center the window |
| **Center now** | centers the window without changing its size |
| **Enable size memory** toggle | off = never restore and never record |

The page never touches the window itself. It calls the Host half over a
package-private RPC channel (`/dsh-window-size`) with
`ctx.connection.rpc.call`, and the Host answers from the same controller that
does the startup restore. The plugin's configuration entry on the Plugins page
opens the same section. Initial loading and request failures are visible; later
read failures keep the previous values with a notice, cleared after recovery.
Requests time out after eight seconds and are cancelled when the section closes.

## Install

For the stable release targeting DSH 0.3, enter the tagged GitHub source in
**Plugins → Add plugin**:

```
github:home-i/dsh-window-size#v1.2.2
```

Or enter the Release tarball URL directly:

```text
https://github.com/home-i/dsh-window-size/releases/download/v1.2.2/dsh-window-size-1.2.2.tgz
```

The packed installation does not depend on a local checkout. Moving or deleting
the downloaded `.tgz` does not affect the installed copy. [Releases](https://github.com/home-i/dsh-window-size/releases)
include the package and its SHA-256 checksum file.

Or use **Plugins → Add plugin** with an absolute local checkout path or a `.tgz`
package. The plugin manager records the source and enablement:

```text
C:\path\to\dsh-window-size
```

Local directory installs link the checkout. After editing it, re-enable its
plugin row to reload it; refresh an open page if it still holds old client code.
To switch from an old directory or tag, remove the old bundle in Plugins, then
add the new directory or package. Saved sizes and preferences remain available
after reinstalling. Keep `github:home-i/dsh-window-size#v1.1.2` for
earlier DSH versions. Use `github:home-i/dsh-window-size` only when you want to
follow the latest development version from the main branch.

> Do not replace that `link:` with a hand-made Windows junction and then run
> `pnpm install`: pnpm removes the entry while installing, and Windows follows a
> junction into its target, which empties the checkout.

## Configuration

The inserted Loader row carries the first-run defaults:

```yaml
# cordis.patch.yml
- insert:
    - id: dsh-window-size
      name: dsh-window-size
      config:
        width: 1580        # first-run width,  CSS pixels
        height: 980        # first-run height, CSS pixels
        center: true       # center the window on every restore
        enabled: true      # restore and record at all
```

Sizes are CSS pixels. Width/height are clamped to at least `520 × 600`, and to
the current monitor's work area at restore time.

## State

The record lives under the harness home, next to the profile rather than in
Electron's per-install `userData` directory:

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

`last` records the most recent action — `restore`, `resize`, `apply`, `remember`,
`center`, `center-on`, `center-off`, `enabled`, `disabled` — with the achieved
size, DPI scale, and window title, which is what the settings page displays and
what makes a bad restore diagnosable. Delete the file to fall back to the
configured defaults. A schema-v1 file (size + last only) is upgraded in place:
its size is kept and the new flags take their configured defaults.

## RPC contract

The Host registers its private channel through
`connection.rpc.handle('/dsh-window-size', handler)`. DSH owns authentication,
request parsing, response envelopes, and disposal. The plugin additionally
requires an owner Peer before dispatching an operation:

```
POST /dsh-window-size/<endpoint>
content-type: application/json

{ "type": "client-request", "rpcId": "…", "method": "<endpoint>", "payload": … }
```

Endpoints: `status`, `apply` (`{width,height}`), `reapply`, `reset`, `center`,
`remember`, `set-center` (`true|false`), `set-enabled` (`true|false`). Answers use
the Connection `server-response` envelope, with business failures returned as
`{ ok: false, error: { code, message, details } }`. DSH handles transport errors.

The `dsh_window_size` agent tool shares the same dispatcher and controller:
`{"action":"status"}` reads status and
`{"action":"apply","width":1580,"height":980}` applies and remembers a size.

## Files

| File | Role |
|---|---|
| `index.js` | Host plugin entry; starts the controller and the RPC channel, disposes both. |
| `window-memory.js` | Controller: window lookup, restore, centering, resize tracking, page actions. |
| `rpc.js` | DSH RPC registration, owner checks, and shared operation dispatch. |
| `tools.js` | Agent access to the same operations. |
| `win32.js` | koffi bindings, DPI scale, monitor work area, window lookup. |
| `state.js` | Atomic JSON record under the harness home. |
| `client.js` | Settings page (`settings.section`), localized zh/en. |
| `cordis.patch.yml` | Loader row the bundle layer inserts. |

## Requirements

- Windows 10/11 x64 or arm64.
- The DeepSeek Harness **Desktop** app, 0.3 series from `0.3.0-rc.1` (the Host process of the Electron shell).
  The window APIs are Win32-only, so the bundle is a no-op elsewhere.

## Development checks

```sh
npm test
npm pack --pack-destination artifacts
```

Plain JavaScript; no build step or bundled React copy is needed. Install in DSH
and open `Settings → Window size` to verify failure/retry, recovery, resizing,
and locale changes. See [CHANGELOG.md](CHANGELOG.md) for release changes.

## Troubleshooting

**`dsh: cannot resolve profile bundle "dsh-window-size"`** means the profile
still lists the bundle, but its package is unreadable. A common cause is moving
or deleting a checkout after installing a local directory, leaving a broken
`link:` dependency. Retrying dependency installation cannot restore missing source.

In **Plugins**, find `dsh-window-size` (it may be marked as not running), choose
**Remove**, then **Add plugin** with the `v1.2.2` Release package above. Saved sizes
and preferences remain available. Refresh the page and open **Settings → Window size**.
Local directory installations require keeping the directory and its `package.json`.

If installation succeeds but activation still tries to open `index.js` under the
deleted checkout, and re-enabling does not help, fully quit and relaunch DSH Desktop.
The current Host may retain the old linked module path; refreshing the page only
reloads the Client and cannot clear that Host cache.

**The settings page says it is unavailable** — the page is running on a Host that
is not the Desktop app, or `koffi`/`user32` could not be loaded. The reason is
shown under the message.

**The section shows only its title** — version 1.1.x hid errors from its initial
status request. Upgrade to 1.2.0 and refresh the page to see the error and Retry.
If the Plugins page still shows 1.1.x, check the installed directory or tag.

**`invalid client-request message`** — the current request schema requires the
`payload` key. Version 1.2.0 sends `payload: null` for argument-free operations;
refresh the page after upgrading to load the updated client.

**The window comes back at the wrong size** — check `last` in the state file: it
records what the plugin asked for, what it achieved, the DPI scale, and the
window title.

## License

[MIT](LICENSE) © home-i

---

[简体中文版 →](README.md)
