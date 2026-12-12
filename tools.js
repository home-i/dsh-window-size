/** Agent access to the same operations the settings page uses. */
import { dispatchWindowAction } from './rpc.js'

export function installWindowTool(ctx, controller) {
  ctx.tools.register({
    name: 'dsh_window_size',
    description: 'Read or change the DSH Desktop window size and its memory preferences. Returns current and saved sizes, flags, and availability.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'apply', 'reapply', 'reset', 'center', 'remember', 'set-center', 'set-enabled'] },
        width: { type: 'number', description: 'Width in CSS pixels for apply.' },
        height: { type: 'number', description: 'Height in CSS pixels for apply.' },
        enabled: { type: 'boolean', description: 'Preference value for set-center or set-enabled.' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args, exec) {
      exec.signal.throwIfAborted()
      const payload = args.action === 'apply' ? { width: args.width, height: args.height } : args.enabled
      return await dispatchWindowAction(controller, args.action, payload, exec.signal)
    },
  })
}
