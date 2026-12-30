import { APIRequestContext, APIResponse, Browser, expect, Page, request } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { environment } from '../../src/environments/environment.e2e';

const SECRETS = join(__dirname, '../.stack/.env');

/** A user from e2e/authentik/test-users.yaml. */
export type Username = 'alice' | 'bob' | 'carol';

/** A user who is logged in, in a browser session of their own. */
export interface Session {
  page: Page;
  /** Calls the backend as this user. */
  api: APIRequestContext;
  userId: string;
}

interface AccessTokenClaims {
  sub: string;
}

/** Logs in through Authentik's own login page. */
export async function logIn(browser: Browser, username: Username): Promise<Session> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Login' }).click();

  await page.getByRole('textbox', { name: 'Email or Username' }).fill(username);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByLabel('Password').and(page.locator('input')).fill(testPassword());
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForURL('**/app/home');

  const token = await accessToken(page);
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as AccessTokenClaims;
  const api = await request.newContext({
    baseURL: `${environment.backend}/api/v2/`,
    extraHTTPHeaders: { Authorization: `Bearer ${token}` },
  });
  return { page, api, userId: claims.sub };
}

/** Returns a name no other test or earlier run uses. */
export function unique(name: string): string {
  return `${name} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Makes a recipe with one step, for tests that are about something else than creating one. */
export async function createRecipe({ api }: Session, name: string, more: object = {}): Promise<string> {
  const response = await api.post('bff/recipe', {
    data: { name, description: 'Made by an e2e test', serving_count: 2, instructions: [{ sequence: 1, description: 'Mix everything' }], ...more },
  });
  await expectSuccess(response);
  const { recipe_id } = (await response.json()) as { recipe_id: string };
  return recipe_id;
}

/** The other services hear about a share a moment later, through RabbitMQ. */
export async function openOnceShared(page: Page, id: string, name: string): Promise<void> {
  await expect(async () => {
    await page.goto(`/app/recipes/${id}`);
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
}

/** Fails with the backend's own explanation. */
export async function expectSuccess(response: APIResponse): Promise<void> {
  expect(response.ok(), `${response.url()} answered ${response.status()}: ${await response.text()}`).toBe(true);
}

function testPassword(): string {
  if (!process.env['E2E_USER_PASSWORD']) {
    if (!existsSync(SECRETS)) {
      throw new Error('The backend is not running. Start it with: npm run e2e:up');
    }
    process.loadEnvFile(SECRETS);
  }
  return process.env['E2E_USER_PASSWORD'] ?? '';
}

/** Reads the token that angular-auth-oidc-client keeps in the local storage. */
async function accessToken(page: Page): Promise<string> {
  const token = await page.evaluate(() => {
    const entries = Object.values(localStorage).map((value: string) => JSON.parse(value) as { authzData?: string });
    return entries.find(({ authzData }) => authzData)?.authzData;
  });
  if (!token) {
    throw new Error('No access token after logging in');
  }
  return token;
}
