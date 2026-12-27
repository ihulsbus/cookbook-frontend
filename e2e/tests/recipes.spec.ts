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

// KIT-49: only the steps used to be saved.
test('keeps changed amounts and details after a reload', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const id = await createRecipe(alice, unique('Curry'));
  const ingredient = unique('Lentils');

  await page.goto(`/app/recipes/${id}/edit`);
  await addNewIngredient(page, ingredient, '400', 'Gram');
  await save(page);

  await page.goto(`/app/recipes/${id}/edit`);
  await page.getByRole('button', { name: `Edit ${ingredient}` }).click();
  const line = page.getByRole('dialog', { name: 'Edit ingredient' });
  await line.getByLabel('Amount').fill('0.0025');
  await line.getByLabel('Note').fill('rinsed');
  await line.getByLabel('Optional').check();
  await line.getByRole('button', { name: 'Update' }).click();
  await expect(line).toBeHidden();
  await page.getByLabel('Description').fill('Hot and red');
  await page.getByLabel('Cooking time').fill('45');
  await choose(page, 'Cuisine', 'Chinese');
  await choose(page, 'Difficulty', '2');
  await choose(page, 'Categories', 'Vegetarian');
  await page.keyboard.press('Escape');
  await save(page);

  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: ingredient })).toContainText(/optional.*rinsed.*0\.0025 g/);
  for (const text of ['Hot and red', '45 minutes', 'Chinese', 'Vegetarian']) {
    await expect(page.getByText(text)).toBeVisible();
  }
});

