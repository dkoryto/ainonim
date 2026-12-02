// Pieces shared by the extension's pages: the stored mappings (popup), the support links, the
// confirm step, the masking log's views (lib/pages/log-view.ts) and the printable report.
import { area } from './area';
import { enPlural, plPlural } from '../plural';

export default area(
  {
    stored: {
      title: 'Zapamiętane dane',
      empty: 'Brak zapamiętanych danych.',
      error:
        'Nie udało się odczytać ani usunąć zapamiętanych danych. Jeśli wtyczka była właśnie ' +
        'aktualizowana, przeładuj ją w chrome://extensions i odśwież karty z czatem.',
      newConversation: 'nowa rozmowa',
      currentTab: 'ta karta',
      count: (count: number) =>
        `${String(count)} ${plPlural(count, 'wartość', 'wartości', 'wartości')}`,
      remove: 'Usuń',
      removeLabel: (site: string, conversation: string) =>
        `Usuń dane rozmowy ${site} ${conversation}`,
      clearAll: 'Usuń wszystko',
      clearAllQuestion: 'Usunąć wszystkie zapamiętane dane?',
      clearAllYes: 'Tak, usuń',
    },
    support: {
      intro: 'Podoba Ci się AInonim? ',
      coffee: 'Postaw kawę autorowi',
      review: 'Oceń',
      share: 'Poleć znajomym',
      shareHint: 'Kopiuje link do AInonim w Chrome Web Store',
      copied: 'Skopiowano link',
      copyFailed: 'Nie udało się skopiować',
    },
    cancel: 'Anuluj',
    log: {
      maskings: 'Maskowania',
      bySource: (manual: string, auto: string) => `ręcznie ${manual}, automatycznie ${auto}`,
      values: 'Zamaskowane dane',
      byKind: (masked: string, generalised: string) =>
        `znaczniki ${masked}, ogólnie ${generalised}`,
      sites: 'Strony',
      noData: 'Brak danych.',
      columns: {
        date: 'Data',
        site: 'Strona',
        source: 'Sposób',
        values: 'Dane',
        categories: 'Kategorie',
      },
      generalisedHint: (count: string) => `ogólnie: ${count}`,
    },
    report: {
      pageTitle: 'AInonim – raport maskowania',
      title: 'AInonim – raport maskowania danych osobowych',
      generated: (at: string) => `Wygenerowano: ${at}`,
      metadataOnly:
        'Raport zawiera wyłącznie metadane: czas, stronę i liczbę zamaskowanych danych według ' +
        'kategorii. Nie zawiera treści wiadomości ani samych danych.',
      empty: 'Dziennik jest pusty.',
      categories: 'Kategorie danych (liczba wartości)',
      sites: 'Strony (liczba maskowań)',
      recent: (shown: number, total: number) =>
        `Ostatnie maskowania (${String(shown)} z ${String(total)})`,
      all: 'Maskowania',
      summary: 'Podsumowanie',
      readFailed: 'Nie udało się odczytać dziennika.',
    },
  },
  {
    stored: {
      title: 'Stored data',
      empty: 'No stored data.',
      error:
        'Could not read or delete the stored data. If the extension was just updated, reload ' +
        'it in chrome://extensions and refresh the chat tabs.',
      newConversation: 'new conversation',
      currentTab: 'this tab',
      count: (count: number) => `${String(count)} ${enPlural(count, 'value', 'values')}`,
      remove: 'Delete',
      removeLabel: (site: string, conversation: string) =>
        `Delete the data of conversation ${site} ${conversation}`,
      clearAll: 'Delete all',
      clearAllQuestion: 'Delete all stored data?',
      clearAllYes: 'Yes, delete',
    },
    support: {
      intro: 'Like AInonim? ',
      coffee: 'Buy the author a coffee',
      review: 'Rate it',
      share: 'Recommend it',
      shareHint: 'Copies the link to AInonim in the Chrome Web Store',
      copied: 'Link copied',
      copyFailed: 'Could not copy',
    },
    cancel: 'Cancel',
    log: {
      maskings: 'Maskings',
      bySource: (manual: string, auto: string) => `manual ${manual}, automatic ${auto}`,
      values: 'Masked data',
      byKind: (masked: string, generalised: string) =>
        `tokens ${masked}, generalised ${generalised}`,
      sites: 'Sites',
      noData: 'No data.',
      columns: {
        date: 'Date',
        site: 'Site',
        source: 'How',
        values: 'Data',
        categories: 'Categories',
      },
      generalisedHint: (count: string) => `generalised: ${count}`,
    },
    report: {
      pageTitle: 'AInonim – masking report',
      title: 'AInonim – personal data masking report',
      generated: (at: string) => `Generated: ${at}`,
      metadataOnly:
        'The report holds metadata only: the time, the site and the number of masked values ' +
        'by category. It contains neither the messages nor the data itself.',
      empty: 'The log is empty.',
      categories: 'Data categories (number of values)',
      sites: 'Sites (number of maskings)',
      recent: (shown: number, total: number) =>
        `Recent maskings (${String(shown)} of ${String(total)})`,
      all: 'Maskings',
      summary: 'Summary',
      readFailed: 'Could not read the log.',
    },
  },
);
