import { expect, Locator, Page, test } from '@playwright/test';
import { createRecipe, logIn, unique } from './support';

test('shares a recipe with someone, who can edit it only when allowed', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const bob = await logIn(browser, 'bob');
  const name = unique('Secret sauce');
  const id = await createRecipe(alice, name);

  await bob.page.goto(`/app/recipes/${id}`);
  await expect(bob.page.getByText('recipe not found')).toBeVisible();

  const dialog = await openShareDialog(alice.page, id, name);
  await expect(dialog.getByText('Nobody yet.')).toBeVisible();
  await dialog.getByLabel('Username or email address').fill('nobody-with-this-name');
  await dialog.getByRole('button', { name: /Add$/ }).click();
  await expect(dialog.getByText('Nobody has exactly this username or email address.')).toBeVisible();
  await dialog.getByLabel('Username or email address').fill('bob');
  await dialog.getByRole('button', { name: /Add$/ }).click();
  const share = dialog.getByRole('listitem').filter({ hasText: 'Bob' });
  await expect(share.getByRole('combobox')).toHaveText('Can view');

  await openOnceShared(bob.page, id, name);
  await expect(bob.page.getByText('Mix everything')).toBeVisible();
  for (const action of [/Edit$/, /Share$/, /Delete$/]) {
    await expect(bob.page.getByRole('button', { name: action })).toBeHidden();
  }
  await bob.page.goto(`/app/recipes/${id}/edit`);
  await expect(bob.page.getByText('You can only view this recipe')).toBeVisible();
  await expect(bob.page).toHaveURL(`/app/recipes/${id}`);

  await bob.page.goto('/app/recipes');
  await bob.page.getByLabel('Search').fill(name);
  const card = bob.page.getByRole('link', { name });
  await expect(card.getByText('Shared by Alice')).toBeVisible();
  await bob.page.getByRole('button', { name: 'Mine', exact: true }).click();
  await expect(card).toBeHidden();
  await bob.page.getByRole('button', { name: 'Shared with me' }).click();
  await expect(card).toBeVisible();

  await share.getByRole('combobox').click();
  await alice.page.getByRole('option', { name: 'Can edit' }).click();
  await expect(share.getByRole('combobox')).toBeEnabled();
  await card.click();
  await bob.page.getByRole('button', { name: /Edit$/ }).click();
  await expect(bob.page.getByLabel('Name')).toHaveValue(name);
  await expect(bob.page.getByRole('button', { name: /Delete$/ })).toBeHidden();

  await share.getByRole('button', { name: /^Stop sharing/ }).click();
  await expect(dialog.getByText('Nobody yet.')).toBeVisible();
  await bob.page.goto(`/app/recipes/${id}`);
  await expect(bob.page.getByText('recipe not found')).toBeVisible();
});

test('lets everyone view a recipe', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const bob = await logIn(browser, 'bob');
  const name = unique('Village bread');
  const id = await createRecipe(alice, name);

  const dialog = await openShareDialog(alice.page, id, name);
  await dialog.getByRole('switch', { name: 'Everyone can view' }).click();
  await openOnceShared(bob.page, id, name);
  await expect(bob.page.getByRole('button', { name: /Edit$/ })).toBeHidden();

  await openShareDialog(alice.page, id, name);
  await expect(dialog.getByRole('switch', { name: 'Everyone can view' })).toBeChecked();
});

test('shares a recipe with a household', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const bob = await logIn(browser, 'bob');
  const { page } = alice;
  const household = unique('The Smiths');
  const name = unique('Family pie');
  const id = await createRecipe(alice, name);

  await page.goto('/app/profile');
  await page.getByLabel('Name of a new household').fill(household);
  await page.getByRole('button', { name: 'Create' }).click();
  const section = page.getByRole('region', { name: household });
  await section.getByLabel(/^Add a member/).fill('bob');
  await section.getByRole('button', { name: 'Add' }).click();
  await expect(section.getByRole('listitem').filter({ hasText: 'Bob' })).toBeVisible();

  await page.getByLabel('Name of a new household').fill(household);
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('a household with this name already exists')).toBeVisible();

  const dialog = await openShareDialog(page, id, name);
  await dialog.getByRole('button', { name: 'Household' }).click();
  await dialog.getByRole('combobox', { name: 'Household' }).click();
  await page.getByRole('option', { name: household }).click();
  await dialog.getByRole('button', { name: /Add$/ }).click();
  await expect(dialog.getByRole('listitem').filter({ hasText: household })).toBeVisible();

  // Bob was logged in all along, and sees the recipe once he comes back to the app.
  await expect(async () => {
    await bob.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(bob.page.getByRole('link', { name })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 25_000 });
  await openOnceShared(bob.page, id, name);
  await bob.page.goto('/app/profile');
  await bob.page.getByRole('button', { name: `Leave ${household}` }).click();
  await bob.page.getByRole('alertdialog').getByRole('button', { name: 'Leave' }).click();
  await expect(bob.page.getByRole('region', { name: household })).toBeHidden();

  await page.goto('/app/profile');
  await expect(section.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: `Delete ${household}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(section).toBeHidden();
  await page.reload();
  await expect(page.getByLabel('Name of a new household')).toBeVisible();
  await expect(section).toBeHidden();
});

async function openShareDialog(page: Page, id: string, name: string): Promise<Locator> {
  await page.goto(`/app/recipes/${id}`);
  await page.getByRole('button', { name: /Share$/ }).click();
  return page.getByRole('dialog', { name: `Share ${name}` });
}

/** The other services hear about a share a moment later, through RabbitMQ. */
async function openOnceShared(page: Page, id: string, name: string): Promise<void> {
  await expect(async () => {
    await page.goto(`/app/recipes/${id}`);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
}
