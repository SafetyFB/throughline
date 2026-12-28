<script lang="ts">
  import { clock } from '../lib/clock.svelte';
  import type { Turn } from '../lib/course.svelte';
  import { elapsed, LONG_WAIT, NOTICEABLE_WAIT, waitingSince } from '../lib/format';
  import { t } from '../lib/i18n.svelte';
  import LiveDots from './LiveDots.svelte';

  /**
   * Holds the place of a reply that has no text to show yet, so a wait never looks like a page that stopped: moving
   * lines from the start, and words once it takes a while. `label` says what is happening and for how long, where no
   * TurnControls right above says so already.
   */
  let { turn, label }: { turn: Turn; label?: string } = $props();

  const waited = $derived(clock.now - waitingSince(turn));
</script>

<div class="waiting-reply">
  {#if label}
    <p class="doing"><LiveDots />{label}{#if waited >= NOTICEABLE_WAIT}<span class="time" aria-hidden="true">{elapsed(waited)}</span>{/if}</p>
  {/if}
  <div class="lines" aria-hidden="true"><i></i><i></i><i></i></div>
  <!-- Its room is kept from the start, so it does not come in below the edge of a panel scrolled to this reply. -->
  <p class="long" role="status">{#if waited >= LONG_WAIT}{t("Still working on it. This can take a while; you can keep reading meanwhile.")}{/if}</p>
</div>

<style>
  .waiting-reply {
    display: grid;
    gap: 0.7rem;
  }

  p {
    margin: 0;
    font-size: var(--step--1);
    color: var(--ink-soft);
  }

  .long {
    min-height: 2lh;
  }

  .doing {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-weight: 600;
    color: var(--accent);
  }

  .time {
    font-weight: 400;
    font-variant-numeric: tabular-nums;
    color: var(--ink-soft);
  }

  .lines {
    display: grid;
    gap: 0.55rem;
  }

  i {
    height: 0.7rem;
    border-radius: var(--radius-s);
    background: linear-gradient(100deg, var(--accent-wash) 30%, color-mix(in oklab, var(--accent) 38%, var(--accent-wash)) 50%, var(--accent-wash) 70%);
    background-size: 250% 100%;
    animation: placeholder-sweep 1.6s var(--ease-in-out) infinite;
  }

  i:nth-child(2) {
    width: 92%;
  }

  i:nth-child(3) {
    width: 60%;
  }
</style>
