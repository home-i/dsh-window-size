import assert from 'node:assert/strict'
import test from 'node:test'
import { CHANNEL, dispatchWindowAction, installWindowRpc } from '../rpc.js'
import { installWindowTool } from '../tools.js'

const owner = { principal: { kind: 'owner' } }
const actions = [
  { action: 'status', method: 'status', args: [] },
  { action: 'apply', method: 'apply', payload: { width: 1100.6, height: 800.2 }, args: [{ width: 1101, height: 800 }] },
  { action: 'reapply', method: 'reapply', args: [] },
  { action: 'reset', method: 'reset', args: [] },
  { action: 'center', method: 'center', args: [] },
  { action: 'remember', method: 'remember', args: [] },
  { action: 'set-center', method: 'setCenter', payload: true, args: [true] },
  { action: 'set-enabled', method: 'setEnabled', payload: false, args: [false] },
]

function controllerFixture() {
  const calls = []
  const values = {}
  const controller = {}
  for (const { method } of actions) {
    values[method] = { operation: method, available: true }
    controller[method] = function (...args) {
      calls.push({ method, args, receiver: this })
      return method === 'status' ? values[method] : Promise.resolve(values[method])
    }
  }
  return { controller, calls, values }
}

function register(controller) {
  const rpcRegistrations = []
  const toolRegistrations = []
  const dispose = () => {}
  const ctx = {
    connection: { rpc: { handle: (...args) => { rpcRegistrations.push(args); return dispose } } },
    tools: { register: definition => toolRegistrations.push(definition) },
  }
  assert.equal(installWindowRpc(ctx, controller), dispose)
  installWindowTool(ctx, controller)
  assert.equal(rpcRegistrations.length, 1)
  assert.equal(rpcRegistrations[0][0], CHANNEL)
  assert.equal(toolRegistrations.length, 1)
  return { handler: rpcRegistrations[0][1], tool: toolRegistrations[0] }
}

function signal() {
  return new AbortController().signal
}

function failure(code, message) {
  return { ok: false, error: { code, message, details: {} } }
}

function toolArgs(action, payload) {
  return action === 'apply' ? { action, ...payload } : { action, enabled: payload }
}

test('registration exposes the tool contract and renders the returned status as JSON', () => {
  const { tool } = register(controllerFixture().controller)
  assert.equal(CHANNEL, '/dsh-window-size')
  assert.equal(tool.name, 'dsh_window_size')
  assert.deepEqual(tool.parameters.properties.action.enum, actions.map(({ action }) => action))
  assert.deepEqual(tool.parameters.required, ['action'])
  assert.equal(tool.parameters.additionalProperties, false)
  assert.equal(tool.parameters.properties.enabled.type, 'boolean')
  const value = { available: false, defaults: { width: 1200, height: 800 }, reason: 'not the Desktop Host' }
  assert.deepEqual(tool.output.render({ action: 'status' }, value), [{ type: 'text', text: JSON.stringify(value) }])
})

test('owner RPC and tool delegate every action to the same controller with the same values', async t => {
  const { controller, calls, values } = controllerFixture()
  const { handler, tool } = register(controller)
  for (const { action, method, payload, args } of actions) {
    await t.test(action, async () => {
      const start = calls.length
      const rpcSignal = signal()
      const toolSignal = signal()
      assert.deepEqual(await handler(action, payload, rpcSignal, owner), { ok: true, value: values[method] })
      assert.equal(await tool.execute(toolArgs(action, payload), { signal: toolSignal }), values[method])
      assert.equal(calls.length, start + 2)
      for (const [index, call] of calls.slice(start).entries()) {
        assert.equal(call.receiver, controller)
        assert.equal(call.method, method)
        const expectedSignal = index === 0 ? rpcSignal : toolSignal
        assert.deepEqual(call.args, method === 'status' ? args : [...args, expectedSignal])
      }
    })
  }
})

test('RPC rejects non-owner and absent peers before accessing the controller', async () => {
  const { controller, calls } = controllerFixture()
  const { handler } = register(controller)
  const aborted = new AbortController()
  aborted.abort(new Error('cancelled'))
  for (const peer of [undefined, { principal: { kind: 'client' } }]) {
    assert.deepEqual(await handler('status', undefined, signal(), peer),
      failure('forbidden', 'only the Host owner may control its window'))
    assert.deepEqual(await handler('apply', { width: 1200, height: 800 }, aborted.signal, peer),
      failure('forbidden', 'only the Host owner may control its window'))
  }
  assert.equal(calls.length, 0)
})

