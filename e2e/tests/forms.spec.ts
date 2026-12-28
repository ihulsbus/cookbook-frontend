import { expect, Page, test } from '@playwright/test';
import { createRecipe, logIn, unique } from './support';

test('keeps a new recipe that was not created yet', async ({ browser }) => {
  const { page } = await logIn(browser, 'alice');
  await page.goto('/app/recipes');
  await openNewRecipe(page);
  await page.getByLabel('Description').fill('Grandma told me this one');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('link', { name: 'Ingredients' }).first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ingredients' })).toBeVisible();
  await page.getByRole('link', { name: 'Recipes' }).first().click();
  await openNewRecipe(page);
  await expect(page.getByLabel('Description')).toHaveValue('Grandma told me this one');

  // Enter in a field creates it, but goes to the title first when that is missing.
  await page.getByLabel('Servings').press('Enter');
  await expect(page.getByLabel('Title')).toBeFocused();
  await page.getByLabel('Title').fill(unique('Pie'));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Edit recipe' })).toBeVisible();
});

test('goes to the first wrong field, and says what is wrong with it', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  await page.goto(`/app/recipes/${await createRecipe(session, unique('Bread'))}/edit`);

  const save = page.getByRole('button', { name: 'Save', exact: true });
  const servings = page.getByLabel('Servings');
  await servings.fill('');
  await save.click();
  await expect(servings).toBeFocused();
  await expect(servings).toHaveAccessibleDescription('Enter at least 1 serving.');
  await servings.fill('2');

  await page.getByLabel('Cooking time').fill('10');
  await save.click();
  const cuisine = page.getByRole('combobox', { name: 'Cuisine' });
  await expect(cuisine).toBeFocused();
  await expect(cuisine).toHaveAccessibleDescription(/Needed to save/);
  await page.getByLabel('Cooking time').fill('');

  await page.getByRole('button', { name: 'Delete step 1' }).click();
  await save.click();
  await expect(page.getByText('Add at least one step.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add step' })).toBeFocused();
});

test('adds an ingredient with Enter, once', async ({ browser }) => {
  const { page } = await logIn(browser, 'alice');
  await page.goto('/app/ingredients');
  await page.getByRole('button', { name: /New$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'New ingredient' });
  const name = unique('Leek');
  await dialog.getByLabel('Name').fill(name);

  let requests = 0;
  await page.route('**/ingredient*', async route => {
    if (route.request().method() === 'POST') {
      requests++;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    await route.fallback();
  });
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Created ingredient')).toBeVisible();
  expect(requests).toBe(1);

  await page.getByRole('searchbox', { name: 'Search ingredients' }).fill(name);
  await expect(page.getByRole('status').filter({ hasText: /\d ingredients? found/ })).toBeAttached();
});

test('adds an ingredient to a recipe with Enter', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  await page.goto(`/app/recipes/${await createRecipe(session, unique('Bread'))}/edit`);
  await page.getByRole('button', { name: /Add$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Add ingredient' });
  const ingredient = dialog.getByRole('combobox', { name: 'Ingredient' });
  const name = unique('Flour');
  await ingredient.fill(name);
  await page.getByRole('option', { name: `Create "${name}"` }).click();
  await expect(page.getByRole('alert').filter({ hasText: name })).toBeVisible();

  await dialog.getByLabel('Amount').fill('3');
  await page.keyboard.press('Enter');
  const unit = dialog.getByRole('combobox', { name: 'Unit' });
  await expect(unit).toBeFocused();
  await expect(unit).toHaveAccessibleDescription('Choose a unit.');
  await dialog.getByLabel('Amount').fill('');
  await dialog.getByLabel('Note').fill('sifted');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: name })).toContainText('sifted');
});

