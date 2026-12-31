<!-- Each language has its own name in its own language, so that a person can always find theirs. -->
<script lang="ts">
	import Languages from '@lucide/svelte/icons/languages';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale, locales, setLocale, type Locale } from '#lib/paraglide/runtime.js';

	let { save }: { save: () => void } = $props();

	/** The page loads again in the new language, so the patch must be safe first. */
	function change(event: Event & { currentTarget: HTMLSelectElement }) {
		save();
		setLocale(event.currentTarget.value as Locale);
	}
</script>

<label title={m.language()}>
	<Languages size={22} aria-hidden="true" />
	<span class="hidden">{m.language()}</span>
	<select value={getLocale()} onchange={change}>
		{#each locales as locale (locale)}
			<option value={locale} lang={locale}>{m.language_name({}, { locale })}</option>
		{/each}
	</select>
</label>

<style>
	label {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-left: auto;
	}
	select {
		min-height: var(--press);
		padding: 0 8px;
		font: inherit;
		font-weight: 600;
		color: inherit;
		background: var(--button);
		border: 2px solid transparent;
		border-radius: 10px;
	}
</style>
