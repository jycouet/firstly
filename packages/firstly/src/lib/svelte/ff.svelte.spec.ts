import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Entity, Fields, InMemoryDataProvider, remult, repo } from 'remult'

import { dialog, type DialogClose } from './dialog.svelte'
import { ff, isRowWatched, onRowChanged, type FF_Issue } from './ff.svelte'
import { toast } from './toast'

// Minimal test entity. `order` desc is the default sort so we can assert ordering.
@Entity<Row>('ff_repo_test_rows', { allowApiCrud: true, defaultOrderBy: { order: 'desc' } })
class Row {
	@Fields.id()
	id = ''
	@Fields.number()
	order = 0
	@Fields.string<Row>({
		validate: (row) => {
			if (row.name === 'BOOM') throw new Error('name cannot be BOOM')
		},
	})
	name = ''
}

@Entity('ff_repo_locked', {
	allowApiRead: true,
	allowApiInsert: false,
	allowApiUpdate: false,
	allowApiDelete: false,
})
class Locked {
	@Fields.id()
	id = ''
}

// Composite (2-field) primary key, to exercise no-arg save/delete on `.item`.
@Entity<Pair>('ff_repo_pairs', { allowApiCrud: true, id: ['a', 'b'] })
class Pair {
	@Fields.string()
	a = ''
	@Fields.string()
	b = ''
	@Fields.string()
	label = ''
}

// Delete always throws - to exercise confirmRemove's failure path.
@Entity<Undeletable>('ff_undeletable', {
	allowApiCrud: true,
	deleting: () => {
		throw new Error('delete blocked')
	},
})
class Undeletable {
	@Fields.id()
	id = ''
	@Fields.string()
	name = ''
}

// A no-op snippet - the dialog store only holds the reference, it never renders in these tests.
const noopSnippet = (() => {}) as unknown as import('svelte').Snippet<[DialogClose]>

async function seed(n: number) {
	await repo(Row).insert(Array.from({ length: n }, (_, i) => ({ order: i + 1, name: `r${i + 1}` })))
}

// Run a body inside an effect root (so the handle's $effects run) and auto-clean.
let stops: Array<() => void> = []
function root<T>(fn: () => T): T {
	let out!: T
	stops.push(
		$effect.root(() => {
			out = fn()
		}),
	)
	flushSync()
	return out
}

beforeEach(() => {
	remult.dataProvider = new InMemoryDataProvider()
})
afterEach(() => {
	stops.forEach((s) => s())
	stops = []
})

describe('ff().many - load', () => {
	it('loads items in the entity defaultOrderBy', async () => {
		await seed(3)
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.loading.init).toBe(false))
		expect(m.items.map((x) => x.order)).toEqual([3, 2, 1])
	})

	it('honours limit', async () => {
		await seed(5)
		const m = root(() => ff(Row).many(() => ({ limit: 2 }), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(2))
	})

	it('re-fetches when where changes (and drops stale results)', async () => {
		await seed(3)
		let min = $state(0)
		const m = root(() => ff(Row).many(() => ({ where: { order: { $gt: min } } }), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(3))
		min = 2
		flushSync()
		await vi.waitFor(() => expect(m.items.map((x) => x.order)).toEqual([3]))
	})

	it('enabled gate: skips while disabled, runs when it flips true', async () => {
		await seed(2)
		let on = $state(false)
		const m = root(() => ff(Row).many(() => ({ enabled: on }), 'load'))
		flushSync()
		expect(m.items).toEqual([])
		on = true
		flushSync()
		await vi.waitFor(() => expect(m.items.length).toBe(2))
	})
})