// KIT-50: the links went to /undefined, and the order was arbitrary.
test('shows the newest recipe first on the home page, and links to it', async ({ browser }) => {
  const bob = await logIn(browser, 'bob');
  const { page } = bob;
  const older = unique('Older');
  const newer = unique('Newer');
  await createRecipe(bob, older);
  const id = await createRecipe(bob, newer);

  await page.goto('/app/home');
  const cards = page.getByRole('region', { name: 'Latest recipes' }).getByRole('link');
  await expect(cards.nth(0)).toContainText(newer);
  await expect(cards.nth(1)).toContainText(older);

  await cards.nth(0).click();
  await expect(page).toHaveURL(`/app/recipes/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: newer })).toBeVisible();
});

// KIT-51: the list used to reload before the deletions were done.
test('deletes several ingredients, except one that a recipe uses', async ({ browser }) => {
  const carol = await logIn(browser, 'carol');
  const { page } = carol;
  const used = unique('Nutmeg');
  const unused = unique('Paprika');
  const id = await createRecipe(carol, unique('Stew'));
  await page.goto(`/app/recipes/${id}/edit`);
  await addNewIngredient(page, used, '1', 'Gram');
  await save(page);

  await page.goto('/app/ingredients');
  await page.getByRole('button', { name: /New$/ }).click();
  const creation = page.getByRole('dialog', { name: 'New ingredient' });
  await creation.getByLabel('Name').fill(unused);
  await creation.getByRole('button', { name: 'Create' }).click();
  await expect(creation).toBeHidden();

  const search = page.getByRole('searchbox', { name: 'Search ingredients' });
  for (const name of [used, unused]) {
    await search.fill(name);
    await page.getByRole('checkbox', { name: `Select ${name}` }).check();
  }
  await page.getByRole('button', { name: /Delete$/ }).click();
  await page.getByRole('dialog', { name: 'Delete 2 ingredients?' }).getByRole('button', { name: 'Delete' }).click();

  await expect(page.getByText(`${used}: ingredient is used by 1 recipe`)).toBeVisible();
  await search.fill(used);
  await expect(page.getByRole('cell', { name: used, exact: true })).toBeVisible();
  await search.fill(unused);
  await expect(page.getByText('No ingredients found.')).toBeVisible();
});

test('reorders ingredients by dragging and with the keyboard', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const id = await createRecipe(alice, unique('Salad'));
  const [first, second, third] = [unique('Cucumber'), unique('Radish'), unique('Vinegar')];
  await page.goto(`/app/recipes/${id}/edit`);
  for (const name of [first, second, third]) {
    await addNewIngredient(page, name, '1', 'Gram');
  }
  const handle = (name: string) => page.getByRole('button', { name: new RegExp(`^Move ${name}`) });

  await handle(third).press('ArrowUp');
  await expect(handle(third)).toBeFocused();
  await expect(handle(third)).toHaveAccessibleName(/2 of 3/);

  const target = await handle(third).boundingBox();
  await handle(first).hover();
  await page.mouse.down();
  await page.mouse.move(target!.x + 5, target!.y, { steps: 5 });
  await page.mouse.move(target!.x + 5, target!.y + target!.height, { steps: 10 });
  await page.mouse.up();
  await expect(handle(first)).toHaveAccessibleName(/2 of 3/);
  await save(page);

  await page.reload();
  const lines = page.locator('app-ingredient-list').getByRole('listitem');
  await expect(lines).toContainText([third, first, second]);
});

test('says what is missing instead of saving', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;

  await page.goto('/app/recipes');
  await page.getByRole('button', { name: 'New' }).click();
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Title is required.')).toBeVisible();
  await page.getByLabel('Title').fill(unique('Mystery dish'));
  await page.getByLabel('Description').fill('Nobody knows');
  await page.getByRole('button', { name: 'Create' }).click();

  await page.getByLabel('Name').fill(' ');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Name is required.')).toBeInViewport();
  await expect(page.getByText('Add at least one step.')).toBeVisible();

  await page.getByRole('button', { name: /Add$/ }).click();
  const line = page.getByRole('dialog', { name: 'Add ingredient' });
  await line.getByLabel('Amount').fill('0');
  await line.getByRole('button', { name: 'Add', exact: true }).click();
  for (const text of ['Choose an ingredient.', 'Enter an amount above 0.', 'Choose a unit.']) {
    await expect(line.getByText(text)).toBeVisible();
  }
});

// The rest of the app shows its own errors, so this makes the backend refuse the session.
test('logs in again when the session is no longer accepted', async ({ browser }) => {
  const { page } = await logIn(browser, 'alice');
  await page.route('**/api/v2/bff/recipes*', route => route.fulfill({ status: 401, json: { error: 'invalid token' } }));
  const login = page.waitForRequest(request => request.url().includes('/application/o/authorize/'));

  await page.goto('/app/recipes');

  await login;
  await page.waitForURL('**/app/home'); // the login service still knew the user
  await expect(page.getByText('Your session has ended. Log in again.')).toBeVisible(); // and does not try forever
});

test('no longer shows a deleted recipe', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const name = unique('Burnt toast');
  const id = await createRecipe(alice, name);
  await findRecipe(page, name);
  await expect(page.getByRole('link', { name })).toBeVisible();

  await page.getByRole('link', { name }).click();
  await page.getByRole('button', { name: /Delete$/ }).click();
  const question = page.getByRole('alertdialog', { name: `Delete ${name}?` });
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toBeHidden();
  await page.getByRole('button', { name: /Delete$/ }).click();
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Moved to trash')).toBeVisible();
  await expect(page).toHaveURL('/app/recipes');

  await findRecipe(page, name);
  await expect(page.getByText('No recipes found.')).toBeVisible();
  await page.goto(`/app/recipes/${id}`);
  await expect(page.getByText('recipe not found')).toBeVisible();

  await page.getByRole('button', { name: 'User menu' }).click();
  await page.getByRole('menuitem', { name: 'Trash' }).click();
  const trashed = page.getByRole('listitem').filter({ hasText: name });
  await expect(trashed).toContainText('30 days left');
  await trashed.getByRole('button', { name: `Restore ${name}` }).click();
  await expect(trashed).toBeHidden();
  await findRecipe(page, name);
  await expect(page.getByRole('link', { name })).toBeVisible();
});

test('undoes a deletion', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const name = unique('Rescued risotto');
  const id = await createRecipe(alice, name);

  await page.goto(`/app/recipes/${id}`);
  await page.getByRole('button', { name: /Delete$/ }).click();
  await page.getByRole('alertdialog', { name: `Delete ${name}?` }).getByRole('button', { name: 'Delete' }).click();
  // By now the other services know about the deletion too, so the recipe is not readable at once.
  await page.waitForTimeout(4_000);
  await page.getByRole('button', { name: 'Undo' }).click();

  await expect(page.getByText('Recipe restored')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Mix everything')).toBeVisible();
});

test('deletes a recipe while editing it, without asking about unsaved changes', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const name = unique('Failed cake');
  const id = await createRecipe(alice, name);

  await page.goto(`/app/recipes/${id}/edit`);
  await page.getByLabel('Name').fill('Changed but not saved');
  await page.getByRole('button', { name: /Delete$/ }).click();
  await page.getByRole('alertdialog', { name: `Delete ${name}?` }).getByRole('button', { name: 'Delete' }).click();

  await expect(page.getByText('Moved to trash')).toBeVisible();
  await expect(page).toHaveURL('/app/recipes');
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
  await expect(bob.page.getByRole('button', { name: /Delete$/ })).toBeHidden();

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
  await line.getByRole('combobox', { name: 'Ingredient' }).fill(name);
  await page.getByRole('option', { name: `Create "${name}"` }).click();
  await expect(page.getByText('Created ingredient')).toBeVisible();
  await line.getByLabel('Amount').fill(amount);
  await line.getByRole('combobox', { name: 'Unit' }).click();
  await page.getByRole('option', { name: unit, exact: true }).click();
  await line.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(line).toBeHidden();
}

/** Picks an option of a select on the edit screen. */
async function choose(page: Page, label: string, option: string): Promise<void> {
  const field = page.getByRole('combobox', { name: label });
  await page.locator('p-select, p-multiselect').filter({ has: field }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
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
