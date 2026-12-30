import type { CompanionActionDefinition } from '@companion-module/base'
import type { DeviceDefinition } from 'lutron-leap'
import { describe, expect, it, vi } from 'vitest'
import { UpdateActions } from '../actions.js'
import type { ModuleInstance } from '../main.js'

function device(serial: string, deviceType: string): DeviceDefinition {
	return {
		SerialNumber: serial,
		Name: `Device ${serial}`,
		DeviceType: deviceType,
		ModelNumber: `MODEL-${serial}`,
		AssociatedArea: { href: '/area/1' },
		LocalZones: [{ href: `/zone/${serial}` }],
	} as unknown as DeviceDefinition
}

// A stand-in for the module with just enough of a bridge to build and run actions
async function buildActions(devices: DeviceDefinition[], statusCode = 200, getHref?: () => Promise<unknown>) {
	const requests: { url: string; command: Record<string, unknown> }[] = []
	let definitions: Record<string, CompanionActionDefinition> = {}
	const self = {
		devicesOnBridge: devices,
		log: vi.fn(),
		setActionDefinitions: (defs: Record<string, CompanionActionDefinition>) => {
			definitions = defs
		},
		bridge: {
			getHref: getHref ?? (async () => ({ Area: { Name: 'Room' } })),
			client: {
				request: async (_type: string, url: string, body: { Command: Record<string, unknown> }) => {
					requests.push({ url, command: body.Command })
					return { Header: { StatusCode: { code: statusCode, message: 'status' } } }
				},
			},
		},
	}
	await UpdateActions(self as unknown as ModuleInstance)
	return { self, requests, definitions }
}

async function run(definition: CompanionActionDefinition, options: Record<string, unknown> = {}) {
	await definition.callback({ options } as never, {} as never)
}

describe('UpdateActions', () => {
	describe('switches', () => {
		it.each(['WallSwitch', 'PlugInSwitch'])('%s offers only Turn On and Turn Off, with no fade time', async (type) => {
			const { definitions } = await buildActions([device('S1', type)])

			expect(Object.keys(definitions).sort()).toEqual(['S1_turn_off', 'S1_turn_on'])
			for (const definition of Object.values(definitions)) {
				expect(definition.options).toEqual([])
			}
		})

		it.each([
			['WallSwitch', 'S1_turn_on', 100],
			['WallSwitch', 'S1_turn_off', 0],
			['PlugInSwitch', 'S1_turn_on', 100],
			['PlugInSwitch', 'S1_turn_off', 0],
		])('sends GoToLevel for %s %s, not GoToDimmedLevel', async (type, key, level) => {
			const { definitions, requests } = await buildActions([device('S1', type)])

			await run(definitions[key])

			expect(requests).toEqual([
				{
					url: '/zone/S1/commandprocessor',
					command: { CommandType: 'GoToLevel', Parameter: [{ Type: 'Level', Value: level }] },
				},
			])
		})
	})

	describe('dimmers', () => {
		it.each(['WallDimmer', 'DivaSmartDimmer', 'PlugInDimmer'])('%s gets On, Off and Set Brightness', async (type) => {
			const { definitions } = await buildActions([device('D1', type)])

			expect(Object.keys(definitions).sort()).toEqual(['D1_set_brightness', 'D1_turn_off', 'D1_turn_on'])
		})

		it('keeps the fade time option', async () => {
			const { definitions } = await buildActions([device('D1', 'PlugInDimmer')])

			expect(definitions['D1_turn_on'].options.map((o) => o.id)).toEqual(['use_default_fade', 'fade_time'])
			expect(definitions['D1_set_brightness'].options.map((o) => o.id)).toEqual([
				'brightness_value',
				'use_default_fade',
				'fade_time',
			])
		})

		it('sends GoToDimmedLevel with the fade time', async () => {
			const { definitions, requests } = await buildActions([device('D1', 'PlugInDimmer')])

			await run(definitions['D1_set_brightness'], { brightness_value: 40, fade_time: 1.75 })

			expect(requests).toEqual([
				{
					url: '/zone/D1/commandprocessor',
					command: {
						CommandType: 'GoToDimmedLevel',
						DimmedLevelParameters: { Level: 40, FadeTime: '00:00:01.7500' },
					},
				},
			])
		})
	})

	it('creates no actions for devices that are not lights', async () => {
		const { definitions } = await buildActions([device('P1', 'Pico3Button'), device('B1', 'SmartBridge')])

		expect(definitions).toEqual({})
	})

	it('says at info level that a device of an unsupported type has no actions', async () => {
		const { self } = await buildActions([device('P1', 'Pico3Button')])

		expect(self.log).toHaveBeenCalledWith(
			'info',
			'Device P1 (type Pico3Button) has no actions: this device type is not supported',
		)
	})

	it('skips a supported device that has no zone, and says so', async () => {
		const noZone = { ...device('S1', 'WallSwitch'), LocalZones: [] } as unknown as DeviceDefinition
		const { self, definitions } = await buildActions([noZone, device('D1', 'WallDimmer')])

		expect(Object.keys(definitions).sort()).toEqual(['D1_set_brightness', 'D1_turn_off', 'D1_turn_on'])
		expect(self.log).toHaveBeenCalledWith('warn', expect.stringContaining('Device S1 (type WallSwitch) has no zone'))
	})

	it('drops only the device whose area lookup fails', async () => {
		let calls = 0
		const getHref = async () => {
			calls++
			if (calls === 1) throw new Error('lookup failed')
			return { Area: { Name: 'Room' } }
		}
		const { self, definitions } = await buildActions(
			[device('S1', 'WallSwitch'), device('D1', 'WallDimmer')],
			200,
			getHref,
		)

		expect(Object.keys(definitions).sort()).toEqual(['D1_set_brightness', 'D1_turn_off', 'D1_turn_on'])
		expect(self.log).toHaveBeenCalledWith('error', 'Error getting area for device Device S1: lookup failed')
	})

	it('logs each device type and model at debug level', async () => {
		const { self } = await buildActions([device('S1', 'WallSwitch')])

		expect(self.log).toHaveBeenCalledWith('debug', 'Device: Device S1, type WallSwitch, model MODEL-S1')
	})

	it('logs an error when the bridge rejects a command', async () => {
		const { self, definitions } = await buildActions([device('S1', 'WallSwitch')], 400)

		await run(definitions['S1_turn_on'])

		expect(self.log).toHaveBeenCalledWith('error', expect.stringContaining('Error setting Device S1: 400'))
	})
})