describe('ff().many - editing (the draft reconciles the list)', () => {
	it('create + save inserts the row at its sorted position', async () => {
		await seed(3) // order 3,2,1
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(3))
		m.create({ order: 10, name: 'x' })
		await m.save()
		await vi.waitFor(() => expect(m.items.length).toBe(4))
		expect(m.items[0]?.order).toBe(10) // placed first by order desc
		expect(await repo(Row).count()).toBe(4)
	})

	it('edit(row) clones in place: instant draft, isolated, save updates', async () => {
		await seed(2)
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(2))
		const target = m.items[0]
		m.edit(target) // default: no fetch, draft is a clone - available synchronously
		expect(m.draft?.id).toBe(target.id)
		m.draft!.name = 'edited'
		expect(m.items.find((x) => x.id === target.id)?.name).not.toBe('edited') // isolated until save
		await m.save()
		await vi.waitFor(() => expect(m.items.find((x) => x.id === target.id)?.name).toBe('edited'))
		expect((await repo(Row).findId(target.id))?.name).toBe('edited')
		expect(await repo(Row).count()).toBe(2) // updated, not inserted
	})

	it('edit(row, { refetch: true }) is optimistic: instant draft, swaps in fresh, save updates', async () => {
		await seed(2)
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(2))
		const target = m.items[0]
		await repo(Row).update(target.id, { name: 'fresh-from-db' }) // list snapshot is now stale
		m.edit(target, { refetch: true })
		expect(m.draft?.id).toBe(target.id) // optimistic: draft is there synchronously (no undefined gap)
		await vi.waitFor(() => expect(m.draft?.name).toBe('fresh-from-db')) // then the refetch swaps it in
		m.draft!.name = 'refetched'
		await m.save()
		await vi.waitFor(() => expect(m.items.find((x) => x.id === target.id)?.name).toBe('refetched'))
		expect(await repo(Row).count()).toBe(2) // updated, not inserted
	})

	it('edit(plainRow, { refetch: true }) on an untracked row updates, never inserts', async () => {
		await seed(2)
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(2))
		const plain = { ...m.items[0] } // a plain spread / $state row, NOT a tracked entity
		m.edit(plain as Row, { refetch: true })
		expect(m.draft?.id).toBe(plain.id) // optimistic existing draft, even from a detached object
		m.draft!.name = 'from-untracked'
		await m.save()
		await vi.waitFor(() =>
			expect(m.items.find((x) => x.id === plain.id)?.name).toBe('from-untracked'),
		)
		expect(await repo(Row).count()).toBe(2) // the existing-marking prevents a duplicate insert
	})

	it('edit(row) works on a composite-PK entity: clones + updates, no insert', async () => {
		await repo(Pair).insert([
			{ a: 'x', b: '1', label: 'one' },
			{ a: 'x', b: '2', label: 'two' },
		])
		const m = root(() => ff(Pair).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(2))
		const target = m.items.find((p) => p.b === '1')!
		m.edit(target) // id is read off the row - no manual getId for composite keys
		expect(m.draft?.b).toBe('1')
		m.draft!.label = 'edited'
		await m.save()
		await vi.waitFor(() => expect(m.items.find((p) => p.b === '1')?.label).toBe('edited'))
		expect(await repo(Pair).count()).toBe(2) // updated, not inserted
	})

	it('remove(row) drops it from the list and the db', async () => {
		await seed(3)
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(3))
		await m.remove(m.items[0])
		expect(m.items.length).toBe(2)
		expect(await repo(Row).count()).toBe(2)
	})
})

describe('ff().many - onFirst (seed once from items[0])', () => {
	it('fires once when the first row lands, and never again on later list changes', async () => {
		await seed(3) // order 3,2,1 -> items[0].order === 3 (the latest)
		const seen: number[] = []
		const m = root(() => {
			const h = ff(Row).many(() => ({}), 'load')
			h.onFirst((latest) => seen.push(latest.order))
			return h
		})
		await vi.waitFor(() => expect(seen).toEqual([3]))
		// A later change to the list (insert that becomes items[0]) must NOT re-fire it.
		m.create({ order: 10, name: 'x' })
		await m.save()
		await vi.waitFor(() => expect(m.items[0]?.order).toBe(10))
		expect(seen).toEqual([3])
	})
})

