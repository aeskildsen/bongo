<!--
	A button that is only a picture. Its label is for screen readers, and shows when the pointer rests
	on it. Use it only for a picture that can mean one thing: design rule 5. A trash can always
	removes something, and an X only closes.
-->
<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLButtonAttributes, 'type' | 'aria-label' | 'title'> {
		icon: LucideIcon;
		label: string;
		size?: number;
	}
	let { icon: Picture, label, size = 24, class: more, ...rest }: Props = $props();
</script>

<button type="button" class={['icon', more]} aria-label={label} title={label} {...rest}>
	<Picture {size} aria-hidden="true" />
</button>
