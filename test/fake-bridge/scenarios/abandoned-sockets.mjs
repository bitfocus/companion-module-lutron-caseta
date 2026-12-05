// Does LeapClient.drain() release a socket whose peer never completes the TLS handshake?
import net from 'node:net'
import { LeapClient } from 'lutron-leap'
import { createCertificate } from '../bridge.mjs'
import { sleep, finish } from '../harness.mjs'

const server = net.createServer({ allowHalfOpen: true }, (socket) => {
	socket.on('error', () => {})
	socket.resume()
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))

const { key, cert } = createCertificate()
const clients = []
for (let i = 0; i < 5; i++) {
	const client = new LeapClient('127.0.0.1', server.address().port, cert, key, cert)
	client.connect().catch(() => {})
	await sleep(300)
	client.drain()
	clients.push(client)
}
await sleep(1000)

const remaining = clients.filter((client) => !client.socket.destroyed).length
console.log(`sockets not destroyed after drain(): ${remaining} of ${clients.length}`)
finish()
