<script lang="ts">
	/**
	 * Sql tokens UI: mint, list/revoke, last calls. Styled against the semantic
	 * theme tokens like `<SqlAdmin />`. Server side: `sqlAdmin({ tokens })`.
	 * Revoking is a plain entity update; only `revokedAt` is writable.
	 */
	import { repo } from 'remult'

	import { errorMessage } from '../../core/helper.js'
	import { log } from '../index'
	import { SqlAdminController } from '../SqlAdminController'
	import {
		SQL_CAPABILITIES,
		SQL_TOKEN_TTLS,
		SqlToken,
		SqlTokenCall,
		type SqlCapability,
		type SqlTokenTtl,
	} from '../sqlTokenEntities'

	type Props = {
		/** Capabilities offered in the form. Others render disabled. @default ['read'] */
		capabilities?: SqlCapability[]
		/** Command shown once a token is minted (what the user pastes). Defaults to a full `ff-sql` line. */
		command?: (token: string) => string
		/** Remult api root, when the app moved it. @default '/api' */
		apiPath?: string
	}
	let { capabilities: enabled = ['read'], command, apiPath = '/api' }: Props = $props()

	const TTLS = Object.keys(SQL_TOKEN_TTLS) as SqlTokenTtl[]
	// Self-contained on purpose: every parameter is in the line, so the copy runs
	// as is from any terminal - no env file, nothing to set up first.
	const defaultCommand = (token: string) =>
		[
			`FF_SQL_TOKEN=${token}`,
			// npx, not `pnpm exec`: the line must run wherever it is pasted.
			'npx ff-sql',
			`--origin=${location.origin}`,
			apiPath === '/api' ? '' : `--api-path=${apiPath}`,
			'"select 1"',
		]
			.filter(Boolean)
			.join(' ')

	// What the agent runs once it holds the token in a file from a secret prompt.
	const SECRET_FILE = '"$(cat <secret-file>)"'

	type Minted = { token: string; capabilities: SqlCapability[]; ttl: SqlTokenTtl; expiresAt: Date }

	const access = (m: Minted) =>
		`SQL access to ${location.origin} is ready: ${
			m.capabilities.includes('write') ? m.capabilities.join(' + ') : 'read only'
		}, expires in ${m.ttl} (${fmt(m.expiresAt)}).`

	const messages = (m: Minted) => {
		const cmd = command ?? defaultCommand
		return {
			ask: [
				access(m),
				'Ask me for the token through a secret prompt (request_secret, file delivery), never in chat. Then run:',
				cmd(SECRET_FILE),
			].join('\n'),
			token: m.token,
			full: [access(m), cmd(m.token)].join('\n'),
		}
	}

	let name = $state('')
	let picked = $state<SqlCapability[]>(['read'])
	let ttl = $state<SqlTokenTtl>('1h')
	let minted = $state<Minted | null>(null)
	let busy = $state(false)
	let error = $state('')
	let copied = $state<keyof ReturnType<typeof messages> | null>(null)

	let tokens = $state<SqlToken[]>([])
	let calls = $state<SqlTokenCall[]>([])

	async function refresh() {
		;[tokens, calls] = await Promise.all([
			repo(SqlToken).find({ limit: 100 }),
			repo(SqlTokenCall).find({ limit: 50 }),
		])
	}

	$effect(() => {
		refresh()
	})

	async function mint(e: SubmitEvent) {
		e.preventDefault()
		busy = true
		error = ''
		try {
			const token = await SqlAdminController.mintToken(name, picked, ttl)
			minted = {
				token,
				capabilities: [...picked],
				ttl,
				expiresAt: new Date(Date.now() + SQL_TOKEN_TTLS[ttl]),
			}
			name = ''
			await refresh()
		} catch (err) {
			error = errorMessage(err)
		} finally {
			busy = false
		}
	}

	async function revoke(t: SqlToken) {
		error = ''
		busy = true
		try {
			await repo(SqlToken).update(t.id, { revokedAt: new Date() })
			await refresh()
		} catch (err) {
			error = errorMessage(err)
		} finally {
			busy = false
		}
	}

	async function remove(t: SqlToken) {
		if (!confirm(`Delete "${t.name}" and its calls? The audit trail goes with it.`)) return
		error = ''
		busy = true
		try {
			await repo(SqlToken).delete(t)
			await refresh()
		} catch (err) {
			error = errorMessage(err)
		} finally {
			busy = false
		}
	}

	async function purge() {
		if (!confirm('Delete every expired or revoked token, with their calls?')) return
		error = ''
		busy = true
		try {
			await SqlAdminController.purgeTokens()
			await refresh()
		} catch (err) {
			error = errorMessage(err)
		} finally {
			busy = false
		}
	}

	function toggle(c: SqlCapability, on: boolean) {
		picked = on ? [...new Set([...picked, c])] : picked.filter((x) => x !== c)
	}

	async function copy(text: string, which: NonNullable<typeof copied>) {
		try {
			await navigator.clipboard.writeText(text)
			copied = which
			setTimeout(() => (copied = null), 1500)
		} catch (e) {
			log.error('copy failed', e)
		}
	}

	const fmt = (d: Date | null) =>
		d
			? d.toLocaleString(undefined, {
					day: '2-digit',
					month: 'short',
					hour: '2-digit',
					minute: '2-digit',
				})
			: '—'

	const status = (t: SqlToken) =>
		t.revokedAt ? 'revoked' : t.expiresAt.getTime() < Date.now() ? 'expired' : 'live'

	const deadCount = $derived(tokens.filter((t) => status(t) !== 'live').length)

	const th = 'px-4 py-2 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase'
	const td = 'px-4 py-2 align-top'
	const btn =
		'border border-border bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground hover:bg-accent hover:text-accent-foreground disabled:opacity-50'