describe('ff().many - confirmRemove', () => {
	it('confirm ok -> removes the row from list + db', async () => {
		await seed(3)
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(3))
		const target = m.items[0]
		const p = m.confirmRemove(target, { message: 'Delete?' })
		await vi.waitFor(() => expect(dialog.confirmList.length).toBe(1))
		dialog._resolveConfirm(dialog.confirmList[0].id, true)
		await expect(p).resolves.toEqual({ ok: true, data: undefined })
		expect(m.items.length).toBe(2)
		expect(await repo(Row).count()).toBe(2)
	})

	it('cancel -> no-op, resolves { ok: false }', async () => {
		await seed(3)
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(3))
		const p = m.confirmRemove(m.items[0])
		await vi.waitFor(() => expect(dialog.confirmList.length).toBe(1))
		dialog._resolveConfirm(dialog.confirmList[0].id, false)
		await expect(p).resolves.toEqual({ ok: false })
		expect(m.items.length).toBe(3)
		expect(await repo(Row).count()).toBe(3)
	})

	it('failed delete -> toasts, sets error, resolves { ok: false }, does not throw', async () => {
		await repo(Undeletable).insert({ name: 'x' })
		const m = root(() => ff(Undeletable).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(1))
		const spy = vi.spyOn(toast, 'fromError').mockReturnValue('id')
		const p = m.confirmRemove(m.items[0])
		await vi.waitFor(() => expect(dialog.confirmList.length).toBe(1))
		dialog._resolveConfirm(dialog.confirmList[0].id, true)
		await expect(p).resolves.toEqual({ ok: false })
		expect(spy).toHaveBeenCalledOnce()
		expect(m.error).toBeTruthy()
		expect(await repo(Undeletable).count()).toBe(1)
		spy.mockRestore()
	})

	it('toast: false suppresses the error toast', async () => {
		await repo(Undeletable).insert({ name: 'y' })
		const m = root(() => ff(Undeletable).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(1))
		const spy = vi.spyOn(toast, 'fromError').mockReturnValue('id')
		const p = m.confirmRemove(m.items[0], { toast: false })
		await vi.waitFor(() => expect(dialog.confirmList.length).toBe(1))
		dialog._resolveConfirm(dialog.confirmList[0].id, true)
		await expect(p).resolves.toEqual({ ok: false })
		expect(spy).not.toHaveBeenCalled()
		spy.mockRestore()
	})
})

describe('ff().many - editInDialog / createInDialog', () => {
	it('editInDialog seeds the draft (clone) and cancels after the dialog closes', async () => {
		await seed(2)
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.items.length).toBe(2))
		const target = m.items[0]
		const p = m.editInDialog(target, noopSnippet)
		expect(m.draft?.id).toBe(target.id) // seeded synchronously (clone)
		await vi.waitFor(() => expect(dialog.list.length).toBe(1))
		dialog._close(dialog.list[0].id, { ok: true, data: undefined })
		await expect(p).resolves.toEqual({ ok: true, data: undefined })
		expect(m.draft).toBeUndefined() // cancel() ran
	})

	it('createInDialog seeds a blank draft with defaults and cancels after close', async () => {
		await seed(1)
		const m = root(() => ff(Row).many(() => ({}), 'load'))
		await vi.waitFor(() => expect(m.loading.init).toBe(false))
		const p = m.createInDialog(noopSnippet, { defaults: { name: 'seeded' } })
		expect(m.draft?.name).toBe('seeded')
		await vi.waitFor(() => expect(dialog.list.length).toBe(1))
		dialog._close(dialog.list[0].id, { ok: false })
		await expect(p).resolves.toEqual({ ok: false })
		expect(m.draft).toBeUndefined()
	})
})

describe('ff().many - paginate', () => {
	it('pages, exposes hasNextPage + aggregates.$count, and appends with more()', async () => {
		await seed(5)
		const m = root(() => ff(Row).many(() => ({ pageSize: 2 }), 'paginate'))
		await vi.waitFor(() => expect(m.items.length).toBe(2))
		expect(m.hasNextPage).toBe(true)
		await vi.waitFor(() => expect(m.aggregates?.$count).toBe(5))
		await m.more()
		await vi.waitFor(() => expect(m.items.length).toBe(4))
	})

	it('keeps the pages already loaded after a save', async () => {
		await seed(5)
		const m = root(() => ff(Row).many(() => ({ pageSize: 2 }), 'paginate'))
		await vi.waitFor(() => expect(m.items.length).toBe(2))
		await m.more()
		await vi.waitFor(() => expect(m.items.length).toBe(4))
		m.edit(m.items[0])
		m.draft!.name = 'edited'
		await m.save()
		// the draft is a clone: the list says 'edited' once it has been read again
		await vi.waitFor(() => expect(m.items.some((r) => r.name === 'edited')).toBe(true))
		expect(m.items.length).toBe(4)
	})

	it('computes a requested aggregate (sum) alongside the page', async () => {
		await seed(5) // order 1..5 -> sum 15
		const m = root(() =>
			ff(Row).many(() => ({ pageSize: 2, aggregate: { sum: ['order'] } }), 'paginate'),
		)
		await vi.waitFor(() => expect(m.aggregates?.$count).toBe(5))
		expect(m.aggregates?.order.sum).toBe(15)
	})
})

