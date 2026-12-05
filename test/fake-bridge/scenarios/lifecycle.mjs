// Start the module, save the config again without changes, then destroy it
import { setup, sleep, activeResources, finish } from '../harness.mjs'

const { bridge, config, secrets, createInstance } = await setup()
const instance = createInstance()
const report = (label) =>
	console.log(label, {
		status: instance.statuses.at(-1)?.[0],
		devices: instance.devicesOnBridge.length,
		actions: Object.keys(instance.actionDefinitions ?? {}).length,
		openConnections: bridge.sockets.size,
		timers: activeResources('Timeout'),
	})

await instance.init({ ...config }, false, secrets)
await sleep(200)
report('after init')

await instance.configUpdated({ ...config }, secrets)
await sleep(200)
report('after config save')

await instance.destroy()
await sleep(300)
report('after destroy')
finish()
