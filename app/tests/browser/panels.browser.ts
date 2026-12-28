import { test, expect, dragSelect } from './fixture';

test('filtering finds folded sources and keeps the search and order across a visit to the reader', async ({ page, course }) => {
  const { errors } = await course('demo_course_fixture');
  await page.locator('#toggle-source').click();
  const list = page.locator('.source-list');
  const filter = list.getByRole('searchbox', { name: 'Filter sources' });
  const sort = list.getByRole('combobox', { name: 'Sort sources' });
  const names = list.locator('li .name');
  await list.locator('summary').filter({ hasText: 'Used in this section' }).click();
  await expect(names.first()).toBeHidden();
  await filter.fill('PPTX lecture');
  await expect(names).toHaveText(['lecture-2.pdf']);
  await expect(names.first()).toBeVisible();
  await filter.fill('absent');
  await expect(list.getByRole('status')).toHaveText('No sources match your search.');
  await filter.clear();
  await sort.selectOption({ label: 'Name Z–A' });
  await expect(names).toHaveText(['notes.md', 'lecture-2.pdf']);
  await sort.selectOption({ label: 'Name A–Z' });
  await expect(names).toHaveText(['lecture-2.pdf', 'notes.md']);
  await filter.fill('MD');
  await expect(names).toHaveText(['notes.md']);
  await names.first().click();
  await page.getByRole('button', { name: /^All sources/ }).click();
  await expect(filter).toHaveValue('MD');
  await expect(sort).toHaveValue('asc');
  await expect(list.locator('[aria-current="true"]')).toContainText('notes.md');
  expect(errors).toEqual([]);
});

test('keyboard focus reveals note actions and a written highlight still asks before deletion', async ({ page, course }) => {
  const { errors } = await course('navigation_browser_fixture');
  await page.getByRole('button', { name: 'Start lesson' }).click();
  const paragraph = page.locator('.lesson-body p').filter({ hasText: 'This is a complete lesson paragraph' }).nth(5);
  await dragSelect(page, paragraph);
  await page.getByRole('button', { name: 'Highlight', exact: true }).click();
  await page.locator('#toggle-notes').click();
  const item = page.locator('.notes-panel .item.highlight');
  await page.mouse.move(0, 0);
  await expect(item.locator('.actions')).toHaveCSS('opacity', '0');
  await item.getByRole('button', { name: 'Go to' }).focus();
  await expect(item.locator('.actions')).toHaveCSS('opacity', '1');
  await page.keyboard.press('Tab');
  await expect(item.getByRole('button', { name: 'Add note' })).toBeFocused();
  await page.keyboard.press('Enter');
  const edit = item.getByRole('textbox', { name: 'Note' });
  await edit.fill('Compare the two paths');
  await edit.press('Control+Enter');
  await expect(item).toContainText('Compare the two paths');
  await item.getByRole('button', { name: 'Delete' }).click();
  await item.getByRole('group', { name: 'Delete this note?' }).getByRole('button', { name: 'Cancel' }).click();
  await expect(item).toContainText('Compare the two paths');
  expect(errors).toEqual([]);
});

test("a section note shows its words with its actions beside them, and no heading", async ({ page, course }) => {
  const { errors } = await course('navigation_browser_fixture');
  await page.getByRole('button', { name: 'Start lesson' }).click();
  await page.locator('#toggle-notes').click();
  await page.locator('#section-note').click();
  await page.keyboard.type('Look at this again');
  await page.keyboard.press('Control+Enter');
  const item = page.locator('.notes-panel .item.note');
  await expect(item.locator('.text')).toHaveText('Look at this again');
  await expect(item.locator('.kind')).toHaveClass(/visually-hidden/);
  const words = (await item.locator('.text').boundingBox())!;
  const actions = (await item.locator('.actions').boundingBox())!;
  expect(Math.abs(words.y + words.height / 2 - actions.y - actions.height / 2)).toBeLessThan(4);
  await item.hover();
  await item.getByRole('button', { name: 'Edit' }).click();
  await expect(item.getByRole('textbox', { name: 'Note' })).toBeVisible();
  await expect(item.locator('.text')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the ways out of an open question work while its empty box is being written in', async ({ page, course }) => {
  const { errors } = await course('navigation_browser_fixture');
  await page.getByRole('button', { name: 'Start lesson' }).click();
  const paragraph = page.locator('.lesson-body p').filter({ hasText: 'This is a complete lesson paragraph' }).nth(5);
  await dragSelect(page, paragraph);
  await page.getByRole('button', { name: 'Ask about this passage' }).click();
  const foot = page.locator('#branch-panel .panel-foot');
  const box = page.locator('#question-input');
  await box.click();
  await page.keyboard.type('Why is this so?');
  await page.keyboard.press('Enter');
  const back = foot.getByRole('button', { name: 'Back to the passage' });
  const all = foot.getByRole('button', { name: 'All questions' });
  const tools = foot.getByRole('button', { name: 'Attach images' });

  // Pressed slowly, as by hand: the box must not shrink and move the button away before the press ends.
  const press = async (button: typeof back) => {
    await box.click();
    await expect(tools).toBeVisible();
    const at = (await button.boundingBox())!;
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(150);
    // A pressed button sinks by a pixel.
    expect(Math.abs((await button.boundingBox())!.y - at.y)).toBeLessThan(3);
    await page.mouse.up();
  };

  const returned = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/return'));
  await press(back);
  expect((await returned).ok()).toBe(true);
  // Once the press is over, the empty box rests again.
  await expect(tools).toBeHidden();
  await press(all);
  await expect(all).toHaveCount(0);
  await expect(tools).toBeHidden();
  expect(errors).toEqual([]);
});