test('RPC and tool reject an already aborted request without dispatching it', async () => {
  const { controller, calls } = controllerFixture()
  const { handler, tool } = register(controller)
  const abort = new AbortController()
  const reason = new Error('request cancelled')
  abort.abort(reason)
  assert.deepEqual(await handler('status', undefined, abort.signal, owner), failure('aborted', reason.message))
  await assert.rejects(tool.execute({ action: 'status' }, { signal: abort.signal }), error => error === reason)
  assert.equal(calls.length, 0)
})

test('shared dispatch rejects an aborted signal and preserves calls without a signal', async () => {
  const { controller, calls, values } = controllerFixture()
  const abort = new AbortController()
  const reason = new Error('cancelled before dispatch')
  abort.abort(reason)
  for (const { action, payload } of actions) {
    await assert.rejects(dispatchWindowAction(controller, action, payload, abort.signal), error => error === reason)
  }
  assert.equal(calls.length, 0)
  for (const { action, method, payload, args } of actions) {
    assert.equal(await dispatchWindowAction(controller, action, payload), values[method])
    assert.deepEqual(calls.at(-1).args, args)
  }
})

test('RPC and tool reject invalid dimensions before reaching the controller', async () => {
  const { controller, calls } = controllerFixture()
  const { handler, tool } = register(controller)
  const invalid = [
    undefined,
    null,
    { width: 1200 },
    { width: '1200', height: 800 },
    { width: 1200, height: '800' },
    { width: Number.NaN, height: 800 },
    { width: 1200, height: Number.POSITIVE_INFINITY },
    { width: 0, height: 800 },
    { width: 1200, height: -1 },
    { width: 0.49, height: 800 },
  ]
  for (const payload of invalid) {
    assert.deepEqual(await handler('apply', payload, signal(), owner),
      failure('bad-request', 'width and height must be positive numbers'))
    await assert.rejects(tool.execute(toolArgs('apply', payload), { signal: signal() }),
      { message: 'width and height must be positive numbers' })
  }
  assert.equal(calls.length, 0)
})

test('RPC and tool require actual booleans for both preferences', async () => {
  const { controller, calls } = controllerFixture()
  const { handler, tool } = register(controller)
  for (const action of ['set-center', 'set-enabled']) {
    for (const payload of [undefined, null, 0, 1, 'true', {}, []]) {
      assert.deepEqual(await handler(action, payload, signal(), owner),
        failure('bad-request', 'expected a boolean payload'))
      await assert.rejects(tool.execute(toolArgs(action, payload), { signal: signal() }),
        { message: 'expected a boolean payload' })
    }
  }
  assert.equal(calls.length, 0)
})

test('RPC and tool reject an unknown action without dispatching it', async () => {
  const { controller, calls } = controllerFixture()
  const { handler, tool } = register(controller)
  assert.deepEqual(await handler('missing', undefined, signal(), owner),
    failure('bad-request', 'unknown endpoint "missing"'))
  await assert.rejects(tool.execute({ action: 'missing' }, { signal: signal() }),
    { message: 'unknown endpoint "missing"' })
  assert.equal(calls.length, 0)
})

test('RPC wraps controller failures while the tool preserves the original rejection', async () => {
  for (const error of [new Error('window unavailable'), 'native API failed']) {
    const controller = { async apply() { throw error } }
    const { handler, tool } = register(controller)
    const payload = { width: 1200, height: 800 }
    const message = error instanceof Error ? error.message : error
    assert.deepEqual(await handler('apply', payload, signal(), owner), failure('bad-request', message))
    await assert.rejects(tool.execute(toolArgs('apply', payload), { signal: signal() }), caught => caught === error)
  }
})

test('RPC classifies a failure after cancellation as aborted', async () => {
  const abort = new AbortController()
  const error = new Error('cancelled during the operation')
  const { handler } = register({
    async center() {
      abort.abort(error)
      throw error
    },
  })
  assert.deepEqual(await handler('center', undefined, abort.signal, owner), failure('aborted', error.message))
})

test('RPC and tool registration failures propagate to the plugin caller', () => {
  const error = new Error('registration failed')
  const fail = () => { throw error }
  assert.throws(() => installWindowRpc({ connection: { rpc: { handle: fail } } }, {}), caught => caught === error)
  assert.throws(() => installWindowTool({ tools: { register: fail } }, {}), caught => caught === error)
})
