// Passages quoted in a question: as the learner takes them (Quote), as they are stored and sent (AskedPassage), and as
// they are shown (ShownQuote, components/Quotes.svelte).

/** A stored passage: its text, and the lesson, exercise or source location it was selected in, if any. */
export type AskedPassage = { text: string; turn_id?: string; task_id?: string; source?: { source_id: string; revision: string; unit_id: string; label?: string } };

/** A passage waiting in a writing box. `source` is its label ("notes.pdf, p. 3") and `ref` its location. */
export type Quote = {
  text: string;
  source?: string;
  ref?: { source_id: string; revision: string; unit_id: string };
  turnId?: string | null;
  taskId?: string | null;
  questionId?: string | null;
  conceptId?: string | null;
  scrollY?: number;
};

/** `from` says in full where it is from, `at` in short, for a passage on one line. */
export type ShownQuote = { text: string; from?: string; at?: string; id?: string; key?: string; go?: () => void };

export function asPassage(quote: Quote): AskedPassage {
  return {
    text: quote.source && !quote.ref ? `${quote.text}\n(${quote.source})` : quote.text,
    ...(quote.turnId ? { turn_id: quote.turnId } : {}),
    ...(quote.taskId ? { task_id: quote.taskId } : {}),
    ...(quote.ref ? { source: { ...quote.ref, ...(quote.source ? { label: quote.source } : {}) } } : {}),
  };
}

export const sameQuote = (a: Quote, b: Quote) => JSON.stringify(asPassage(a)) === JSON.stringify(asPassage(b));

/** The passages a question or follow-up quotes; one with a single passage may hold it as `selection` alone. */
export function passagesOf(item: { selection?: string | null; passages?: AskedPassage[] | null; selected_turn_id?: string | null; selected_task_id?: string | null }): AskedPassage[] {
  if (item.passages?.length) return item.passages;
  if (!item.selection) return [];
  return [{ text: item.selection, ...(item.selected_turn_id ? { turn_id: item.selected_turn_id } : {}), ...(item.selected_task_id ? { task_id: item.selected_task_id } : {}) }];
}
