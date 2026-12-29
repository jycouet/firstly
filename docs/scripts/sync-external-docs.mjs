// Copies boutique READMEs into the docs: the recipe folder stays the only place to edit.

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

const REGEX_H1 = /^# .*\r?\n/

const sources = [
	{
		title: 'Boutique - Auth (Better-Auth)',
		from: 'packages/firstly/src/boutique/auth/README.md',
		to: 'docs/src/content/docs/docs/modules/auth-better.md',
	},
]

for (const { title, from, to } of sources) {
	const readme = readFileSync(resolve(repoRoot, from), 'utf8')
	// Starlight draws the title itself.
	writeFileSync(resolve(repoRoot, to), readme.replace(REGEX_H1, `---\ntitle: ${title}\n---\n`))
	console.info(`✔ synced ${from} to ${to}`)
}
