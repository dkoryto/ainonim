// Smoke test of the package that goes to the Chrome Web Store: the production build, unpacked
// from its zip, without the e2e test bridge. Run by the release workflow with
// AINONIM_PACKAGE_DIR=<unpacked zip>; skipped otherwise. It walks the user's path once: type
// personal data, open the panel, mask, undo. Out of the box the package runs only on the AI chat
// sites (other sites need a permission the user grants), so the test page is served as
// chatgpt.com.
import { resolve } from 'node:path';
import type { BrowserContext } from '@playwright/test';
import { type FixtureServer, startFixtureServer } from './lib-page';
import { expect, launchWithExtension, test } from './fixtures';
import { clickMask, clickRevert, icon, openPanel } from './panel';

const PACKAGE_DIR = process.env.AINONIM_PACKAGE_DIR;
const ORIGINAL = 'Jan Kowalski, PESEL 50810112354';
const MASKED = '<OSOBA_1>, PESEL <PESEL_1>';

test.skip(!PACKAGE_DIR, 'set AINONIM_PACKAGE_DIR to an unpacked production package');

let server: FixtureServer;
let context: BrowserContext;

test.beforeAll(async () => {
  server = await startFixtureServer();
  context = await launchWithExtension({ extensionPath: resolve(PACKAGE_DIR ?? '') });
  await context.route(
    (url) => url.hostname === 'chatgpt.com',
    async (route) => {
      const path = new URL(route.request().url()).pathname.slice(1);
      await route.fulfill({ response: await route.fetch({ url: server.url(path) }) });
    },
  );
});

test.afterAll(async () => {
  await context.close();
  await server.close();
});

test('the store package detects, masks and undoes', async () => {
  const page = await context.newPage();
  await page.goto('https://chatgpt.com/fields.html');
  const field = page.locator('#plain');

  await field.click();
  await page.keyboard.type(ORIGINAL);
  await openPanel(page, field, 2);
  await clickMask(page);
  await expect(field).toHaveValue(MASKED);

  await clickRevert(page);
  await expect(field).toHaveValue(ORIGINAL);
});

test('the store package does nothing on other sites until the user grants access', async () => {
  // The same page first on the chat site, so the engine is warm and an icon would show at once.
  const chat = await context.newPage();
  await chat.goto('https://chatgpt.com/fields.html');
  await chat.locator('#plain').click();
  await chat.keyboard.type(ORIGINAL);
  await expect(icon(chat)).toBeVisible({ timeout: 60_000 });

  const page = await context.newPage();
  await page.goto(server.url('fields.html'));
  await page.locator('#plain').click();
  await page.keyboard.type(ORIGINAL);
  await page.waitForTimeout(3000);
  await expect(page.locator('ainonim-icon, ainonim-badge')).toHaveCount(0);
});
