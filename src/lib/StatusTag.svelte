<!-- What kind of number this is (Ist, vorläufig, beschlossen, Entwurf, Planung). Text, not colour. -->
<script lang="ts">
  import { STATUS_LABEL, STATUS_HELP, type Status } from '../data/site.ts';

  let { status }: { status: Status } = $props();
</script>

<span class="status" data-status={status} title={STATUS_HELP[status]}>{STATUS_LABEL[status]}</span>

<style>
  .status {
    font-size: var(--status-size, 0.8em);
    padding: 0.05em 0.4em;
    border-radius: 0.25em;
    border: 1px solid var(--status-border, currentColor);
    white-space: nowrap;
  }
  [data-status='planung'],
  [data-status='entwurf'] {
    border-style: dashed;
  }
</style>
