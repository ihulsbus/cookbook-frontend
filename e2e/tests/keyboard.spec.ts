import { expect, Page, test } from '@playwright/test';
import { createRecipe, expectSuccess, logIn, Session, unique } from './support';

test('closes a dialog with Escape, and goes back to the button that opened it', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  const id = await createRecipe(session, unique('Bread'));

  for (const [path, name] of [
    [`/app/recipes/${id}`, 'Share'],
    [`/app/recipes/${id}/edit`, 'Add section'],
    ['/app/recipes', 'New'],
    ['/app/ingredients', 'New'],
  ]) {
    await page.goto(path);
    const button = page.getByRole('main').getByRole('button', { name }).first();
    await button.click();
    const dialog = page.locator('.p-dialog');
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(600); // the opening animation
    await page.keyboard.press('Escape');
    await expect(dialog, `${name} on ${path}`).toBeHidden({ timeout: 1000 });
    await expect(button).toBeFocused();
  }
});

test('moves through the steps of a recipe with Tab', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  await page.goto(`/app/recipes/${await createRecipe(session, unique('Bread'))}/edit`);

  const step = page.getByRole('textbox', { name: 'Step 1' });
  await step.click();
  await page.keyboard.press('Tab');
  await expect(step).not.toBeFocused();
  await expect(step).toHaveText('Mix everything');
  await expect(page.getByRole('main').getByRole('button', { name: 'Delete', exact: false }).last()).toBeFocused();
});

test('puts a deleted step back', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  await page.goto(`/app/recipes/${await createRecipe(session, unique('Bread'))}/edit`);

  await page.getByRole('button', { name: 'Delete step 1' }).click();
  await expect(page.getByText('No steps yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add step' })).toBeFocused();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('textbox', { name: 'Step 1' })).toHaveText('Mix everything');
  await expect(page.getByRole('textbox', { name: 'Step 1' })).toBeFocused();
});

test('keeps the search and the place in the list when going back', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  const name = unique('Stew');
  for (let i = 0; i < 9; i++) {
    await createRecipe(session, `${name} ${i}`);
  }
  await page.setViewportSize({ width: 700, height: 600 });
  const list = `/app/recipes?scope=mine&q=${encodeURIComponent(name)}`;
  await page.goto(list);
  const cards = page.getByRole('main').getByRole('link', { name });
  await expect(cards).toHaveCount(9);

  for (const goBack of [() => page.getByRole('button', { name: 'Back' }).click(), () => page.goBack()]) {
    await cards.last().scrollIntoViewIfNeeded();
    const place = await scrollTop(page);
    expect(place).toBeGreaterThan(0);
    await cards.last().click();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    await goBack();
    await expect(cards).toHaveCount(9);
    expect(new URL(page.url()).searchParams.get('q')).toBe(name);
    await expect.poll(() => scrollTop(page)).toBe(place);
  }
});

test('scrolls a page with the keyboard as soon as it opens', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  await page.setViewportSize({ width: 700, height: 400 });
  await page.goto(`/app/recipes/${await createRecipe(session, unique('Bread'))}`);
  await expect(page.getByText('Mix everything')).toBeAttached();
  await page.keyboard.press('PageDown');
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(0);
});

// In a wide font, because the width of the system's font differs: Verdana on a Mac, DejaVu Sans on Linux.
const LARGE_TEXT = 'html { font-size: 200% !important } :not(.pi) { font-family: Verdana, "DejaVu Sans", sans-serif !important }';

test('fits large text on a phone', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  const id = await createRecipe(session, unique('Bread'));
  await addTag(session, id, unique('Sinterklaaspakjesavond'.repeat(3)));
  await page.goto(`/app/recipes/${id}`);
  await page.getByRole('button', { name: 'Share' }).click();
  await page.getByLabel('Username or email address').fill('bob');
  await page.getByRole('dialog').getByRole('button', { name: 'Add' }).click();
  await expect(page.getByRole('button', { name: /^Stop sharing/ })).toBeVisible();

  // The home page greets with the longest word in the afternoon.
  await page.addInitScript(() => (Date.prototype.getHours = () => 15));
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/app/home', '/app/recipes', `/app/recipes/${id}?servings=12`, `/app/recipes/${id}`, `/app/recipes/${id}/edit`, '/app/ingredients', '/app/profile']) {
      await page.goto(path);
      await page.addStyleTag({ content: LARGE_TEXT });
      await expect(page.getByRole('main').locator('h1, .p-card').first()).toBeVisible();
      await expect.poll(() => page.getByRole('main').evaluate(main => main.scrollWidth), path).toBeLessThanOrEqual(width);
    }
    await page.goto(`/app/recipes/${id}`);
    await page.addStyleTag({ content: LARGE_TEXT });
    await page.getByRole('button', { name: 'Share' }).click();
    await expect(page.getByRole('button', { name: /^Stop sharing/ })).toBeVisible();
    expect(await page.locator('.p-dialog-content').evaluate(content => content.scrollWidth - content.clientWidth)).toBe(0);
  }
});

/** Puts a new tag on a recipe that has no other details yet. */
async function addTag({ api }: Session, recipeId: string, name: string): Promise<void> {
  const [cuisines, levels] = await Promise.all(['cuisinetype', 'difficultylevel'].map(async path => (await (await api.get(`metadata/${path}`)).json()) as { data: object[] }));
  const created = await api.post('metadata/tag', { data: { name } });
  await expectSuccess(created);
  const metadata = { cuisine_type: cuisines.data[0], difficulty_level: levels.data[0], categories: [], tags: [await created.json()], serving_count: 2 };
  await expectSuccess(await api.put(`bff/recipe/${recipeId}`, { data: { metadata } }));
}

function scrollTop(page: Page): Promise<number> {
  return page.getByRole('main').evaluate(main => Math.round(main.scrollTop));
}
