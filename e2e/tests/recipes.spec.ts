import { expect, Page, test } from '@playwright/test';
import { createRecipe, expectSuccess, logIn, openOnceShared, unique } from './support';

test('logs in, and shows nothing to visitors who have not', async ({ browser, page: visitor }) => {
  await visitor.goto('/app/recipes');
  await expect(visitor.getByRole('button', { name: 'Login' })).toBeVisible();

  const { page } = await logIn(browser, 'alice');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Alice');
});

test('shares the login between tabs, and so does logging out', async ({ browser }) => {
  const { page } = await logIn(browser, 'alice');
  const other = await page.context().newPage();
  await other.goto('/app/recipes');
  await expect(other.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(other).toHaveURL('/app/recipes');

  await page.getByRole('button', { name: 'User menu' }).click();
  await page.getByRole('menuitem', { name: 'Logout' }).click();
  await expect(other.getByRole('button', { name: 'Login' })).toBeVisible();
});

test('creates a recipe with ingredients and instructions', async ({ browser }) => {
  const { page } = await logIn(browser, 'alice');
  const recipe = unique('Tomato soup');
  const ingredient = unique('Tomato');

  await page.goto('/app/recipes');
  await page.getByRole('button', { name: 'New' }).click();
  await page.getByLabel('Name').fill(recipe);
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
  await page.getByRole('spinbutton', { name: 'Servings' }).fill('6');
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
  await line.getByRole('button', { name: 'Save' }).click();
  await expect(line).toBeHidden();
  await page.getByLabel('Description').fill('Hot and red');
  await page.getByLabel('Cooking time').fill('45');
  await choose(page, 'Cuisine', 'Chinese');
  await choose(page, 'Difficulty', 'Easy');
  await choose(page, 'Categories', 'Vegetarian');
  await page.keyboard.press('Escape');
  await save(page);

  await page.reload();
  await expect(page.getByRole('listitem').filter({ hasText: ingredient })).toContainText(/optional.*rinsed.*0\.0025 g/);
  for (const text of ['Hot and red', '45 minutes', 'Chinese', 'Easy', 'Vegetarian']) {
    await expect(page.getByText(text)).toBeVisible();
  }
});

test('creates a tag while editing a recipe, and picks the existing one for a different spelling', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page, api } = alice;
  const known = unique('Végan');
  await expectSuccess(await api.post('metadata/tag', { data: { name: known } }));
  const id = await createRecipe(alice, unique('Stew'));
  await page.goto(`/app/recipes/${id}/edit`);

  const picker = page.getByRole('combobox', { name: 'Tags' });
  await picker.fill(known.toUpperCase().replace('É', 'E'));
  await page.getByRole('option', { name: known, exact: true }).last().click();

  const created = unique('Party food');
  await picker.fill(created);
  await page.getByRole('option', { name: `Create "${created}"` }).click();
  await expect(page.getByText('Tag created')).toBeVisible();

  // Someone else adds a tag after this page was opened, so the page only finds out from the backend.
  const unseen = unique('Late');
  await expectSuccess(await api.post('metadata/tag', { data: { name: unseen } }));
  await picker.fill(unseen.toUpperCase());
  await page.getByRole('option', { name: `Create "${unseen.toUpperCase()}"` }).click();
  await expect(page.locator('.p-autocomplete-chip')).toHaveText([known, created, unseen]);

  await choose(page, 'Cuisine', 'Chinese');
  await choose(page, 'Difficulty', 'Easy');
  await save(page);
  for (const tag of [known, created, unseen]) {
    await expect(page.getByRole('main').getByText(tag, { exact: true })).toBeVisible();
  }
});