</script>

<div class="border border-border bg-card text-card-foreground">
	<header class="border-b border-border px-5 py-4">
		<h2 class="text-lg font-semibold text-foreground">SQL Tokens</h2>
		<p class="mt-1 text-sm text-muted-foreground">
			A token is a bag of capabilities that acts as you, for a short while. Minting needs a live
			session - a token can never mint or revoke a token. <code>read</code> runs inside a
			<code>READ ONLY</code> transaction, one statement at a time. Every call is logged below (SQL text,
			rows, ms, error - never the rows themselves). Revoking is immediate and keeps the trail; a dead token
			can then be deleted, which drops its calls too.
		</p>
	</header>

	<div class="flex flex-col gap-6 p-5">
		<form onsubmit={mint} class="flex flex-wrap items-end gap-4 text-sm">
			<label class="flex flex-col gap-1">
				<span class="text-xs text-muted-foreground">Name (optional)</span>
				<input
					bind:value={name}
					placeholder="auto: swift-otter-3f9"
					class="w-56 border border-input bg-background px-2 py-1.5 text-foreground focus:border-ring focus:outline-none"
				/>
			</label>
			<fieldset class="flex flex-col gap-1">
				<legend class="text-xs text-muted-foreground">Capabilities</legend>
				<div class="flex gap-4 py-1.5">
					{#each SQL_CAPABILITIES as c (c)}
						{@const disabled = !enabled.includes(c)}
						<label
							class="inline-flex items-center gap-2 select-none"
							class:text-muted-foreground={disabled}
							class:text-destructive={c === 'write' && picked.includes('write')}
						>
							<input
								type="checkbox"
								checked={picked.includes(c)}
								{disabled}
								onchange={(e) => toggle(c, e.currentTarget.checked)}
								class={c === 'write' ? 'accent-destructive' : ''}
							/>
							{c}{disabled ? ' (off)' : ''}
						</label>
					{/each}
				</div>
			</fieldset>
			<label class="flex flex-col gap-1">
				<span class="text-xs text-muted-foreground">Lifetime</span>
				<select
					bind:value={ttl}
					class="border border-input bg-background px-2 py-1.5 text-foreground focus:border-ring focus:outline-none"
				>
					{#each TTLS as t (t)}
						<option value={t}>{t}</option>
					{/each}
				</select>
			</label>
			<button
				type="submit"
				disabled={busy}
				class="bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
			>
				Mint
			</button>
		</form>

		{#if error}
			<pre
				class="border border-destructive bg-destructive/10 p-3 text-sm text-destructive">{error}</pre>
		{/if}

		{#if minted}
			{@const msg = messages(minted)}
			<div class="flex flex-col gap-4 border border-primary bg-muted p-4 text-sm">
				<p class="text-xs font-medium tracking-wide text-primary uppercase">Shown once - copy it now</p>

				<div>
					<p class="font-medium text-foreground">1. Message, then token in a secret prompt</p>
					<pre class="mt-2 font-mono text-xs break-all whitespace-pre-wrap select-all">{msg.ask}</pre>
					<p class="mt-2 text-xs text-muted-foreground">
						Paste the message to your agent. When it opens its secret prompt, paste the token there: it
						never lands in the chat.
					</p>
					<div class="mt-2 flex gap-2">
						<button type="button" class={btn} onclick={() => copy(msg.ask, 'ask')}>
							{copied === 'ask' ? 'Copied' : 'Copy message'}
						</button>
						<button type="button" class={btn} onclick={() => copy(msg.token, 'token')}>
							{copied === 'token' ? 'Copied' : 'Copy token'}
						</button>
					</div>
				</div>

				<div class="border-t border-border pt-4">
					<p class="font-medium text-foreground">2. Message with the token</p>
					<p class="mt-1 text-xs text-destructive">
						The token is in the text: it ends up in the chat transcript and your shell history.
					</p>
					<div class="mt-2 flex gap-2">
						<button type="button" class={btn} onclick={() => copy(msg.full, 'full')}>
							{copied === 'full' ? 'Copied' : 'Copy message + token'}
						</button>
						<button type="button" class={btn} onclick={() => (minted = null)}>Dismiss</button>
					</div>
				</div>
			</div>
		{/if}

		<section>
			<div class="mb-2 flex items-center justify-between">
				<h3 class="text-sm font-semibold text-foreground">Tokens</h3>
				{#if deadCount}
					<button type="button" class={btn} disabled={busy} onclick={purge}>
						Delete {deadCount} dead
					</button>
				{/if}
			</div>
			<div class="overflow-x-auto border border-border">
				<table class="w-full text-sm">
					<thead class="border-b border-border bg-muted">
						<tr>
							<th class={th}>Name</th>
							<th class={th}>Hint</th>
							<th class={th}>Capabilities</th>
							<th class={th}>Created</th>
							<th class={th}>Expires</th>
							<th class={th}>Last used</th>
							<th class={th}>Status</th>
							<th class={th}></th>
						</tr>
					</thead>
					<tbody>
						{#each tokens as t (t.id)}
							{@const s = status(t)}
							<tr class="border-b border-border" class:text-muted-foreground={s !== 'live'}>
								<td class={td}>{t.name}</td>
								<td class="{td} font-mono">{t.hint}…</td>
								<td class="{td} font-mono">{t.capabilities.join(' ')}</td>
								<td class={td}>{fmt(t.createdAt)}</td>
								<td class={td}>{fmt(t.expiresAt)}</td>
								<td class={td}>{fmt(t.lastUsedAt)}</td>
								<td class={td} class:text-primary={s === 'live'}>{s}</td>
								<td class="{td} space-x-2 text-right whitespace-nowrap">
									<!-- Revoke is the kill switch, delete is cleanup: a live token can only be revoked. -->
									{#if s === 'live'}
										<button type="button" class={btn} disabled={busy} onclick={() => revoke(t)}>
											Revoke
										</button>
									{:else}
										<button type="button" class={btn} disabled={busy} onclick={() => remove(t)}>
											Delete
										</button>
									{/if}
								</td>
							</tr>
						{:else}
							<tr><td colspan="8" class="px-4 py-6 text-muted-foreground">No token yet.</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>

		<section>
			<h3 class="mb-2 text-sm font-semibold text-foreground">Last calls</h3>
			<div class="overflow-x-auto border border-border">
				<table class="w-full text-sm">
					<thead class="border-b border-border bg-muted">
						<tr>
							<th class={th}>When</th>
							<th class={th}>Capability</th>
							<th class={th}>SQL</th>
							<th class={th}>Rows</th>
							<th class={th}>ms</th>
							<th class={th}>Error</th>
						</tr>
					</thead>
					<tbody>
						{#each calls as c (c.id)}
							<tr class="border-b border-border">
								<td class="{td} whitespace-nowrap">{fmt(c.ts)}</td>
								<td class="{td} font-mono">{c.capability}</td>
								<td class={td}><pre class="max-w-2xl font-mono whitespace-pre-wrap">{c.cmd}</pre></td>
								<td class={td}>{c.rowCount}</td>
								<td class={td}>{c.tookMs}</td>
								<td class="{td} text-destructive">{c.error ?? ''}</td>
							</tr>
						{:else}
							<tr><td colspan="6" class="px-4 py-6 text-muted-foreground">No call yet.</td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</section>
	</div>
</div>
