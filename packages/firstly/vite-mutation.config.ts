import { defineConfig } from 'vite'

import base from './vite.config.js'

// Node project only: Stryker can't drive the browser project
export default defineConfig(async (env) => {
	const config = await base(env)
	return {
		...config,
		test: {
			env: config.test?.env,
			environment: 'node',
			include: ['src/**/*.{test,spec}.{js,ts}'],
			exclude: ['src/**/*.svelte.{test,spec}.{js,ts}'],
		},
	}
})
