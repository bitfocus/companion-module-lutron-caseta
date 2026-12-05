import { InstanceStatus } from '@companion-module/base'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ModuleConfig, ModuleSecrets } from '../config.js'
import { ModuleInstance } from '../main.js'

vi.mock('@companion-module/base', async (importOriginal) =>
	(await import('./helpers.js')).mockCompanionBase(importOriginal),
)

describe('configUpdated', () => {
	const oldConfig: ModuleConfig = { host: '192.168.1.10', port: 0, bridgeID: 'AAAA1111' }
	const secrets: ModuleSecrets = {
		bridgeCerts: { ca: 'ca', certificate: 'certificate', privateKey: 'private key' },
	}
	let instance: ModuleInstance
	let calls: string[]

	beforeEach(() => {
		instance = new ModuleInstance({})
		instance.config = { ...oldConfig }
		instance.secrets = {}

		// only the decisions made by configUpdated are tested here
		calls = []
		vi.spyOn(instance, 'pairWithBridge').mockImplementation(async () => {
			// record on completion, so that not waiting for pairing changes the order
			await new Promise((resolve) => setImmediate(resolve))
			calls.push('pair')
		})
		vi.mocked(instance.saveConfig).mockImplementation(() => {
			calls.push('save')
		})
		vi.spyOn(instance, 'init').mockImplementation(async () => {
			calls.push('init')
		})
	})

	it('pairs with the new bridge before saving and re-initializing when the host changes', async () => {
		await instance.configUpdated({ ...oldConfig, host: '192.168.1.20' }, secrets)

		expect(calls).toEqual(['pair', 'save', 'init'])
		expect(instance.updateStatus).toHaveBeenCalledWith(InstanceStatus.Connecting, 'Pairing with Bridge')
	})

	it('saves and re-initializes without pairing when the host is unchanged', async () => {
		await instance.configUpdated({ ...oldConfig }, secrets)

		expect(calls).toEqual(['save', 'init'])
	})

	it('saves and re-initializes with the new config and secrets', async () => {
		const newConfig: ModuleConfig = { ...oldConfig, host: '192.168.1.20' }

		await instance.configUpdated(newConfig, secrets)

		expect(instance.config).toBe(newConfig)
		expect(instance.secrets).toBe(secrets)
		expect(instance.saveConfig).toHaveBeenCalledWith(newConfig, secrets)
		expect(instance.init).toHaveBeenCalledWith(newConfig, false, secrets)
	})
})
