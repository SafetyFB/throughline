// Several passages quoted in one side question: what is stored, what the page and the teacher get, and that an older
// 1.x, which knows only `selection`, keeps the list when it rewrites the question.
import { describe, expect, test } from 'bun:test';
import { convert } from '../core/convert/convert';
import { Course } from '../core/course/course';
import { split, join as rejoin } from '../core/db/record';
import { fixtureCourse } from './fixtures';
import { runPort } from './ops';

const MAIN = 'd9e97976-f24c-4ce6-96b8-656a9817fb54'; // the fixture's lesson at the position (states)
const TASK = 'practice-272d73e8-40f3-4b16-bef7-fbc210e85210:0';
type Any = Record<string, any>;

async function setup() {
  const folder = fixtureCourse(7);
  convert(folder);
  const course = new Course('test', folder);
  const unit = course.db.get<{ source_id: string; revision: string; unit_id: string }>("SELECT source_id, revision, unit_id FROM source_units WHERE unit_id = 'line-3'")!;
  course.close();
  return { folder, source: { ...unit, label: 'notes.md, line 3' } };
}
const run = async (folder: string, requests: Any[]) => (await runPort(folder, requests)) as Any[];
const finish = (id: string, reply: string) => ({ op: 'stream.events', id, attempt: 1, events: [{ kind: 'final', sequence: 1, text: reply }, { kind: 'complete', sequence: 2 }] });

describe('several passages in a side question', () => {
  test('are stored in order, sent to the page, and given to the teacher with where each is from', async () => {
    const { folder, source } = await setup();
    const passages = [{ text: 'a normalized vector', turn_id: MAIN }, { text: 'the sum of the path amplitudes', source }, { text: 'this exercise', task_id: TASK }];
    const begin = { op: 'branch.begin', id: 'b', question: 'How do these relate?', passages };
    const [begun, again, changed, started] = await run(folder, [
      begin,
      begin,
      { ...begin, passages: passages.slice(0, 2) },
      { op: 'stream.start', id: 'branch:b', concept_id: 'states', prompt: 'How do these relate?', channel: 'sidequestion' },
    ]);
    // The first passage stays the question's own, as the only one was before.
    expect(begun.ok.branch).toMatchObject({ selection: 'a normalized vector', selected_turn_id: MAIN, passages });
    expect(again.ok.branch.passages).toEqual(passages);
    expect(changed.error).toBe('id_conflict');

    const snapshot = started.ok.turn.prompt_snapshot.branch;
    expect(snapshot.passages).toEqual(passages);
    expect(snapshot.quoted_exercises.map((e: Any) => e.id)).toEqual([TASK]);
    const { label: _, ...ref } = source;
    expect(started.ok.turn.source_refs).toContainEqual(ref);

    // A follow-up quotes a lesson and a source too.
    const [, reply] = await run(folder, [finish('branch:b', 'They agree.'), { op: 'branch.reply', id: 'b', reply_id: 'r', question: 'And here?', passages: passages.slice(0, 2) }]);
    expect(reply.ok.reply).toMatchObject({ selection: 'a normalized vector', passages: passages.slice(0, 2) });

    const course = new Course('test', folder);
    const { tables } = course.live.firstLoad();
    const row = (table: string, id: string) => {
      const { columns, rows } = tables[table];
      return Object.fromEntries(columns.map((c, i) => [c, rows.find((r) => r[columns.indexOf('id')] === id)![i]]));
    };
    expect(row('side_questions', 'b').passages).toEqual(passages);
    expect(row('side_question_replies', 'r').passages).toEqual(passages.slice(0, 2));
    course.close();
  });

  test('one passage from a lesson is stored as before, and bad passages are refused', async () => {
    const { folder, source } = await setup();
    const [one, ...refused] = await run(folder, [
      { op: 'branch.begin', id: 'one', question: 'Why?', passages: [{ text: 'a normalized vector', turn_id: MAIN }] },
      { op: 'branch.begin', id: 'x', question: 'Why?', passages: [{ text: ' ' }] },
      { op: 'branch.begin', id: 'x', question: 'Why?', passages: 'text' },
      { op: 'branch.begin', id: 'x', question: 'Why?', passages: [{ text: 'a', turn_id: 'nope' }] },
      { op: 'branch.begin', id: 'x', question: 'Why?', passages: [{ text: 'a', task_id: 'nope' }] },
      { op: 'branch.begin', id: 'x', question: 'Why?', passages: [{ text: 'a', source: { ...source, unit_id: 'line-999' } }] },
    ]);
    expect(one.ok.branch).toMatchObject({ selection: 'a normalized vector', selected_turn_id: MAIN });
    expect('passages' in one.ok.branch).toBe(false);
    expect(refused.map((r) => r.error)).toEqual(['invalid_request', 'invalid_request', 'invalid_selection', 'invalid_selection', 'invalid_reference']);
  });

  test('a version that does not know the list keeps it when it rewrites the question', () => {
    const old = [{ field: 'question', kind: 'text' as const }, { field: 'selection', kind: 'text' as const }, { field: 'returned', kind: 'bool' as const }];
    const doc = { question: 'q', selection: 'a', passages: [{ text: 'a' }, { text: 'b' }] };
    const first = split(doc, old);
    const read = rejoin({ ...first.columns, data: first.data }, old);
    const second = split({ ...read, returned: true }, old);
    expect(rejoin({ ...second.columns, data: second.data }, old)).toEqual({ ...doc, returned: true });
  });
});
