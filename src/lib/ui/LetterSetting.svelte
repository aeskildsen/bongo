<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { settings } from './settings.svelte.ts';
</script>

<label>
	<input type="checkbox" bind:checked={settings.letters} />
	{m.letters_play()}
</label>

<style>
	label {
		display: inline-flex;
		align-items: center;
		gap: var(--space-3);
		min-height: 24px;
	}
</style>
