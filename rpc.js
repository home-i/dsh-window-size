/** Package-private RPC shared by the settings page and the window controller. */

export const CHANNEL = '/dsh-window-size'

/** Validate untrusted pixel dimensions before reaching the controller. */
function readSize(payload) {
  const width = payload?.width
  const height = payload?.height
  if (typeof width !== 'number' || typeof height !== 'number'
    || !Number.isFinite(width) || !Number.isFinite(height)
    || Math.round(width) <= 0 || Math.round(height) <= 0) {
    throw new Error('width and height must be positive numbers')
  }
  return { width: Math.round(width), height: Math.round(height) }
}

function readFlag(payload) {
  if (typeof payload !== 'boolean') throw new Error('expected a boolean payload')
  return payload
}

/** One operation implementation for the page and agent tool. */
export async function dispatchWindowAction(controller, endpoint, payload, signal) {
  signal?.throwIfAborted()
  const cancellation = signal === undefined ? [] : [signal]
  switch (endpoint) {
    case 'status': return controller.status()
    case 'apply': return await controller.apply(readSize(payload), ...cancellation)
    case 'reapply': return await controller.reapply(...cancellation)
    case 'reset': return await controller.reset(...cancellation)
    case 'center': return await controller.center(...cancellation)
    case 'remember': return await controller.remember(...cancellation)
    case 'set-center': return await controller.setCenter(readFlag(payload), ...cancellation)
    case 'set-enabled': return await controller.setEnabled(readFlag(payload), ...cancellation)
    default: throw new Error(`unknown endpoint ${JSON.stringify(endpoint)}`)
  }
}

/**
 * Use the current Connection registry for authentication, body parsing,
 * request correlation, cancellation, and caller-owned route disposal.
 * Registration errors propagate so a broken channel cannot appear active.
 */
export function installWindowRpc(ctx, controller) {
  return ctx.connection.rpc.handle(CHANNEL, async (endpoint, payload, signal, peer) => {
    if (peer?.principal.kind !== 'owner') {
      return { ok: false, error: { code: 'forbidden', message: 'only the Host owner may control its window', details: {} } }
    }
    try {
      signal.throwIfAborted()
      return { ok: true, value: await dispatchWindowAction(controller, endpoint, payload, signal) }
    } catch (error) {
      return {
        ok: false,
        error: {
          code: signal.aborted ? 'aborted' : 'bad-request',
          message: error instanceof Error ? error.message : String(error),
          details: {},
        },
      }
    }
  })
}
