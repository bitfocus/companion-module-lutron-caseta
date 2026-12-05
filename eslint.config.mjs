import { generateEslintConfig } from '@companion-module/tools/eslint/config.mjs'

const baseConfig = await generateEslintConfig({
	enableTypescript: true,
	ignores: ['coverage/**'],
})

export default [
	...baseConfig,
	{
		// tests and their config only run in development, so may import devDependencies
		files: ['src/**/__tests__/**', 'vitest.config.mjs'],
		rules: {
			'n/no-unpublished-import': 'off',
		},
	},
	{
		files: ['src/**/__tests__/**'],
		rules: {
			// assertions such as expect(instance.log) pass mocked methods around without calling them
			'@typescript-eslint/unbound-method': 'off',
		},
	},
]
