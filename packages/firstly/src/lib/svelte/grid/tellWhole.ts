/** The boxes of a cell that can cut what they hold, the cell last. */
const CAN_CUT = '.cl, small, a, .tx > *, td'

/** A value its column cuts says itself whole under the pointer: the `title` goes on the box that cuts it. */
export const tellWhole = (under: Element) => {
	let el = under.closest<HTMLElement>(CAN_CUT)
	while (el) {
		// a title of its own stays; ours follows the value, which a live list or an edit may change
		if (el.title && el.dataset.whole === undefined) return
		if (el.scrollWidth > el.clientWidth) {
			el.title = el.textContent?.trim() ?? ''
			el.dataset.whole = ''
			return
		}
		// no title, not even an empty one: it would silence the box around it
		el.removeAttribute('title')
		delete el.dataset.whole
		// a link fits its own box while its cell cuts it: the next box out
		el = el.tagName === 'TD' ? null : (el.parentElement?.closest<HTMLElement>(CAN_CUT) ?? null)
	}
}
