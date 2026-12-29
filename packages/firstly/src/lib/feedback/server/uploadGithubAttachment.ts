// The endpoint `gh issue --attach` calls. Undocumented in the REST docs, but it takes a
// plain token (OAuth or classic PAT, write access to the repo) and answers 404, not 403,
// when the token cannot write. The asset is as private as the repo.
const repoIds = new Map<string, number>()

async function repoId(token: string, owner: string, name: string): Promise<number> {
	const key = `${owner}/${name}`
	const known = repoIds.get(key)
	if (known) return known
	const res = await fetch(`https://api.github.com/repos/${key}`, {
		headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
	})
	if (!res.ok) throw new Error(`[github] repo ${key}: ${res.status} ${await res.text()}`)
	const { id } = (await res.json()) as { id: number }
	repoIds.set(key, id)
	return id
}

/** @returns the `https://github.com/user-attachments/assets/<uuid>` URL to reference in a body. */
export async function uploadGithubAttachment(o: {
	token: string
	repo: { owner: string; name: string }
	bytes: Uint8Array<ArrayBuffer>
	name: string
	contentType: string
}): Promise<string> {
	const id = await repoId(o.token, o.repo.owner, o.repo.name)
	const url = new URL('https://uploads.github.com/user-attachments/assets')
	url.searchParams.set('name', o.name)
	url.searchParams.set('content_type', o.contentType)
	url.searchParams.set('repository_id', String(id))
	const res = await fetch(url, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${o.token}`,
			'Content-Type': 'application/octet-stream',
			Accept: 'application/vnd.github+json',
		},
		body: o.bytes,
	})
	if (!res.ok) throw new Error(`[github] upload ${o.name}: ${res.status} ${await res.text()}`)
	const { url: assetUrl } = (await res.json()) as { url?: string }
	if (!assetUrl) throw new Error(`[github] upload ${o.name}: no asset URL`)
	return assetUrl
}
