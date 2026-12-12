/**
 * Settings page for the remembered Desktop window size.
 *
 * The page is a `settings.section` entry: it shows the live and recorded size,
 * lets the user type a size and apply it, record the current window, reset to
 * the default, and keep the window horizontally and vertically centered. Every
 * action is a request to this package's Host half over the package-private
 * Connection RPC channel, so the page never touches the window itself.
 */
window.__ModuleLoader__.load({
  id: 'dsh-window-size',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useId, useRef, useState } = React

    /** Channel registered by the Host half. */
    const CHANNEL = '/dsh-window-size'
    /** Locale namespace owned by this page. */
    const NS = 'dsh-window-size'

    const ZH = {
      section: '窗口尺寸',
      sizeGroup: '尺寸设置',
      preferencesGroup: '窗口偏好',
      statusGroup: '窗口状态',
      current: '当前窗口',
      recorded: '已记录尺寸',
      recordedDefault: '默认值',
      recordedSaved: '已保存',
      sizeTitle: '自定义尺寸',
      width: '宽度',
      height: '高度',
      apply: '应用并记住',
      remember: '记住当前尺寸',
      reapply: '重新应用',
      reset: '恢复默认',
      defaultSize: '默认尺寸',
      centerTitle: '启动时居中',
      centerHint: '启动时在当前显示器的工作区水平、垂直居中。',
      centerNow: '立即居中',
      centerNowHint: '将当前窗口移到工作区中央，保持尺寸不变。',
      enableTitle: '启用尺寸记忆',
      enableHint: '自动记录调整后的尺寸，并在下次启动时恢复。',
      lastAction: '上次动作',
      minimum: '最小 {width} × {height}；超过当前显示器工作区的尺寸会被自动缩小。',
      unavailable: '此设置只在 DSH 桌面版中可用。',
      reason: '原因',
      never: '暂无记录',
      invalidSize: '请填写大于 0 的宽度和高度。',
      loading: '正在读取窗口状态…',
      loadFailed: '无法读取窗口状态',
      refreshFailed: '无法更新窗口状态，当前显示上次读取结果。',
      retry: '重试',
      requestFailed: '请求失败。',
      busy: '处理中…',
      actRestore: '启动时恢复',
      actResize: '手动调整',
      actApply: '应用尺寸',
      actRemember: '记住当前',
      actCenter: '立即居中',
      actCenterOn: '开启居中',
      actCenterOff: '关闭居中',
      actEnabled: '启用记忆',
      actDisabled: '停用记忆',
    }

    const EN = {
      section: 'Window size',
      sizeGroup: 'Size settings',
      preferencesGroup: 'Window preferences',
      statusGroup: 'Window status',
      current: 'Current window',
      recorded: 'Remembered size',
      recordedDefault: 'default',
      recordedSaved: 'saved',
      sizeTitle: 'Custom size',
      width: 'Width',
      height: 'Height',
      apply: 'Apply and remember',
      remember: 'Remember current size',
      reapply: 'Re-apply',
      reset: 'Restore default',
      defaultSize: 'Default size',
      centerTitle: 'Center on launch',
      centerHint: 'Center horizontally and vertically in the current display’s work area on launch.',
      centerNow: 'Center now',
      centerNowHint: 'Move the current window to the center without changing its size.',
      enableTitle: 'Enable size memory',
      enableHint: 'Remember manual size changes and restore them on the next launch.',
      lastAction: 'Last action',
      minimum: 'Minimum {width} × {height}; sizes larger than the current work area are reduced.',
      unavailable: 'This setting is only available in DSH Desktop.',
      reason: 'Reason',
      never: 'Nothing recorded yet',
      invalidSize: 'Enter a width and height greater than 0.',
      loading: 'Reading window status…',
      loadFailed: 'Could not read window status',
      refreshFailed: 'Could not update window status. Showing the last received values.',
      retry: 'Retry',
      requestFailed: 'The request failed.',
      busy: 'Working…',
      actRestore: 'Restored at launch',
      actResize: 'Manual resize',
      actApply: 'Size applied',
      actRemember: 'Recorded current size',
      actCenter: 'Centered',
      actCenterOn: 'Centering enabled',
      actCenterOff: 'Centering disabled',
      actEnabled: 'Memory enabled',
      actDisabled: 'Memory disabled',
    }

    // Mirror the installed General Settings geometry and theme tokens. These
    // selectors only address this component; no host DOM or private classes.
    const CSS = `
      .dws-page {
        display: flex; flex-direction: column; gap: 28px;
        width: 100%; min-width: 0; padding: 8px 0;
        color: var(--dsw-alias-label-primary); container-type: inline-size;
      }
      .dws-page-title { margin: 0 0 -4px; font-size: 18px; line-height: 28px; font-weight: 500; }
      .dws-group { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
      .dws-group-title { margin: 0; font-size: 13px; line-height: 22px; font-weight: 500; }
      .dws-card {
        min-width: 0; padding: 0 16px;
        border: .5px solid var(--dsw-alias-settings-card-stroke);
        border-radius: var(--dsw-radius-xl); background: var(--dsw-alias-settings-card-fill);
      }
      .dws-row {
        display: flex; align-items: center; justify-content: space-between;
        gap: 24px; min-width: 0; padding: 16px 0;
        border-bottom: .5px solid var(--dsw-alias-border-l2);
      }
      .dws-row:last-child { border-bottom: 0; }
      .dws-copy { flex: 1; min-width: 0; }
      .dws-label { font-size: 14px; line-height: 20px; font-weight: 400; }
      .dws-description {
        margin-top: 4px; font-size: 12px; line-height: 18px;
        color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere;
        font-variant-numeric: tabular-nums;
      }
      .dws-controls { display: flex; align-items: center; justify-content: flex-end; flex: 0 1 auto; gap: 8px; flex-wrap: wrap; }
      .dws-value { color: var(--dsw-alias-label-secondary); font-size: 14px; line-height: 22px; font-variant-numeric: tabular-nums; }
      .dws-editor { display: block; }
      .dws-size-form { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; margin-top: 12px; }
      .dws-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
      .dws-field-label { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
      .dws-input {
        box-sizing: border-box; width: 92px; min-width: 0; height: 36px; padding: 0 12px;
        border: 0; border-radius: var(--dsw-radius-md);
        background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-primary);
        font-family: inherit; font-size: 14px; line-height: 22px; font-variant-numeric: tabular-nums;
      }
      .dws-multiply { display: flex; align-items: center; height: 36px; color: var(--dsw-alias-label-secondary); font-size: 14px; }
      .dws-apply { margin-inline-start: auto; }
      .dws-size-hint { margin-top: 12px; }
      .dws-button {
        box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center;
        min-height: 36px; max-width: 100%; padding: 7px 14px;
        border: 0; border-radius: var(--dsw-radius-md);
        background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-label-primary);
        font-family: inherit; font-size: 14px; line-height: 22px; text-align: center; cursor: pointer;
      }
      .dws-button:active:not(:disabled) { background: var(--dsw-alias-interactive-bg-active); }
      .dws-button:disabled, .dws-input:disabled { cursor: default; opacity: .4; }
      .dws-toggle {
        box-sizing: border-box; position: relative; flex: 0 0 auto;
        width: 36px; height: 20px; padding: 2px; border: 0;
        border-radius: 999px; corner-shape: round; background: var(--dsw-alias-border-l3); cursor: pointer;
      }
      .dws-toggle[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
      .dws-toggle:disabled { cursor: default; opacity: .5; }
      .dws-thumb {
        display: block; width: 16px; height: 16px; border-radius: 50%; corner-shape: round;
        background: var(--dsw-alias-switch-thumb); transition: transform 120ms ease;
      }
      .dws-toggle[aria-checked='true'] .dws-thumb {
        background: var(--dsw-alias-label-primary-foreground); transform: translateX(16px);
      }
      .dws-button:focus-visible, .dws-input:focus-visible, .dws-toggle:focus-visible {
        outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px;
      }
      .dws-feedback {
        display: flex; flex-direction: column; gap: 10px; padding: 16px;
        border: .5px solid var(--dsw-alias-settings-card-stroke); border-radius: var(--dsw-radius-xl);
        background: var(--dsw-alias-settings-card-fill); font-size: 12px; line-height: 18px;
      }
      .dws-error { color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; }
      .dws-pending { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
      @media (hover: hover) {
        .dws-button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
      }
      @container (max-width: 420px) {
        .dws-row { gap: 16px; }
        .dws-apply { margin-inline-start: 0; }
        .dws-size-form { gap: 8px; }
        .dws-input { width: 80px; }
        .dws-controls { max-width: 50%; }
      }
      @container (max-width: 280px) {
        .dws-row { flex-wrap: wrap; }
        .dws-copy { flex-basis: 100%; }
        .dws-controls { max-width: 100%; justify-content: flex-start; }
        .dws-field, .dws-apply { flex: 1 0 100%; }
        .dws-input, .dws-apply .dws-button { width: 100%; }
        .dws-multiply { display: none; }
      }
      @media (prefers-reduced-motion: reduce) { .dws-thumb { transition: none; } }
    `

    function Page({ title, busy, children }) {
      return h('div', { className: 'dws-page', 'aria-busy': busy },
        h('style', null, CSS),
        h('h2', { className: 'dws-page-title' }, title),
        children,
      )
    }

    function Group({ title, children }) {
      const headingId = useId()
      return h('section', { className: 'dws-group', 'aria-labelledby': headingId },
        h('h3', { className: 'dws-group-title', id: headingId }, title),
        h('div', { className: 'dws-card' }, children),
      )
    }

    function Button({ disabled, onClick, type = 'button', children }) {
      return h('button', { className: 'dws-button', type, disabled, onClick }, children)
    }

    /**
     * Render one interactive switch.
     * @param props - checked state, label, and change handler.
     * @returns the switch button.
     */
    function Toggle({ checked, onToggle, disabled, label, describedBy }) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': checked ? 'true' : 'false',
        'aria-label': label,
        'aria-describedby': describedBy,
        className: 'dws-toggle',
        disabled,
        onClick: onToggle,
      }, h('span', { className: 'dws-thumb', 'aria-hidden': true }))
    }

    /**
     * Render one label/value row.
     * @param props - label and rendered value.
     * @returns the row.
     */
    function Row({ label, description, descriptionId, children }) {
      return h('div', { className: 'dws-row' },
        h('div', { className: 'dws-copy' },
          h('div', { className: 'dws-label' }, label),
          description == null ? null : h('div', { className: 'dws-description', id: descriptionId }, description),
        ),
        children == null ? null : h('div', { className: 'dws-controls' }, children),
      )
    }

    /**
     * Format a translated string with `{name}` placeholders.
     * @param template - text possibly containing placeholders.
     * @param values - replacement values by name.
     * @returns the formatted string.
     */
    function format(template, values) {
      return String(template).replace(/\{(\w+)\}/gu, (match, name) => (values[name] ?? match))
    }

    /**
     * The settings page body.
     * @param props - injected RPC caller and translator.
     * @returns the rendered page.
     */
    function WindowSizeSection({ call, t }) {
      const controlId = useId()
      const [status, setStatus] = useState(null)
      const [width, setWidth] = useState('')
      const [height, setHeight] = useState('')
      const [pending, setPending] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState(null)
      const [actionError, setActionError] = useState(null)
      const [reload, setReload] = useState(0)
      const seeded = useRef(false)
      const hasStatus = useRef(false)
      const actionRequest = useRef(null)
      const revision = useRef(0)

      /** Send one request and unwrap the envelope. */
      const request = useCallback(async (endpoint, payload, signal) => {
        const bounded = AbortSignal.any([signal, AbortSignal.timeout(8000)].filter(Boolean))
        const result = await call(endpoint, payload, bounded)
        if (result === null || typeof result !== 'object' || result.ok !== true) {
          throw new Error(result?.error?.message ?? t('requestFailed'))
        }
        return result.value
      }, [call, t])

      useEffect(() => {
        let alive = true
        let timer
        let controller
        const load = async (initial = false) => {
          // Reads never overlap one another or supersede an in-flight action.
          if (actionRequest.current !== null) {
            timer = setTimeout(() => load(initial), 2000)
            return
          }
          const observedRevision = revision.current
          controller = new AbortController()
          if (initial || !hasStatus.current) setLoading(true)
          try {
            const next = await request('status', undefined, controller.signal)
            if (alive && observedRevision === revision.current) {
              hasStatus.current = true
              setStatus(next)
              setLoadError(null)
            }
          } catch (cause) {
            if (alive && !controller.signal.aborted && observedRevision === revision.current) {
              setLoadError(cause instanceof Error ? cause.message : String(cause))
            }
          } finally {
            if (alive) {
              setLoading(false)
              timer = setTimeout(() => load(), 2000)
            }
          }
        }
        load(true)
        return () => { alive = false; clearTimeout(timer); controller?.abort() }
      }, [request, reload])

      useEffect(() => () => { actionRequest.current?.abort() }, [])

      useEffect(() => {
        if (seeded.current || status === null) return
        const base = status.current ?? status.recorded
        if (base === null || base === undefined) return
        seeded.current = true
        setWidth(String(base.width))
        setHeight(String(base.height))
      }, [status])

      /** Run one mutating request. */
      const act = async (endpoint, payload) => {
        if (actionRequest.current !== null) return
        const controller = new AbortController()
        actionRequest.current = controller
        revision.current += 1
        setPending(endpoint)
        setActionError(null)
        try {
          const next = await request(endpoint, payload, controller.signal)
          controller.signal.throwIfAborted()
          hasStatus.current = true
          setStatus(next)
          setLoadError(null)
          if (endpoint === 'apply' || endpoint === 'reset' || endpoint === 'remember') {
            const base = next.current ?? next.recorded
            if (base) {
              setWidth(String(base.width))
              setHeight(String(base.height))
            }
          }
        } catch (cause) {
          if (!controller.signal.aborted) setActionError(cause instanceof Error ? cause.message : String(cause))
        } finally {
          revision.current += 1
          actionRequest.current = null
          if (!controller.signal.aborted) setPending(null)
        }
      }

      /** Validate the typed size and apply it. */
      const applyTyped = () => {
        const nextWidth = Math.round(Number(width))
        const nextHeight = Math.round(Number(height))
        if (!Number.isFinite(nextWidth) || !Number.isFinite(nextHeight) || nextWidth <= 0 || nextHeight <= 0) {
          setActionError(t('invalidSize'))
          return
        }
        act('apply', { width: nextWidth, height: nextHeight })
      }

      if (status === null) {
        return h(Page, { title: t('section'), busy: loading },
          h('div', { className: 'dws-feedback' },
            h('div', { role: 'status' }, loading ? t('loading') : t('loadFailed')),
            loadError === null ? null : h('div', { className: 'dws-error', role: 'alert' }, loadError),
            h('div', { className: 'dws-controls' }, h(Button, {
              disabled: loading, onClick: () => setReload(value => value + 1),
            }, t('retry'))),
          ),
        )
      }

      const readFeedback = loadError === null ? null : h('div', { className: 'dws-feedback' },
        h('div', { className: 'dws-error', role: 'alert' }, `${t('refreshFailed')} ${loadError}`),
        h('div', { className: 'dws-controls' }, h(Button, {
          disabled: loading || pending !== null,
          onClick: () => setReload(value => value + 1),
        }, loading ? t('loading') : t('retry'))),
      )

      if (status.available !== true) {
        return h(Page, { title: t('section') },
          readFeedback,
          h('div', { className: 'dws-feedback' },
            h('div', { className: 'dws-label' }, t('unavailable')),
            h('div', { className: 'dws-description' }, `${t('reason')}: ${status.reason ?? 'unknown'}`),
          ),
        )
      }

      const current = status.current
      const last = status.last
      // Records carry dashed action verbs; the dictionary uses flat act* keys.
      const actionKey = last && typeof last.action === 'string'
        ? `act${last.action.replace(/(^|-)([a-z])/gu, (_m, _d, c) => c.toUpperCase())}`
        : undefined
      const lastLabel = actionKey === undefined
        ? t('never')
        : (() => {
          const translated = t(actionKey)
          return translated === actionKey ? last.action : translated
        })()
      const lastTime = last && typeof last.at === 'number'
        ? new Date(last.at).toLocaleString()
        : ''
      const disabled = pending !== null

      const recordedValue = `${status.recorded.width} × ${status.recorded.height} · ${status.recordedSource === 'saved' ? t('recordedSaved') : t('recordedDefault')}`
      const minimumId = `${controlId}-minimum`
      const centerHintId = `${controlId}-center`
      const memoryHintId = `${controlId}-memory`

      return h(Page, { title: t('section'), busy: disabled },
        readFeedback,
        actionError === null ? null : h('div', { className: 'dws-error', role: 'alert' }, actionError),
        pending === null ? null : h('div', { className: 'dws-pending', role: 'status' }, t('busy')),
        h(Group, { title: t('statusGroup') },
          h(Row, { label: t('current') },
            h('span', { className: 'dws-value' }, current ? `${current.width} × ${current.height}` : '—'),
          ),
          h(Row, { label: t('recorded'), description: recordedValue },
            h(Button, { disabled, onClick: () => act('remember') }, t('remember')),
            h(Button, { disabled, onClick: () => act('reapply') }, t('reapply')),
          ),
          h(Row, { label: t('lastAction'), description: lastTime || undefined },
            h('span', { className: 'dws-value' }, lastLabel),
          ),
        ),

        h(Group, { title: t('sizeGroup') },
          h('div', { className: 'dws-row dws-editor' },
            h('div', { className: 'dws-label' }, t('sizeTitle')),
            h('form', { className: 'dws-size-form', noValidate: true, onSubmit: event => { event.preventDefault(); applyTyped() } },
              h('label', { className: 'dws-field' },
                h('span', { className: 'dws-field-label' }, t('width')),
                h('input', {
                  className: 'dws-input', type: 'number', inputMode: 'numeric', min: 1, step: 1, required: true,
                  value: width, disabled, onChange: event => setWidth(event.target.value),
                  'aria-label': t('width'), 'aria-describedby': minimumId,
                }),
              ),
              h('span', { className: 'dws-multiply', 'aria-hidden': true }, '×'),
              h('label', { className: 'dws-field' },
                h('span', { className: 'dws-field-label' }, t('height')),
                h('input', {
                  className: 'dws-input', type: 'number', inputMode: 'numeric', min: 1, step: 1, required: true,
                  value: height, disabled, onChange: event => setHeight(event.target.value),
                  'aria-label': t('height'), 'aria-describedby': minimumId,
                }),
              ),
              h('div', { className: 'dws-apply' },
                h(Button, { type: 'submit', disabled }, pending === 'apply' ? t('busy') : t('apply')),
              ),
            ),
            h('div', { className: 'dws-description dws-size-hint', id: minimumId },
              format(t('minimum'), { width: status.minimum.width, height: status.minimum.height }),
            ),
          ),
          h(Row, { label: t('defaultSize'), description: `${status.defaults.width} × ${status.defaults.height}` },
            h(Button, { disabled, onClick: () => act('reset') }, t('reset')),
          ),
        ),

        h(Group, { title: t('preferencesGroup') },
          h(Row, { label: t('enableTitle'), description: t('enableHint'), descriptionId: memoryHintId },
            h(Toggle, {
              checked: status.enabled === true, disabled, label: t('enableTitle'), describedBy: memoryHintId,
              onToggle: () => act('set-enabled', status.enabled !== true),
            }),
          ),
          h(Row, { label: t('centerTitle'), description: t('centerHint'), descriptionId: centerHintId },
            h(Toggle, {
              checked: status.center === true, disabled, label: t('centerTitle'), describedBy: centerHintId,
              onToggle: () => act('set-center', status.center !== true),
            }),
          ),
          h(Row, { label: t('centerNow'), description: t('centerNowHint') },
            h(Button, { disabled, onClick: () => act('center') }, t('centerNow')),
          ),
        ),
      )
    }

    return {
      name: 'dsh-window-size',
      inject: ['slots', 'connection', 'locale'],

      /**
       * Register the settings page.
       * @param ctx - plugin context.
       */
      apply(ctx) {
        // Zod 4 requires the envelope's payload key even for argument-free
        // actions. JSON.stringify drops undefined, so always send JSON null.
        const call = (endpoint, payload = null, signal) => ctx.connection.rpc.call(CHANNEL, endpoint, payload, signal)
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'dsh-window-size: locale dictionaries')
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'window-size',
          order: 2,
          label: () => t('section'),
          locale: NS,
          inject: () => ({ call }),
        }, WindowSizeSection))
      },
    }
  },
})
