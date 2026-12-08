<script lang="ts">
  import { value } from '../../src/data/site.ts';
  import Amount from '../../src/lib/Amount.svelte';
  const v = value('gesamt', 'e', '28', 2028)!;
</script>

<p><Amount value={v} /></p>
