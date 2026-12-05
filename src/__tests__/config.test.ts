import type { CompanionInputFieldDropdown, SomeCompanionConfigField } from '@companion-module/base'
import { describe, expect, it } from 'vitest'
import { GetConfigFields } from '../config.js'

function getHostField(discoveredBridges: Record<string, string> = {}): CompanionInputFieldDropdown {
	const field = GetConfigFields(discoveredBridges).find((f: SomeCompanionConfigField) => f.id === 'host')
	if (field?.type !== 'dropdown') throw new Error('host dropdown field not found')
	return field
}

/** Companion regex strings are wrapped in slashes, eg "/^abc$/i" */
function toRegExp(source: string): RegExp {
	const match = /^\/(.*)\/([a-z]*)$/.exec(source)
	if (!match) throw new Error(`not a Companion regex string: ${source}`)
	return new RegExp(match[1], match[2])
}

describe('GetConfigFields', () => {
	it('includes pairing instructions', () => {
		const field = GetConfigFields({}).find((f) => f.id === 'info1')

		expect(field).toMatchObject({ type: 'static-text', value: expect.stringContaining('pairing button') })
	})

	it('offers no host choices when no bridges are discovered', () => {
		expect(getHostField().choices).toEqual([])
	})

	it('offers each discovered bridge as a host choice', () => {
		const field = getHostField({ '192.168.1.10': 'AAAA1111', '192.168.1.11': 'BBBB2222' })

		expect(field.choices).toEqual([
			{ id: '192.168.1.10', label: '192.168.1.10 (AAAA1111)' },
			{ id: '192.168.1.11', label: '192.168.1.11 (BBBB2222)' },
		])
	})

	it('allows a host to be typed in manually, with no host selected by default', () => {
		expect(getHostField()).toMatchObject({ allowCustom: true, default: '' })
	})

	it.each([
		['192.168.1.10', true],
		['10.0.0.255', true],
		['256.1.1.1', false],
		['192.168.1', false],
		['bridge.local', false],
		['', false],
	])('validates the manually entered host %j as %s', (host, expected) => {
		const { regex } = getHostField()

		expect(toRegExp(regex as string).test(host)).toBe(expected)
	})
})
