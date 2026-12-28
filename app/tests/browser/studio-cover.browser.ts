import { test, expect } from './fixture';

test("Studio's cover wears the colour the library gave the course, not the one its title picks", async ({ page, course }) => {
  // The title "Waves" picks another ink; the library gives this one when a course already wears that.
  await page.route('**/api/library', async (route) => {
    const response = await route.fetch();
    const library = await response.json();
    for (const entry of library.courses) entry.ink = 6;
    await route.fulfill({ response, json: library });
  });
  const { errors } = await course('studio_browser_fixture');
  await page.locator('#open-course').click();
  const ink = (selector: string) => page.locator(selector).evaluate((el) => getComputedStyle(el).getPropertyValue('--course-ink').trim());
  await expect.poll(() => ink('#switch-course')).toContain('#9a3f36');
  await expect.poll(() => ink('#course-studio .cover .cover')).toBe(await ink('#switch-course'));
  expect(errors).toEqual([]);
});
