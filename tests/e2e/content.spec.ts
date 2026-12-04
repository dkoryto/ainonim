// The content script with the real extension: the icon and panel, masking, generalising, undo,
// the per-site level, and restoring answers on a stand-in for chatgpt.com. Everything is served
// locally (127.0.0.1 or `context.route`), so the tests run offline.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { BrowserContext, Locator, Page } from '@playwright/test';
import { type FixtureServer, startFixtureServer } from './lib-page';
import {
  analyzeInPage,
  expect,
  readLogInPage,
  sendRawInPage,
  serviceWorker,
  test,
} from './fixtures';
import { clickGeneral, clickMask, clickRevert, clickRow, icon, openPanel, panel } from './panel';

// The parts of the chrome.* API the tests call inside the service worker.
declare const chrome: {
  storage: {
    sync: {
      set: (items: Record<string, unknown>) => Promise<void>;
      remove: (key: string) => Promise<void>;
    };
    session: { get: (key: string) => Promise<Record<string, unknown>> };
    local: { get: (key: string) => Promise<Record<string, unknown>> };
  };
};

const ORIGINAL = 'Jan Kowalski, PESEL 50810112354';
const MASKED = '<OSOBA_1>, PESEL <PESEL_1>';
const CHATGPT_PAGE = resolve(import.meta.dirname, 'pages/chatgpt.html');

let server: FixtureServer;

test.beforeAll(async () => {
  server = await startFixtureServer();
});

test.afterAll(async () => {
  await server.close();
});

/** The masking log as the service worker stored it (lib/log/store.ts). */
async function storedLog(context: BrowserContext): Promise<unknown[]> {
  const worker = await serviceWorker(context);
  return worker.evaluate(async () => {
    const stored = (await chrome.storage.local.get('maskingLog')).maskingLog;
    return Array.isArray(stored) ? (stored as unknown[]) : [];
  });
}

async function openLogTab(context: BrowserContext): Promise<Page> {
  const worker = await serviceWorker(context);
  const page = await context.newPage();
  await page.goto(`chrome-extension://${new URL(worker.url()).host}/options.html#dziennik`);
  return page;
}

async function setLevel(context: BrowserContext, hostname: string, level: string): Promise<void> {
  const worker = await serviceWorker(context);
  await worker.evaluate(
    ({ host, value }) =>
      chrome.storage.sync.set({ siteLevels: value === 'warn' ? {} : { [host]: value } }),
    { host: hostname, value: level },
  );
}

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('missing box');
  return box;
}

/**
 * The panel never covers the field: it sits right above it, or right below when there is no room
 * above, with its right edge on the field's right edge.
 */
async function expectPanelAt(page: Page, field: Locator, where: 'above' | 'below'): Promise<void> {
  const [panelBox, fieldBox] = await Promise.all([boxOf(panel(page)), boxOf(field)]);
  expect(Math.abs(panelBox.x + panelBox.width - (fieldBox.x + fieldBox.width))).toBeLessThan(1);
  if (where === 'above') {
    expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(fieldBox.y);
    expect(panelBox.y + panelBox.height).toBeGreaterThan(fieldBox.y - 10);
  } else {
    expect(panelBox.y).toBeGreaterThanOrEqual(fieldBox.y + fieldBox.height);
    expect(panelBox.y).toBeLessThan(fieldBox.y + fieldBox.height + 10);
  }
}

/**
 * The icon's button is a 24 px square (WCAG 2.2 target size; the 20 px glyph sits in 2 px of
 * padding) inside the field's bottom-right corner, 2 px from both edges.
 */
async function expectIconInCorner(page: Page, field: Locator): Promise<void> {
  const [iconBox, fieldBox] = await Promise.all([boxOf(icon(page)), boxOf(field)]);
  expect(iconBox.width).toBe(24);
  expect(iconBox.height).toBe(24);
  expect(Math.abs(fieldBox.x + fieldBox.width - 2 - (iconBox.x + iconBox.width))).toBeLessThan(1);
  expect(Math.abs(fieldBox.y + fieldBox.height - 2 - (iconBox.y + iconBox.height))).toBeLessThan(1);
}

/** Load Pyodide first, so waiting for an icon that must not appear is not hidden by a cold start. */
async function warmUp(page: Page): Promise<void> {
  const response = await analyzeInPage(page, 'Jan');
  expect(response.ok).toBe(true);
}

