<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import '../app.css';

	let { children } = $props();
	document.documentElement.lang = getLocale();
</script>

<svelte:head>
	<title>Bongo</title>
	<meta name="description" content={m.app_description()} />
</svelte:head>

{@render children()}
