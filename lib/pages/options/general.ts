// Tab "Ogólne": settings that apply to every site.
import {
  type ChatDisplay,
  getChatDisplay,
  getLanguage,
  getLogEnabled,
  getMaskingMode,
  isChatDisplay,
  isLanguage,
  isMaskingMode,
  onChatDisplayChange,
  onLanguageChange,
  onLogEnabledChange,
  onMaskingModeChange,
  setChatDisplay,
  setLanguage,
  setLogEnabled,
  setMaskingMode,
} from '~/lib/settings';
import { t } from '~/lib/i18n';
import { heading, make } from './dom';

/** A group of radio buttons; `onChange` gets the chosen value. */
export function radioGroup(
  doc: Document,
  name: string,
  legend: string,
  options: readonly { value: string; label: string; hint?: string }[],
): HTMLFieldSetElement {
  const fieldset = make(doc, 'fieldset', 'choice');
  fieldset.name = name;
  fieldset.append(make(doc, 'legend', undefined, legend));
  for (const option of options) {
    const label = make(doc, 'label');
    const input = make(doc, 'input');
    input.type = 'radio';
    input.name = name;
    input.value = option.value;
    label.append(input, make(doc, 'span', 'choice-label', option.label));
    if (option.hint !== undefined) label.append(make(doc, 'span', 'choice-hint', option.hint));
    fieldset.append(label);
  }
  return fieldset;
}

export function checkRadio(fieldset: HTMLFieldSetElement, value: string): void {
  for (const input of fieldset.querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
    input.checked = input.value === value;
  }
}

async function mountDisplay(doc: Document): Promise<HTMLFieldSetElement> {
  const text = t().options.general;
  const group = radioGroup(doc, 'display', text.displayLegend, [
    { value: 'restore', label: text.displayRestore, hint: text.displayRestoreHint },
    { value: 'peek', label: text.displayPeek, hint: text.displayPeekHint },
  ]);
  checkRadio(group, await getChatDisplay());
  group.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value;
    if (!isChatDisplay(value)) return;
    void setChatDisplay(value).catch(async () => {
      checkRadio(group, await getChatDisplay());
    });
  });
  onChatDisplayChange((display: ChatDisplay) => {
    checkRadio(group, display);
  });
  return group;
}

/** The masking modes with their labels and hints, in the current language. */
export function maskingModeOptions(): { value: string; label: string; hint: string }[] {
  const text = t().options.general;
  return [
    { value: 'manual', label: text.maskManual, hint: text.maskManualHint },
    { value: 'auto', label: text.maskAuto, hint: text.maskAutoHint },
    { value: 'typing', label: text.maskTyping, hint: text.maskTypingHint },
  ];
}

async function mountMaskingMode(doc: Document): Promise<HTMLFieldSetElement> {
  const group = radioGroup(doc, 'mask-mode', t().options.general.maskLegend, maskingModeOptions());
  checkRadio(group, await getMaskingMode());
  group.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value;
    if (!isMaskingMode(value)) return;
    void setMaskingMode(value).catch(async () => {
      checkRadio(group, await getMaskingMode());
    });
  });
  onMaskingModeChange((mode) => {
    checkRadio(group, mode);
  });
  return group;
}

async function mountLogSwitch(doc: Document): Promise<HTMLElement> {
  const label = make(doc, 'label', 'switch');
  const input = make(doc, 'input');
  input.type = 'checkbox';
  input.name = 'log-enabled';
  input.checked = await getLogEnabled();
  label.append(
    input,
    make(doc, 'span', 'choice-label', t().options.general.logSwitch),
    make(doc, 'span', 'choice-hint', t().options.general.logSwitchHint),
  );
  input.addEventListener('change', () => {
    void setLogEnabled(input.checked).catch(async () => {
      input.checked = await getLogEnabled();
    });
  });
  onLogEnabledChange((enabled) => {
    input.checked = enabled;
  });
  return label;
}

/**
 * The interface language. Only saved here: the page reloads itself in the new language
 * (lib/pages/page-locale.ts). "Polski" and "English" are written in their own language.
 */
async function mountLanguage(doc: Document): Promise<HTMLFieldSetElement> {
  const names = t().common.language;
  const group = radioGroup(doc, 'language', names.legend, [
    { value: 'auto', label: names.auto, hint: t().options.general.languageHint },
    { value: 'pl', label: names.pl },
    { value: 'en', label: names.en },
  ]);
  checkRadio(group, await getLanguage());
  group.addEventListener('change', (event) => {
    const value = (event.target as HTMLInputElement).value;
    if (!isLanguage(value)) return;
    void setLanguage(value).catch(async () => {
      checkRadio(group, await getLanguage());
    });
  });
  onLanguageChange((language) => {
    checkRadio(group, language);
  });
  return group;
}

export async function mountGeneral(panel: HTMLElement): Promise<void> {
  const doc = panel.ownerDocument;
  panel.replaceChildren(...heading(doc, t().options.general.title));
  panel.append(
    await mountMaskingMode(doc),
    await mountDisplay(doc),
    await mountLogSwitch(doc),
    await mountLanguage(doc),
  );
}