test.describe('fields on a plain page', () => {
  test('shows the icon only after typing and opens the panel only from it', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    await warmUp(page);
    const field = page.locator('#plain');

    await field.click();
    await page.waitForTimeout(1_000);
    await expect(icon(page)).toHaveCount(0);

    await page.keyboard.type(ORIGINAL);
    await expect(icon(page)).toBeVisible({ timeout: 15_000 });
    await expectIconInCorner(page, field);
    // Long enough for the analysis: the panel still waits for the icon.
    await page.waitForTimeout(1_500);
    await expect(panel(page)).toHaveCount(0);

    await icon(page).click();
    await expect(panel(page)).toBeVisible();
    await expect(field).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);
  });

  test('analyses a field that was filled before the content script started', async ({
    context,
  }) => {
    const page = await context.newPage();
    await page.goto(server.url('prefilled.html'));
    await openPanel(page, page.locator('#prefilled'), 2);
  });

  test('masks a textarea from the panel and undoes it', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    const field = page.locator('#plain');

    await field.click();
    await page.keyboard.type(ORIGINAL);
    await openPanel(page, field, 2);
    // The field is at the top of the page: no room above it.
    await expectPanelAt(page, field, 'below');
    await clickMask(page);

    await expect(field).toHaveValue(MASKED);
    // The panel stays open and offers "Cofnij".
    await expect(panel(page)).toBeVisible();
    await clickRevert(page);
    await expect(field).toHaveValue(ORIGINAL);
    await expect(field).toBeFocused();
  });

  test('logs a manual masking with counts only', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    const field = page.locator('#plain');

    await field.click();
    await page.keyboard.type(ORIGINAL);
    await openPanel(page, field, 2);
    await clickMask(page);
    await expect(field).toHaveValue(MASKED);

    await expect.poll(() => storedLog(context)).toHaveLength(1);
    const [entry] = await storedLog(context);
    expect(entry).toEqual({
      at: expect.any(Number),
      host: '127.0.0.1',
      source: 'manual',
      masked: 2,
      generalised: 0,
      categories: { PERSON: 1, PESEL: 1 },
    });
    expect(JSON.stringify(entry)).not.toMatch(/Kowalski|50810112354|OSOBA_1/);
  });

  test('a page cannot log for another site or send a malformed entry', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    const report = { masked: 1, generalised: 0, categories: { PERSON: 1 } };

    const forged = await sendRawInPage(page, {
      type: 'ainonim/log-append',
      id: 'l1',
      source: 'auto',
      host: 'chatgpt.com',
      ...report,
    });
    const malformed = await sendRawInPage(page, {
      type: 'ainonim/log-append',
      id: 'l2',
      source: 'auto',
      masked: 1,
      generalised: 0,
      categories: { PERSON: 1, 'Jan Kowalski': 1 },
    });

    expect(forged).toEqual({ id: 'l1', ok: true });
    expect(malformed).toMatchObject({ id: 'l2', ok: false, code: 'invalid-request' });
    const log = await storedLog(context);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ host: '127.0.0.1', source: 'auto' });
    // Appending is all a content script can do: storage.local is closed to it.
    expect(await readLogInPage(page)).toEqual({
      ok: false,
      error: expect.stringContaining('not allowed') as unknown,
    });
  });

  test('masks only the values left checked', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    const field = page.locator('#plain');

    await field.click();
    await page.keyboard.type(ORIGINAL);
    await openPanel(page, field, 2);
    await clickRow(page, 0, 2);
    await clickMask(page);

    await expect(field).toHaveValue('Jan Kowalski, PESEL <PESEL_1>');
    await expect(field).toBeFocused();
  });

  test('writes a generalised value for a row set to "ogólnie"', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    const field = page.locator('#plain');

    await field.click();
    await page.keyboard.type(ORIGINAL);
    await openPanel(page, field, 2);
    await clickGeneral(page, 0, 2);
    await clickMask(page);

    await expect(field).toHaveValue('[osoba], PESEL <PESEL_1>');
    await expect(field).toBeFocused();
  });

  test('does not undo once the masked text was edited', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    const field = page.locator('#plain');

    await field.click();
    await page.keyboard.type(ORIGINAL);
    await openPanel(page, field, 2);
    await clickMask(page);
    await expect(field).toHaveValue(MASKED);

    await page.keyboard.type('!');
    await clickRevert(page);
    await page.waitForTimeout(500);
    await expect(field).toHaveValue(`${MASKED}!`);
  });

  test('masks a contenteditable editor and highlights what it found', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    const field = page.locator('#rich');

    await field.click();
    await page.keyboard.type(ORIGINAL);

    await openPanel(page, field, 2);
    await expectPanelAt(page, field, 'above');
    expect(await page.evaluate(() => CSS.highlights.get('ainonim-pii')?.size)).toBe(2);
    await clickMask(page);

    await expect(field).toHaveText(MASKED);
    expect(await page.evaluate(() => CSS.highlights.get('ainonim-pii')?.size ?? 0)).toBe(0);
    await clickRevert(page);
    await expect(field).toHaveText(ORIGINAL);
  });

  test('analyses text pasted into a ProseMirror editor, which fires no input', async ({
    context,
  }) => {
    const page = await context.newPage();
    await page.goto(server.url('prosemirror.html'));
    const editor = page.locator('.ProseMirror');

    await editor.click();
    // ProseMirror cancels the paste event and inserts the clipboard text in its own transaction.
    await editor.evaluate((element, text) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      const paste = new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      });
      element.dispatchEvent(paste);
      if (!paste.defaultPrevented) throw new Error('the editor did not handle the paste');
    }, ORIGINAL);

    await expect(editor).toHaveText(ORIGINAL);
    await openPanel(page, editor, 2);
    await clickMask(page);
    await expect(editor).toHaveText(MASKED);
  });

  test('shows nothing for a password field', async ({ context }) => {
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    await warmUp(page);

    await page.locator('#secret').click();
    await page.keyboard.type(ORIGINAL);
    await page.waitForTimeout(1_500);

    await expect(page.locator('ainonim-icon, ainonim-badge')).toHaveCount(0);
  });

  test('does nothing at level off and follows a level change', async ({ context }) => {
    await setLevel(context, '127.0.0.1', 'off');
    const page = await context.newPage();
    await page.goto(server.url('fields.html'));
    await warmUp(page);
    const field = page.locator('#plain');

    await field.click();
    await page.keyboard.type(ORIGINAL);
    await page.waitForTimeout(1_500);
    await expect(page.locator('ainonim-icon, ainonim-badge')).toHaveCount(0);

    await setLevel(context, '127.0.0.1', 'warn');
    await page.keyboard.type('.');
    await expect(icon(page)).toBeVisible({ timeout: 15_000 });

    await setLevel(context, '127.0.0.1', 'off');
    await expect(page.locator('ainonim-icon, ainonim-badge')).toHaveCount(0);
  });
});

