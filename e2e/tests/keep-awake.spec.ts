import { expect, Page, test } from '@playwright/test';
import { createRecipe, logIn, unique } from './support';

/** How many locks that keep the screen on the page has now. */
const locks = (page: Page) => page.evaluate(() => (window as unknown as { locks: WakeLockSentinel[] }).locks.filter(({ released }) => !released).length);

test('keeps the screen on while viewing a recipe, also after a reload', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  // A browser without a window refuses it by default.
  await page.context().grantPermissions(['screen-wake-lock']);
  await page.addInitScript(() => {
    const held: WakeLockSentinel[] = [];
    Object.assign(window, { locks: held });
    const request = navigator.wakeLock.request.bind(navigator.wakeLock);
    navigator.wakeLock.request = async type => {
      const lock = await request(type);
      held.push(lock);
      return lock;
    };
  });
  await page.goto(`/app/recipes/${await createRecipe(alice, unique('Risotto'))}`);
  const toggle = page.getByRole('switch', { name: 'Keep screen on' });
  await expect(toggle).not.toBeChecked();
  expect(await locks(page)).toBe(0);

  await toggle.click();
  await expect.poll(() => locks(page)).toBe(1);
  await page.reload();
  await expect(toggle).toBeChecked();
  await expect.poll(() => locks(page)).toBe(1);

  // Changing the servings stays on the recipe.
  await page.getByRole('button', { name: 'More servings' }).click();
  await expect(page).toHaveURL(/servings=3/);
  expect(await locks(page)).toBe(1);

  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL('/app/recipes');
  await expect.poll(() => locks(page)).toBe(0);
});
