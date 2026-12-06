import { InstanceStatus } from '@companion-module/base'
import forge from 'node-forge'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ModuleInstance } from '../main.js'
import { FakePairingClient } from './helpers.js'

vi.mock('@companion-module/base', async (importOriginal) =>
	(await import('./helpers.js')).mockCompanionBase(importOriginal),
)
vi.mock('lutron-leap', async (importOriginal) => (await import('./helpers.js')).mockLutronLeap(importOriginal))

const HOST = '192.168.1.10'

const BUTTON_PRESSED = {
	Header: { StatusCode: '200 OK' },
	Body: { Status: { Permissions: ['Public', 'PhysicalAccess'] } },
}

const SIGNED = {
	Header: { StatusCode: '200 OK' },
	Body: { SigningResult: { RootCertificate: 'root certificate', Certificate: 'client certificate' } },
}

describe('pairWithBridge', () => {
	let keys: forge.pki.rsa.KeyPair
	let instance: ModuleInstance

	beforeAll(() => {
		// small key, to keep the tests fast
		keys = forge.pki.rsa.generateKeyPair({ bits: 512 })
	})

	beforeEach(() => {
		vi.useFakeTimers()
		FakePairingClient.reset()
		vi.spyOn(forge.pki.rsa, 'generateKeyPair').mockImplementation(((
			_options: unknown,
			callback: (err: Error | null, keyPair: forge.pki.rsa.KeyPair) => void,
		) => callback(null, keys)) as unknown as typeof forge.pki.rsa.generateKeyPair)

		instance = new ModuleInstance({})
		instance.config = { host: HOST, port: 0 }
		instance.secrets = {}
	})

	afterEach(() => {
		vi.useRealTimers()
		vi.restoreAllMocks()
	})

	/** Start pairing, and wait until the module is waiting on the pairing client */
	async function startPairing(): Promise<{ done: Promise<void>; client: FakePairingClient }> {
		const done = instance.pairWithBridge()
		await vi.advanceTimersByTimeAsync(0)
		expect(FakePairingClient.instances).toHaveLength(1)
		return { done, client: FakePairingClient.instances[0] }
	}

	/** Run a pairing where the button is pressed and the bridge answers the CSR with `response` */
	async function pair(response: object = SIGNED): Promise<FakePairingClient> {
		const { done, client } = await startPairing()
		client.requestPair.mockImplementation(async () => {
			client.emit('message', response)
		})
		client.emit('message', BUTTON_PRESSED)
		await done
		return client
	}

	function expectPairingFailed(statusMessage: string): void {
		expect(instance.updateStatus).toHaveBeenCalledWith(
			InstanceStatus.ConnectionFailure,
			expect.stringContaining(statusMessage),
		)
		expect(instance.secrets.bridgeCerts).toBeUndefined()
		expect(instance.config.bridgeID).toBeUndefined()
	}

	it('connects to the pairing port of the configured host', async () => {
		const client = await pair()

		expect(client).toMatchObject({ host: HOST, port: 8083 })
		expect(client.connect).toHaveBeenCalledOnce()
	})

	it('sends a signed certificate request for a 2048 bit key once the button is pressed', async () => {
		const client = await pair()

		expect(forge.pki.rsa.generateKeyPair).toHaveBeenCalledWith({ bits: 2048 }, expect.any(Function))
		expect(client.requestPair).toHaveBeenCalledOnce()
		const csr = forge.pki.certificationRequestFromPem(client.requestPair.mock.calls[0][0])
		expect(csr.verify()).toBe(true)
		expect(csr.subject.getField('CN').value).toBe('companion-module-lutron-caseta')
	})

	it('stores the certificates from the bridge with the generated private key', async () => {
		await pair()

		expect(instance.secrets.bridgeCerts).toEqual({
			ca: 'root certificate',
			certificate: 'client certificate',
			privateKey: forge.pki.privateKeyToPem(keys.privateKey),
		})
	})

	it('uses the ID of the discovered bridge', async () => {
		instance.discoveredBridges = { [HOST]: 'AAAA1111' }

		await pair()

		expect(instance.config.bridgeID).toBe('AAAA1111')
	})

	it('marks the bridge ID as unknown when the host was not discovered', async () => {
		instance.discoveredBridges = { '192.168.1.99': 'BBBB2222' }

		await pair()

		expect(instance.config.bridgeID).toBe('unknown-bridge-id')
	})

	it('leaves no timers running after pairing', async () => {
		await pair()

		expect(vi.getTimerCount()).toBe(0)
	})

	it('reports a failure to connect', async () => {
		FakePairingClient.connectError = new Error('connection refused')

		await instance.pairWithBridge()

		expectPairingFailed('Failed to initialize pairing: connection refused')
		expect(FakePairingClient.instances[0].requestPair).not.toHaveBeenCalled()
	})

	it('times out when the button is not pressed within 30 seconds', async () => {
		const { done, client } = await startPairing()

		await vi.advanceTimersByTimeAsync(29_999)
		expect(instance.updateStatus).not.toHaveBeenCalled()

		await vi.advanceTimersByTimeAsync(1)
		await done

		expectPairingFailed('Pairing timed out')
		expect(client.requestPair).not.toHaveBeenCalled()
	})

	it('does not treat a message without physical access as a button press', async () => {
		const { done, client } = await startPairing()

		client.emit('message', { Header: { StatusCode: '200 OK' }, Body: { Status: { Permissions: ['Public'] } } })
		await vi.advanceTimersByTimeAsync(0)

		expect(client.requestPair).not.toHaveBeenCalled()

		await vi.advanceTimersByTimeAsync(30_000)
		await done

		expectPairingFailed('Pairing timed out')
	})

	it('times out when the bridge does not answer the certificate request within 5 seconds', async () => {
		const { done, client } = await startPairing()
		client.emit('message', BUTTON_PRESSED)
		await vi.advanceTimersByTimeAsync(0)
		expect(client.requestPair).toHaveBeenCalledOnce()

		await vi.advanceTimersByTimeAsync(4_999)
		expect(instance.updateStatus).not.toHaveBeenCalled()

		await vi.advanceTimersByTimeAsync(1)
		await done

		expectPairingFailed('CSR response timed out')
	})

	it('reports a certificate request rejected by the bridge', async () => {
		await pair({ Header: { StatusCode: '401 Unauthorized' }, Body: {} })

		expectPairingFailed('CSR failed: bad CSR response')
	})
})
