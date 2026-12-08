<script lang="ts">
  import { value } from '../../src/data/site.ts';
  import { mio } from '../../src/lib/format.ts';
  // the 2028 result rests on the land sale for the data centre: flagged
  const v = value('gesamt', 'e', '28', 2028)!;
</script>

<p>{mio(v.v)}</p>