describe('ff().one - single record', () => {
	it('loads one record into item, reactive on where change', async () => {
		await seed(3)
		let pick = $state(1)
		const r = root(() => ff(Row).one(() => ({ where: { order: pick } })))
		await vi.waitFor(() => expect(r.item?.order).toBe(1))
		pick = 3
		flushSync()
		await vi.waitFor(() => expect(r.item?.order).toBe(3))
	})

	it('no-arg save() persists the current item', async () => {
		await seed(2)
		const r = root(() => ff(Row).one(() => ({ where: { order: 2 } })))
		await vi.waitFor(() => expect(r.item?.name).toBe('r2'))
		r.item!.name = 'edited'
		await r.save()
		expect((await repo(Row).findFirst({ order: 2 }))?.name).toBe('edited')
	})

	it('no-arg delete() removes the current item', async () => {
		await seed(1)
		const r = root(() => ff(Row).one(() => ({ where: { order: 1 } })))
		await vi.waitFor(() => expect(r.item?.order).toBe(1))
		await r.delete()
		await vi.waitFor(() => expect(r.item).toBeUndefined())
		expect(await repo(Row).count()).toBe(0)
	})

	it('save() with no item resolves undefined with a helpful error', async () => {
		const r = root(() => ff(Row).one(() => ({ where: { order: 999 } })))
		await vi.waitFor(() => expect(r.loading.init).toBe(false))
		expect(await r.save()).toBeUndefined()
		expect(r.error).toMatch(/item/)
	})

	it('composite id: save() inserts first, then updates the same row', async () => {
		const r = root(() => ff(Pair).one(() => ({ where: { a: 'x', b: '1' } })))
		await vi.waitFor(() => expect(r.loading.init).toBe(false))
		r.create({ a: 'x', b: '1', label: 'first' })
		await r.save()
		await vi.waitFor(() => expect(r.item?.label).toBe('first'))
		expect(await repo(Pair).count()).toBe(1)
		r.item!.label = 'second'
		await r.save()
		await vi.waitFor(() => expect(r.item?.label).toBe('second'))
		expect(await repo(Pair).count()).toBe(1)
	})

	it('a field validation failure resolves undefined and fills errors, not error', async () => {
		const r = root(() => ff(Row).one(() => ({ where: { order: -999 } })))
		await vi.waitFor(() => expect(r.loading.init).toBe(false))
		r.create({ order: 1, name: 'BOOM' })
		expect(await r.save()).toBeUndefined()
		expect(r.errors.name).toMatch(/BOOM/)
		expect(r.error).toBeUndefined()
		r.item!.name = 'fine'
		expect(await r.save()).toBeTruthy()
		expect(r.errors).toEqual({})
	})

	it('a failure not tied to a field fills error', async () => {
		const [row] = await repo(Undeletable).insert([{ name: 'x' }])
		const r = root(() => ff(Undeletable).one(() => ({ id: row.id })))
		await vi.waitFor(() => expect(r.item?.name).toBe('x'))
		expect(await r.delete()).toBe(false)
		expect(r.error).toMatch(/delete blocked/)
		expect(r.errors).toEqual({})
	})

	it('the writer is not re-fetched after its own save', async () => {
		const [row] = await repo(Row).insert([{ order: 1, name: 'a' }])
		const r = root(() => ff(Row).one(() => ({ id: row.id })))
		await vi.waitFor(() => expect(r.item?.name).toBe('a'))
		const findId = vi.spyOn(repo(Row), 'findId')
		r.item!.name = 'b'
		expect((await r.save())?.name).toBe('b')
		expect(r.item?.name).toBe('b')
		expect(findId).not.toHaveBeenCalled()
	})

	it('disabled, or no id / where: save runs no query at all', async () => {
		const findFirst = vi.spyOn(repo(Row), 'findFirst')
		const findId = vi.spyOn(repo(Row), 'findId')
		const [off, noQuery] = root(() => [
			ff(Row).one(() => ({ id: 'x', enabled: false })),
			ff(Row).one(() => ({ enabled: false })),
		])
		for (const r of [off, noQuery]) {
			r.create({ order: 1, name: 'n' })
			expect(await r.save()).toBeTruthy()
			expect(r.item?.name).toBe('n')
		}
		expect(findId).not.toHaveBeenCalled()
		expect(findFirst).not.toHaveBeenCalled()
		expect(await repo(Row).count()).toBe(2)
	})

	it('run(op): same busy flag and errors, never throws', async () => {
		const r = root(() => ff(Row).one(() => ({ where: { order: 1 } })))
		let busy = false
		expect(
			await r.run(async () => {
				busy = r.isWriting
				return 42
			}),
		).toBe(42)
		expect(busy).toBe(true)
		expect(await r.run(() => Promise.reject(new Error('nope')))).toBeUndefined()
		expect(r.error).toBe('nope')
	})
})

