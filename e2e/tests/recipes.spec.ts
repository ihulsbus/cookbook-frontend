import { expect, Page, test } from '@playwright/test';
import { createRecipe, expectSuccess, logIn, unique } from './support';

test('logs in, and shows nothing to visitors who have not', async ({ browser, page: visitor }) => {
  await visitor.goto('/app/recipes');
  await expect(visitor.getByRole('button', { name: 'Login' })).toBeVisible();

  const { page } = await logIn(browser, 'alice');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Alice');
});

test('creates a recipe with ingredients and instructions', async ({ browser }) => {
  const { page } = await logIn(browser, 'alice');
  const recipe = unique('Tomato soup');
  const ingredient = unique('Tomato');

  await page.goto('/app/recipes');
  await page.getByRole('button', { name: 'New' }).click();
  await page.getByLabel('Title').fill(recipe);
  await page.getByLabel('Description').fill('Soup for a cold day');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { name: 'Edit recipe' })).toBeVisible();

  await addNewIngredient(page, ingredient, '400', 'Gram');
  await page.getByRole('button', { name: 'Add step' }).click();
  await stepEditor(page, 1).fill('Chop the tomatoes');
  await page.getByRole('button', { name: 'Add step' }).click();
  await stepEditor(page, 2).fill('Boil for ten minutes');
  await save(page);

  await expect(page.getByRole('heading', { level: 1, name: recipe })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Soup for a cold day')).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: ingredient })).toContainText('400 g');
  await expect(page.getByText('Chop the tomatoes')).toBeVisible();
  await expect(page.getByText('Boil for ten minutes')).toBeVisible();
});

test('keeps the changes to a recipe after a reload', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const id = await createRecipe(alice, unique('Bread'));
  const renamed = unique('Sourdough bread');

  await page.goto(`/app/recipes/${id}`);
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Name').fill(renamed);
  await page.getByLabel('Servings').fill('6');
  await stepEditor(page, 1).fill('Knead the dough');
  await save(page);

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: renamed })).toBeVisible();
  await expect(page.getByText('6 servings')).toBeVisible();
  await expect(page.getByText('Knead the dough')).toBeVisible();
  await expect(page.getByText('Mix everything')).toBeHidden();
});

test('no longer shows a deleted recipe', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const name = unique('Burnt toast');
  const id = await createRecipe(alice, name);
  await findRecipe(page, name);
  await expect(page.getByRole('link', { name })).toBeVisible();

  // Through the API until the app can delete recipes (KIT-53).
  await expectSuccess(await alice.api.delete(`recipe/${id}`));

  await findRecipe(page, name);
  await expect(page.getByText('No recipes found.')).toBeVisible();
  await page.goto(`/app/recipes/${id}`);
  await expect(page.getByText('recipe not found')).toBeVisible();
});

test('shares a recipe with someone who can read but not change it', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const bob = await logIn(browser, 'bob');
  const name = unique('Secret sauce');
  const id = await createRecipe(alice, name);

  await bob.page.goto(`/app/recipes/${id}`);
  await expect(bob.page.getByText('recipe not found')).toBeVisible();

  // Through the API until the app has a share dialog (KIT-62).
  await expectSuccess(await alice.api.put(`recipe/${id}/shares`, {
    data: { target_type: 'user', target_id: bob.userId, permission: 'read' },
  }));

  // The other services hear about the share a moment later, through RabbitMQ.
  await expect(async () => {
    await bob.page.reload();
    await expect(bob.page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await expect(bob.page.getByText('Mix everything')).toBeVisible();

  // The app still offers Bob the edit screen (KIT-63), so this checks that saving is refused.
  await bob.page.goto(`/app/recipes/${id}/edit`);
  await bob.page.getByLabel('Name').fill('Taken over by Bob');
  await bob.page.getByRole('button', { name: 'Save', exact: true }).click();
  await bob.page.getByRole('button', { name: 'Save anyway' }).click();
  await expect(bob.page.getByText('Save failed')).toBeVisible();

  await alice.page.goto(`/app/recipes/${id}`);
  await expect(alice.page.getByRole('heading', { level: 1, name })).toBeVisible();
});

/** Adds an ingredient that is not in the catalogue yet to the recipe being edited. */
async function addNewIngredient(page: Page, name: string, amount: string, unit: string): Promise<void> {
  // Not exact, because the name starts with the character of the icon.
  await page.getByRole('button', { name: /Add$/ }).click();
  const line = page.getByRole('dialog', { name: 'Add ingredient' });
  await line.getByRole('button', { name: 'New ingredient' }).click();
  const creation = page.getByRole('dialog', { name: 'New ingredient' });
  await creation.getByLabel('Name').fill(name);
  await creation.getByRole('button', { name: 'Create' }).click();
  await expect(creation).toBeHidden();

  await line.getByRole('combobox', { name: 'Ingredient' }).click();
  await page.getByRole('searchbox').fill(name);
  await page.getByRole('option', { name }).click();
  await line.getByLabel('Amount').fill(amount);
  await line.getByRole('combobox', { name: 'Unit' }).click();
  await page.getByRole('option', { name: unit, exact: true }).click();
  await line.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(line).toBeHidden();
}

/** The text field of a step on the edit screen, counted from 1. */
function stepEditor(page: Page, step: number) {
  return page.locator('.ql-editor').nth(step - 1);
}

async function save(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const incomplete = page.getByRole('button', { name: 'Save anyway' });
  const saved = page.getByText('Recipe saved');
  await expect(incomplete.or(saved)).toBeVisible();
  if (await incomplete.isVisible()) {
    await incomplete.click();
  }
  await expect(saved).toBeVisible();
}

/** Searches for a recipe by name on the recipes page. */
async function findRecipe(page: Page, name: string): Promise<void> {
  await page.goto('/app/recipes');
  await page.getByLabel('Search').fill(name);
}
