import { defineConfig, type ViteUserConfig } from 'vitest/config'

import base from './vite.config.js'

// Node project only: Stryker can't drive the browser project
export default defineConfig(async (env) => {
	const config = (await base(env)) as ViteUserConfig
	// Stryker workers inherit this process env, not vitest `test.env`
	process.env.TZ = config.test?.env?.TZ
	return {
		...config,
		// Parallel workers would race on the same devtools inspect file
		devtools: false,
		test: {
			env: config.test?.env,
			environment: 'node',
			include: ['src/**/*.{test,spec}.{js,ts}'],
			exclude: ['src/**/*.svelte.{test,spec}.{js,ts}'],
		},
	}
})