describe('ff().one / draft - save(write)', () => {
	it('a custom write gets the row, shares busy and errors', async () => {
		const d = ff(Row).draft({ order: 1, name: 'taken' })
		let busy = false
		const saved = await d.save(async () => {
			busy = d.isWriting
			throw { message: 'Name: taken', modelState: { name: 'taken' } }
		})
		expect(saved).toBeUndefined()
		expect(busy).toBe(true)
		expect(d.errors.name).toBe('taken')
		expect(d.error).toBeUndefined()
	})

	it('a custom write returning json: item becomes that row (an existing one)', async () => {
		const d = ff(Row).draft({ order: 1, name: 'a' })
		const saved = await d.save(async (row) => {
			const inserted = await repo(Row).insert(row)
			return repo(Row).toJson(inserted) // what a BackendMethod hands back
		})
		expect(saved?.name).toBe('a')
		expect(repo(Row).getEntityRef(saved!).isNew()).toBe(false)
	})

	it('a custom write returning nothing: a one with a query re-fetches', async () => {
		const [row] = await repo(Row).insert([{ order: 1, name: 'a' }])
		const r = root(() => ff(Row).one(() => ({ id: row.id })))
		await vi.waitFor(() => expect(r.item?.name).toBe('a'))
		r.item!.name = 'ignored'
		await r.save(async () => {
			await repo(Row).update(row.id, { name: 'server' })
		})
		await vi.waitFor(() => expect(r.item?.name).toBe('server'))
	})
})

describe('ff().draft - a row you hold, no query', () => {
	it('no row: a new one, no runes context needed; save inserts', async () => {
		const d = ff(Row).draft()
		expect(d.loading.init).toBe(false)
		expect(repo(Row).getEntityRef(d.item!).isNew()).toBe(true)
		d.item!.name = 'new'
		expect((await d.save())?.name).toBe('new')
		expect(await repo(Row).count()).toBe(1)
	})

	it('plain values seed a new row', async () => {
		const d = ff(Row).draft({ order: 7 })
		expect(d.item?.order).toBe(7)
		await d.save()
		expect((await repo(Row).findFirst())?.order).toBe(7)
	})

	it('a held row is edited as a copy: the original changes on save only, save updates', async () => {
		const [row] = await repo(Row).insert([{ order: 1, name: 'a' }])
		const d = ff(Row).draft(row)
		d.item!.name = 'b'
		expect(row.name).toBe('a')
		await d.save()
		expect(await repo(Row).count()).toBe(1)
		expect((await repo(Row).findId(row.id))?.name).toBe('b')
	})

	it('delete removes it and clears item', async () => {
		const [row] = await repo(Row).insert([{ order: 1, name: 'a' }])
		const d = ff(Row).draft(row)
		expect(await d.delete()).toBe(true)
		expect(d.item).toBeUndefined()
		expect(await repo(Row).count()).toBe(0)
	})
})

