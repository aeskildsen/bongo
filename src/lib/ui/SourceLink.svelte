<!--
	The version, and the link to the source of this exact build. The AGPL says that each person who
	uses the site must see this offer easily, so it stays on the main screen and not in a menu. It is
	above the machines, because on a phone they fill the screen. The canvas has free space at its end,
	so a person can always move a machine away from it.
-->
<script lang="ts">
	import { sourceURL } from '#lib/build-info.js';
	import { m } from '#lib/paraglide/messages.js';

	const build = __BONGO_BUILD__;
</script>

<p>
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- not a page of this site -->
	<a href={sourceURL(build)}>{m.source_code()}</a>
	{build.version}
	<span>{build.commit?.slice(0, 7)}</span>
</p>

<style>
	p {
		position: sticky;
		right: var(--space-5);
		bottom: var(--space-5);
		/* Above the sockets, and below the open box. */
		z-index: 3;
		margin: 0;
		padding: 0 var(--space-3);
		background: var(--paper);
		border-radius: var(--round-small);
		font-size: var(--text-small);
	}
	a {
		display: inline-block;
		min-height: 24px;
		color: inherit;
	}
	/*
	 * Next to the button for a new machine. The sockets are at the left of the machines, and must stay
	 * free. The link itself has the commit.
	 */
	@media (max-width: 860px), (max-height: 500px) {
		p {
			right: 72px;
			bottom: 14px;
		}
		span {
			display: none;
		}
	}
</style>