test('tries again when a page could not be loaded', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  const name = unique('Bread');
  const id = await createRecipe(session, name);
  await page.goto('/app/recipes');
  await expect(page.getByRole('main').getByRole('link').first()).toBeVisible();

  const heading = (text: string) => page.getByRole('main').getByRole('heading', { name: text });
  for (const [path, loaded] of [
    ['/app/home', page.getByRole('main').getByRole('link', { name })],
    ['/app/recipes', page.getByRole('main').getByRole('link', { name })],
    [`/app/recipes/${id}`, heading(name)],
    [`/app/recipes/${id}/edit`, page.getByRole('textbox', { name: 'Step 1' })],
    ['/app/ingredients/units', page.getByRole('cell', { name: 'Gram (g)' })],
  ] as const) {
    await page.route(/\/(bff|unit)\b/, route => (['fetch', 'xhr'].includes(route.request().resourceType()) ? route.fulfill({ status: 500 }) : route.fallback()));
    await page.goto(path);
    const retry = page.getByRole('main').getByRole('button', { name: 'Try again' });
    await expect(retry, path).toBeVisible();
    await page.unrouteAll();
    await retry.click();
    await expect(loaded, path).toBeVisible();
    await expect(retry).toBeHidden();
  }

  // Only the options of a field.
  await page.route(/\/metadata\//, route => route.fulfill({ status: 500 }));
  await page.goto(`/app/recipes/${id}/edit`);
  await expect(page.getByText('The cuisines, difficulty levels, categories and tags could not be loaded.')).toBeVisible();
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeHidden();
  await page.getByRole('combobox', { name: 'Cuisine' }).click();
  await expect(page.getByRole('option').first()).toBeVisible();
});

test('keeps the recipes on the page while searching', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  const name = unique('Bread');
  await createRecipe(session, name);
  await page.goto('/app/recipes');
  const card = page.getByRole('main').getByRole('link', { name });
  await expect(card).toBeVisible();

  await page.route(/[?&]q=/, async route => {
    if (['fetch', 'xhr'].includes(route.request().resourceType())) {
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
    await route.fallback();
  });
  await page.getByRole('searchbox', { name: 'Search' }).fill(name);
  await expect(page.locator('[aria-busy="true"]')).toBeVisible();
  await expect(card).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /\d recipes? found/ })).toBeAttached();
  await expect(card).toBeVisible();
});

test('shows errors away from the buttons, until they are closed', async ({ browser }) => {
  const session = await logIn(browser, 'alice');
  const { page } = session;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/app/recipes/${await createRecipe(session, unique('Bread'))}/edit`);
  await page.getByLabel('Name', { exact: true }).fill('Toast');
  await expect(page.getByRole('textbox', { name: 'Step 1' })).toHaveText('Mix everything');
  await page.route('**', route => (route.request().method() === 'PUT' ? route.fulfill({ status: 500 }) : route.fallback()));
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Save anyway' }).click();

  const error = page.getByRole('alert').filter({ hasText: 'could not be saved' });
  await expect(error).toBeVisible();
  await page.waitForTimeout(4000); // other messages are gone after 3 seconds
  const message = (await error.boundingBox())!;
  const tabs = (await page.getByRole('navigation', { name: 'Main' }).last().boundingBox())!;
  expect(message.y).toBeGreaterThan(400);
  expect(message.y + message.height).toBeLessThanOrEqual(tabs.y);
  await error.getByRole('button').click();
  await expect(error).toBeHidden();
});

test('has a heading on the start and profile pages', async ({ browser }) => {
  const visitor = await browser.newPage();
  await visitor.goto('/');
  await expect(visitor.getByRole('heading', { level: 1, name: 'Welcome' })).toBeVisible();

  const { page } = await logIn(browser, 'alice');
  await page.goto('/app/profile');
  await expect(page.getByRole('heading', { level: 1, name: 'Profile' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Appearance', 'Households']);
});

async function openNewRecipe(page: Page): Promise<void> {
  await page.getByRole('main').getByRole('button', { name: /New$/ }).click();
  await expect(page.getByRole('dialog', { name: 'New recipe' })).toBeVisible();
}
