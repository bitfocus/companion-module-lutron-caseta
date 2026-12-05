// Shared helpers for the scenarios
import { existsSync } from 'node:fs'
// register is available throughout Node 22, though still marked experimental
// eslint-disable-next-line n/no-unsupported-features/node-builtins
import { register } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { startFakeBridge } from './bridge.mjs'

register('./hooks.mjs', import.meta.url)

// MODULE_DIST points at the build to test, such as the dist folder of another checkout
const dist = path.resolve(process.env.MODULE_DIST ?? fileURLToPath(new URL('../../dist', import.meta.url)))

export const sleep = async (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** The result of a promise, or `fallback` if it has not settled in time */
export const within = async (promise, ms, fallback) => Promise.race([promise, sleep(ms).then(() => fallback)])

export const activeResources = (type) => process.getActiveResourcesInfo().filter((name) => name === type).length

/** Start a fake bridge and return a factory for module instances configured to use it */
export async function setup() {
	const main = path.join(dist, 'main.js')
	if (!existsSync(main)) throw new Error(`No build found at ${main}. Run "yarn build" first.`)
	const { ModuleInstance } = await import(pathToFileURL(main).href)

	// The module always connects to port 8081
	const bridge = await startFakeBridge()
	const config = { host: '127.0.0.1', port: bridge.port, bridgeID: 'FAKE' }
	const secrets = { bridgeCerts: { ca: bridge.cert, certificate: bridge.cert, privateKey: bridge.key } }

	function createInstance() {
		const instance = new ModuleInstance({})
		instance.config = { ...config }
		instance.secrets = secrets
		instance.startDiscovery = async () => {} // keep mDNS traffic off the local network
		return instance
	}

	return { bridge, config, secrets, createInstance }
}

/** Skip a scenario when the build lacks the reconnect handling that it exercises */
export function requireReconnect(instance) {
	if (typeof instance.teardownBridge === 'function') return
	console.log('SKIPPED: this build has no reconnect handling (added in PR #35)')
	finish()
}

/** Leaked sockets and timers would otherwise keep the process alive */
export function finish() {
	// eslint-disable-next-line n/no-process-exit
	process.exit(0)
}