test('says where a recipe comes from, also to someone it is shared with', async ({ browser }) => {
  const [alice, bob] = await Promise.all([logIn(browser, 'alice'), logIn(browser, 'bob')]);
  const { page } = alice;
  const name = unique('Pie');
  const id = await createRecipe(alice, name);
  await expectSuccess(await alice.api.put(`recipe/${id}/shares`, { data: { target_type: 'user', target_id: bob.userId, permission: 'read' } }));
  const edit = () => page.goto(`/app/recipes/${id}/edit`);

  await edit();
  await choose(page, 'Where is this recipe from?', 'Book');
  await page.getByLabel('Title').fill('Pies');
  await page.getByLabel('Author').fill('A. Baker');
  await page.getByLabel('Page').fill('112');
  await page.getByLabel('ISBN').fill('0-306-40615-3');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('This is not a valid ISBN.')).toBeVisible();
  await page.getByLabel('ISBN').fill('0-306-40615-2');
  await save(page);

  for (const reader of [page, bob.page]) {
    await openOnceShared(reader, id, name);
    await expect(reader.locator('app-recipe-source')).toContainText(/From:\s+Pies.*, A\. Baker, p\. 112/);
    const link = reader.getByRole('link', { name: /^Pies/ });
    await expect(link).toHaveAttribute('href', /9780306406157/);
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  }

  await edit();
  await expect(page.getByLabel('ISBN')).toHaveValue('9780306406157');
  await choose(page, 'Where is this recipe from?', 'Website');
  await expect(page.getByLabel('ISBN')).toHaveCount(0);
  await page.locator('#source-url').fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Enter a full link')).toBeVisible();
  await page.locator('#source-url').fill('https://example.com/pie');
  await save(page);
  await expect(page.getByRole('link', { name: /^Pies/ })).toHaveAttribute('href', 'https://example.com/pie');

  await edit();
  await choose(page, 'Where is this recipe from?', 'Own recipe');
  await save(page);
  await expect(page.getByText('Own recipe')).toBeVisible();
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
  await expect(page.locator('.cdk-drag-preview')).toHaveCount(0); // on its way to its place
  await expect(handle(first)).toHaveAccessibleName(/2 of 3/);
  await save(page);

  await page.reload();
  const lines = page.locator('app-ingredient-list').getByRole('listitem');
  await expect(lines).toContainText([third, first, second]);
});

test('groups ingredients in sections', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const id = await createRecipe(alice, unique('Pudding'));
  const [butter, sugar] = [unique('Butter'), unique('Icing sugar')];
  await page.goto(`/app/recipes/${id}/edit`);
  await addNewIngredient(page, butter, '50', 'Gram');
  for (const name of ['For the sauce', 'For the topping']) {
    await page.getByRole('button', { name: 'Add section' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add section' });
    await expect(dialog.getByLabel('Name')).toBeFocused();
    await dialog.getByLabel('Name').fill(name);
    await page.keyboard.press('Enter');
    await expect(dialog).toBeHidden();
  }

  // The same ingredient again, now in the last section, and one without an amount.
  await addNewIngredient(page, sugar);
  await page.getByRole('button', { name: /Add$/ }).click();
  const line = page.getByRole('dialog', { name: 'Add ingredient' });
  await line.getByRole('combobox', { name: 'Ingredient' }).fill(butter);
  await page.getByRole('option', { name: butter, exact: true }).click();
  await line.getByLabel('Amount').fill('100');
  await line.getByRole('combobox', { name: 'Unit' }).click();
  await page.getByRole('option', { name: 'Gram', exact: true }).click();
  await line.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(line).toBeHidden();

  const handle = page.getByRole('button', { name: new RegExp(`^Move ${sugar}`) });
  await expect(handle).toHaveAccessibleName(/1 of 2 in For the topping/);
  await handle.press('ArrowUp');
  await expect(handle).toHaveAccessibleName(/1 of 1 in For the sauce/);
  await expect(handle).toBeFocused();
  await page.getByRole('button', { name: 'Move section For the topping up' }).click();
  await save(page);

  await page.reload();
  const list = page.locator('app-ingredient-list');
  await expect(list.locator('h3, li')).toContainText([`${butter}  50 g`, 'For the topping', `${butter}  100 g`, 'For the sauce', sugar]);
  await expect(list.getByRole('listitem').filter({ hasText: sugar })).toHaveText(new RegExp(`^\\s*${sugar}\\s*$`));
});

test('says what is missing instead of saving', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;

  await page.goto('/app/recipes');
  await page.getByRole('button', { name: 'New' }).click();
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Name is required.')).toBeVisible();
  await page.getByLabel('Name').fill(unique('Mystery dish'));
  await page.getByLabel('Description').fill('Nobody knows');
  await page.getByRole('button', { name: 'Create' }).click();

  await page.waitForURL('**/edit'); // the dialog has a name as well
  await page.getByLabel('Name').fill(' ');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Name is required.')).toBeInViewport();
  await expect(page.getByText('Add at least one step.')).toBeVisible();

  await page.getByRole('button', { name: /Add$/ }).click();
  const line = page.getByRole('dialog', { name: 'Add ingredient' });
  await line.getByLabel('Amount').fill('0');
  await line.getByRole('button', { name: 'Add', exact: true }).click();
  for (const text of ['Choose an ingredient.', 'Enter an amount above 0, or leave it empty.', 'Choose a unit.']) {
    await expect(line.getByText(text)).toBeVisible();
  }
});

