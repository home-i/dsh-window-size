import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createWindowMemory,
  DEFAULT_HEIGHT,
  DEFAULT_WIDTH,
  MIN_HEIGHT,
  MIN_WIDTH,
} from '../window-memory.js'
import { isDesktopHost } from '../win32.js'

test('status defaults and first-run recorded size follow the effective configuration', async t => {
  assert.equal(isDesktopHost(), false, 'this test must run in plain Node, outside the Desktop Host')
  const api = new Proxy({}, {
    get(_target, method) { assert.fail(`the test must not access window API ${String(method)}`) },
  })
  const cases = [
    { name: 'built-in defaults', options: {}, size: { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT }, center: true, enabled: true },
    { name: 'configured defaults and flags', options: { width: 1260, height: 820, center: false, enabled: false }, size: { width: 1260, height: 820 }, center: false, enabled: false },
    { name: 'rounded configuration', options: { width: 1259.6, height: 820.4 }, size: { width: 1260, height: 820 }, center: true, enabled: true },
    { name: 'minimum configuration', options: { width: 1, height: 2 }, size: { width: MIN_WIDTH, height: MIN_HEIGHT }, center: true, enabled: true },
    { name: 'invalid configuration falls back', options: { width: Number.NaN, height: Number.POSITIVE_INFINITY, center: 'false', enabled: 0 }, size: { width: DEFAULT_WIDTH, height: DEFAULT_HEIGHT }, center: true, enabled: true },
  ]
  for (const { name, options, size, center, enabled } of cases) {
    await t.test(name, () => {
      const controller = createWindowMemory({ ...options, api, skipFind: true })
      try {
        const status = controller.status()
        assert.deepEqual(status.defaults, size)
        assert.deepEqual(status.recorded, size)
        assert.equal(status.recordedSource, 'default')
        assert.deepEqual(status.minimum, { width: MIN_WIDTH, height: MIN_HEIGHT })
        assert.equal(status.center, center)
        assert.equal(status.enabled, enabled)
        assert.equal(status.available, false)
        assert.equal(status.reason, 'not the Desktop Host')
        assert.equal(status.current, null)
        assert.equal(status.last, null)
        status.defaults.width = 1
        assert.deepEqual(controller.status().defaults, size, 'callers cannot mutate the configured defaults')
      } finally {
        controller.dispose()
      }
    })
  }
})
