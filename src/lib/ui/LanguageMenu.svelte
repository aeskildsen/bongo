<!-- Each language has its own name in its own language, so that a person can always find theirs. -->
<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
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
	<span class="arrow"><ChevronDown size={18} aria-hidden="true" /></span>
</label>

<style>
	label {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		margin-left: auto;
	}
	select {
		/* Safari draws a menu in its own way without this. */
		appearance: none;
		min-height: var(--press);
		padding: 0 calc(var(--space-6) + var(--space-3)) 0 var(--space-4);
		font: inherit;
		font-weight: 600;
		color: inherit;
		background: var(--button);
		border: var(--stroke) solid transparent;
		border-radius: var(--round-press);
		box-shadow: var(--raised);
	}
	select:hover {
		background: var(--button-hover);
	}
	.arrow {
		display: flex;
		width: 18px;
		margin-left: calc(-1 * (var(--space-6) + var(--space-3)));
		margin-right: var(--space-3);
		/* A press on the arrow must reach the menu below it. */
		pointer-events: none;
	}
</style>
