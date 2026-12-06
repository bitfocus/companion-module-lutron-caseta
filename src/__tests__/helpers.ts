/**
 * Shared fakes for testing ModuleInstance outside of Companion.
 *
 * Test files register them with:
 *   vi.mock('@companion-module/base', async (importOriginal) => (await import('./helpers.js')).mockCompanionBase(importOriginal))
 *   vi.mock('lutron-leap', async (importOriginal) => (await import('./helpers.js')).mockLutronLeap(importOriginal))
 */
import { EventEmitter } from 'node:events'
import { vi } from 'vitest'

/** Stands in for InstanceBase, which can only be constructed by Companion */
class FakeInstanceBase {
	log = vi.fn()
	updateStatus = vi.fn()
	saveConfig = vi.fn()
}

export class FakePairingClient extends EventEmitter {
	static instances: FakePairingClient[] = []
	static connectError: Error | undefined

	static reset(): void {
		FakePairingClient.instances = []
		FakePairingClient.connectError = undefined
	}

	connect = vi.fn(async () => {
		if (FakePairingClient.connectError) throw FakePairingClient.connectError
	})
	requestPair = vi.fn(async (_csrText: string) => {})

	constructor(
		readonly host: string,
		readonly port: number,
	) {
		super()
		FakePairingClient.instances.push(this)
	}
}

export class FakeBridgeFinder extends EventEmitter {
	static instances: FakeBridgeFinder[] = []

	static reset(): void {
		FakeBridgeFinder.instances = []
	}

	beginSearching = vi.fn()

	constructor() {
		super()
		FakeBridgeFinder.instances.push(this)
	}
}

export async function mockCompanionBase(importOriginal: () => Promise<unknown>): Promise<Record<string, unknown>> {
	return {
		...((await importOriginal()) as Record<string, unknown>),
		InstanceBase: FakeInstanceBase,
		// the real one exits the process when not started by Companion
		runEntrypoint: vi.fn(),
	}
}

export async function mockLutronLeap(importOriginal: () => Promise<unknown>): Promise<Record<string, unknown>> {
	return {
		...((await importOriginal()) as Record<string, unknown>),
		PairingClient: FakePairingClient,
		BridgeFinder: FakeBridgeFinder,
	}
}
