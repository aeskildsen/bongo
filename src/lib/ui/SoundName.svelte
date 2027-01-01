<!-- The name of a recorded sound, as it is in a line. Its group is thin, so that the rest is easy to find. -->
<script lang="ts">
	import { partsOfName } from '#lib/recipe/samples.js';

	let { name }: { name: string } = $props();
	const [group, rest] = $derived(partsOfName(name));
</script>

<span lang="en"><i>{group}</i>{rest}</span>

<style>
	span {
		font-family: var(--font-code);
		overflow-wrap: anywhere;
	}
	i {
		font-style: normal;
		font-weight: 400;
	}
</style>