describe('ff - same-row refresh', () => {
	it('a save through one handle refreshes another handle on that row, not the writer', async () => {
		const [row, other] = await repo(Row).insert([
			{ order: 1, name: 'a' },
			{ order: 2, name: 'z' },
		])
		const [form, view, elsewhere] = root(() => [
			ff(Row).one(() => ({ id: row.id })),
			ff(Row).one(() => ({ id: row.id })),
			ff(Row).one(() => ({ id: other.id })),
		])
		await vi.waitFor(() => expect(view.item?.name).toBe('a'))
		await vi.waitFor(() => expect(form.item?.name).toBe('a'))
		await vi.waitFor(() => expect(elsewhere.item?.name).toBe('z'))
		const fetches = { form: 0, view: 0, elsewhere: 0 }
		form.onItem(() => fetches.form++)
		view.onItem(() => fetches.view++)
		elsewhere.onItem(() => fetches.elsewhere++)
		form.item!.name = 'b'
		await form.save()
		await vi.waitFor(() => expect(view.item?.name).toBe('b'))
		expect(fetches).toEqual({ form: 0, view: 1, elsewhere: 0 })
		expect(form.item?.name).toBe('b')
	})

	it('composite id: only the handles on the same (a, b) row refresh', async () => {
		await repo(Pair).insert([
			{ a: 'x', b: '1', label: 'one' },
			{ a: 'x', b: '2', label: 'two' },
		])
		const [form, same, sibling] = root(() => [
			ff(Pair).one(() => ({ where: { a: 'x', b: '1' } })),
			ff(Pair).one(() => ({ where: { a: 'x', b: '1' } })),
			ff(Pair).one(() => ({ where: { a: 'x', b: '2' } })),
		])
		await vi.waitFor(() => expect(same.item?.label).toBe('one'))
		await vi.waitFor(() => expect(form.item?.label).toBe('one'))
		await vi.waitFor(() => expect(sibling.item?.label).toBe('two'))
		const fetches = { same: 0, sibling: 0 }
		same.onItem(() => fetches.same++)
		sibling.onItem(() => fetches.sibling++)
		form.item!.label = 'ONE'
		await form.save()
		await vi.waitFor(() => expect(same.item?.label).toBe('ONE'))
		expect(fetches).toEqual({ same: 1, sibling: 0 })
	})

	it('a disabled handle does not refresh', async () => {
		const [row] = await repo(Row).insert([{ order: 1, name: 'a' }])
		let on = $state(true)
		const view = root(() => ff(Row).one(() => ({ id: row.id, enabled: on })))
		await vi.waitFor(() => expect(view.item?.name).toBe('a'))
		on = false
		flushSync()
		let fetches = 0
		view.onItem(() => fetches++)
		const d = ff(Row).draft(view.item)
		d.item!.name = 'b'
		await d.save()
		expect(fetches).toBe(0)
		expect(view.item?.name).toBe('a')
	})

	it('a handle with unsaved edits keeps them', async () => {
		const [row] = await repo(Row).insert([{ order: 1, name: 'a' }])
		const editing = root(() => ff(Row).one(() => ({ id: row.id })))
		await vi.waitFor(() => expect(editing.item?.name).toBe('a'))
		editing.item!.order = 99
		let fetches = 0
		editing.onItem(() => fetches++)
		const d = ff(Row).draft(row)
		d.item!.name = 'b'
		await d.save()
		expect(fetches).toBe(0)
		expect(editing.item?.order).toBe(99)
	})

	it('a draft save refreshes a list holding the row; a delete refreshes the views', async () => {
		const [row] = await repo(Row).insert([{ order: 1, name: 'a' }])
		const [list, view] = root(() => [
			ff(Row).many(() => ({}), 'load'),
			ff(Row).one(() => ({ id: row.id })),
		])
		await vi.waitFor(() => expect(list.items[0]?.name).toBe('a'))
		await vi.waitFor(() => expect(view.item?.name).toBe('a'))
		const d = ff(Row).draft(list.items[0])
		d.item!.name = 'b'
		await d.save()
		await vi.waitFor(() => expect(list.items[0]?.name).toBe('b'))
		await vi.waitFor(() => expect(view.item?.name).toBe('b'))
		await d.delete()
		await vi.waitFor(() => expect(view.item).toBeUndefined())
		await vi.waitFor(() => expect(list.items).toEqual([]))
	})

	it('onRowChanged / isRowWatched', async () => {
		const [row, other] = await repo(Row).insert([
			{ order: 1, name: 'a' },
			{ order: 2, name: 'z' },
		])
		const meta = repo(Row).metadata
		expect(isRowWatched(meta, row)).toBe(false)
		let calls = 0
		const off = onRowChanged(meta, row, () => calls++)
		expect(isRowWatched(meta, row)).toBe(true)
		expect(isRowWatched(meta, other)).toBe(false)
		await ff(Row).draft(other).save()
		await ff(Row).draft(row).save()
		expect(calls).toBe(1)
		off()
		expect(isRowWatched(meta, row)).toBe(false)
	})
})

