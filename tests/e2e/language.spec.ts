// The interface language with the real extension: English for a non-Polish Chrome (the test
// browser's UI language is English), and the language setting in the options page.
import { expect, launchWithExtension, serviceWorker, test } from './fixtures';

test('an English Chrome gets the English popup with the modes still in one row', async () => {
  const context = await launchWithExtension({ language: 'auto' });
  try {
    const worker = await serviceWorker(context);
    const page = await context.newPage();
    await page.goto(`chrome-extension://${new URL(worker.url()).host}/popup.html`);

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#note')).toHaveText('AInonim does not work on browser pages.');
    const labels = page.locator('#mask-mode label');
    await expect(labels).toHaveText(['Manual', 'On send', 'While typing']);
    const tops = await labels.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().top),
    );
    expect(new Set(tops).size).toBe(1);
  } finally {
    await context.close();
  }
});

test('the language setting switches the options page and the popup', async ({ context }) => {
  const worker = await serviceWorker(context);
  const origin = `chrome-extension://${new URL(worker.url()).host}`;
  const options = await context.newPage();
  await options.goto(`${origin}/options.html`);
  await expect(options.locator('html')).toHaveAttribute('lang', 'pl');

  await options.getByRole('radio', { name: 'English' }).check();
  // The page reloads itself in the new language.
  await expect(options.locator('html')).toHaveAttribute('lang', 'en');
  await expect(options.getByRole('radio', { name: 'English' })).toBeChecked();

  const popup = await context.newPage();
  await popup.goto(`${origin}/popup.html`);
  await expect(popup.locator('#note')).toHaveText('AInonim does not work on browser pages.');

  await options.getByRole('radio', { name: 'Polski' }).check();
  await expect(options.locator('html')).toHaveAttribute('lang', 'pl');
});
