import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ModuleInstance } from '../main.js'
import { FakeBridgeFinder } from './helpers.js'

vi.mock('@companion-module/base', async (importOriginal) =>
	(await import('./helpers.js')).mockCompanionBase(importOriginal),
)
vi.mock('lutron-leap', async (importOriginal) => (await import('./helpers.js')).mockLutronLeap(importOriginal))

describe('bridge discovery', () => {
	let instance: ModuleInstance

	beforeEach(() => {
		FakeBridgeFinder.reset()
		instance = new ModuleInstance({})
	})

	async function startDiscovery(): Promise<FakeBridgeFinder> {
		await instance.startDiscovery()
		expect(FakeBridgeFinder.instances).toHaveLength(1)
		return FakeBridgeFinder.instances[0]
	}

	it('starts searching for bridges', async () => {
		const finder = await startDiscovery()

		expect(finder.beginSearching).toHaveBeenCalledOnce()
		expect(instance.discoveredBridges).toEqual({})
	})

	it('records and logs each discovered bridge', async () => {
		const finder = await startDiscovery()

		finder.emit('discovered', { ipAddr: '192.168.1.10', bridgeid: 'AAAA1111', systype: 'SmartBridge' })
		finder.emit('discovered', { ipAddr: '192.168.1.11', bridgeid: 'BBBB2222', systype: 'SmartBridge' })

		expect(instance.discoveredBridges).toEqual({ '192.168.1.10': 'AAAA1111', '192.168.1.11': 'BBBB2222' })
		expect(instance.log).toHaveBeenCalledWith('info', expect.stringContaining('AAAA1111 at 192.168.1.10'))
	})

	it('updates the bridge ID when the same address is discovered again', async () => {
		const finder = await startDiscovery()

		finder.emit('discovered', { ipAddr: '192.168.1.10', bridgeid: 'AAAA1111' })
		finder.emit('discovered', { ipAddr: '192.168.1.10', bridgeid: 'CCCC3333' })

		expect(instance.discoveredBridges).toEqual({ '192.168.1.10': 'CCCC3333' })
	})

	it('offers discovered bridges in the config fields', async () => {
		const finder = await startDiscovery()

		finder.emit('discovered', { ipAddr: '192.168.1.10', bridgeid: 'AAAA1111' })

		expect(instance.getConfigFields()).toContainEqual(
			expect.objectContaining({
				id: 'host',
				choices: [{ id: '192.168.1.10', label: '192.168.1.10 (AAAA1111)' }],
			}),
		)
	})
})
