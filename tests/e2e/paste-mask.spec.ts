// Masking on paste and the shortcut "Zamaskuj pole" with the real extension on a plain page. The
// paste is a real one (Ctrl/Cmd+V from the system clipboard), so the event is trusted, as a
// user's is; the page records every paste and input it sees, to show it never got the original.
import type { BrowserContext, Page } from '@playwright/test';
import { type FixtureServer, startFixtureServer } from './lib-page';
import { expect, serviceWorker, test } from './fixtures';

declare const chrome: {
  storage: { sync: { set: (items: Record<string, unknown>) => Promise<void> } };
  commands: { getAll: () => Promise<{ name?: string; shortcut?: string }[]> };
  tabs: {
    query: (filter: { active: boolean }) => Promise<{ id?: number; url?: string }[]>;
    sendMessage: (tabId: number, message: unknown) => Promise<unknown>;
  };
};

interface Seen {
  pastes: string[];
  values: string[];
}

const ORIGINAL = 'Jan Kowalski, PESEL 50810112354';
const MASKED = '<OSOBA_1>, PESEL <PESEL_1>';
/** A cold Pyodide start comes first. */
const FIRST_ANALYSIS_MS = 45_000;

let server: FixtureServer;

test.beforeAll(async () => {
  server = await startFixtureServer();
});

test.afterAll(async () => {
  await server.close();
});

async function setSync(context: BrowserContext, items: Record<string, unknown>): Promise<void> {
  const worker = await serviceWorker(context);
  await worker.evaluate((values) => chrome.storage.sync.set(values), items);
}

/** fields.html, recording what the page itself sees of pastes and of the textarea's value. */
async function openFields(context: BrowserContext): Promise<Page> {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(server.url('')).origin,
  });
  const page = await context.newPage();
  await page.goto(server.url('fields.html'));
  await page.evaluate(() => {
    const seen = { pastes: [] as string[], values: [] as string[] };
    (window as unknown as { seen: Seen }).seen = seen;
    document.addEventListener('paste', (event) => {
      seen.pastes.push(event.clipboardData?.getData('text/plain') ?? '');
    });
    document.addEventListener('input', (event) => {
      seen.values.push((event.target as HTMLTextAreaElement).value);
    });
  });
  return page;
}

const seenBy = (page: Page): Promise<Seen> =>
  page.evaluate(() => (window as unknown as { seen: Seen }).seen);

async function pasteText(page: Page, text: string): Promise<void> {
  await page.evaluate((value) => navigator.clipboard.writeText(value), text);
  await page.keyboard.press('ControlOrMeta+V');
}

test('masks a paste before the page sees it, at the caret', async ({ context }) => {
  await setSync(context, { pasteMask: true });
  const page = await openFields(context);
  const field = page.locator('#plain');
  await field.fill('Klient: ');
  await field.click();
  await field.press('End');

  await pasteText(page, ORIGINAL);

  await expect(field).toHaveValue(`Klient: ${MASKED}`, { timeout: FIRST_ANALYSIS_MS });
  const seen = await seenBy(page);
  expect(seen.pastes).toEqual([]);
  expect(seen.values.some((value) => value.includes('Kowalski'))).toBe(false);
});

test('leaves pastes to the page while the setting is off', async ({ context }) => {
  const page = await openFields(context);
  const field = page.locator('#plain');
  await field.click();

  await pasteText(page, ORIGINAL);

  await expect(field).toHaveValue(ORIGINAL);
  expect((await seenBy(page)).pastes).toEqual([ORIGINAL]);
});

test('offers the shortcut and masks the focused field on its command', async ({ context }) => {
  const worker = await serviceWorker(context);
  const commands = await worker.evaluate(() => chrome.commands.getAll());
  expect(commands.find((command) => command.name === 'mask-field')?.shortcut).toBeTruthy();

  const page = await openFields(context);
  const field = page.locator('#plain');
  await field.fill(ORIGINAL);
  await field.focus();

  // Chrome handles the key itself, which Playwright's keyboard cannot reach; the worker sends
  // the tab what the shortcut's handler sends (lib/background/commands.ts).
  const url = page.url();
  await worker.evaluate(async (pageUrl) => {
    const tabs = await chrome.tabs.query({ active: true });
    const tab = tabs.find((candidate) => candidate.url === pageUrl);
    if (tab?.id === undefined) throw new Error('the page tab is not active');
    await chrome.tabs.sendMessage(tab.id, { type: 'ainonim/mask-field' });
  }, url);

  await expect(field).toHaveValue(MASKED, { timeout: FIRST_ANALYSIS_MS });
});

test('masks a paste into a ProseMirror editor (as in ChatGPT), keeping its lines', async ({
  context,
}) => {
  await setSync(context, { pasteMask: true });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(server.url('')).origin,
  });
  const page = await context.newPage();
  await page.goto(server.url('prosemirror.html'));
  const editor = page.locator('.ProseMirror');
  await editor.click();

  await pasteText(page, `${ORIGINAL}\nDrugi wiersz`);

  await expect(editor.locator('p')).toHaveText([MASKED, 'Drugi wiersz'], {
    timeout: FIRST_ANALYSIS_MS,
  });
});

test('masks a paste before a page listener added in <head> sees it', async ({ context }) => {
  await setSync(context, { pasteMask: true });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
    origin: new URL(server.url('')).origin,
  });
  const page = await context.newPage();
  await page.goto(server.url('paste-early.html'));
  const field = page.locator('#plain');
  await field.click();

  await pasteText(page, ORIGINAL);

  await expect(field).toHaveValue(MASKED, { timeout: FIRST_ANALYSIS_MS });
  expect(await page.evaluate(() => (window as unknown as { early: string[] }).early)).toEqual([]);
});
