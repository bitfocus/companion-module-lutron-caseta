// Two connection attempts at once, as when a retry runs while the module is re-initializing
import { setup, requireReconnect, within, sleep, finish } from '../harness.mjs'

const { bridge, createInstance } = await setup()
const instance = createInstance()
requireReconnect(instance)

// Start both before either has finished its TLS handshake
const attempts = [instance.connectToBridge(), instance.connectToBridge()]
const results = await Promise.all(attempts.map(async (attempt) => within(attempt, 15_000, 'never settled')))
await sleep(200)
console.log('connect results', results)
console.log('open connections', bridge.sockets.size)
console.log('devices (the bridge has 1)', instance.devicesOnBridge.length)

await instance.destroy()
await sleep(300)
console.log('open connections after destroy', bridge.sockets.size)
finish()
