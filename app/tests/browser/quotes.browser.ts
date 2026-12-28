import { test, expect } from './fixture';
import type { Locator, Page } from '@playwright/test';

/** Selects in a passage once it has stopped moving: the lesson's formulas and markers settle after it loads. */
async function select(page: Page, passage: Locator, width = 260) {
  await expect(passage).toBeVisible();
  await passage.scrollIntoViewIfNeeded();
  let y = NaN;
  await expect.poll(async () => {
    const before = y;
    y = (await passage.boundingBox())!.y;
    await page.waitForTimeout(100);
    return y === before;
  }).toBe(true);
  // Along its first line: half way down a paragraph of two lines is the gap between them.
  const box = (await passage.boundingBox())!;
  const line = y + Math.min(box.height / 2, 14);
  await page.mouse.move(box.x + 2, line);
  await page.mouse.down();
  await page.mouse.move(box.x + Math.min(width, box.width - 2), line, { steps: 10 });
  await page.mouse.up();
  expect((await page.evaluate(() => window.getSelection()!.toString())).trim().length).toBeGreaterThan(5);
}

test('a question quotes passages from the lesson and a source, and each goes back to its place', async ({ page, course }) => {
  const { errors } = await course('demo_course_fixture');
  const foot = page.locator('#branch-panel .panel-foot');
  const quotes = foot.locator('.asked-passage blockquote');
  const ask = page.getByRole('toolbar', { name: 'Selected passage' }).getByRole('button').last();
  const first = page.locator('.lesson-body p').filter({ hasText: 'Two paths reach the same detector' });
  const second = page.locator('.lesson-body p').filter({ hasText: 'This is the core reason' });

  await select(page, first, 5000);
  await expect(ask).toHaveText('Ask about this passage');
  await ask.click();
  await expect(quotes).toHaveCount(1);
  // One passage is a block of its own; a second joins it, and the same one again does not.
  await expect(foot.getByRole('list', { name: 'Quoted passages' })).toHaveCount(0);
  for (let i = 0; i < 2; i++) {
    await select(page, second, 260);
    await expect(ask).toHaveText('Add to your question');
    await ask.click();
  }
  await expect(quotes).toHaveCount(2);

  await page.getByRole('button', { name: 'View source p. 2' }).first().click();
  const line = page.locator('.pdf-page[data-page="2"] .textLayer span').filter({ hasText: 'interference term' }).first();
  await expect(line).toBeAttached();
  await select(page, line, 400);
  await ask.click();
  await expect(foot).toContainText('lecture-2.pdf, p. 2');

  // Three take one line each, numbered; a click opens one, and pointing at it shows it whole.
  await expect(foot.locator('.asked-passage .number')).toHaveText(['1', '2', '3']);
  const lines = foot.getByRole('button', { name: 'Show the whole passage' });
  await expect(lines).toHaveCount(3);
  for (const line of await lines.all()) expect((await line.boundingBox())!.height).toBeLessThan(40);
  // One that fits its line has nothing more to show.
  await lines.nth(1).hover();
  await page.waitForTimeout(400);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await lines.first().hover();
  await expect(page.getByRole('tooltip')).toContainText('Two paths reach the same detector');
  await lines.first().click();
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await expect(lines).toHaveCount(2);
  await foot.getByRole('button', { name: 'Show on one line' }).click();
  await expect(lines).toHaveCount(3);

  await foot.getByRole('button', { name: 'Remove quote 2' }).click();
  await expect(quotes).toHaveCount(2);
  await expect(quotes.last()).toContainText('interference term');

  await page.locator('#question-input').click();
  await page.keyboard.type('Do these say the same thing?');
  const sent = page.waitForRequest((r) => r.url().endsWith('/questions') && r.method() === 'POST');
  await page.keyboard.press('Enter');
  const { passages } = (await sent).postDataJSON();
  expect(passages.map((p: { turn_id?: string; source?: { unit_id: string } }) => p.turn_id ?? p.source?.unit_id)).toEqual(['lesson1', 'page-2']);
  await expect(foot.locator('.asked-passage')).toHaveCount(0);

  const thread = page.locator('.thread.open');
  const asked = thread.getByRole('list', { name: 'Quoted passages' });
  await expect(asked.getByRole('listitem')).toHaveCount(2);
  await expect(asked).toContainText('From lecture-2.pdf, p. 2');
  await page.locator('#stage').evaluate((stage) => stage.scrollTo({ top: stage.scrollHeight, behavior: 'instant' }));
  await expect(first).not.toBeInViewport();
  await asked.getByRole('button', { name: 'Go to' }).first().click();
  await expect(first).toBeInViewport();
  await asked.getByRole('button', { name: 'Go to' }).last().click();
  await expect(page.locator('.pdf-page.cited')).toBeVisible();

  // The passages are still there after a reload.
  await page.reload();
  await page.locator('#toggle-questions').click();
  if (!(await thread.count())) await page.locator('.thread').filter({ hasText: 'Do these say the same thing?' }).locator('.toggle').click();
  await expect(asked.getByRole('listitem')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('a lesson passage joins a follow-up being written, and starts a new question when none is', async ({ page, course }) => {
  const { errors } = await course('demo_course_fixture');
  const foot = page.locator('#branch-panel .panel-foot');
  const ask = page.getByRole('toolbar', { name: 'Selected passage' }).getByRole('button').last();
  const passage = page.locator('.lesson-body p').filter({ hasText: 'This is the core reason' });
  await page.locator('#toggle-questions').click();
  const thread = page.locator('#thread-br1');
  const open = async () => {
    if (!/open/.test((await thread.getAttribute('class')) ?? '')) await thread.locator('.toggle').click();
    await expect(foot.getByRole('textbox', { name: 'Follow-up question' })).toBeVisible();
  };
  await open();
  await select(page, passage, 260);
  await ask.click();
  await expect(foot.getByRole('textbox', { name: 'Side question' })).toBeVisible();
  await foot.getByRole('button', { name: 'Remove quote' }).click();

  await open();
  await page.locator('#question-input').click();
  await page.keyboard.type('Is that this?');
  await select(page, passage, 260);
  await expect(ask).toHaveText('Add to your question');
  await ask.click();
  await expect(foot.getByRole('textbox', { name: 'Follow-up question' })).toBeVisible();
  await page.locator('#question-input').click();
  await page.keyboard.press('Enter');
  await expect(thread.locator('.reply .asked-passage')).toContainText('This is the core reason');
  expect(errors).toEqual([]);
});
