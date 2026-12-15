// @vitest-environment happy-dom
import { type MockInstance, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Browser } from 'wxt/browser';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { setLocale } from '~/lib/i18n';
import {
  getChatDisplay,
  getLanguage,
  getLogEnabled,
  getMaskingMode,
  getPasteMask,
  setChatDisplay,
  setLanguage,
  setLogEnabled,
  setMaskingMode,
  setPasteMask,
} from '~/lib/settings';
import { checkRadio, mountGeneral, radioGroup } from '~/lib/pages/options/general';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let panel: HTMLElement;

/** `commands.getAll` in its promise form (its type also has a callback overload). */
let getAll: MockInstance<() => Promise<Browser.commands.Command[]>>;

/** The extension's commands as Chrome lists them, the masking one with `shortcut`. */
const commandsWith = (shortcut: string): Browser.commands.Command[] => [
  { name: 'mask-field', shortcut },
  { name: '_execute_action', shortcut: 'X' },
];

beforeEach(() => {
  fakeBrowser.reset();
  vi.restoreAllMocks();
  getAll = vi.spyOn(fakeBrowser.commands, 'getAll');
  getAll.mockResolvedValue(commandsWith('Alt+Shift+M'));
  document.body.innerHTML = '<section id="panel"></section>';
  panel = document.getElementById('panel') as HTMLElement;
});

