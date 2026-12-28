import { test, expect, dragSelect, untilStill } from './fixture';

test('dragging blank paper moves a PDF source, and dragging text still selects it', async ({ page, course }) => {
  const { errors } = await course('demo_course_fixture');
  await page.getByRole('button', { name: 'View source p. 2' }).first().click();
  await expect(page.locator('.pdf-page.cited canvas')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Zoom in' }).click();

  const pages = page.locator('.pages');
  const line = page.locator('.pdf-page.cited .textLayer span').first();
  await expect(line).toBeAttached();
  await untilStill(pages, (node) => node.scrollTop);
  const at = () => pages.evaluate((node) => ({ left: node.scrollLeft, top: node.scrollTop }));
  const view = (await pages.boundingBox())!;
  // The lower half of the fixture's pages is blank.
  const x = view.x + view.width / 2;
  const y = view.y + view.height * 0.75;

  const before = await at();
  await page.mouse.move(x, y);
  await expect(pages).toHaveCSS('cursor', 'grab');
  await page.mouse.down();
  await page.mouse.move(x - 60, y - 150, { steps: 5 });
  await expect(pages).toHaveCSS('cursor', 'grabbing');
  await page.mouse.up();
  const after = await at();
  expect(Math.abs(after.left - before.left - 60)).toBeLessThanOrEqual(2);
  expect(Math.abs(after.top - before.top - 150)).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => window.getSelection()!.toString())).toBe('');

  // Let go: moving the mouse no longer moves the page.
  await page.mouse.move(x, y);
  expect(await at()).toEqual(after);

  expect((await dragSelect(page, line, 200)).trim().length).toBeGreaterThan(5);
  await expect(page.getByRole('toolbar', { name: 'Selected passage' })).toBeVisible();

  // Highlight it, then end a drag on the highlight: that is not a click on it.
  await page.getByRole('button', { name: 'Highlight', exact: true }).click();
  await expect(page.getByRole('toolbar', { name: 'Selected passage' })).toBeHidden();
  const box = (await line.boundingBox())!;
  const mark = { x: box.x + 40, y: box.y + box.height / 2 };
  await page.mouse.click(mark.x, mark.y);
  await expect(page.getByRole('toolbar', { name: 'Your highlight' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('toolbar', { name: 'Your highlight' })).toBeHidden();
  // Start on the blank margin beside the line; sideways, a small drag keeps the highlight under the pointer.
  await pages.evaluate((node) => (node.scrollLeft = 0));
  const shifted = (await line.boundingBox())!;
  await page.mouse.move(shifted.x - 25, shifted.y + shifted.height / 2);
  await page.mouse.down();
  // Pulling right at the left edge cannot scroll further, so the pointer reaches the highlight.
  await page.mouse.move(shifted.x + 40, shifted.y + shifted.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  await expect(page.getByRole('toolbar', { name: 'Your highlight' })).toBeHidden();
  expect(errors).toEqual([]);
});
