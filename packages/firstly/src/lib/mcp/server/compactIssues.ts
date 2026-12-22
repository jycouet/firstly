import * as v from 'valibot'

/**
 * Same schema, but rejections come back as `{ path, message }` only.
 *
 * tmcp JSON.stringifies whatever the Standard Schema returns, and a raw valibot
 * issue carries `input` plus one path entry per level, each re-embedding the
 * whole payload: a 1000-character overrun is reported in several thousand
 * tokens, once per violation. On a server consumed by agents every rejection is
 * paid in context, so the offending path and the reason are all we send back.
 */
export function withCompactIssues<S extends v.GenericSchema>(schema: S): S {
	const validate = (value: unknown) => {
		const result = v.safeParse(schema, value)
		if (result.success) return { value: result.output }
		return {
			issues: result.issues.map((i) => ({
				message: i.message,
				path: i.path?.map((p) => p.key as PropertyKey) ?? [],
			})),
		}
	}
	return { ...schema, '~standard': { ...schema['~standard'], validate } }
}
