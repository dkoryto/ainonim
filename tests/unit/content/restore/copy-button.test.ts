// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { copyButtonShadowRoot, watchCopyButton } from '~/lib/content/restore/copy-button';
import { RESTORED_ATTRIBUTE } from '~/lib/content/restore/observer';
import type { SiteAdapter } from '~/lib/sites/types';

const mapping = { '<OSOBA_1>': 'Jan Kowalski', '<PESEL_1>': '50810112354' };

const adapter: Pick<SiteAdapter, 'answerRoots' | 'editableAnswerBlock'> = {
  answerRoots: (doc) => [...doc.querySelectorAll<HTMLElement>('article')],
  editableAnswerBlock: (editor) => editor.closest<HTMLElement>('[data-block]') ?? editor,
};

let stop: (() => void) | undefined;
let writeClipboard: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;

beforeEach(() => {
  vi.useFakeTimers();
  writeClipboard = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
});

afterEach(() => {
  stop?.();
  stop = undefined;
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function start(decline?: (token: string, original: string) => string | undefined): void {
  stop = watchCopyButton({
    doc: document,
    adapter,
    getMapping: () => mapping,
    decline,
    writeClipboard,
  });
}

/** An answer; every element is laid out at (0, 100)–(600, 300), as happy-dom does no layout. */
function answer(html: string): HTMLElement {
  document.body.innerHTML = `<article>${html}</article><p id="outside">Poza</p>`;
  layOut({ top: 100, bottom: 300 });
  return document.querySelector('article') as HTMLElement;
}

function layOut({ top, bottom }: { top: number; bottom: number }): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top,
    bottom,
    left: 0,
    right: 600,
    width: 600,
    height: bottom - top,
  } as DOMRect);
}

function host(): HTMLElement {
  const found = document.querySelector<HTMLElement>('ainonim-copy');
  if (!found) throw new Error('no copy button host');
  return found;
}

function button(): HTMLButtonElement {
  const found = copyButtonShadowRoot(host())?.querySelector('button');
  if (!found) throw new Error('no copy button');
  return found;
}

function shown(): boolean {
  return host().style.getPropertyValue('display') !== 'none';
}

function hover(target: Element): void {
  target.dispatchEvent(new Event('pointerover', { bubbles: true }));
}

async function click(): Promise<void> {
  button().click();
  await vi.runOnlyPendingTimersAsync();
}