test('keeps a long description, and says when it is too long', async ({ browser }) => {
  const { page } = await logIn(browser, 'alice');
  const description = `${'A classic from the Garden of England. '.repeat(50)}The end.`;

  await page.goto('/app/recipes');
  await page.getByRole('button', { name: 'New' }).click();
  await page.getByLabel('Name').fill(unique('Pudding'));
  await page.getByLabel('Description').fill('x'.repeat(2001));
  await expect(page.getByText('Use at most 2,000 characters.')).toBeVisible();
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('dialog', { name: 'New recipe' })).toBeVisible();

  await page.getByLabel('Description').fill(description);
  await expect(page.getByText('1,908 / 2,000')).toBeVisible();
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { name: 'Edit recipe' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Description')).toHaveValue(description);

  await page.getByLabel('Description').fill('x'.repeat(2001));
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Use at most 2,000 characters.')).toBeInViewport();
  await expect(page.getByText('Not saved yet')).toBeVisible();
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
  // By now the other services know about the deletion too, so the recipe is not readable at once.
  await page.waitForTimeout(4_000);
  await page.getByRole('button', { name: 'Undo' }).click();

  await expect(page.getByText('Recipe restored')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('Mix everything')).toBeVisible();
});

test('asks before deleting a recipe with unsaved changes, and only once', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const name = unique('Failed cake');
  const id = await createRecipe(alice, name);

  await page.goto(`/app/recipes/${id}/edit`);
  await page.getByLabel('Name').fill('Changed but not saved');
  await page.getByRole('button', { name: /Delete$/ }).click();
  const question = page.getByRole('alertdialog', { name: `Delete ${name}?` });
  await question.getByRole('button', { name: 'Cancel' }).click();
  await expect(question).toBeHidden();
  await page.getByRole('button', { name: /Delete$/ }).click();
  await question.getByRole('button', { name: 'Delete' }).click();

  await expect(page.getByText('Moved to trash')).toBeVisible();
  await expect(page).toHaveURL('/app/recipes');
});

/** Adds an ingredient that is not in the catalogue yet to the recipe being edited. */
async function addNewIngredient(page: Page, name: string, amount?: string, unit?: string): Promise<void> {
  // Not exact, because the name starts with the character of the icon.
  await page.getByRole('button', { name: /Add$/ }).click();
  const line = page.getByRole('dialog', { name: 'Add ingredient' });
  await line.getByRole('combobox', { name: 'Ingredient' }).fill(name);
  await page.getByRole('option', { name: `Create "${name}"` }).click();
  // By name, because the message about the previous ingredient may still be there.
  await expect(page.getByRole('alert').filter({ hasText: 'Ingredient created' }).filter({ hasText: name })).toBeVisible();
  if (amount && unit) {
    await line.getByLabel('Amount').fill(amount);
    await line.getByRole('combobox', { name: 'Unit' }).click();
    await page.getByRole('option', { name: unit, exact: true }).click();
  }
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
  // Reloading before the recipe opens would load the form again.
  await expect(page).not.toHaveURL(/\/edit$/);
}

