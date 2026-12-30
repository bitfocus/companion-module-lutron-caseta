import type { CompanionActionDefinition } from '@companion-module/base'
import type { DeviceDefinition } from 'lutron-leap'
import { describe, expect, it, vi } from 'vitest'
import { UpdateActions } from '../actions.js'
import { DEFAULT_FADE_TIME, GetConfigFields, onlyFadeTimeChanged, type ModuleConfig } from '../config.js'
import type { ModuleInstance } from '../main.js'
import { UpgradeScripts } from '../upgrades.js'

const dimmer = {
	SerialNumber: 'D1',
	Name: 'Dimmer',
	DeviceType: 'WallDimmer',
	ModelNumber: 'MODEL',
	AssociatedArea: { href: '/area/1' },
	LocalZones: [{ href: '/zone/D1' }],
} as unknown as DeviceDefinition

// Builds the turn-on action for a dimmer and returns it with the commands the bridge receives
async function buildTurnOn(config: Partial<ModuleConfig>) {
	const commands: Record<string, unknown>[] = []
	let definitions: Record<string, CompanionActionDefinition> = {}
	const self = {
		config,
		devicesOnBridge: [dimmer],
		log: vi.fn(),
		setActionDefinitions: (defs: Record<string, CompanionActionDefinition>) => {
			definitions = defs
		},
		bridge: {
			getHref: async () => ({ Area: { Name: 'Room' } }),
			client: {
				request: async (_type: string, _url: string, body: { Command: Record<string, unknown> }) => {
					commands.push(body.Command)
					return { Header: { StatusCode: { code: 200 } } }
				},
			},
		},
	}
	await UpdateActions(self as unknown as ModuleInstance)
	const action = definitions['D1_turn_on']
	const run = async (options: Record<string, unknown>) => {
		await action.callback({ options } as never, {} as never)
		return (commands.at(-1)?.DimmedLevelParameters as { FadeTime: string }).FadeTime
	}
	return { action, run }
}

describe('default fade time setting', () => {
	it('is a number field from 0 to 10 seconds that defaults to 4', () => {
		const field = GetConfigFields({}).find((f) => f.id === 'defaultFadeTime')

		expect(field).toMatchObject({ type: 'number', min: 0, max: 10, default: DEFAULT_FADE_TIME })
		expect(DEFAULT_FADE_TIME).toBe(4)
	})
})

describe('fade time on dimmer actions', () => {
	it('uses the module default when the checkbox is ticked', async () => {
		const { run } = await buildTurnOn({ defaultFadeTime: 2.5 })

		expect(await run({ use_default_fade: true, fade_time: 9 })).toBe('00:00:02.5000')
	})

	it('falls back to 4 seconds when no default is configured', async () => {
		const { run } = await buildTurnOn({})

		expect(await run({ use_default_fade: true })).toBe('00:00:04.0000')
	})

	it.each([[Number.NaN], ['']])('uses 4 seconds, not a malformed value, when the default is %j', async (bad) => {
		const { run } = await buildTurnOn({ defaultFadeTime: bad as unknown as number })

		expect(await run({ use_default_fade: true })).toBe('00:00:04.0000')
	})

	it('keeps a fade time above 10 seconds within the limit', async () => {
		const { run } = await buildTurnOn({})

		expect(await run({ use_default_fade: false, fade_time: 75 })).toBe('00:00:10.0000')
	})

	it('uses the action fade time when the checkbox is unticked', async () => {
		const { run } = await buildTurnOn({ defaultFadeTime: 2.5 })

		expect(await run({ use_default_fade: false, fade_time: 1.75 })).toBe('00:00:01.7500')
	})

	it.each([
		[0, '00:00:00.0000'],
		[0.1, '00:00:00.1000'],
		[1.75, '00:00:01.7500'],
		[10, '00:00:10.0000'],
	])('formats %s seconds as %s', async (seconds, expected) => {
		const { run } = await buildTurnOn({})

		expect(await run({ use_default_fade: false, fade_time: seconds })).toBe(expected)
	})

	it('shows the fade time input only when not using the default', async () => {
		const { action } = await buildTurnOn({})
		const fadeTime = action.options.find((o) => o.id === 'fade_time')

		expect(fadeTime?.isVisible?.({ use_default_fade: true }, undefined)).toBe(false)
		expect(fadeTime?.isVisible?.({ use_default_fade: false }, undefined)).toBe(true)
	})
})

describe('upgrade script for the default fade time', () => {
	const upgrade = UpgradeScripts[0]
	const run = (actions: { options: Record<string, unknown> }[]) =>
		upgrade({} as never, { actions, feedbacks: [], config: null, secrets: null } as never)

	it('makes actions saved with a fade time keep it', () => {
		const saved = { options: { fade_time: 3 } }

		const result = run([saved])

		expect(result).toMatchObject({ updatedConfig: null, updatedFeedbacks: [] })
		expect(result.updatedActions).toEqual([{ options: { fade_time: 3, use_default_fade: false } }])
	})

	it('leaves actions that already choose, and actions without a fade time, alone', () => {
		const result = run([{ options: { fade_time: 3, use_default_fade: true } }, { options: { scene: 'x' } }])

		expect(result.updatedActions).toEqual([])
	})
})

describe('onlyFadeTimeChanged', () => {
	const base: ModuleConfig = { host: '192.168.1.10', port: 8081, bridgeID: 'AAAA', defaultFadeTime: 4 }

	it('is true when only the fade time differs', () => {
		expect(onlyFadeTimeChanged(base, { ...base, defaultFadeTime: 2 })).toBe(true)
	})

	it('is false when the fade time was not set before, so the first save after an upgrade still restarts', () => {
		const { defaultFadeTime: _unused, ...withoutFade } = base
		expect(onlyFadeTimeChanged(withoutFade, base)).toBe(false)
	})

	it.each([
		['host', { host: '192.168.1.11' }],
		['port', { port: 9000 }],
		['bridgeID', { bridgeID: 'BBBB' }],
	])('is false when the %s differs', (_name, change) => {
		expect(onlyFadeTimeChanged(base, { ...base, ...change, defaultFadeTime: 2 })).toBe(false)
	})

	it('is false when nothing differs, so saving unchanged settings still restarts the connection', () => {
		expect(onlyFadeTimeChanged(base, { ...base })).toBe(false)
	})
})
