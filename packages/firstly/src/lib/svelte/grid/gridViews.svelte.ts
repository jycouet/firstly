import { resolveMessage } from '../../core/FF_Validators.js'
import {
	changedKeys,
	isOn,
	valuesOf,
	type FilterField,
	type FilterValues,
	type GridView,
} from './filterModel.js'
import { BUILTIN_GRID_MESSAGES, type GridMessages } from './gridMessages.js'

export type GridViews = ReturnType<typeof gridViews>

/** The current view is the base the filters are compared to: "clear" goes back to it. */
export const gridViews = <E>(o: {
	declared: () => GridView<E>[]
	mine: () => GridView[]
	keep: (mine: GridView[]) => void
	fields: () => FilterField[]
	values: () => FilterValues
	search: () => string
	apply: (values: FilterValues, search: string) => void
	start?: string
	t?: () => GridMessages
}) => {
	let id = $state(o.start)
	// the filters landed on that view, nobody picked it: it stays the base only while they still say all it sets
	let landed = $state(false)
	const all = $derived([...o.declared(), ...o.mine()] as GridView<E>[])
	const search = $derived(o.search().trim())
	const isMine = (view: GridView<E> | undefined) => !!view && o.mine().some((v) => v.id === view.id)

	const differs = (view: GridView<E> | undefined, values = o.values(), text = search) =>
		changedKeys(values, valuesOf(o.fields(), view?.values)).length +
		((view?.search ?? '') === text ? 0 : 1)
	// a view can be told from the screen only when all it sets is a filter of this grid
	const sayable = (v: GridView<E>) =>
		!v.where && Object.keys(v.values ?? {}).every((key) => o.fields().some((f) => f.key === key))
	// filters land on a view that sets something and says exactly them: "nothing set" is no view
	const says = (v: GridView<E>, values = o.values(), text = search) =>
		sayable(v) && (!!v.search || Object.keys(v.values ?? {}).length > 0) && !differs(v, values, text)
	// all the view sets is still set as it says: a hand may have added to it
	const within = (v: GridView<E>) => {
		const own = valuesOf(o.fields(), v.values)
		return (
			(!v.search || v.search === search) && !changedKeys(o.values(), own).some((key) => key in own)
		)
	}
	const base = $derived.by(() => {
		const view = all.find((v) => v.id === id)
		return view && landed && !within(view) ? undefined : view
	})
	// the view picked, else the one that says exactly what is on screen: filters set by hand or by a link land on their view
	const current = $derived(base ?? all.find((v) => says(v)))
	const changed = $derived(differs(current))
	// a favourite keeps the filters and the search, never a view's own `where`
	const known = $derived(all.some((v) => (!v.where || v.id === id) && !differs(v)))
	const canSave = $derived((!!search || Object.values(o.values()).some(isOn)) && !known)

	// what is stored is what says the filter: an icon is drawn again from the field
	const toKeep = (): FilterValues =>
		Object.fromEntries(
			Object.entries(o.values()).flatMap(([key, v]) =>
				v && isOn(v) ? [[key, { ...v, set: v.set?.map(({ id, caption }) => ({ id, caption })) }]] : [],
			),
		)
	const show = (view: GridView<E> | undefined) =>
		o.apply(valuesOf(o.fields(), view?.values, o.t?.()), view?.search ?? '')

	return {
		get all() {
			return all
		},
		get current() {
			return current
		},
		/** How many filters are not the ones of the current view, the search included. */
		get changed() {
			return changed
		},
		/** Something is set, and no view says it yet. */
		get canSave() {
			return canSave
		},
		isMine,
		/** The current view was asked for (a menu, the screen, a link), not only landed on by the filters. */
		get picked() {
			return !!base && !landed
		},
		/** Before a hand changes the filters: the view they say now stays the base, a filter added keeps it. */
		hold: () => {
			if (base) return
			id = current?.id
			landed = !!id
		},
		pick: (viewId: string) => {
			id = viewId
			landed = false
			show(all.find((v) => v.id === viewId))
		},
		/** As a link asks: a view, filters on top of it, or filters alone (then the view that says exactly that, if there is one). */
		open: (viewId: string | undefined, values: FilterValues, text?: string) => {
			const view = all.find((v) => v.id === viewId)
			const next = { ...valuesOf(o.fields(), view?.values, o.t?.()), ...values }
			// a search the link says, even empty, wins over the view's
			const nextSearch = text ?? view?.search ?? ''
			id = view?.id ?? all.find((v) => says(v, next, nextSearch))?.id
			landed = !view
			o.apply(next, nextSearch)
		},
		get canClear() {
			return changed > 0 || !!current
		},
		get clearLabel() {
			const t = o.t?.() ?? BUILTIN_GRID_MESSAGES
			return changed && current ? t.backToView(current.name) : resolveMessage(t.clearAll)
		},
		/** One step back: to the view as it is saved, then out of it, with no filter. */
		clear: () => {
			if (changed) return show(current)
			id = undefined
			o.apply({}, '')
		},
		/** What is on screen, under a name: a new favourite, or the one of that name. */
		save: (name: string) => {
			const mine = o.mine()
			const target = mine.find((v) => v.name.toLowerCase() === name.toLowerCase())
			const view: GridView = {
				id: target?.id ?? `u${Date.now().toString(36)}`,
				name,
				values: toKeep(),
				...(search ? { search } : {}),
			}
			o.keep(target ? mine.map((v) => (v.id === target.id ? view : v)) : [...mine, view])
			id = view.id
			landed = false
		},
		remove: (viewId: string) => {
			o.keep(o.mine().filter((v) => v.id !== viewId))
			// the filters stay as they are, they just belong to no view
			if (id === viewId) id = undefined
		},
	}
}
