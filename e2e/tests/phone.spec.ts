import { expect, test } from '@playwright/test';
import { createRecipe, logIn, unique } from './support';

test('searches and filters on a phone', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  const name = unique('Ramen');
  await createRecipe(session, name);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/recipes');

  const search = page.getByRole('searchbox', { name: 'Search' });
  await search.fill(name);
  await expect(page.getByRole('link', { name })).toBeVisible();
  await search.fill(`${name} without results`);
  await expect(page.getByText('No recipes found.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByRole('link').filter({ has: page.getByRole('heading', { level: 2 }) }).first()).toBeVisible();

  // Pushing the drawer away with a finger.
  await page.getByRole('button', { name: /Filters$/ }).click();
  const drawer = page.locator('.p-drawer');
  await expect(drawer).toBeVisible();
  await page.waitForTimeout(600); // the opening animation
  const touch = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: 600 }] });
  await send('touchStart', 280);
  for (let x = 260; x >= 80; x -= 20) {
    await send('touchMove', x);
  }
  expect((await drawer.boundingBox())?.x).toBeLessThan(-100);
  await send('touchEnd');
  await expect(drawer).toBeHidden();
});

test('puts Cancel and Save at the top of a form on a phone', async ({ browser }) => {
  const { page } = await logIn(browser, 'alice');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/app/recipes');
  await page.getByRole('button', { name: 'New' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New recipe' });
  await page.waitForTimeout(600); // the opening animation

  const [cancel, title, create, field] = await Promise.all(
    [dialog.getByRole('button', { name: 'Cancel' }), dialog.locator('.p-dialog-title'), dialog.getByRole('button', { name: 'Create' }), dialog.getByLabel('Name')].map(async part => (await part.boundingBox())!),
  );
  expect(cancel.x + cancel.width).toBeLessThanOrEqual(title.x);
  expect(title.x + title.width).toBeLessThanOrEqual(create.x);
  expect(Math.abs(cancel.y - create.y)).toBeLessThan(2);
  expect(cancel.y + cancel.height).toBeLessThan(field.y);
});

test('leaves the height for the recipe when editing on a phone on its side', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  await page.setViewportSize({ width: 844, height: 390 });
  const id = await createRecipe(session, unique('Bread'));
  await page.goto(`/app/recipes/${id}/edit`);
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
  await expect(page.locator('app-header')).toBeHidden();
  expect((await page.locator('.edit-bar').boundingBox())!.height).toBeLessThan(60);

  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('app-header')).toBeVisible();
});

test('can be used while a dialog fades out', async ({ browser }) => {
  const { page } = await logIn(browser, 'alice');
  await page.goto('/app/recipes');
  await page.getByRole('button', { name: 'New' }).first().click();
  await page.waitForTimeout(600); // the opening animation
  const search = (await page.getByRole('searchbox', { name: 'Search' }).boundingBox())!;
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelector('.p-dialog-leave-active'));
  await page.mouse.click(search.x + search.width / 2, search.y + search.height / 2);
  await expect(page.locator('.p-dialog')).toBeHidden();
  await expect(page.getByRole('searchbox', { name: 'Search' })).toBeFocused();
});

test('keeps still for people who asked for less motion', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  const id = await createRecipe(session, unique('Bread'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/app/recipes');
  await page.getByRole('button', { name: 'New' }).first().click();
  await expect(page.locator('.p-ink').first()).toBeHidden();
  await page.route(/\/api\/v2\/bff\//, () => undefined); // keeps loading
  await page.goto(`/app/recipes/${id}`);
  await expect(page.locator('.p-skeleton').first()).toBeVisible();
  expect(await page.locator('.p-skeleton').first().evaluate(block => getComputedStyle(block, '::after').animationName)).toBe('none');
});
