import { expect, test } from '@playwright/test';
import { createRecipe, expectSuccess, logIn, unique } from './support';

test('finds an ingredient while typing, and asks before creating a similar one', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const { page } = alice;
  const known = unique('Kohlrabi');
  await alice.api.post('ingredient', { data: { name: known } });
  await page.goto(`/app/recipes/${await createRecipe(alice, unique('Slaw'))}/edit`);

  await page.getByRole('button', { name: /Add$/ }).click();
  const line = page.getByRole('dialog', { name: 'Add ingredient' });
  const picker = line.getByRole('combobox', { name: 'Ingredient' });
  await picker.fill(known.toUpperCase().slice(0, -2));
  await page.getByRole('option', { name: known, exact: true }).click();
  await expect(picker).toHaveValue(known);

  const similar = `${known}s`;
  await picker.fill(similar);
  await page.getByRole('option', { name: `Create "${similar}"` }).click();
  await expect(line.getByText('Did you mean one of these?')).toBeVisible();
  await line.getByRole('button', { name: known, exact: true }).click();
  await expect(picker).toHaveValue(known);

  await picker.fill(similar);
  await page.getByRole('option', { name: `Create "${similar}"` }).click();
  await line.getByRole('button', { name: `No, create ${similar}` }).click();
  await expect(picker).toHaveValue(similar);

  // Text that was not picked must not be saved as the previous choice.
  await picker.fill('something else');
  await line.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(line.getByText('Choose an ingredient.')).toBeVisible();
});

test('lets an admin change and clear the density of an ingredient', async ({ browser }) => {
  const { page, api } = await logIn(browser, 'carol');
  const name = unique('Maple syrup');
  await api.post('ingredient', { data: { name } });

  await page.goto('/app/ingredients');
  await page.getByRole('searchbox', { name: 'Search ingredients' }).fill(name);
  const row = page.getByRole('row').filter({ hasText: name });
  const dialog = page.getByRole('dialog', { name: 'Edit ingredient' });
  const change = async (density: string) => {
    await row.getByRole('button', { name: `Edit ${name}` }).click();
    await dialog.getByLabel('Density').fill(density);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
  };

  await change('1.32');
  await expect(row).toContainText('1.32 g/ml');
  await change('');
  await expect(row).not.toContainText('g/ml');
});

test('lets an admin change a unit', async ({ browser }) => {
  const { page } = await logIn(browser, 'carol');
  await page.goto('/app/ingredients');
  await page.getByRole('link', { name: 'Units' }).click();
  const row = page.getByRole('row').filter({ hasText: 'Pinch' });
  const dialog = page.getByRole('dialog', { name: 'Edit unit' });
  const change = async (factor: string) => {
    await row.getByRole('button', { name: 'Edit Pinch' }).click();
    await dialog.getByLabel('One of these equals').fill(factor);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(row).toContainText(`${factor} ml`);
  };

  await change('0.35');
  await change('0.31');
});

test('does not offer catalogue administration to others', async ({ browser }) => {
  const { page } = await logIn(browser, 'bob');
  await page.goto('/app/ingredients');
  await expect(page.getByRole('button', { name: /New$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^(Edit|Delete)|Delete$/ })).toHaveCount(0);

  await page.getByRole('link', { name: 'Units' }).click();
  await expect(page.getByRole('cell', { name: 'Gram (g)', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Edit/ })).toHaveCount(0);
});

test('lets an admin rename and delete a tag', async ({ browser }) => {
  const { page, api } = await logIn(browser, 'carol');
  const [name, taken, renamed] = [unique('Festive'), unique('Taken'), unique('Holiday')];
  for (const tag of [name, taken]) {
    await expectSuccess(await api.post('metadata/tag', { data: { name: tag } }));
  }

  await page.getByRole('button', { name: 'User menu' }).click();
  await page.getByRole('menuitem', { name: 'Tags' }).click();
  await page.getByRole('searchbox', { name: 'Search tags' }).fill(name);
  await page.getByRole('button', { name: `Rename ${name}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Rename tag' });
  await dialog.getByLabel('Name').fill(taken.toUpperCase());
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(`The tag "${taken}" already exists.`)).toBeVisible();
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

test('keeps the tags screen from everyone else', async ({ browser }) => {
  const { page } = await logIn(browser, 'bob');
  await page.getByRole('button', { name: 'User menu' }).click();
  await expect(page.getByRole('menuitem', { name: 'Trash' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Tags' })).toHaveCount(0);

  await page.goto('/app/tags');
  await page.waitForURL('**/app/home');
});

test('adds an ingredient with weights that were copied from a similar one', async ({ browser }) => {
  const { page, api } = await logIn(browser, 'alice');
  const [known, name, unknown] = [unique('Single cream'), unique('Pouring cream'), unique('Mystery cream')];
  await expectSuccess(await api.post('ingredient?force=true', { data: { name: known, density_g_per_ml: '1.01' } }));
  await expectSuccess(await api.post('ingredient?force=true', { data: { name: unknown } }));

  await page.goto('/app/ingredients');
  await page.getByRole('button', { name: /New$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'New ingredient' });
  const density = dialog.getByLabel('100 ml weighs');
  const copyFrom = async (source: string) => {
    await dialog.getByRole('combobox', { name: 'Copy values from' }).fill(source);
    await page.getByRole('option', { name: source, exact: true }).click();
  };
  await dialog.getByLabel('Name', { exact: true }).fill(name);

  await copyFrom(known);
  await expect(density).toHaveValue('101');
  await copyFrom(unknown);
  await expect(dialog.getByText(`${unknown} has no weights to copy.`)).toBeVisible();
  await expect(density).toHaveValue('101');

  await density.fill('0');
  await density.press('Enter');
  await expect(density).toHaveAccessibleDescription('Enter a number above 0, or leave it empty.');
  await expect(dialog.getByRole('button', { name: 'Create' })).toBeDisabled();
  await density.fill('102');
  await dialog.getByLabel('1 piece weighs').fill('30.5');
  const create = dialog.getByRole('button', { name: /^Create/ });
  await create.click();
  // The names look alike, so the app may ask first.
  await expect(async () => {
    if (await dialog.isVisible()) {
      await dialog.getByRole('button', { name: 'Create anyway' }).click({ timeout: 1_000 });
    }
    await expect(dialog).toBeHidden({ timeout: 1_000 });
  }).toPass();

  await page.getByRole('searchbox', { name: 'Search ingredients' }).fill(name);
  const row = page.getByRole('row').filter({ hasText: name });
  await expect(row).toContainText('1.02 g/ml');
  await expect(row).toContainText('30.5 g');
});
