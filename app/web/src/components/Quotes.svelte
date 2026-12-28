<script lang="ts">
  import Icon from './Icon.svelte';
  import { X } from 'lucide';
  import { markdown } from '../lib/markdown';
  import { locale, t } from '../lib/i18n.svelte';
  import type { ShownQuote } from '../lib/quotes';
  import HoverCard, { HoverTimer } from './HoverCard.svelte';

  // The passages a question, a follow-up or a note quotes, in one block: a single passage fills it, several are its rows,
  // numbered so the question can name them, each with where it is from. From three on, each takes one line: pointing at it
  // shows it whole, and a click opens it where there is no place to go to. In a writing box each has a × (`onremove`); in a thread a click goes to its place (`go`), as in Notes.
  let { quotes, mine = false, onremove }: {
    quotes: ShownQuote[];
    /** In the learner's highlight green (a note), else the asked yellow. */
    mine?: boolean;
    onremove?: (index: number) => void;
  } = $props();

  const uid = $props.id();
  const several = $derived(quotes.length > 1);
  const short = $derived(quotes.length > 2);
  /** Passages opened from their one line, by key. */
  let opened = $state<string[]>([]);
  const keyOf = (quote: ShownQuote, i: number) => quote.key ?? `${i}`;
  const toggle = (key: string) => (opened = opened.includes(key) ? opened.filter((k) => k !== key) : [...opened, key]);

  // The whole passage, beside a line that cuts it.
  let peek = $state<{ quote: ShownQuote; rect: DOMRect } | null>(null);
  const timer = new HoverTimer(() => (peek = null));
  function look(event: Event, quote: ShownQuote) {
    const line = event.currentTarget as HTMLElement;
    if (![...line.children].some((part) => part.scrollWidth > part.clientWidth)) return timer.close();
    timer.enter(!!peek, () => (peek = { quote, rect: line.getBoundingClientRect() }), event.type === 'focus');
  }

  // In a writing box a long list scrolls, and the passage just added comes into view.
  let list = $state<HTMLElement>();
  let shown = 0;
  $effect(() => {
    const count = quotes.length;
    if (onremove && count > shown && list) list.scrollTop = list.scrollHeight;
    shown = count;
  });
</script>