test.describe('chat site (stand-in for chatgpt.com)', () => {
  test.beforeEach(async ({ context }) => {
    const html = await readFile(CHATGPT_PAGE, 'utf8');
    await context.route(
      (url) => url.hostname === 'chatgpt.com',
      (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }),
    );
  });

  async function maskInComposer(page: Page): Promise<void> {
    const composer = page.getByRole('textbox', { name: 'Zapytaj ChatGPT' });
    await composer.click();
    await page.keyboard.type(ORIGINAL);
    await openPanel(page, composer, 2);
    await clickMask(page);
    await expect(composer).toHaveText(MASKED);
  }

  /** Append an assistant answer the way a stream does: one text node that grows. */
  async function streamAnswer(page: Page, chunks: string[]): Promise<Locator> {
    await page.evaluate(() => {
      const article = document.createElement('article');
      article.dataset.turn = 'assistant';
      const body = document.createElement('div');
      body.setAttribute('data-response-body', 'msg-test');
      const paragraph = document.createElement('p');
      paragraph.id = 'answer';
      paragraph.append(document.createTextNode(''));
      body.append(paragraph);
      article.append(body);
      document.querySelector('main')?.prepend(article);
    });
    for (const chunk of chunks) {
      await page.evaluate((text) => {
        const node = document.getElementById('answer')?.firstChild;
        if (node instanceof Text) node.data += text;
      }, chunk);
      await page.waitForTimeout(50);
    }
    return page.locator('#answer');
  }

  test('masks in the composer and restores the answer on screen', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('https://chatgpt.com/c/test-1');

    await maskInComposer(page);
    const answer = await streamAnswer(page, [
      'Dzień dobry, <OSO',
      'BA_1>! Witaj, <OSOBA_1:wołacz>.',
    ]);

    await expect(answer).toHaveText('Dzień dobry, Jan Kowalski! Witaj, Janie Kowalski.');
    await expect(answer).toHaveAttribute(
      'title',
      'AInonim\nJan Kowalski – model napisał <OSOBA_1>\n' +
        'Janie Kowalski – model napisał <OSOBA_1:wołacz>',
    );
  });

  test('keeps the tokens on screen with the "Znaczniki" display and shows originals on hover', async ({
    context,
  }) => {
    const page = await context.newPage();
    await page.goto('https://chatgpt.com/c/test-peek');

    await maskInComposer(page);
    const answer = await streamAnswer(page, ['Dzień dobry, <OSOBA_1>!']);
    await expect(answer).toHaveText('Dzień dobry, Jan Kowalski!');

    // What the popup's switch writes.
    const worker = await serviceWorker(context);
    await worker.evaluate(() => chrome.storage.sync.set({ chatDisplay: 'peek' }));

    await expect(answer).toHaveText('Dzień dobry, <OSOBA_1>!');
    await expect(answer).toHaveAttribute('title', 'AInonim\n<OSOBA_1> = Jan Kowalski');
    const marked = await page.evaluate(() =>
      [...(CSS.highlights.get('ainonim-restored') ?? [])].map((range) =>
        (range as Range).toString(),
      ),
    );
    expect(marked).toEqual(['<OSOBA_1>']);

    await worker.evaluate(() => chrome.storage.sync.remove('chatDisplay'));
    await expect(answer).toHaveText('Dzień dobry, Jan Kowalski!');
  });

  test('restores the sent message, marks the values and copies only the originals', async ({
    context,
  }) => {
    const page = await context.newPage();
    await page.goto('https://chatgpt.com/c/test-sent');

    await maskInComposer(page);
    // The site renders the sent bubble from the masked text it was sent.
    await page.evaluate(() => {
      const message = document.createElement('div');
      message.dataset.messageAuthorRole = 'user';
      const text = document.createElement('div');
      text.id = 'sent';
      text.textContent = 'Napisz do <OSOBA_1>, PESEL <PESEL_1>.';
      message.append(text);
      document.querySelector('main')?.prepend(message);
    });

    const sent = page.locator('#sent');
    await expect(sent).toHaveText('Napisz do Jan Kowalski, PESEL 50810112354.');
    await expect(sent).toHaveAttribute(
      'title',
      'AInonim\nJan Kowalski – wysłano jako <OSOBA_1>\n50810112354 – wysłano jako <PESEL_1>',
    );
    // The composer keeps the masked text: it is never restored.
    await expect(page.getByRole('textbox', { name: 'Zapytaj ChatGPT' })).toHaveText(
      '<OSOBA_1>, PESEL <PESEL_1>',
    );
    const marked = await page.evaluate(() =>
      [...(CSS.highlights.get('ainonim-restored') ?? [])].map((range) =>
        (range as Range).toString(),
      ),
    );
    expect(marked).toEqual(['Jan Kowalski', '50810112354']);
    const copied = await page.evaluate(() => {
      const selection = getSelection();
      const node = document.getElementById('sent');
      if (!selection || !node) return null;
      selection.selectAllChildren(node);
      return selection.toString();
    });
    expect(copied).toBe('Napisz do Jan Kowalski, PESEL 50810112354.');
  });

  test('moves a new chat mapping to the id the URL gets', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('https://chatgpt.com/');

    await maskInComposer(page);
    await page.evaluate(() => {
      history.pushState(null, '', '/c/test-2');
    });

    const worker = await serviceWorker(context);
    const storedKeys = () =>
      worker.evaluate(async () => {
        const stored = (await chrome.storage.session.get('ainonim/mappings'))['ainonim/mappings'];
        return Object.keys(stored ?? {});
      });
    await expect.poll(storedKeys).toEqual(['chatgpt:test-2']);
    const answer = await streamAnswer(page, ['Dziękuję, <OSOBA_1>.']);
    await expect(answer).toHaveText('Dziękuję, Jan Kowalski.');
  });

  test('a page on another origin cannot read the chat mapping', async ({ context }) => {
    const chat = await context.newPage();
    await chat.goto('https://chatgpt.com/c/test-1');
    await maskInComposer(chat);
    const other = await context.newPage();
    await other.goto(server.url('fields.html'));

    const responses = await Promise.all([
      sendRawInPage(other, {
        type: 'ainonim/mapping-get',
        id: 'g',
        conversationKey: 'chatgpt:test-1',
      }),
      sendRawInPage(other, {
        type: 'ainonim/analyze',
        id: 'a',
        text: '<OSOBA_1>',
        conversationKey: 'chatgpt:test-1',
      }),
      sendRawInPage(other, {
        type: 'ainonim/mapping-rename',
        id: 'r',
        fromKey: 'chatgpt:test-1',
        toKey: 'chatgpt:stolen',
      }),
    ]);

    for (const response of responses) {
      expect(response).toMatchObject({ ok: false, code: 'forbidden' });
      expect(JSON.stringify(response)).not.toContain('Kowalski');
    }
  });

  test('masks automatically on Enter before the page sends, and logs it', async ({ context }) => {
    const worker = await serviceWorker(context);
    await worker.evaluate(() => chrome.storage.sync.set({ maskMode: 'auto' }));
    // The test bridge runs on 127.0.0.1 only; warming up there loads Pyodide for every tab.
    const local = await context.newPage();
    await local.goto(server.url('fields.html'));
    await warmUp(local);
    const page = await context.newPage();
    await page.goto('https://chatgpt.com/c/test-auto');
    const composer = page.getByRole('textbox', { name: 'Zapytaj ChatGPT' });
    const sent = page.locator('#sent-log li');

    await composer.click();
    await page.keyboard.type(ORIGINAL);
    // Right away, before the analysis while typing has even started.
    await page.keyboard.press('Enter');

    await expect(sent).toHaveText([MASKED]);
    await expect(composer).toHaveText('');
    await expect.poll(() => storedLog(context)).toHaveLength(1);
    expect((await storedLog(context))[0]).toMatchObject({
      host: 'chatgpt.com',
      source: 'auto',
      masked: 2,
      generalised: 0,
      categories: { PERSON: 1, PESEL: 1 },
    });

    // Text without personal data is sent as it is, once.
    await composer.click();
    await page.keyboard.type('Dzień dobry');
    await page.keyboard.press('Enter');
    await expect(sent).toHaveText([MASKED, 'Dzień dobry']);

    // A click on the send button is held back and masked the same way.
    await composer.click();
    await page.keyboard.type(ORIGINAL);
    await page.getByRole('button', { name: 'Wyślij' }).click();
    await expect(sent).toHaveText([MASKED, 'Dzień dobry', MASKED]);
    await expect.poll(() => storedLog(context)).toHaveLength(2);

    const options = await openLogTab(context);
    const rows = options.locator('table.log-table tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('chatgpt.com');
    await expect(rows.first()).toContainText('automatycznie');
    await expect(rows.first()).toContainText('osoba: 1');
  });

  test('sends unmasked in manual mode', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('https://chatgpt.com/c/test-manual');
    const composer = page.getByRole('textbox', { name: 'Zapytaj ChatGPT' });

    await composer.click();
    await page.keyboard.type(ORIGINAL);
    await page.keyboard.press('Enter');

    await expect(page.locator('#sent-log li')).toHaveText([ORIGINAL]);
  });

  test.describe('"Kopiuj z oryginałami" on a restored answer', () => {
    async function copyFromAnswer(page: Page, answer: Locator): Promise<string> {
      await answer.hover();
      const copy = page.locator('ainonim-copy');
      await expect(copy).toBeVisible();
      await copy.click();
      return page.evaluate(() => navigator.clipboard.readText());
    }

    test.beforeEach(async ({ context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
        origin: 'https://chatgpt.com',
      });
    });

    test('copies the answer with the originals, declined ones too', async ({ context }) => {
      const page = await context.newPage();
      await page.goto('https://chatgpt.com/c/test-copy');
      await maskInComposer(page);
      const answer = await streamAnswer(page, ['Dzień dobry, <OSOBA_1>! Witaj, <OSOBA_1:wołacz>.']);
      await expect(answer).toHaveText('Dzień dobry, Jan Kowalski! Witaj, Janie Kowalski.');

      expect(await copyFromAnswer(page, answer)).toBe(
        'Dzień dobry, Jan Kowalski! Witaj, Janie Kowalski.',
      );
    });

    test('copies the originals with the "Znaczniki" display, which keeps tokens on screen', async ({
      context,
    }) => {
      const page = await context.newPage();
      await page.goto('https://chatgpt.com/c/test-copy-peek');
      await maskInComposer(page);
      const answer = await streamAnswer(page, ['Dzień dobry, <OSOBA_1>!']);
      const worker = await serviceWorker(context);
      await worker.evaluate(() => chrome.storage.sync.set({ chatDisplay: 'peek' }));
      await expect(answer).toHaveText('Dzień dobry, <OSOBA_1>!');

      expect(await copyFromAnswer(page, answer)).toBe('Dzień dobry, Jan Kowalski!');
    });

    test('is not offered on an answer without restored values', async ({ context }) => {
      const page = await context.newPage();
      await page.goto('https://chatgpt.com/c/test-copy-none');
      await maskInComposer(page);
      const answer = await streamAnswer(page, ['Dzień dobry!']);

      await answer.hover();
      await page.waitForTimeout(500);
      await expect(page.locator('ainonim-copy')).toBeHidden();
    });
  });

  test.describe('warns that an attachment is not scanned', () => {
    const WARNING =
      'Załączniki (pliki, zrzuty ekranu) nie są sprawdzane ani maskowane przez AInonim.';

    /**
     * The names of the buttons on the page, from the accessibility tree: the icon sits in a closed
     * shadow root, which Playwright's locators do not enter, but its name carries the warning.
     */
    async function buttonNames(page: Page): Promise<string[]> {
      const cdp = await page.context().newCDPSession(page);
      try {
        const { nodes } = (await cdp.send('Accessibility.getFullAXTree')) as {
          nodes: { role?: { value?: string }; name?: { value?: string } }[];
        };
        return nodes
          .filter((node) => node.role?.value === 'button')
          .map((node) => node.name?.value ?? '');
      } finally {
        await cdp.detach();
      }
    }

    async function expectWarning(page: Page): Promise<void> {
      await expect(panel(page)).toBeVisible({ timeout: 15_000 });
      await expect
        .poll(async () => (await buttonNames(page)).some((name) => name.includes(WARNING)))
        .toBe(true);
    }

    /** Fire `type` with a fake PNG in its transfer data, the way a browser does for a file. */
    async function dispatchWithFile(page: Page, type: 'paste' | 'drop'): Promise<void> {
      await page.evaluate((type) => {
        const data = new DataTransfer();
        data.items.add(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'zrzut.png'));
        const composer = document.querySelector('[data-composer-markdown]');
        const event =
          type === 'paste'
            ? new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
            : new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true });
        composer?.dispatchEvent(event);
      }, type);
    }

    test('after choosing a file in the file input', async ({ context }) => {
      const page = await context.newPage();
      await page.goto('https://chatgpt.com/c/test-attach-input');
      await expect(panel(page)).toHaveCount(0);

      await page.getByLabel('Dodaj pliki').setInputFiles({
        name: 'umowa.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4 Jan Kowalski'),
      });

      await expectWarning(page);
    });

    test('after pasting an image', async ({ context }) => {
      const page = await context.newPage();
      await page.goto('https://chatgpt.com/c/test-attach-paste');

      await dispatchWithFile(page, 'paste');

      await expectWarning(page);
    });

    test('after dropping a file', async ({ context }) => {
      const page = await context.newPage();
      await page.goto('https://chatgpt.com/c/test-attach-drop');

      await dispatchWithFile(page, 'drop');

      await expectWarning(page);
    });

    test('not after pasting plain text', async ({ context }) => {
      const page = await context.newPage();
      await page.goto('https://chatgpt.com/c/test-attach-text');
      const composer = page.getByRole('textbox', { name: 'Zapytaj ChatGPT' });

      await composer.click();
      await page.evaluate(() => {
        const data = new DataTransfer();
        data.setData('text/plain', 'Dzień dobry');
        document
          .querySelector('[data-composer-markdown]')
          ?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
      });

      await page.waitForTimeout(1_000);
      await expect(panel(page)).toHaveCount(0);
      expect((await buttonNames(page)).some((name) => name.includes(WARNING))).toBe(false);
    });
  });
});
