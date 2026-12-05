// Run the fake bridge on its own and print each request. Set FAKE_BRIDGE_PORT to change the port.
import { startFakeBridge, DEFAULT_PORT } from './bridge.mjs'

const bridge = await startFakeBridge({
	port: Number(process.env.FAKE_BRIDGE_PORT ?? DEFAULT_PORT),
	onRequest: (request) => console.log(request.CommuniqueType, request.Header.Url),
})
console.log(`Fake bridge listening on 127.0.0.1:${bridge.port}. Press Ctrl+C to stop.`)
