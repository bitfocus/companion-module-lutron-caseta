// A minimal fake of the Lutron LEAP bridge protocol: newline-delimited JSON over TLS.
// The replies are canned. They do not show how a real bridge behaves.
import tls from 'node:tls'
import forge from 'node-forge'

export const DEFAULT_PORT = 8081

/** Create a throwaway self-signed certificate, so that no key is stored in the repo */
export function createCertificate() {
	const keys = forge.pki.rsa.generateKeyPair({ bits: 2048 })
	const cert = forge.pki.createCertificate()
	cert.publicKey = keys.publicKey
	cert.serialNumber = '01'
	cert.validity.notBefore = new Date(Date.now() - 60_000)
	cert.validity.notAfter = new Date(Date.now() + 24 * 60 * 60 * 1000)
	const name = [{ name: 'commonName', value: 'fake-bridge' }]
	cert.setSubject(name)
	cert.setIssuer(name)
	cert.sign(keys.privateKey, forge.md.sha256.create())
	return { key: forge.pki.privateKeyToPem(keys.privateKey), cert: forge.pki.certificateToPem(cert) }
}

const ZONE = { href: '/zone/1' }

const READS = {
	'/device': [
		'MultipleDeviceDefinition',
		{
			Devices: [
				{
					href: '/device/2',
					Name: 'Lamp',
					SerialNumber: 111,
					DeviceType: 'WallDimmer',
					AssociatedArea: { href: '/area/1' },
					LocalZones: [ZONE],
				},
			],
		},
	],
	'/area/1': ['OneAreaDefinition', { Area: { Name: 'Hall' } }],
	'/zone/1': ['OneZoneDefinition', { Zone: { ...ZONE, ControlType: 'Dimmed' } }],
	'/zone/status': ['MultipleZoneStatus', { ZoneStatuses: [{ Zone: ZONE, Level: 75 }] }],
	'/virtualbutton': [
		'MultipleVirtualButtonDefinition',
		{ VirtualButtons: [{ href: '/virtualbutton/1', Name: 'Scene', IsProgrammed: true }] },
	],
	'/server/1/status/ping': ['OnePingResponse', { PingResponse: { LEAPVersion: 1 } }],
}

function reply(request) {
	const { Url, ClientTag } = request.Header
	const respond = (CommuniqueType, StatusCode, MessageBodyType, Body) => ({
		CommuniqueType,
		Header: { StatusCode, Url, ClientTag, MessageBodyType },
		Body,
	})

	if (request.CommuniqueType === 'CreateRequest') return respond('CreateResponse', '201 Created')

	const known = READS[Url]
	if (!known) return respond('ExceptionResponse', '404 NotFound', 'ExceptionDetail', { Message: `unknown url ${Url}` })

	const type = request.CommuniqueType === 'SubscribeRequest' ? 'SubscribeResponse' : 'ReadResponse'
	return respond(type, '200 OK', ...known)
}

/**
 * Start the fake bridge on localhost.
 * `sockets` holds the connections that are currently open.
 */
export async function startFakeBridge({ port = DEFAULT_PORT, delayMs = 50, onRequest } = {}) {
	const { key, cert } = createCertificate()
	const sockets = new Set()

	const server = tls.createServer({ key, cert }, (socket) => {
		sockets.add(socket)
		socket.on('close', () => sockets.delete(socket))
		socket.on('error', () => {})

		let buffer = ''
		socket.on('data', (data) => {
			buffer += data
			const lines = buffer.split('\n')
			buffer = lines.pop()
			for (const line of lines) {
				const request = JSON.parse(line)
				onRequest?.(request)
				setTimeout(() => {
					if (socket.writable) socket.write(JSON.stringify(reply(request)) + '\r\n')
				}, delayMs)
			}
		})
	})

	await new Promise((resolve, reject) => {
		server.once('error', reject)
		server.listen(port, '127.0.0.1', resolve)
	})

	return {
		port: server.address().port,
		key,
		cert,
		sockets,
		close() {
			for (const socket of sockets) socket.destroy()
			server.close()
		},
	}
}
