// Does an action that is waiting on the bridge finish if the connection is torn down?
import { setup, requireReconnect, sleep, finish } from '../harness.mjs'

const { createInstance } = await setup()
const instance = createInstance()
requireReconnect(instance)

await instance.connectToBridge()
await instance.updateActions()
let settled = false
void instance.actionDefinitions['111_turn_on']
	.callback({ options: { use_default_fade: true } })
	.finally(() => (settled = true))
await sleep(5)
instance.teardownBridge()
await sleep(7000) // longer than the library's 5 second request timeout
console.log('action settled', settled)
await instance.destroy()
finish()
