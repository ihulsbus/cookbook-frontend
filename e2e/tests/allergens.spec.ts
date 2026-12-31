import { expect, test } from '@playwright/test';
import { createRecipe, expectSuccess, logIn, Session, unique } from './support';

const ALLERGENS = ['gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk', 'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'];

async function createIngredient({ api }: Session, name: string): Promise<string> {
  const response = await api.post('ingredient?force=true', { data: { name } });
  await expectSuccess(response);
  return ((await response.json()) as { id: string }).id;
}

/** Records that an ingredient contains only these allergens. */
async function record({ api }: Session, ingredient: string, contains: string[]): Promise<void> {
  const allergens = ALLERGENS.map(allergen => ({ allergen, state: contains.includes(allergen) ? 'contains' : 'free' }));
  await expectSuccess(await api.put(`ingredient/${ingredient}/allergens`, { data: { allergens } }));
}

/** Makes a public recipe with "to taste" of each ingredient. */
function createRecipeWith(session: Session, name: string, ingredients: string[]): Promise<string> {
  return createRecipe(session, name, { visibility: 'public', ingredients: ingredients.map((ingredient_id, position) => ({ ingredient_id, quantity: '0', position })) });
}

test('lets an admin record the allergens of an ingredient', async ({ browser }) => {
  const session = await logIn(browser, 'carol');
  const { page, api } = session;
  const name = unique('Wheat flour');
  const id = await createIngredient(session, name);

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Admin' }).click();
  await page.getByRole('link', { name: /unknown allergens/ }).click();
  await expect(page.getByRole('switch', { name: 'Allergens unknown' })).toBeChecked();
  await page.getByRole('searchbox', { name: 'Search ingredients' }).fill(name);
  await page.getByRole('button', { name: `Edit ${name}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit ingredient' });
  const gluten = dialog.getByRole('listitem').filter({ hasText: 'Gluten' });
  await gluten.getByText('Contains').click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();

  const states = async () => ((await (await api.get(`ingredient/${id}/allergens`)).json()) as { allergens: { state: string }[] }).allergens.map(({ state }) => state);
  expect(await states()).toEqual(['contains', ...Array(13).fill('unknown')]);

  await page.getByRole('button', { name: `Edit ${name}` }).click();
  await dialog.getByRole('button', { name: 'Set the rest to Free from' }).click();
  const question = page.getByRole('dialog', { name: 'Set the rest to Free from?' });
  await expect(question).not.toContainText('Gluten');
  await question.getByRole('button', { name: 'Set to Free from' }).click();
  await expect(question).toBeHidden();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('All allergens are known.')).toBeVisible();
  expect(await states()).toEqual(['contains', ...Array(13).fill('free')]);

  await page.goto(`/app/admin/changes?subject=${id}`);
  await expect(page.getByText('Gluten: unknown → contains')).toBeVisible();

  const bob = await logIn(browser, 'bob');
  expect((await bob.api.get(`ingredient/${id}/allergens`)).status()).toBe(200);
  expect((await bob.api.put(`ingredient/${id}/allergens`, { data: { allergens: [] } })).status()).toBe(403);
});

test('shows the allergens of a recipe, and which ingredients they are in', async ({ browser }) => {
  const session = await logIn(browser, 'carol');
  const { page } = session;
  const [flourName, stockName, name] = [unique('Flour'), unique('Stock'), unique('Dumplings')];
  const [flour, stock] = [await createIngredient(session, flourName), await createIngredient(session, stockName)];
  await record(session, flour, ['gluten']);
  await createRecipeWith(session, name, [flour, stock]);

  await page.goto(`/app/recipes?q=${encodeURIComponent(name)}`);
  const card = page.getByRole('link', { name });
  await expect(card).toContainText('Contains Gluten.');
  await expect(card).toContainText('Allergens incomplete');
  await card.click();

  const allergens = page.getByRole('region', { name: 'Allergens' });
  await expect(allergens).toContainText(`Not everything is known about: ${stockName}.`);
  await allergens.getByRole('button', { name: 'Gluten' }).click();
  await expect(allergens).toContainText(`Gluten is in: ${flourName}.`);
});

test('finds only recipes that are known to be without an allergen', async ({ browser }) => {
  const session = await logIn(browser, 'carol');
  const { page } = session;
  const dish = unique('Dish');
  const [water, butter, stock] = [await createIngredient(session, unique('Water')), await createIngredient(session, unique('Butter')), await createIngredient(session, unique('Stock'))];
  await record(session, water, []);
  await record(session, butter, ['milk']);
  await createRecipeWith(session, `Butter ${dish}`, [water, butter]);
  await createRecipeWith(session, `Mystery ${dish}`, [water, stock]);

  await page.goto(`/app/recipes?q=${encodeURIComponent(dish)}`);
  const names = page.getByRole('main').getByRole('heading', { level: 2, name: dish });
  await expect(names).toHaveCount(2);
  await page.getByText('Any allergens').filter({ visible: true }).click();
  await page.getByRole('option', { name: 'Milk' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByText('No recipes found. 1 recipe is hidden, because the allergens are unknown.')).toBeVisible();

  await createRecipeWith(session, `Plain ${dish}`, [water]);
  await page.reload();
  await expect(names).toHaveText([`Plain ${dish}`]);

  await page.getByRole('switch', { name: 'Also show recipes with unknown allergens' }).click();
  await expect(names).toHaveText([`Plain ${dish}`, `Mystery ${dish}`]);
  await expect(page.getByRole('link', { name: `Mystery ${dish}` })).toContainText('Milk unknown');
  await expect(page).toHaveURL(/without=milk&includeUnknown=true/);
});
