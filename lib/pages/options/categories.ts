// Tab "Kategorie": which kinds of data AInonim looks for, and what each is replaced with by
// default ("znacznik" or "ogólnie"). A switched-off type is dropped from every analysis in the
// service worker (lib/background/refine.ts), so it is neither listed, highlighted nor masked, and
// its values get no token. The default sets the panel's switch and drives automatic masking.
import {
  type CategoryMode,
  DEFAULT_CATEGORY_MODE,
  categoryModeOf,
  getCategoryModes,
  getDisabledCategories,
  onCategoryModesChange,
  onDisabledCategoriesChange,
  setCategoryMode,
  setDisabledCategories,
} from '~/lib/settings';
import { type Catalog, t } from '~/lib/i18n';
import { CUSTOM_ENTITY_TYPE, ENGINE_ENTITY_TYPES, labelFor } from '~/lib/shared/labels';
import { button } from '~/lib/pages/controls';
import { heading, make } from './dom';

type GroupId = keyof Catalog['detection']['groups'];

/** The groups of the tab; a type missing here (a newer polanon's) lands in "other". */
export const CATEGORY_GROUPS: readonly { id: GroupId; types: readonly string[] }[] = [
  { id: 'people', types: ['PERSON', 'ORG'] },
  {
    id: 'ids',
    types: [
      'PESEL',
      'NIP',
      'REGON',
      'KRS',
      'PL_ID',
      'PL_PASSPORT',
      'DRIVING_LICENCE',
      'TAX_ID',
      'COMPANY_ID',
      'PLATE',
      'VIN',
    ],
  },
  { id: 'contact', types: ['EMAIL', 'PHONE', 'LINK'] },
  { id: 'places', types: ['ADDRESS', 'POSTAL_CODE', 'LOCATION'] },
  { id: 'finance', types: ['IBAN', 'BANK_ACCOUNT', 'CREDIT_CARD'] },
  { id: 'secrets', types: ['SECRET'] },
  { id: 'dates', types: ['DATE', 'BIRTH_DATE'] },
  { id: 'technical', types: ['IP_ADDRESS', 'MAC_ADDRESS'] },
  { id: 'other', types: ['OTHER'] },
];

/** The groups as shown: only known types, and every known type in one of them. */
export function categoryGroups(): { id: GroupId; title: string; types: string[] }[] {
  const grouped = new Set(CATEGORY_GROUPS.flatMap((group) => group.types));
  const rest = ENGINE_ENTITY_TYPES.filter((entityType) => !grouped.has(entityType));
  return CATEGORY_GROUPS.map((group) => ({
    id: group.id,
    title: t().detection.groups[group.id],
    types: [
      ...group.types.filter((entityType) => ENGINE_ENTITY_TYPES.includes(entityType)),
      ...(group.id === 'other' ? rest : []),
    ],
  })).filter((group) => group.types.length > 0);
}

const capitalised = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

function modeLabels(): Readonly<Record<CategoryMode, { text: string; title: string }>> {
  const { modes } = t().detection;
  return {
    token: { text: modes.token, title: modes.tokenHint },
    general: { text: modes.general, title: modes.generalHint },
  };
}

/** The "znacznik | ogólnie" switch of one type. */
interface ModeSwitch {
  entityType: string;
  element: HTMLElement;
  show(mode: CategoryMode): void;
  setDisabled(disabled: boolean): void;
}

function modeSwitch(
  doc: Document,
  entityType: string,
  name: string,
  onPick: (mode: CategoryMode) => void,
): ModeSwitch {
  const group = make(doc, 'span', 'mode-switch');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', t().detection.modes.switchLabel(name));
  group.dataset.type = entityType;
  const labels = modeLabels();
  const buttons = (Object.keys(labels) as CategoryMode[]).map((mode) => {
    const button = make(doc, 'button', undefined, labels[mode].text);
    button.type = 'button';
    button.value = mode;
    button.title = labels[mode].title;
    button.addEventListener('click', () => {
      onPick(mode);
    });
    group.append(button);
    return button;
  });
  return {
    entityType,
    element: group,
    show(mode) {
      for (const button of buttons)
        button.setAttribute('aria-pressed', String(button.value === mode));
    },
    setDisabled(disabled) {
      for (const button of buttons) button.disabled = disabled;
    },
  };
}

