import { expect, Page, test } from '@playwright/test';
import { createRecipe, expectSuccess, logIn, Session, unique } from './support';

/** Creates a tag, category or cuisine, and returns its ID. */
async function create({ api }: Session, kind: string, name: string): Promise<string> {
  const response = await api.post(`metadata/${kind}`, { data: { name } });
  await expectSuccess(response);
  return ((await response.json()) as { id: string }).id;
}

async function openSection(page: Page, name: string): Promise<void> {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Admin' }).click();
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name }).click();
}

/** Makes a recipe with these tags. A recipe needs a cuisine to have any. */
async function createRecipeWith(session: Session, { tags = [], cuisine }: { tags?: string[]; cuisine?: string }): Promise<string> {
  // The backend wants whole entries, not only their IDs.
  const entry = async (kind: string, id?: string) => {
    const response = await session.api.get(`metadata/${kind}${id ? `/${id}` : ''}`);
    await expectSuccess(response);
    const body = await response.json();
    return id ? body : body.data[0];
  };
  return createRecipe(session, unique('Stew'), {
    metadata: {
      cuisine_type: await entry('cuisinetype', cuisine),
      difficulty_level: await entry('difficultylevel'),
      tags: await Promise.all(tags.map(id => entry('tag', id))),
      preparation_time: 30,
    },
  });
}

test('keeps the admin area from everyone else, and does not download it', async ({ browser }) => {
  const { page } = await logIn(browser, 'bob');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Ingredients' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);

  const scripts = new Set<string>();
  page.on('request', request => request.resourceType() === 'script' && scripts.add(request.url()));
  for (const path of ['/app/admin', '/app/admin/changes', '/app/tags', '/app/ingredients/units']) {
    await page.goto(path);
    await page.waitForURL('**/app/home');
  }
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  const loaded = await Promise.all([...scripts].map(async url => (await page.request.get(url)).text()));
  const isLoaded = (code: string) => loaded.some(script => script.includes(code));
  expect(isLoaded('HeaderComponent')).toBe(true);
  expect(isLoaded('AdminMenuComponent')).toBe(false);
});

