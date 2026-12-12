import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { readState, statePath, writeState } from '../state.js'

test('legacy state and upgraded writes stay inside an isolated DSH_HOME', { concurrency: false }, async t => {
  const temporaryHome = await mkdtemp(join(tmpdir(), 'dsh-window-size-test-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = temporaryHome
  try {
    const path = statePath()
    assert.equal(path, join(temporaryHome, 'dsh-window-size', 'window-size.json'))
    await mkdir(dirname(path), { recursive: true })

    await t.test('missing state uses the configured flags', async () => {
      assert.deepEqual(await readState({ center: false, enabled: false }), { size: null, center: false, enabled: false })
    })

    await t.test('v1 size picks up new flag defaults and survives an upgraded write', async () => {
      const size = { width: 1180, height: 780 }
      await writeFile(path, JSON.stringify({ size, updatedAt: 1 }), 'utf8')
      const legacy = await readState({ center: false, enabled: true })
      assert.deepEqual(legacy, { size, center: false, enabled: true, last: undefined })

      const last = { action: 'remember', source: 'settings', size, at: 1234 }
      const record = { ...legacy, center: true, enabled: false, last }
      assert.equal(await writeState(record), true)
      const text = await readFile(path, 'utf8')
      const stored = JSON.parse(text)
      assert.deepEqual(stored.size, size)
      assert.equal(stored.center, true)
      assert.equal(stored.enabled, false)
      assert.deepEqual(stored.last, last)
      assert.equal(Number.isFinite(stored.updatedAt), true)
      assert.equal(text.endsWith('\n'), true)
      assert.deepEqual(await readState({ center: false, enabled: true }), { size, center: true, enabled: false, last })
      assert.deepEqual(await readdir(dirname(path)), ['window-size.json'], 'successful writes leave no temporary file')
    })

    await t.test('malformed documents fall back without losing configured flags', async () => {
      for (const text of ['{broken', 'null', '[]']) {
        await writeFile(path, text, 'utf8')
        assert.deepEqual(await readState({ center: false, enabled: false }), { size: null, center: false, enabled: false })
      }
    })
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(temporaryHome, { recursive: true, force: true })
  }
})