function radio(name: string, value: string): HTMLInputElement {
  const found = panel.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`);
  if (!found) throw new Error(`no radio ${name}=${value}`);
  return found;
}

function checked(name: string): string | undefined {
  return panel.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value;
}

function checkbox(name: string): HTMLInputElement {
  const found = panel.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!found) throw new Error(`no switch ${name}`);
  return found;
}

const logSwitch = (): HTMLInputElement => checkbox('log-enabled');
const pasteSwitch = (): HTMLInputElement => checkbox('paste-mask');

/** A click: a radio gets checked, a checkbox toggles. */
async function choose(input: HTMLInputElement): Promise<void> {
  input.checked = input.type === 'radio' ? true : !input.checked;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
}

/** Every storage.sync write fails, as when the sync quota is exceeded. */
function failWrites(): void {
  const error = new Error('QUOTA_BYTES quota exceeded');
  vi.spyOn(fakeBrowser.storage.sync, 'set').mockRejectedValue(error);
  vi.spyOn(fakeBrowser.storage.sync, 'remove').mockRejectedValue(error);
}

describe('radioGroup', () => {
  it('draws one named radio per option, with a hint only where one is given', () => {
    const group = radioGroup(document, 'demo', 'Wybór', [
      { value: 'a', label: 'Pierwszy', hint: 'Podpowiedź' },
      { value: 'b', label: 'Drugi' },
    ]);
    checkRadio(group, 'b');

    expect(group.querySelector('legend')?.textContent).toBe('Wybór');
    const inputs = [...group.querySelectorAll('input')];
    expect(inputs.map((input) => [input.name, input.value, input.checked])).toEqual([
      ['demo', 'a', false],
      ['demo', 'b', true],
    ]);
    expect([...group.querySelectorAll('.choice-hint')].map((hint) => hint.textContent)).toEqual([
      'Podpowiedź',
    ]);
  });
});

describe('mountGeneral', () => {
  it('shows the stored settings', async () => {
    await setMaskingMode('typing');
    await setChatDisplay('peek');
    await setLogEnabled(false);
    await setPasteMask(true);

    await mountGeneral(panel);

    expect(panel.querySelector('h2')?.textContent).toBe('Ogólne');
    expect(checked('mask-mode')).toBe('typing');
    expect(checked('display')).toBe('peek');
    expect(logSwitch().checked).toBe(false);
    expect(pasteSwitch().checked).toBe(true);
  });

  it('shows the defaults when nothing is stored', async () => {
    await mountGeneral(panel);

    expect(checked('mask-mode')).toBe('manual');
    expect(checked('display')).toBe('restore');
    expect(logSwitch().checked).toBe(true);
    expect(pasteSwitch().checked).toBe(false);
    expect(panel.textContent).toContain('Maskuj przy wklejaniu');
    expect(panel.textContent).toContain('strona nigdy nie widzi oryginału');
  });

  it('offers the three masking modes and says where saving masks automatically', async () => {
    await mountGeneral(panel);

    const modes = [...panel.querySelectorAll<HTMLInputElement>('input[name="mask-mode"]')];
    expect(modes.map((input) => input.value)).toEqual(['manual', 'auto', 'typing']);
    expect(panel.textContent).toContain('na innych stronach maskujesz ręcznie');
    expect(panel.textContent).toContain('dopóki czegoś nie dopiszesz');
  });

  it('saves each choice', async () => {
    await mountGeneral(panel);

    await choose(radio('mask-mode', 'auto'));
    await choose(radio('display', 'peek'));
    await choose(logSwitch());
    await choose(pasteSwitch());

    expect(await getMaskingMode()).toBe('auto');
    expect(await getChatDisplay()).toBe('peek');
    expect(await getLogEnabled()).toBe(false);
    expect(await getPasteMask()).toBe(true);
  });

  it('ignores a change event carrying an unknown value', async () => {
    await mountGeneral(panel);
    const stray = document.createElement('input');
    stray.value = 'everything';
    panel.querySelector('fieldset[name="mask-mode"]')?.append(stray);
    stray.dispatchEvent(new Event('change', { bubbles: true }));
    panel.querySelector('fieldset[name="display"]')?.append(stray);
    stray.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();

    expect(await getMaskingMode()).toBe('manual');
    expect(await getChatDisplay()).toBe('restore');
  });

  it('puts every control back to the stored value when saving fails', async () => {
    await mountGeneral(panel);
    failWrites();

    await choose(radio('mask-mode', 'auto'));
    await choose(radio('display', 'peek'));
    await choose(logSwitch());
    await choose(pasteSwitch());

    expect(checked('mask-mode')).toBe('manual');
    expect(checked('display')).toBe('restore');
    expect(logSwitch().checked).toBe(true);
    expect(pasteSwitch().checked).toBe(false);
  });

  it('follows changes made elsewhere, e.g. in the popup', async () => {
    await mountGeneral(panel);

    await setMaskingMode('typing');
    await setChatDisplay('peek');
    await setLogEnabled(false);
    await setPasteMask(true);
    await flush();

    expect(checked('mask-mode')).toBe('typing');
    expect(checked('display')).toBe('peek');
    expect(logSwitch().checked).toBe(false);
    expect(pasteSwitch().checked).toBe(true);
  });
});

describe('language', () => {
  it('shows the stored language, saves a choice and follows changes made elsewhere', async () => {
    await mountGeneral(panel);
    expect(checked('language')).toBe('auto');

    await choose(radio('language', 'en'));
    expect(await getLanguage()).toBe('en');

    await setLanguage('pl');
    await flush();
    expect(checked('language')).toBe('pl');
  });

  it('puts the choice back when saving fails', async () => {
    await mountGeneral(panel);
    failWrites();
    await choose(radio('language', 'pl'));
    expect(checked('language')).toBe('auto');
  });

  it('names each language in its own language', async () => {
    setLocale('en');
    await mountGeneral(panel);
    const labels = [...panel.querySelectorAll('fieldset[name="language"] .choice-label')].map(
      (label) => label.textContent,
    );
    expect(labels).toEqual(['Automatic (browser language)', 'Polski', 'English']);
  });
});

describe('general tab in English', () => {
  it('names the shortcut that masks the focused field, and where to change it', async () => {
    await mountGeneral(panel);
    expect(panel.querySelector('.shortcut')?.textContent).toBe(
      'Skrót Alt+Shift+M maskuje pole, w którym piszesz. Zmienisz go na stronie ' +
        'chrome://extensions/shortcuts.',
    );
  });

  it('says when no shortcut is set, or Chrome cannot tell', async () => {
    getAll.mockResolvedValue(commandsWith(''));
    await mountGeneral(panel);
    expect(panel.querySelector('.shortcut')?.textContent).toContain('nie jest ustawiony');

    getAll.mockImplementation(() => {
      throw new Error('not supported');
    });
    await mountGeneral(panel);
    expect(panel.querySelector('.shortcut')?.textContent).toContain('nie jest ustawiony');
  });

  it('draws its headings and options in English', async () => {
    setLocale('en');
    await mountGeneral(panel);
    expect(panel.querySelector('h2')?.textContent).toBe('General');
    const legends = [...panel.querySelectorAll('legend')].map((legend) => legend.textContent);
    expect(legends).toEqual(['Masking', 'In chat replies show', 'Język / Language']);
    const switches = [...panel.querySelectorAll('.switch .choice-label')];
    expect(switches.map((label) => label.textContent)).toEqual([
      'Mask on paste',
      'Keep a masking log',
    ]);
  });
});