describe('watchCopyButton', () => {
  it('shows the button in the corner of a restored answer and copies its text', async () => {
    const element = answer(
      `<p ${RESTORED_ATTRIBUTE} title="AInonim">Dzień dobry, Jan Kowalski!</p>`,
    );
    start();

    hover(element.querySelector('p') as Element);

    expect(shown()).toBe(true);
    expect(host().style.getPropertyValue('left')).toBe('572px');
    expect(host().style.getPropertyValue('top')).toBe('104px');
    expect(button().getAttribute('aria-label')).toBe('AInonim: kopiuj z oryginałami');
    await click();
    expect(writeClipboard).toHaveBeenCalledWith('Dzień dobry, Jan Kowalski!');
  });

  it('replaces the tokens still on screen (peek), declined ones too', async () => {
    const element = answer(
      `<p ${RESTORED_ATTRIBUTE}>Witaj, <OSOBA_1:wołacz>! PESEL: <PESEL_1>.</p>`
        .replaceAll('<OSOBA', '&lt;OSOBA')
        .replaceAll('<PESEL', '&lt;PESEL'),
    );
    start((token, original) => (token === '<OSOBA_1:wołacz>' ? 'Janie Kowalski' : original));

    hover(element);
    await click();

    expect(writeClipboard).toHaveBeenCalledWith('Witaj, Janie Kowalski! PESEL: 50810112354.');
  });

  it('copies the markdown of an editable block with the originals', async () => {
    const element = answer(
      '<div data-block data-markdown-copy-text="**Szanowny** &lt;OSOBA_1&gt;,">' +
        '<div contenteditable="true"><p>Szanowny &lt;OSOBA_1&gt;,</p></div></div>',
    );
    start();

    hover(element.querySelector('[contenteditable] p') as Element);
    await click();

    expect(writeClipboard).toHaveBeenCalledWith('**Szanowny** Jan Kowalski,');
  });

  it('copies the text of an editable block that has no copy attribute', async () => {
    const element = answer('<div contenteditable="true"><p>Do &lt;OSOBA_1&gt;</p></div>');
    start();

    hover(element.querySelector('p') as Element);
    await click();

    expect(writeClipboard).toHaveBeenCalledWith('Do Jan Kowalski');
  });

  it('stays hidden on an answer with nothing restored and outside answers', () => {
    const element = answer('<p>Dzień dobry!</p><div contenteditable="true">Bez danych</div>');
    start();

    hover(element.querySelector('p') as Element);
    hover(element.querySelector('[contenteditable]') as Element);
    hover(document.getElementById('outside') as Element);

    expect(shown()).toBe(false);
  });

  it('hides a moment after the pointer leaves the answer or the window', () => {
    const element = answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    start();

    hover(element);
    hover(document.getElementById('outside') as Element);
    expect(shown()).toBe(true);
    vi.advanceTimersByTime(300);
    expect(shown()).toBe(false);

    hover(element);
    document.dispatchEvent(new MouseEvent('pointerout', { relatedTarget: null }));
    vi.advanceTimersByTime(300);
    expect(shown()).toBe(false);
  });

  it('stays while the pointer moves onto the button itself', () => {
    const element = answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    start();

    hover(element);
    hover(document.getElementById('outside') as Element);
    hover(host());
    vi.advanceTimersByTime(1_000);

    expect(shown()).toBe(true);
  });

  it('shows on keyboard focus inside the answer', () => {
    const element = answer(`<p ${RESTORED_ATTRIBUTE}><a href="#">Jan Kowalski</a></p>`);
    start();

    (element.querySelector('a') as HTMLElement).dispatchEvent(
      new FocusEvent('focusin', { bubbles: true }),
    );

    expect(shown()).toBe(true);
  });

  it('shows on a one-line answer, lower than the button', () => {
    const element = answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    layOut({ top: 100, bottom: 119 });
    start();

    hover(element);

    expect(shown()).toBe(true);
    expect(host().style.getPropertyValue('top')).toBe('104px');
  });

  it('keeps to the top of the window in a tall answer, but not past its bottom', () => {
    const element = answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    layOut({ top: -500, bottom: 600 });
    start();

    hover(element);
    expect(host().style.getPropertyValue('top')).toBe('4px');

    layOut({ top: -500, bottom: 10 });
    window.dispatchEvent(new Event('scroll'));
    expect(host().style.getPropertyValue('top')).toBe('-18px');
  });

  it('hides when the answer is off screen', () => {
    const element = answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    layOut({ top: -500, bottom: 0 });
    start();

    hover(element);

    expect(shown()).toBe(false);
  });

  it('tells for a moment that the copy worked, then offers it again', async () => {
    const element = answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    start();
    hover(element);

    button().click();
    await Promise.resolve();
    await Promise.resolve();
    expect(button().getAttribute('aria-label')).toBe('AInonim: skopiowano z oryginałami');
    expect(button().className).toBe('copied');

    vi.advanceTimersByTime(1_500);
    expect(button().getAttribute('aria-label')).toBe('AInonim: kopiuj z oryginałami');
    expect(button().className).toBe('');
  });

  it('drops the result when the pointer moves to another answer', async () => {
    answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    document.body.insertAdjacentHTML(
      'beforeend',
      `<article id="second"><p ${RESTORED_ATTRIBUTE}>Jan</p></article>`,
    );
    start();
    hover(document.querySelector('article') as Element);
    button().click();
    await Promise.resolve();
    await Promise.resolve();

    hover(document.getElementById('second') as Element);

    expect(button().getAttribute('aria-label')).toBe('AInonim: kopiuj z oryginałami');
  });

  it('follows the answer on scroll and hides once it scrolled away', () => {
    const element = answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    start();
    hover(element);

    layOut({ top: 50, bottom: 250 });
    window.dispatchEvent(new Event('scroll'));
    expect(host().style.getPropertyValue('top')).toBe('54px');

    layOut({ top: window.innerHeight, bottom: window.innerHeight + 200 });
    window.dispatchEvent(new Event('scroll'));
    expect(shown()).toBe(false);
  });

  it('tells when the clipboard refused the text', async () => {
    writeClipboard.mockRejectedValue(new Error('denied'));
    const element = answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    start();
    hover(element);

    button().click();
    await Promise.resolve();
    await Promise.resolve();

    expect(button().getAttribute('aria-label')).toBe('AInonim: nie udało się skopiować');
    expect(button().className).toBe('failed');
  });

  it('removes the button and stops listening on teardown', () => {
    const element = answer(`<p ${RESTORED_ATTRIBUTE}>Jan Kowalski</p>`);
    start();
    stop?.();
    stop = undefined;

    hover(element);

    expect(document.querySelector('ainonim-copy')).toBeNull();
  });
});
