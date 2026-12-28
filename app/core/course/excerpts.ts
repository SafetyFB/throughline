// What a side question keeps and sends of the passages it quotes, and of the lessons and exercises they came from.
import type { Doc } from '../db/record';

/** A passage a question quotes: its text, and the lesson, exercise or source location it was selected in, if any. */
export type AskedPassage = { text: string; turn_id?: string; task_id?: string; source?: { source_id: string; revision: string; unit_id: string; label?: string } };

/** Every passage listed on a question and its follow-ups. A question with one passage has only its `selection`. */
export function quotedPassages(branch: Doc): AskedPassage[] {
  return [branch, ...((branch.replies as Doc[] | undefined) ?? [])].flatMap((item) => (item.passages as AskedPassage[] | undefined) ?? []);
}

/** migrations.lecture_excerpt: what a side question keeps of the lesson its passage came from. */
export function lectureExcerpt(turn: Doc): Doc {
  const concept = ((((turn.prompt_snapshot as Doc | undefined) ?? {}).context as Doc | undefined) ?? {}).concept as Doc | undefined ?? {};
  return {
    id: turn.id,
    concept_id: turn.concept_id || concept.id || null,
    title: turn.title || concept.title || null,
    status: turn.status ?? null,
    text: turn.final_text || turn.text || '',
    source_refs: turn.source_refs ?? [],
  };
}

/** branches.exercise_excerpt: the exercise or review question a passage came from, with what was written on it. */
export function exerciseExcerpt(task: Doc): Doc {
  const keep = ['id', 'concept_id', 'origin', 'kind', 'tests_concept_ids', 'question', 'parts', 'options', 'correct', 'answer', 'source_refs'];
  const history = ((task.history as Doc[] | undefined) ?? []).map((entry) =>
    Object.fromEntries(['action', 'question', 'answer', 'feedback', 'outcome', 'parts'].filter((k) => k in entry).map((k) => [k, entry[k]])),
  );
  return { ...Object.fromEntries(keep.filter((k) => k in task).map((k) => [k, task[k]])), history };
}
