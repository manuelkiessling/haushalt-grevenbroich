<!--
  An amount as pages should show it: formatted, with its flags right beside it, optionally with its status and a
  link to the page of the source document.
-->
<script lang="ts">
  import type { Value } from '../data/site.ts';
  import { mio } from './format.ts';
  import FlagNote from './FlagNote.svelte';
  import StatusTag from './StatusTag.svelte';
  import SourceLink from './SourceLink.svelte';

  let {
    value,
    format = mio,
    status = false,
    source = false,
  }: { value: Value; format?: (cents: number) => string; status?: boolean; source?: boolean } = $props();
</script>

<span class="amount" data-cents={value.v}>{format(value.v)}</span>{#if status}&nbsp;<StatusTag status={value.src.s} />{/if}{#if value.flags.length}&nbsp;<FlagNote flags={value.flags} compact />{/if}{#if source}&nbsp;<SourceLink src={value.src} />{/if}

<style>
  .amount {
    white-space: nowrap;
  }
</style>