describe('ff() - meta & guards', () => {
	it('exposes entity api permissions through .meta (no runes context needed)', () => {
		expect(ff(Row).meta.apiInsertAllowed()).toBe(true)
		expect(ff(Row).meta.key).toBe('ff_repo_test_rows')
		expect(ff(Locked).meta.apiInsertAllowed()).toBe(false)
		expect(ff(Locked).meta.apiReadAllowed).toBe(true)
	})

	it('a reactive handle constructed outside an effect context throws', () => {
		expect(() => ff(Row).many(() => ({}), 'load')).toThrow()
		expect(() => ff(Row).one(() => ({}))).toThrow()
	})
})

describe('ff - lifecycle hooks (onItem / onItems / onIssue)', () => {
	it('one: onItem fires (with the record) on each fetch that finds a row; onFirst only once', async () => {
		await seed(3)
		const items: number[] = []
		let firsts = 0
		let min = $state(0)
		const o = root(() =>
			ff(Row)
				.one(() => ({ where: { order: { $gt: min } }, orderBy: { order: 'asc' } }))
				.onItem((item) => items.push(item.order))
				.onFirst(() => firsts++),
		)
		await vi.waitFor(() => expect(o.item?.order).toBe(1))
		min = 1 // re-runs the query -> new row
		flushSync()
		await vi.waitFor(() => expect(o.item?.order).toBe(2))
		expect(items).toEqual([1, 2]) // the record itself, on each fetch
		expect(firsts).toBe(1) // onFirst is once-only
	})

	it('one: not-found fires onIssue(notFound) and NOT onItem', async () => {
		await seed(2)
		const issues: FF_Issue[] = []
		let itemFires = 0
		const o = root(() =>
			ff(Row)
				.one(() => ({ where: { order: 999 } }))
				.onItem(() => itemFires++)
				.onIssue((i) => issues.push(i)),
		)
		await vi.waitFor(() => expect(o.loading.init).toBe(false))
		expect(o.item).toBeUndefined()
		expect(issues).toEqual([{ kind: 'notFound', status: 404 }])
		expect(itemFires).toBe(0)
	})

	it('one: a found row does NOT report an issue', async () => {
		await seed(2)
		const issues: FF_Issue[] = []
		const o = root(() =>
			ff(Row)
				.one(() => ({ where: { order: 1 } }))
				.onIssue((i) => issues.push(i)),
		)
		await vi.waitFor(() => expect(o.item?.order).toBe(1))
		expect(issues).toEqual([])
	})

	it('many(load): onItems fires with the fresh items', async () => {
		await seed(3)
		const news: number[][] = []
		const m = root(() =>
			ff(Row)
				.many(() => ({}), 'load')
				.onItems((items) => news.push(items.map((x) => x.order))),
		)
		await vi.waitFor(() => expect(m.items.length).toBe(3))
		expect(news.at(-1)).toEqual([3, 2, 1])
	})
})

describe('ff().one - id vs where', () => {
	it('one({ id }) loads by primary key (findId)', async () => {
		const [row] = await repo(Row).insert([{ order: 1, name: 'byId' }])
		const o = root(() => ff(Row).one(() => ({ id: row.id })))
		await vi.waitFor(() => expect(o.item?.id).toBe(row.id))
		expect(o.item?.name).toBe('byId')
	})

	it('one({ where }) loads by filter (findFirst)', async () => {
		await seed(3)
		const o = root(() => ff(Row).one(() => ({ where: { order: 2 } })))
		await vi.waitFor(() => expect(o.item?.order).toBe(2))
	})

	it('one({ id }) re-runs when the id changes', async () => {
		const [a, b] = await repo(Row).insert([
			{ order: 1, name: 'a' },
			{ order: 2, name: 'b' },
		])
		let id = $state(a.id)
		const o = root(() => ff(Row).one(() => ({ id })))
		await vi.waitFor(() => expect(o.item?.name).toBe('a'))
		id = b.id
		flushSync()
		await vi.waitFor(() => expect(o.item?.name).toBe('b'))
	})

	it('id and where are mutually exclusive (type-level)', () => {
		// @ts-expect-error - cannot set both `id` and `where`
		root(() => ff(Row).one(() => ({ id: 'x', where: { order: 1 } })))
	})
})
