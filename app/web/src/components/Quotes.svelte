<script lang="ts">
  import Icon from './Icon.svelte';
  import { X } from 'lucide';
  import { markdown } from '../lib/markdown';
  import { locale, t } from '../lib/i18n.svelte';
  import type { ShownQuote } from '../lib/quotes';

  // The passages a question, a follow-up or a note quotes, in one block: a single passage fills it, several are its rows,
  // each with where it is from. In a writing box each has a × (`onremove`); in a thread a click goes to its place (`go`), as in Notes.
  let { quotes, mine = false, onremove }: {
    quotes: ShownQuote[];
    /** In the learner's highlight green (a note), else the asked yellow. */
    mine?: boolean;
    onremove?: (index: number) => void;
  } = $props();

  const uid = $props.id();
  const several = $derived(quotes.length > 1);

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
    {#each quotes as quote, i (quote.key ?? i)}
      <div class="row" role={several ? 'listitem' : undefined}>
        <div class="said">
          {#if quote.go}
            <button type="button" class="jump prose" aria-label={t("Go to")} aria-describedby="{uid}-{i}" title={t("Go to")} onclick={quote.go}>
              <span id="{uid}-{i}" use:markdown={{ passage: false, language: locale.language, text: quote.text }}></span>
            </button>
          {:else}
            <blockquote id={quote.id} class="prose" use:markdown={{ passage: false, language: locale.language, text: quote.text }}></blockquote>
          {/if}
          {#if quote.from}<p class="from">{quote.from}</p>{/if}
        </div>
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
