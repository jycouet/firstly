const STEPS = 30
/** Under a pixel's rounding: a share that lands a hair under a whole pixel still gets it. */
const HAIR = 1e-3

const sum = (ws: number[]) => ws.reduce((a, b) => a + b, 0)

/**
 * Px per free column, for the room the set ones leave. No column goes under its floor (`low`).
 * A value up to `first` wide is served whole before the long ones, shortest first; the others share the rest,
 * the longest cut first; what is left over is spread on all. An unknown ask (`Infinity`) takes what it is given.
 * `grow`: the shares a column takes beside the others (a list's main column, 2 = twice a plain one).
 */
export const shareColumns = (
	cols: { low: number; ask: number; grow?: number }[],
	room: number,
	first = 0,
) => {
	const lows = cols.map((c) => c.low)
	let left = room - sum(lows)
	const mids = cols.map((_, i) => i).filter((i) => cols[i].ask <= first)
	for (const i of mids.sort((a, b) => cols[a].ask - cols[b].ask)) {
		const more = cols[i].ask - lows[i]
		if (more <= 0 || more > left) continue
		lows[i] = cols[i].ask
		left -= more
	}
	// one level for all: a column stops at its ask under it, at its floor over it
	const at = (level: number) =>
		cols.map((c, i) => Math.max(lows[i], Math.min(c.ask, level * (c.grow ?? 1))))
	let lo = 0
	let hi = room
	for (let i = 0; i < STEPS; i++) {
		const mid = (lo + hi) / 2
		if (sum(at(mid)) > room) hi = mid
		else lo = mid
	}
	const ws = at(lo)
	const spare = Math.max(0, room - sum(ws)) / (cols.length || 1)
	return ws.map((w) => Math.floor(w + spare + HAIR))
}
