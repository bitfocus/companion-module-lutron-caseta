import { Regex, type SomeCompanionConfigField } from '@companion-module/base'

export const DEFAULT_FADE_TIME = 4

export interface ModuleConfig {
	host: string
	port: number
	bridgeID?: string
	defaultFadeTime?: number
}

export interface ModuleSecrets {
	bridgeCerts?: BridgeCerts
}

export interface BridgeCerts {
	ca: string
	certificate: string
	privateKey: string
}

export function GetConfigFields(discoveredBridges: Record<string, string>): SomeCompanionConfigField[] {
	return [
		{
			type: 'static-text',
			id: 'info1',
			width: 8,
			label: 'Pairing Instructions',
			value:
				'Select your Lutron Bridge from the dropdown below, or enter in the IP address manually. Then after you hit Save, press the black pairing button on your Lutron Bridge.',
		},
		{
			type: 'dropdown',
			id: 'host',
			label: 'Host',
			description: 'Enter the IP address of the bridge or select one from the dropdown.',
			width: 8,
			choices: Object.entries(discoveredBridges).map(([ipAddr, bridgeID]) => {
				return { id: ipAddr, label: `${ipAddr} (${bridgeID})` }
			}),
			default: '',
			regex: Regex.IP,
			allowCustom: true,
		},
		{
			type: 'number',
			id: 'defaultFadeTime',
			label: 'Default Fade Time (seconds)',
			tooltip: 'Used by dimmer actions that are set to use the module default fade time.',
			width: 8,
			default: DEFAULT_FADE_TIME,
			min: 0,
			max: 10,
			step: 0.25,
		},
	]
}

// The default fade time is read each time an action runs, so changing only that setting needs no reconnect.
// Saving with nothing changed is not a fade time change: it still restarts the connection, as it always has.
export function onlyFadeTimeChanged(prev: ModuleConfig, next: ModuleConfig): boolean {
	if (prev.defaultFadeTime === next.defaultFadeTime) return false
	// The first save after upgrading from a version without this setting: restart, as a save always has
	if (prev.defaultFadeTime === undefined) return false
	const keys = new Set([...Object.keys(prev), ...Object.keys(next)] as (keyof ModuleConfig)[])
	keys.delete('defaultFadeTime')
	return [...keys].every((key) => prev[key] === next[key])
}
