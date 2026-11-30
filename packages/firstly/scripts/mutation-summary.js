import fs from 'node:fs'

const KILLED = new Set(['Killed', 'Timeout'])
const report = JSON.parse(fs.readFileSync('reports/mutation/mutation.json', 'utf8'))

const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) + '%' : '-')
const total = { killed: 0, survived: 0, noCov: 0 }
const rows = Object.entries(report.files).map(([file, { mutants }]) => {
	const r = { file: file.replace('src/lib/', ''), killed: 0, survived: 0, noCov: 0 }
	for (const m of mutants) {
		if (KILLED.has(m.status)) r.killed++
		else if (m.status === 'Survived') r.survived++
		else if (m.status === 'NoCoverage') r.noCov++
	}
	total.killed += r.killed
	total.survived += r.survived
	total.noCov += r.noCov
	return r
})

const all = total.killed + total.survived + total.noCov
const top = rows
	.filter((r) => r.survived)
	.sort((a, b) => b.survived - a.survived)
	.slice(0, 10)

const md = [
	'## 🧬 Mutation score',
	'',
	'| Score | Covered score | Killed | Survived | No coverage |',
	'|---|---|---|---|---|',
	`| **${pct(total.killed, all)}** | ${pct(total.killed, total.killed + total.survived)} | ${total.killed} | ${total.survived} | ${total.noCov} |`,
	'',
	'<details><summary>Top survivors</summary>',
	'',
	'| File | Covered score | Survived | No coverage |',
	'|---|---|---|---|',
	...top.map(
		(r) => `| \`${r.file}\` | ${pct(r.killed, r.killed + r.survived)} | ${r.survived} | ${r.noCov} |`,
	),
	'',
	'</details>',
	'',
].join('\n')

if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md)
else console.info(md)
