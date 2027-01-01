import { expect, Page, test } from '@playwright/test';
import { createRecipe, expectSuccess, logIn, openOnceShared, Session, unique } from './support';

test('notifies someone of a recipe that is shared with them, until it no longer is', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const bob = await logIn(browser, 'bob');
  const name = unique('Rendang');
  const id = await createRecipe(alice, name);
  const share = { target_type: 'user', target_id: bob.userId, permission: 'read' };
  await expectSuccess(await alice.api.put(`recipe/${id}/shares`, { data: share }));

  // On a phone as well.
  await bob.page.setViewportSize({ width: 390, height: 844 });
  await waitForNotification(bob.page, name);
  const entry = bob.page.getByRole('dialog', { name: 'Notifications' }).getByRole('link', { name });
  await expect(entry).toContainText(`Alice Baker shared ${name} with you`);
  await expect(entry).toContainText('Unread');
  await entry.click();
  await expect(bob.page).toHaveURL(`/app/recipes/${id}`);
  await openOnceShared(bob.page, id, name);

  await bell(bob.page).click();
  await expect(entry).toBeVisible();
  await expect(entry).not.toContainText('Unread');

  await expectSuccess(await alice.api.delete(`recipe/${id}/shares/user/${bob.userId}`));
  await bob.page.reload();
  await bell(bob.page).click();
  await expect(bob.page.getByRole('button', { name: /This recipe is no longer available/ }).first()).toBeVisible();
  await expect(entry).toBeHidden();
  await expectNothingFor(alice, name);
});

test('notifies someone who is added to a household, and opens it', async ({ browser }) => {
  const alice = await logIn(browser, 'alice');
  const carol = await logIn(browser, 'carol');
  const name = unique('The Cooks');
  const created = await alice.api.post('user/households', { data: { name } });
  await expectSuccess(created);
  const { id } = (await created.json()) as { id: string };

  try {
    await expectSuccess(await alice.api.post(`user/households/${id}/members`, { data: { query: 'carol' } }));
    await waitForNotification(carol.page, name);
    await carol.page.getByRole('dialog', { name: 'Notifications' }).getByRole('link', { name }).click();
    await expect(carol.page).toHaveURL(`/app/profile#household-${id}`);
    await expect(carol.page.getByRole('region', { name })).toBeInViewport();
  } finally {
    await expectSuccess(await alice.api.delete(`user/households/${id}`));
  }
});

const bell = (page: Page) => page.getByRole('button', { name: /^Notifications/ });

/** Opens the list with a notification about name, which arrives a moment later, through RabbitMQ. */
async function waitForNotification(page: Page, name: string): Promise<void> {
  const list = page.getByRole('dialog', { name: 'Notifications' });
  await expect(async () => {
    await page.reload();
    await expect(page.getByRole('button', { name: /^Notifications, \d+ unread$/ })).toBeVisible({ timeout: 5_000 });
    await bell(page).click();
    await expect(list.getByRole('link', { name })).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
}

/** Whoever does something is not notified of it. */
async function expectNothingFor({ api }: Session, name: string): Promise<void> {
  const response = await api.get('bff/notifications?limit=100');
  await expectSuccess(response);
  expect(await response.text()).not.toContain(name);
}
