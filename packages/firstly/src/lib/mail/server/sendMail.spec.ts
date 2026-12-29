import { beforeAll, describe, expect, it } from 'vitest'

import { InMemoryDataProvider, remult, repo } from 'remult'

import { Mail } from '../Mail'
import { mail, sendMail } from './index'

const RESET = 'https://app.example/reset?token=secret-123'

describe('sendMail log', () => {
	beforeAll(async () => {
		remult.dataProvider = new InMemoryDataProvider()
		await mail({ nodemailer: { transport: { jsonTransport: true } } }).initApi?.(remult)
	})

	const send = (saveHtml?: boolean) =>
		sendMail('reset', {
			to: 'a@example.com',
			subject: 'Reset',
			saveHtml,
			sections: [{ html: 'Reset your password', cta: { html: 'Reset', link: RESET } }],
		})

	it('keeps no body (sections, links) by default', async () => {
		await send()
		const [row] = await repo(Mail).find({ where: { topic: 'reset' } })
		expect(JSON.stringify(row)).not.toContain('secret-123')
		expect(row!.metadata.subject).toBe('Reset')
	})

	it('keeps the body with saveHtml', async () => {
		await repo(Mail).deleteMany({ where: { topic: 'reset' } })
		await send(true)
		const [row] = await repo(Mail).find({ where: { topic: 'reset' } })
		expect(row!.html).toContain('secret-123')
		expect(row!.metadata.sections).toHaveLength(1)
	})

	it('follows saveHtml set on the module, unless the send says otherwise', async () => {
		await mail({
			saveHtml: true,
			nodemailer: { transport: { jsonTransport: true } },
		}).initApi?.(remult)
		const sendAndRead = async (saveHtml?: boolean) => {
			await repo(Mail).deleteMany({ where: { topic: 'reset' } })
			await send(saveHtml)
			return JSON.stringify(await repo(Mail).findFirst({ topic: 'reset' }))
		}
		expect(await sendAndRead()).toContain('secret-123')
		expect(await sendAndRead(false)).not.toContain('secret-123')
	})

	it('uses toHtml set on the module, unless the send brings its own', async () => {
		await mail({
			saveHtml: true,
			toHtml: ({ subject }) => `module: ${subject}`,
			nodemailer: { transport: { jsonTransport: true } },
		}).initApi?.(remult)
		const sendAndRead = async (toHtml?: () => string) => {
			await repo(Mail).deleteMany({ where: { topic: 'reset' } })
			await sendMail('reset', { to: 'a@example.com', subject: 'Reset', toHtml, sections: [] })
			return (await repo(Mail).findFirst({ topic: 'reset' }))?.html
		}
		expect(await sendAndRead()).toBe('module: Reset')
		expect(await sendAndRead(() => 'send')).toBe('send')
	})
})
