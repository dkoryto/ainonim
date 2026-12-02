import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import {
  type BrowserContext,
  type Page,
  type Worker,
  test as base,
  chromium,
} from '@playwright/test';
import type { AnalyzeResponse, Mapping, RestoreResponse } from '~/lib/shared/messages';

// The e2e build (`npm run build:e2e`): the production package plus the test bridge content script.
const EXTENSION_PATH = resolve(import.meta.dirname, '../../.output/chrome-mv3-e2e');

export interface LaunchOptions {
  /** Profile directory; a fresh temporary one when empty. */
  userDataDir?: string;
  /** Extra Chromium switches. */
  args?: string[];
  /** Unpacked extension to load; the e2e build when empty. */
  extensionPath?: string;
  /**
   * The language setting AInonim starts with. Polish by default, as the tests check the Polish
   * texts; `auto` leaves the setting unset, so AInonim follows Chromium's UI language (English in
   * the test browser, which ignores --lang).
   */
  language?: 'pl' | 'en' | 'auto';
}

export async function launchWithExtension(options: LaunchOptions = {}): Promise<BrowserContext> {
  const extension = options.extensionPath ?? EXTENSION_PATH;
  // The "chromium" channel runs the new headless mode, which supports extensions.
  const context = await chromium.launchPersistentContext(options.userDataDir ?? '', {
    channel: 'chromium',
    args: [
      `--disable-extensions-except=${extension}`,
      `--load-extension=${extension}`,
      // No DNS except the local test server: a CDN fetch anywhere in the pipeline would fail.
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      ...(options.args ?? []),
    ],
  });
  const worker = await serviceWorker(context);
  const language = options.language ?? 'pl';
  if (language !== 'auto') {
    await worker.evaluate(
      (value) =>
        (globalThis as unknown as ChromeInWorker).chrome.storage.sync.set({ language: value }),
      language,
    );
  }
  if (options.extensionPath === undefined) {
    // The e2e build is granted every site (wxt.config.ts), as a user who chose "Na wszystkich
    // stronach": set that scope and wait until the worker has registered the content script for
    // the local test pages.
    await worker.evaluate(() =>
      (globalThis as unknown as ChromeInWorker).chrome.storage.sync.set({ siteScope: 'all' }),
    );
    await worker.evaluate(async () => {
      for (let attempt = 0; attempt < 100; attempt++) {
        if (
          (
            await (
              globalThis as unknown as ChromeInWorker
            ).chrome.scripting.getRegisteredContentScripts()
          ).length > 0
        )
          return;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error('the content script for other sites was never registered');
    });
  }
  return context;
}

/** The parts of chrome.* that launchWithExtension calls inside the service worker. */
interface ChromeInWorker {
  chrome: {
    storage: { sync: { set: (items: Record<string, unknown>) => Promise<void> } };
    scripting: { getRegisteredContentScripts: () => Promise<unknown[]> };
  };
}

type PageRequest =
  | { operation: 'analyze'; text: string; mapping?: Mapping }
  | { operation: 'restore'; text: string; mapping: Mapping }
  | { operation: 'raw'; message: unknown }
  | { operation: 'read-log' };

/** Pass a request to the test bridge in the content script and wait for its answer. */
async function requestInPage(page: Page, request: PageRequest): Promise<unknown> {
  return page.evaluate(
    (request) =>
      new Promise<unknown>((resolve) => {
        const id = crypto.randomUUID();
        window.addEventListener('message', function onResult(event: MessageEvent) {
          const data = event.data as { type?: string; id?: string; response?: unknown };
          if (data.type !== 'ainonim-test/result' || data.id !== id) return;
          window.removeEventListener('message', onResult);
          resolve(data.response);
        });
        window.postMessage(
          { type: 'ainonim-test/request', id, ...request },
          window.location.origin,
        );
      }),
    request,
  );
}

/** Send text through content script -> service worker -> offscreen document. */
export async function analyzeInPage(
  page: Page,
  text: string,
  mapping?: Mapping,
): Promise<AnalyzeResponse> {
  return (await requestInPage(page, { operation: 'analyze', text, mapping })) as AnalyzeResponse;
}

export async function restoreInPage(
  page: Page,
  text: string,
  mapping: Mapping,
): Promise<RestoreResponse> {
  return (await requestInPage(page, { operation: 'restore', text, mapping })) as RestoreResponse;
}

/** Send a message to the service worker as is, skipping the checks in the client. */
export async function sendRawInPage(page: Page, message: unknown): Promise<unknown> {
  return requestInPage(page, { operation: 'raw', message });
}

/** Try to read the masking log from a content script: resolves with what the bridge got back. */
export async function readLogInPage(page: Page): Promise<unknown> {
  return requestInPage(page, { operation: 'read-log' });
}

/** The extension's service worker, for calling chrome.* APIs from a test. */
export async function serviceWorker(context: BrowserContext): Promise<Worker> {
  return context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
}

export const test = base.extend<{ context: BrowserContext; testPage: Page }, { pageUrl: string }>({
  pageUrl: [
    async ({}, use) => {
      const server = createServer((_request, response) => {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end('<!doctype html><title>AInonim test</title><textarea></textarea>');
      });
      await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
      const { port } = server.address() as AddressInfo;
      await use(`http://127.0.0.1:${String(port)}/`);
      server.close();
    },
    { scope: 'worker' },
  ],
  context: async ({}, use) => {
    const context = await launchWithExtension();
    await use(context);
    await context.close();
  },
  testPage: async ({ context, pageUrl }, use) => {
    const page = await context.newPage();
    await page.goto(pageUrl);
    await use(page);
  },
});

export { expect } from '@playwright/test';
