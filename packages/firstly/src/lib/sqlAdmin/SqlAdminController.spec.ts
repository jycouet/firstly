import { afterEach, describe, expect, it, vi } from 'vitest'

import { InMemoryDataProvider, remult } from 'remult'

import { SqlAdminController } from './SqlAdminController'

describe('exec with a sql token', () => {
	afterEach(() => {
		vi.restoreAllMocks()
		remult.context.sqlToken = undefined
		SqlAdminController.options = {}
	})

	const runAs = async (enabled: ('read' | 'write')[], minted: ('read' | 'write')[]) => {
		remult.dataProvider = new InMemoryDataProvider()
		SqlAdminController.options = { tokens: { capabilities: enabled } }
		remult.context.sqlToken = { id: 't1', userId: 'u1', capabilities: minted }
		const run = vi
			.spyOn(SqlAdminController as any, 'run')
			.mockResolvedValue({ rows: [], rowCount: 0, took: 0 })
		await SqlAdminController.exec('delete from users')
		return run.mock.calls[0]![1]
	}

	it('writes with a write token while write is enabled', async () => {
		expect(await runAs(['read', 'write'], ['write'])).toEqual(['write'])
	})

	it('reads only once write is taken out of tokens.capabilities', async () => {
		expect(await runAs(['read'], ['read', 'write'])).toEqual(['read'])
	})
})
