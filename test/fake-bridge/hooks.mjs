// Module resolution hook that swaps @companion-module/base for the stub
const STUB = new URL('./companion-stub.mjs', import.meta.url).href

export async function resolve(specifier, context, nextResolve) {
	if (specifier === '@companion-module/base') return { url: STUB, shortCircuit: true }
	return nextResolve(specifier, context)
}
