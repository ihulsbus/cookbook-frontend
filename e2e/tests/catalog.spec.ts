import { expect, test } from '@playwright/test';
import { createRecipe, logIn, unique } from './support';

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
