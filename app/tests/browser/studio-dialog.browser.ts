import { test, expect, editorText } from './fixture';
import type { Page } from '@playwright/test';

async function openStudio(page: Page) {
  await page.locator('#open-course').click();
  return { panel: page.locator('#course-studio'), box: page.locator('#studio-input') };
}

async function say(page: Page, text: string) {
  await page.locator('#studio-input').click();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}

/** Lets a test hand Studio an event as the host's stream would, at the moment it chooses. */
async function events(page: Page) {
  await page.addInitScript(() => {
    const add = EventSource.prototype.addEventListener;
    EventSource.prototype.addEventListener = function (this: EventSource, type: string, listener: any, options?: any) {
      if (type === 'studio') (window as any).studioEvent = listener;
      return add.call(this, type, listener, options);
    } as typeof add;
  });
  return (method: string, params: unknown) =>
    page.evaluate((data) => (window as any).studioEvent({ data }), JSON.stringify({ method, params }));
}

test('a request that arrives while the learner types leaves the caret alone, and typing on never approves it', async ({ page, course }) => {
  const emit = await events(page);
  const { errors } = await course('studio_browser_fixture');
  const { panel, box } = await openStudio(page);
  const response = page.waitForResponse((r) => r.url().includes('/api/studio/messages'));
  await say(page, 'wait for me');
  const { thread, turn } = await (await response).json();
  await expect(panel.locator('.working')).toBeVisible();
  const decisions: unknown[] = [];
  await page.route('**/api/studio/requests/**', async (route) => {
    decisions.push(route.request().postDataJSON());
    await route.fulfill({ json: {} });
  });
  await box.click();
  await page.keyboard.type('also add');
  await emit('studio/request', { id: 'r1', method: 'item/commandExecution/requestApproval', params: { threadId: thread, turnId: turn, command: 'touch ../notes' } });
  const request = panel.getByRole('group', { name: 'Codex wants to run a command' });
  await expect(request).toBeVisible();
  await page.keyboard.type(' the solutions');
  expect(await editorText(box)).toBe('also add the solutions');
  expect(decisions).toEqual([]);
  await request.getByRole('button', { name: 'Decline' }).click();
  await expect(request).toHaveCount(0);
  expect(decisions).toEqual([{ decision: 'decline' }]);
  await expect(box).toBeFocused();
  expect(errors).toEqual([]);
});

test('a request stays in view while the learner reads back, and a button returns to the end', async ({ page, course }) => {
  const { errors } = await course('studio_browser_fixture');
  const { panel } = await openStudio(page);
  for (let i = 0; i < 9; i++) {
    await say(page, `message ${i}`);
    await expect(panel.locator('.said-by-codex')).toHaveCount(i + 1);
  }
  await say(page, 'please approve this');
  const request = panel.getByRole('group', { name: 'Codex wants to run a command' });
  const toEnd = panel.getByRole('button', { name: 'Scroll to the end' });
  await expect(request).toBeInViewport({ ratio: 1 });
  await expect(panel.locator('.user').last()).toBeInViewport({ ratio: 1 });
  await expect(toEnd).toHaveCount(0);
  await panel.locator('.transcript').hover({ position: { x: 20, y: 500 } });
  await page.mouse.wheel(0, -900);
  await expect(toEnd).toBeVisible();
  await expect(request).toBeInViewport({ ratio: 1 });
  await toEnd.click();
  await expect(panel.locator('.user').last()).toBeInViewport({ ratio: 1 });
  await expect(toEnd).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a message shows at once and only once, and a Stop that fails says so', async ({ page, course }) => {
  const { errors } = await course('studio_browser_fixture');
  const { panel, box } = await openStudio(page);
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route('**/api/studio/messages*', async (route) => {
    await held;
    await route.continue();
  });
  await say(page, 'wait for me');
  await expect(panel.locator('.user .said')).toHaveText('wait for me');
  await expect(panel.locator('.working')).toBeVisible();
  await expect(panel.locator('.welcome')).toHaveCount(0);
  await page.keyboard.type('and then this');
  release();
  await expect(panel.locator('.chat')).toHaveCount(1);
  await expect(panel.locator('.user .said')).toHaveText(['wait for me']);
  expect(await editorText(box)).toBe('and then this');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');

  let answer = () => {};
  const asked = new Promise<void>((done) => (answer = done));
  await page.route('**/interrupt*', async (route) => {
    await asked;
    await route.fulfill({ status: 500, json: { error: { code: 'studio_failed', message: 'no answer' } } });
  });
  await panel.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(panel.locator('.working')).toContainText('Stopping…');
  answer();
  await expect(page.getByText('Codex could not be stopped: no answer')).toBeVisible();
  await page.unroute('**/interrupt*');
  await panel.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(panel.locator('.ended')).toHaveText('Stopped');
  expect(errors).toEqual([]);
});