/** Searches for a recipe by name on the recipes page. */
async function findRecipe(page: Page, name: string): Promise<void> {
  await page.goto('/app/recipes');
  await page.getByLabel('Search').fill(name);
}

test('shows a recipe for another number of servings, without changing it', async ({ browser }) => {
  const { page, api } = await logIn(browser, 'alice');
  const units = (await (await api.get('unit?limit=100')).json()) as { data: { id: string; short_name: string }[] };
  const amounts = [['Flour', '500', 'g'], ['Eggs', '3', 'pcs'], ['Xanthan', '0.0025', 'g'], ['Vanilla', '0.25', 'tsp']];
  const ingredients = [];
  for (const [name, quantity, unit] of amounts) {
    const response = await api.post('ingredient?force=true', { data: { name: unique(name) } });
    await expectSuccess(response);
    const { id } = (await response.json()) as { id: string };
    ingredients.push({ ingredient_id: id, quantity, unit_id: units.data.find(({ short_name }) => short_name === unit)?.id, position: ingredients.length });
  }
  const name = unique('Gluten-free bread');
  const response = await api.post('bff/recipe', {
    data: { name, description: 'Made by an e2e test', serving_count: 4, ingredients, instructions: [{ sequence: 1, description: 'Knead' }] },
  });
  await expectSuccess(response);
  const { recipe_id: id } = (await response.json()) as { recipe_id: string };
  const expectAmounts = async (...expected: string[]) => {
    for (const [index, [ingredient]] of amounts.entries()) {
      await expect(page.getByRole('listitem').filter({ hasText: ingredient }).locator('span').last()).toHaveText(expected[index]);
    }
  };

  await page.setViewportSize({ width: 375, height: 500 });
  await page.goto(`/app/recipes/${id}`);
  await expectAmounts('500 g', '3 pcs', '0.0025 g', '0.25 tsp');
  const servings = page.getByRole('group', { name: 'Servings' });
  const fewer = servings.getByRole('button', { name: 'Fewer servings' });
  const main = page.locator('main');
  await main.evaluate(element => element.scrollTo(0, 60));
  await fewer.click();
  await expectAmounts('375 g', '2¼ pcs', '0.0019 g', '¼ tsp');
  await fewer.click();
  await expectAmounts('250 g', '1½ pcs', '0.0013 g', '⅛ tsp');
  await expect(page).toHaveURL(`/app/recipes/${id}?servings=2`);
  // Less than ⅛ teaspoon cannot be measured.
  await expect(fewer).toBeDisabled();
  await expect(page.getByText(/No fewer servings: Vanilla .* cannot be divided any further\./)).toBeVisible();
  // Changing the address must not move the page or rename the tab.
  expect(await main.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await expect(page).toHaveTitle(new RegExp(name));

  await page.reload();
  await expect(servings).toContainText('2 servings');
  await expectAmounts('250 g', '1½ pcs', '0.0013 g', '⅛ tsp');
  await expect(page.getByText('Scaled from 4 servings. Amounts are rounded. Cooking times and pan size may differ.')).toBeVisible();

  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('spinbutton', { name: 'Servings' })).toHaveValue('4');
  await expect(page.getByText('500 g').filter({ visible: true })).toBeVisible();
  await page.goBack();

  await page.getByRole('button', { name: 'Reset servings' }).click();
  await expect(page).toHaveURL(`/app/recipes/${id}`);
  await expect(servings).toBeFocused();
  await expectAmounts('500 g', '3 pcs', '0.0025 g', '0.25 tsp');
});
