// destroy() while a reconnect attempt is still connecting
import { setup, requireReconnect, within, sleep, activeResources, finish } from '../harness.mjs'

const { bridge, createInstance } = await setup()
const instance = createInstance()
requireReconnect(instance)

const attempt = instance.connectToBridge()
await instance.destroy() // before the TLS handshake has finished
console.log('connect reported success', await within(attempt, 15_000, 'never settled'))
await sleep(200)
console.log('open connections after destroy', bridge.sockets.size)
console.log('timers after destroy', activeResources('Timeout'))
finish()
