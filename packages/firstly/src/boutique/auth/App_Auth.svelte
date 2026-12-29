<script lang="ts">
	// Boutique sign up / sign in / reset form. Copy into your app and restyle. Needs `firstly/svelte/skin.css`.
	import { createAuthClient } from 'better-auth/svelte'

	import { remult } from 'remult'

	import { goto } from '$app/navigation'
	import { page } from '$app/state'

	import Tile from './Tile.svelte'

	type Mode = 'signin' | 'signup' | 'forgot' | 'reset'

	const authClient = createAuthClient({
		// you can pass client configuration here
	})

	const token = $derived(page.url.searchParams.get('token'))

	let mode = $state<Mode>(page.url.searchParams.get('token') ? 'reset' : 'signin')

	let name = $state('')
	let email = $state('')
	let password = $state('')
	let newPassword = $state('')
	let confirmPassword = $state('')

	let messageError = $state('')
	let messageSuccess = $state('')
	let submitting = $state(false)

	const titles: Record<Mode, string> = {
		signin: 'Sign in',
		signup: 'Create account',
		forgot: 'Forgot password',
		reset: 'Reset your password',
	}
	const submits: Record<Mode, string> = {
		signin: 'Sign In',
		signup: 'Create account',
		forgot: 'Send reset link',
		reset: 'Update password',
	}

	function switchMode(next: Mode) {
		mode = next
		password = ''
		newPassword = ''
		confirmPassword = ''
		messageError = ''
		messageSuccess = ''
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault()
		messageError = ''
		messageSuccess = ''
		submitting = true
		try {
			if (mode === 'signin') {
				const res = await authClient.signIn.email({ email, password })
				if (res.error) messageError = res.error.message ?? 'Sign in failed.'
				else remult.initUser()
			} else if (mode === 'signup') {
				const res = await authClient.signUp.email({ name, email, password })
				if (res.error) messageError = res.error.message ?? 'Sign up failed.'
				else remult.initUser()
			} else if (mode === 'forgot') {
				const res = await authClient.requestPasswordReset({
					email,
					redirectTo: `${window.location.origin}/auth`,
				})
				if (res.error) messageError = res.error.message ?? 'Could not send reset email.'
				else messageSuccess = `If an account exists for ${email}, a reset link is on its way.`
			} else if (mode === 'reset') {
				if (!token) {
					messageError = 'Missing or invalid reset token. Request a new reset email.'
					return
				}
				if (newPassword !== confirmPassword) {
					messageError = "Passwords don't match."
					return
				}
				const res = await authClient.resetPassword({ newPassword, token })
				if (res.error) {
					messageError = res.error.message ?? 'Could not reset password.'
				} else {
					messageSuccess = 'Password updated. Redirecting to sign in…'
					setTimeout(() => {
						switchMode('signin')
						goto('/auth')
					}, 1200)
				}
			}
		} finally {
			submitting = false
		}
	}
</script>

<Tile title={titles[mode]} width="half">
	{#if remult.authenticated()}
		{@const roles = remult.user?.roles ?? []}
		<p>
			You are authenticated as <strong>{remult.user?.name}</strong>
			<br />
			<span class="label">Roles:</span>
			{roles.length > 0 ? roles.join(', ') : '-'}
		</p>
		<div class="actions">
			<button
				type="button"
				class="ff-key"
				onclick={async () => {
					await authClient.signOut()
					remult.user = undefined
				}}
			>
				Sign Out
			</button>
		</div>
	{:else}
		{#if mode === 'signin' || mode === 'signup'}
			<div class="modes">
				<button
					type="button"
					class={['ff-key sm', mode === 'signin' ? 'pri' : 'flat']}
					onclick={() => switchMode('signin')}
				>
					Sign In
				</button>
				<button
					type="button"
					class={['ff-key sm', mode === 'signup' ? 'pri' : 'flat']}
					onclick={() => switchMode('signup')}
				>
					Sign Up
				</button>
			</div>
		{/if}

		<form onsubmit={handleSubmit}>
			{#if messageError}
				<div class="message err">{messageError}</div>
			{/if}
			{#if messageSuccess}
				<div class="message ok">{messageSuccess}</div>
			{/if}

			{#if mode === 'signup'}
				<input
					class="ff-ctl"
					type="text"
					bind:value={name}
					placeholder="Name"
					autocomplete="name"
					required
				/>
			{/if}

			{#if mode === 'signin' || mode === 'signup' || mode === 'forgot'}
				<input
					class="ff-ctl"
					type="email"
					bind:value={email}
					placeholder="Email"
					autocomplete="email"
					required
				/>
			{/if}

			{#if mode === 'signin' || mode === 'signup'}
				<input
					class="ff-ctl"
					type="password"
					bind:value={password}
					placeholder="Password"
					autocomplete={mode === 'signup' ? 'new-password' : 'current-password'}
					minlength={8}
					required
				/>
			{/if}

			{#if mode === 'reset'}
				<input
					class="ff-ctl"
					type="password"
					bind:value={newPassword}
					placeholder="New password"
					autocomplete="new-password"
					minlength={8}
					required
				/>
				<input
					class="ff-ctl"
					type="password"
					bind:value={confirmPassword}
					placeholder="Confirm new password"
					autocomplete="new-password"
					minlength={8}
					required
				/>
			{/if}

			<div class="actions">
				<button type="submit" class="ff-key pri" disabled={submitting}>{submits[mode]}</button>
				{#if mode === 'signin'}
					<button type="button" class="ff-link end" onclick={() => switchMode('forgot')}>
						Forgot password?
					</button>
				{:else if mode === 'forgot' || mode === 'reset'}
					<button
						type="button"
						class="ff-link"
						onclick={() => {
							const wasReset = mode === 'reset'
							switchMode('signin')
							if (wasReset) goto('/auth')
						}}
					>
						Back to sign in
					</button>
				{/if}
			</div>
		</form>
	{/if}
</Tile>

<style>
	@layer firstly {
		p {
			margin: 0;
		}
		.label {
			color: var(--ff-tx-2);
			font-style: italic;
		}
		form {
			display: flex;
			flex-direction: column;
			gap: 12px;
		}
		.modes {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 4px;
			padding: 4px;
			border-radius: var(--ff-r);
			background: var(--ff-well);
			box-shadow: var(--ff-sunk);
		}
		.actions {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 12px;
		}
		.ff-link {
			padding: 0;
			border: 0;
			background: none;
			cursor: pointer;
		}
		.end {
			margin-left: auto;
		}
		.message {
			--tone: var(--ff-err);
			padding: 8px 12px;
			border: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
			border-radius: var(--ff-r);
			background: color-mix(in srgb, var(--tone) 10%, transparent);
			color: var(--tone);
		}
		.message.ok {
			--tone: var(--ff-pri-fg);
		}
	}
</style>