test('lets an admin rename and delete a tag', async ({ browser }) => {
  const session = await logIn(browser, 'carol');
  const { page } = session;
  const [name, renamed] = [unique('Festive'), unique('Holiday')];
  await create(session, 'tag', name);

  await openSection(page, 'Tags');
  await page.getByRole('searchbox', { name: 'Search tags' }).fill(name);
  await page.getByRole('button', { name: `Rename ${name}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Rename tag' });
  await dialog.getByLabel('Name').fill(renamed);
  await dialog.getByLabel('Name').press('Enter');
  await expect(dialog).toBeHidden();

  await page.getByRole('searchbox', { name: 'Search tags' }).fill(renamed);
  await page.getByRole('button', { name: `Delete ${renamed}` }).click();
  const question = page.getByRole('dialog', { name: `Delete ${renamed}?` });
  await expect(question).toContainText('No recipe has this tag.');
  await question.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No tags found.')).toBeVisible();
});

test('offers to merge a tag when its new name is taken', async ({ browser }) => {
  const session = await logIn(browser, 'carol');
  const { page, api } = session;
  const [from, into] = [unique('BBQ'), unique('Barbecue')];
  const [fromId, intoId] = [await create(session, 'tag', from), await create(session, 'tag', into)];
  const recipe = await createRecipeWith(session, { tags: [fromId, intoId] });

  await openSection(page, 'Tags');
  await page.getByRole('searchbox', { name: 'Search tags' }).fill(from);
  await page.getByRole('button', { name: `Rename ${from}` }).click();
  await page.getByRole('dialog', { name: 'Rename tag' }).getByLabel('Name').fill(into.toUpperCase());
  await page.getByRole('dialog', { name: 'Rename tag' }).getByRole('button', { name: 'Save' }).click();

  const merge = page.getByRole('dialog', { name: `Merge ${from} into` });
  await expect(merge).toContainText(`${into} already exists.`);
  await expect(merge).toContainText(`1 recipe gets ${into} instead of ${from}. ${from} is then deleted. This cannot be undone.`);
  await merge.getByRole('button', { name: 'Merge' }).click();
  await expect(merge).toBeHidden();
  await expect(page.getByText('No tags found.')).toBeVisible();

  const { tags } = (await (await api.get(`metadata/recipe/${recipe}`)).json()) as { tags: { name: string }[] };
  expect(tags.map(tag => tag.name)).toEqual([into]);
  await page.goto(`/app/recipes?tag=${fromId}`);
  await expect(page.getByText('This tag no longer exists.')).toBeVisible();
});

test('deletes a cuisine that recipes use only by replacing it', async ({ browser }) => {
  const session = await logIn(browser, 'carol');
  const { page, api } = session;
  const [used, other] = [unique('Tuscan'), unique('Roman')];
  const usedId = await create(session, 'cuisinetype', used);
  await create(session, 'cuisinetype', other);
  const recipe = await createRecipeWith(session, { cuisine: usedId });

  await openSection(page, 'Cuisines');
  await page.getByRole('searchbox', { name: 'Search cuisines' }).fill(used);
  await page.getByRole('button', { name: `Delete ${used}` }).click();
  const dialog = page.getByRole('dialog', { name: `Merge ${used} into` });
  await expect(dialog).toContainText('every recipe needs a cuisine');
  await expect(dialog.getByRole('button', { name: 'Merge' })).toBeDisabled();
  await dialog.getByRole('combobox', { name: 'Keep' }).click();
  await page.getByRole('searchbox').last().fill(other);
  await page.getByRole('option', { name: other }).click();
  await dialog.getByRole('button', { name: 'Merge' }).click();
  await expect(dialog).toBeHidden();

  const metadata = (await (await api.get(`metadata/recipe/${recipe}`)).json()) as { cuisine_type: { name: string } };
  expect(metadata.cuisine_type.name).toBe(other);
});

test('creates a category, but not twice', async ({ browser }) => {
  const { page } = await logIn(browser, 'carol');
  const name = unique('Purée');
  await openSection(page, 'Categories');
  const dialog = page.getByRole('dialog', { name: 'New category' });
  for (const text of [name, name.toUpperCase().replace('É', 'E')]) {
    await page.getByRole('button', { name: /New$/ }).click();
    await dialog.getByLabel('Name').fill(text);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(text === name ? 'Category created' : `The category "${name}" already exists.`)).toBeVisible();
  }
});

test('leads from the data to fix to an ingredient, and logs who fixed it', async ({ browser }) => {
  const session = await logIn(browser, 'carol');
  const { page, api } = session;
  const name = unique('Semolina');
  const { id } = (await (await api.post('ingredient?force=true', { data: { name } })).json()) as { id: string };
  const units = (await (await api.get('unit?limit=100')).json()) as { data: { id: string; short_name: string }[] };
  const spoon = units.data.find(({ short_name }) => short_name === 'tbsp')?.id;
  await createRecipe(session, unique('Porridge'), { ingredients: [{ ingredient_id: id, unit_id: spoon, quantity: '2', position: 0 }] });

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Admin' }).click();
  await page.getByRole('link', { name: /cannot be converted in recipes/ }).click();
  await expect(page.getByRole('switch', { name: 'Missing values' })).toBeChecked();
  await expect(page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Ingredients' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('searchbox', { name: 'Search ingredients' }).fill(name);
  await expect(page.getByRole('row').filter({ hasText: name }).getByRole('cell', { name: '1', exact: true })).toBeVisible();

  const dialog = page.getByRole('dialog', { name: 'Edit ingredient' });
  await page.getByRole('button', { name: `Edit ${name}` }).click();
  await dialog.getByLabel('Density').fill('0.7');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('No missing values.')).toBeVisible();

  await page.getByRole('switch', { name: 'Missing values' }).click();
  await expect(page).toHaveURL(/\/app\/admin\/ingredients$/);
  await page.getByRole('button', { name: `Edit ${name}` }).click();
  await dialog.getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('heading', { level: 1, name: `History of ${name}` })).toBeVisible();
  const entries = page.getByRole('main').getByRole('listitem').filter({ hasText: name });
  await expect(entries).toHaveCount(2);
  await expect(entries.first()).toContainText('Density (g/ml): none → 0.7');
  await expect(entries.first()).toContainText(/carol/i);
});

test('filters the change log by kind and user', async ({ browser }) => {
  const session = await logIn(browser, 'carol');
  const { page } = session;
  const name = unique('Smoky');
  await create(session, 'tag', name);

  await openSection(page, 'Change log');
  const entry = page.getByRole('main').getByRole('listitem').filter({ hasText: name });
  await expect(entry).toContainText('Tag created:');

  await page.getByRole('combobox', { name: 'Kind' }).click();
  await page.getByRole('option', { name: 'Unit' }).click();
  await page.waitForURL(/kind=unit/);
  await expect(entry).toBeHidden();
  await page.goto('/app/admin/changes?kind=tag');
  await expect(entry).toBeVisible();
  await page.getByRole('combobox', { name: 'Changed by' }).click();
  await page.getByRole('option', { name: 'System' }).click();
  await page.waitForURL(/user=system/);
  await expect(entry).toBeHidden();
});

test('lists the sections on a phone', async ({ browser }) => {
  const { page } = await logIn(browser, 'carol');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Admin' }).click();
  await expect(page.getByRole('heading', { name: 'Data to fix' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Cuisines' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cuisines' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Admin' })).toBeHidden();
  await page.getByRole('main').getByRole('link', { name: 'Admin' }).click();
  await expect(page.getByRole('heading', { name: 'Data to fix' })).toBeVisible();
});
