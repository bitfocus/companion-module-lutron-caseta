// Run every scenario, or only those named on the command line, each in its own process
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const directory = new URL('./scenarios/', import.meta.url)
const all = readdirSync(directory)
	.filter((file) => file.endsWith('.mjs'))
	.map((file) => file.slice(0, -4))
const names = process.argv.length > 2 ? process.argv.slice(2) : all

for (const name of names) {
	console.log(`\n=== ${name}`)
	const { status, error } = spawnSync(process.execPath, [fileURLToPath(new URL(`${name}.mjs`, directory))], {
		stdio: 'inherit',
		timeout: 60_000,
	})
	if (status !== 0) {
		console.log(`could not complete: ${error?.message ?? `exit code ${status}`}`)
		process.exitCode = 1
	}
}
