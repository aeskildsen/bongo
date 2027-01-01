<!--
	Says that the open patch came from a link and is not saved. It stays until the person chooses, so
	it has a place of its own and covers nothing.
-->
<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { m } from '#lib/paraglide/messages.js';

	let { keep, refuse }: { keep: () => void; refuse: () => void } = $props();
</script>

<section aria-label={m.share_shared()}>
	<p role="status">{m.share_shared()} {m.share_unsaved()}</p>
	<div>
		<button type="button" class="main" onclick={keep}>
			<Check size={20} aria-hidden="true" />{m.share_keep()}
		</button>
		<button type="button" onclick={refuse}>{m.share_refuse()}</button>
	</div>
</section>

<style>
	section {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--space-3) var(--space-5);
		padding: var(--space-3) var(--space-4);
		background: var(--accent-soft);
		border-block: var(--stroke) solid var(--accent);
	}
	p {
		margin: 0;
	}
	div {
		display: flex;
		gap: var(--space-3);
	}
	button:not(.main) {
		--face: var(--card);
	}
</style>