{#if quotes.length}
  <div bind:this={list} class="asked-passage" class:mine class:several class:writing={!!onremove} role={several ? 'list' : undefined} aria-label={several ? t("Quoted passages") : undefined}>
    {#each quotes as quote, i (keyOf(quote, i))}
      {@const key = keyOf(quote, i)}
      {@const line = short && !opened.includes(key)}
      <div class="row" class:line role={several ? 'listitem' : undefined}>
        {#if several}<span class="number">{i + 1}</span>{/if}
        {#if line}
          <!-- Pressing it goes to the passage or opens it, and the card is only for the pointer resting on it. -->
          <button
            type="button"
            class="one"
            aria-label={quote.go ? t("Go to") : t("Show the whole passage")}
            aria-describedby="{uid}-{i}"
            onclick={() => (timer.close(), quote.go ? quote.go() : toggle(key))}
            onpointerenter={(e) => e.pointerType !== 'touch' && look(e, quote)}
            onpointerleave={() => timer.leave()}
            onfocus={(e) => e.currentTarget.matches(':focus-visible') && look(e, quote)}
            onblur={() => timer.close()}
          >
            <span id="{uid}-{i}" class="words prose" use:markdown={{ passage: false, language: locale.language, text: quote.text }}></span>
            {#if quote.at}<span class="at">{quote.at}</span>{/if}
          </button>
        {:else}
          <div class="said">
            {#if quote.go}
              <button type="button" class="jump prose" aria-label={t("Go to")} aria-describedby="{uid}-{i}" title={t("Go to")} onclick={quote.go}>
                <span id="{uid}-{i}" use:markdown={{ passage: false, language: locale.language, text: quote.text }}></span>
              </button>
            {:else if short}
              <button type="button" class="jump prose" aria-label={t("Show on one line")} aria-describedby="{uid}-{i}" title={t("Show on one line")} onclick={() => toggle(key)}>
                <span id="{uid}-{i}" use:markdown={{ passage: false, language: locale.language, text: quote.text }}></span>
              </button>
            {:else}
              <blockquote id={quote.id} class="prose" use:markdown={{ passage: false, language: locale.language, text: quote.text }}></blockquote>
            {/if}
            {#if quote.from}<p class="from">{quote.from}</p>{/if}
          </div>
        {/if}
        {#if onremove}
          {@const label = several ? t("Remove quote {number}", { number: i + 1 }) : t("Remove quote")}
          <button type="button" class="btn btn-quiet btn-round btn-mini btn-close" onclick={() => onremove(i)} aria-label={label} title={label}>
            <Icon icon={X} size={16} />
          </button>
        {/if}
      </div>
    {/each}
  </div>
{/if}

{#if peek && short}
  <HoverCard anchor={peek.rect}>
    <div class="whole prose" use:markdown={{ passage: false, language: locale.language, text: peek.quote.text }}></div>
    {#if peek.quote.from}<p class="hc-muted">{peek.quote.from}</p>{/if}
  </HoverCard>
{/if}

<style>
  .asked-passage {
    padding: 0;
    max-height: none;
    overflow: hidden;
  }

  /* Many passages leave room in the box for the question. */
  .writing.several {
    max-height: 13rem;
    overflow: auto;
  }

  .row {
    display: flex;
    align-items: flex-start;
    gap: 0.4rem;
    padding: 0.3rem 0.3rem 0.3rem 0.6rem;
  }

  .row + .row {
    border-top: 1px solid light-dark(color-mix(in srgb, var(--passage) 60%, transparent), color-mix(in srgb, var(--passage) 28%, transparent));
  }

  .line {
    align-items: center;
    padding-block: 0.15rem;
  }

  .number {
    flex: none;
    min-width: 0.8em;
    font-family: var(--sans);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--ink-soft);
  }

  .prose {
    font-size: inherit;
    color: inherit;
  }

  /* The passage takes the line; where it is from keeps to its end. */
  .one {
    display: flex;
    flex: 1;
    align-items: baseline;
    gap: 0.6rem;
    min-width: 0;
    min-height: var(--control-mini);
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    text-align: left;
    color: inherit;
    cursor: pointer;
  }

  .one:hover {
    color: var(--ink);
  }

  .words {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .words :global(:is(p, ul, ol, li, .katex-display, .katex-display > .katex)) {
    display: inline;
    margin: 0;
    padding: 0;
  }

  .words :global(br) {
    display: none;
  }

  .at {
    flex: none;
    max-width: 45%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-family: var(--sans);
    opacity: 0.85;
  }

  .whole {
    max-height: min(18rem, var(--room) - 3rem);
    overflow: hidden;
    font-size: var(--step-0);
    line-height: 1.55;
  }

  .said {
    flex: 1;
    min-width: 0;
  }

  /* A long passage scrolls beside its ×; one of several is cut shorter, so they can be read against each other. */
  blockquote,
  .jump {
    display: block;
    width: 100%;
    max-height: 7.4rem;
    margin: 0;
    padding: 0;
    border: 0;
    overflow: auto;
    background: none;
    font-size: inherit;
    font-style: inherit;
    text-align: left;
    color: inherit;
  }

  .jump {
    cursor: pointer;
  }

  .jump:hover {
    color: var(--ink);
  }

  .several :is(blockquote, .jump) {
    max-height: 4.9rem;
  }

  .from {
    margin: 0.1rem 0 0;
    font-family: var(--sans);
    font-size: var(--step--1);
    color: var(--ink-soft);
    opacity: 0.85;
  }
</style>
