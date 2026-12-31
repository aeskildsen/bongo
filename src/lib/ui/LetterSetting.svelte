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
		gap: 6px;
		min-height: 24px;
	}
	input {
		width: 20px;
		height: 20px;
		margin: 0;
		accent-color: var(--ink);
	}
</style>
