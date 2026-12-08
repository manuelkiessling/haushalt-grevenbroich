<!--
  The one bold element: a tear-off calendar sheet with the day the Erträge are used up. Computed, never typed in.
-->
<script lang="ts">
  import { MONTHS, weekday } from './data.ts';

  let { date, caption = '', note = '' }: { date: Date | null; caption?: string; note?: string } = $props();
</script>

<figure class="sheet" class:none={!date}>
  <div class="binding" aria-hidden="true"><span></span><span></span></div>
  {#if date}
    <p class="year">{date.getFullYear()}</p>
    <p class="day" aria-hidden="true">{date.getDate()}</p>
    <p class="month" aria-hidden="true">{MONTHS[date.getMonth()]}</p>
    <p class="sr">{date.getDate()}. {MONTHS[date.getMonth()]} {date.getFullYear()}</p>
    <p class="weekday">{weekday(date)}</p>
  {:else}
    <p class="day none-day" aria-hidden="true">–</p>
    <p class="month">kein roter Tag</p>
  {/if}
  {#if caption || note}<figcaption>{caption}{#if note}<span class="note">{note}</span>{/if}</figcaption>{/if}
</figure>

<style>
  .sheet {
    margin: 0;
    background: #fff;
    border: 1px solid #c9ced6;
    box-shadow:
      0 1px 0 #e6e9ed,
      0 3px 0 -1px #fff,
      0 3px 0 0 #d9dde3,
      0 6px 0 -1px #fff,
      0 6px 0 0 #d9dde3;
    text-align: center;
    max-width: 16rem;
    position: relative;
    padding: 0 0 1rem;
  }
  .binding {
    height: 2.1rem;
    background: #15191e;
    display: flex;
    justify-content: space-around;
    align-items: center;
    padding: 0 22%;
    margin-bottom: 0.6rem;
  }
  .binding span {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    background: #fff;
  }
  p {
    margin: 0;
  }
  .year {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 600;
    font-size: 1.25rem;
    letter-spacing: 0.04em;
    color: #15191e;
  }
  .day {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 700;
    font-size: clamp(6rem, 20vw, 9rem);
    line-height: 0.9;
    color: #c8102e;
    font-variant-numeric: lining-nums;
  }
  .none-day {
    color: #15191e;
  }
  .month {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 600;
    font-size: 2.2rem;
    line-height: 1.1;
    color: #c8102e;
  }
  .none .month {
    color: #15191e;
  }
  .weekday {
    font-family: 'Barlow Condensed', sans-serif;
    font-weight: 500;
    font-size: 1.25rem;
    color: #15191e;
    border-top: 1px solid #d9dde3;
    margin: 0.5rem 1.2rem 0;
    padding-top: 0.35rem;
  }
  figcaption {
    font-size: 1rem;
    line-height: 1.4;
    margin: 0.7rem 1.2rem 0;
    color: #15191e;
  }
  .note {
    display: block;
    margin-top: 0.4rem;
    color: #4a525d;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