/** The fieldsets of the tab; `row` draws one type, with its checkbox if it can be switched off. */
function categoryFieldsets(
  doc: Document,
  row: (entityType: string, box?: HTMLInputElement) => HTMLElement,
  boxes: HTMLInputElement[],
): { groups: HTMLFieldSetElement[]; custom: HTMLFieldSetElement } {
  const groups = categoryGroups().map((group) => {
    const fieldset = make(doc, 'fieldset', 'categories');
    fieldset.append(make(doc, 'legend', undefined, group.title));
    // Unlike the other groups, switching secrets off is rarely what the user means.
    if (group.id === 'secrets')
      fieldset.append(make(doc, 'p', 'hint', t().detection.categories.secretsHint));
    for (const entityType of group.types) {
      const box = make(doc, 'input');
      box.type = 'checkbox';
      box.value = entityType;
      boxes.push(box);
      fieldset.append(row(entityType, box));
    }
    return fieldset;
  });
  // The user's own words cannot be switched off here (the "Własne słowa" tab lists them), but
  // they have a default like any category.
  const custom = make(doc, 'fieldset', 'categories');
  custom.append(
    make(doc, 'legend', undefined, t().detection.categories.ownWords),
    row(CUSTOM_ENTITY_TYPE),
  );
  return { groups, custom };
}

/** "Zaznacz wszystkie" and "Odznacz wszystkie". */
function selectButtons(doc: Document, setAll: (checked: boolean) => void): HTMLElement {
  const actions = make(doc, 'div', 'actions');
  const { selectAll, deselectAll } = t().detection.categories;
  for (const [text, checked] of [
    [selectAll, true],
    [deselectAll, false],
  ] as const) {
    const element = button(doc, text);
    element.addEventListener('click', () => {
      setAll(checked);
    });
    actions.append(element);
  }
  return actions;
}

function introduction(doc: Document): HTMLElement[] {
  const { title, hint, modeHint } = t().detection.categories;
  return [...heading(doc, title, hint), make(doc, 'p', 'hint', modeHint)];
}

export async function mountCategories(panel: HTMLElement): Promise<void> {
  const doc = panel.ownerDocument;
  const boxes: HTMLInputElement[] = [];
  const switches: ModeSwitch[] = [];
  const status = make(doc, 'p', 'status');
  status.setAttribute('role', 'status');

  let modes = new Map<string, CategoryMode>();
  const showModes = (next: Map<string, CategoryMode>): void => {
    modes = next;
    for (const item of switches) item.show(categoryModeOf(modes, item.entityType));
  };
  const pickMode = (entityType: string, mode: CategoryMode): void => {
    status.textContent = '';
    const next = new Map(modes);
    if (mode === DEFAULT_CATEGORY_MODE) next.delete(entityType);
    else next.set(entityType, mode);
    showModes(next);
    setCategoryMode(entityType, mode).catch(async () => {
      status.textContent = t().detection.categories.saveError;
      showModes(await getCategoryModes().catch(() => new Map<string, CategoryMode>()));
    });
  };
  const row = (entityType: string, box?: HTMLInputElement): HTMLElement => {
    const name = capitalised(labelFor(entityType));
    const line = make(doc, 'div', 'category-row');
    const label = make(doc, 'label', 'category');
    if (box) label.append(box);
    label.append(make(doc, 'span', undefined, name));
    const item = modeSwitch(doc, entityType, name, (mode) => {
      pickMode(entityType, mode);
    });
    switches.push(item);
    line.append(label, item.element);
    return line;
  };
  const { groups, custom } = categoryFieldsets(doc, row, boxes);

  const show = (disabled: readonly string[]): void => {
    for (const box of boxes) box.checked = !disabled.includes(box.value);
    for (const item of switches) item.setDisabled(disabled.includes(item.entityType));
  };
  const save = async (): Promise<void> => {
    status.textContent = '';
    const disabled = boxes.filter((box) => !box.checked).map((box) => box.value);
    show(disabled);
    try {
      await setDisabledCategories(disabled);
    } catch {
      status.textContent = t().detection.categories.saveError;
      show(await getDisabledCategories().catch(() => []));
    }
  };
  const actions = selectButtons(doc, (checked) => {
    for (const box of boxes) box.checked = checked;
    void save();
  });

  for (const group of groups) {
    group.addEventListener('change', () => {
      void save();
    });
  }
  show(await getDisabledCategories().catch(() => []));
  onDisabledCategoriesChange(show);
  showModes(await getCategoryModes().catch(() => new Map<string, CategoryMode>()));
  onCategoryModesChange(showModes);

  panel.replaceChildren(...introduction(doc), actions, ...groups, custom, status);
}