test('what the learner adds while Codex works shows at once, and once when Codex has it', async ({ page, course }) => {
  const emit = await events(page);
  const { errors } = await course('studio_browser_fixture');
  const { panel } = await openStudio(page);
  const response = page.waitForResponse((r) => r.url().includes('/api/studio/messages'));
  await say(page, 'wait for me');
  const { thread, turn } = await (await response).json();
  const said = panel.locator('.user .said');
  await expect(panel.locator('.working')).toBeVisible();
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route('**/api/studio/messages*', async (route) => {
    await held;
    await route.fulfill({ json: { thread, turn, steered: true } });
  });
  await say(page, 'also this');
  await expect(said).toHaveText(['wait for me', 'also this']);
  release();
  await expect(panel.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  // The host has it, and Codex reads it once its step is done; a second one can follow meanwhile.
  await say(page, 'and that');
  await expect(said).toHaveText(['wait for me', 'also this', 'and that']);
  for (const [id, text] of [['e1', 'also this'], ['e2', 'and that']])
    await emit('item/completed', { threadId: thread, turnId: turn, item: { type: 'userMessage', id, content: [{ type: 'text', text }] } });
  await expect(said).toHaveText(['wait for me', 'also this', 'and that']);
  expect(errors).toEqual([]);
});

test('a file named in an unsent message is still sent as that file after a reload', async ({ page, course }) => {
  const { errors } = await course('studio_browser_fixture');
  const { panel, box } = await openStudio(page);
  await panel.locator('input[type=file]:not([accept])').setInputFiles({ name: 'problem set.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await expect(box.locator('.cm-chip-mention')).toHaveText('@inputs/problem set.pdf');
  await page.reload();
  await openStudio(page);
  await expect(box.locator('.cm-chip-mention')).toHaveText('@inputs/problem set.pdf');
  const request = page.waitForRequest((r) => r.url().includes('/api/studio/messages'));
  await box.click();
  await page.keyboard.press('Enter');
  const body = (await request).postDataJSON();
  expect(body.mentions).toEqual([expect.objectContaining({ name: 'problem set.pdf' })]);
  expect(body.chips).toBeUndefined();
  await expect(panel.locator('.said-by-codex')).toHaveText('done');
  expect(errors).toEqual([]);
});

test('the arrows step through sent messages both ways, and leave an edited one alone', async ({ page, course }) => {
  const { errors } = await course('studio_browser_fixture');
  const { panel, box } = await openStudio(page);
  for (const [i, text] of ['first', 'second', 'third'].entries()) {
    await say(page, text);
    await expect(panel.locator('.said-by-codex')).toHaveCount(i + 1);
  }
  await box.click();
  const press = async (key: string) => (await page.keyboard.press(key), editorText(box));
  expect(await press('ArrowUp')).toBe('third');
  expect(await press('ArrowUp')).toBe('second');
  expect(await press('ArrowUp')).toBe('first');
  expect(await press('ArrowUp')).toBe('first');
  expect(await press('ArrowDown')).toBe('second');
  expect(await press('ArrowDown')).toBe('third');
  expect(await press('ArrowDown')).toBe('');
  await press('ArrowUp');
  await page.keyboard.type(' again');
  expect(await press('ArrowUp')).toBe('third again');
  expect(errors).toEqual([]);
});

test("Studio's model button names the teacher's model and effort until it has its own", async ({ page, course }) => {
  const models = ['a', 'b'].map((id) => ({ id, name: `Model ${id.toUpperCase()}`, description: '', default: id === 'a', efforts: ['low', 'medium', 'high'], tiers: [] }));
  await page.route('**/api/settings', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), model: 'b', effort: 'high' } });
  });
  const { errors } = await course('studio_browser_fixture');
  await page.route('**/api/models', (route) => route.fulfill({ json: { models } }));
  await openStudio(page);
  await expect(page.locator('#studio-model')).toHaveText('Model B · High');
  expect(errors).toEqual([]);
});
