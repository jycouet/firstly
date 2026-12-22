// @ts-check
import starlight from '@astrojs/starlight'
import icon from 'astro-icon'
import { defineConfig } from 'astro/config'

// import dotenv from 'dotenv'

// import vue from '@astrojs/vue'

// dotenv.config()

// https://astro.build/config
export default defineConfig({
	vite: {},
	site: 'https://firstly.fun',
	integrations: [
		starlight({
			title: 'Firstly',
			logo: {
				light: './src/assets/logo.svg',
				dark: './src/assets/logo.svg',
				// replacesTitle: true,
			},
			social: [
				{ icon: 'github', label: 'GitHub', href: 'https://github.com/jycouet/firstly' },
				{ icon: 'blueSky', label: 'blueSky', href: 'https://bsky.app/profile/jyc.dev' },
			],
			editLink: {
				baseUrl: 'https://github.com/jycouet/firstly/edit/main/docs',
			},
			components: {
				Head: './src/components/Head.astro',
			},
			sidebar: [
				{
					label: 'Introduction',
					items: [
						{
							label: 'Why ?',
							link: '/docs/why',
						},
						{
							label: 'Getting Started',
							link: '/docs',
						},
					],
				},
				{
					label: 'Common',
					items: [
						{
							label: 'Validators',
							link: '/docs/common/validators',
						},
						{
							label: 'Vite plugin',
							link: '/docs/common/vite',
						},
					],
				},
				{
					label: 'Modules',
					items: [
						{
							label: 'Auth (Better-Auth)',
							link: '/docs/modules/auth-better',
						},
						{
							label: 'Carbone',
							link: '/docs/modules/carbone',
						},
						{
							label: 'Change Log',
							link: '/docs/modules/changelog',
						},
						{
							label: 'Cron',
							link: '/docs/modules/cron',
						},
						{
							label: 'Feedback',
							link: '/docs/modules/feedback',
						},
						{
							label: 'Mail',
							link: '/docs/modules/mail',
						},
						{
							label: 'SQL Admin',
							link: '/docs/modules/sql-admin',
						},
						{
							label: 'SQL Optimizer',
							link: '/docs/modules/sql-optimizer',
						},
					],
				},
				{
					label: 'Svelte',
					items: [
						{
							label: 'reading data',
							link: '/docs/svelte/data',
						},
						{
							label: 'queryRepo (experimental)',
							link: '/docs/svelte/query',
						},
						{
							label: 'ff (reactive layer)',
							link: '/docs/svelte/ff',
						},
						{
							label: 'cell layer (grid & form)',
							link: '/docs/svelte/cell',
						},
						{
							label: 'dialog',
							link: '/docs/svelte/dialog',
						},
						{
							label: 'toast',
							link: '/docs/svelte/toast',
						},
						{
							label: 'select & menu',
							link: '/docs/svelte/select',
						},
						{
							label: 'date',
							link: '/docs/svelte/date',
						},
						{
							label: 'icon',
							link: '/docs/svelte/icon',
						},
						{
							label: 'skin',
							link: '/docs/svelte/skin',
						},
					],
				},
			],
			customCss: ['./src/styles/custom.css'],
		}),
		icon(),
		// sentry({
		//   dsn: process.env.SENTRY_DSN,
		//   environment: process.env.SENTRY_ENVIRONMENT,
		//   sourceMapsUploadOptions: {
		//     project: process.env.SENTRY_PROJECT,
		//     authToken: process.env.SENTRY_AUTH_TOKEN,
		//   },
		// }),
		// vue(),
	],
})
