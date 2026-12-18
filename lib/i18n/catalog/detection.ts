// What AInonim looks for and what it did: the options tabs "Kategorie", "Własne słowa" and
// "Dziennik", the names of polanon's entity types, and the masking log with its CSV export.
// Tokens such as <OSOBA_1> or <SLOWO_1> are polanon's and the service worker's, not UI: they stay
// the same in every language.
import { area } from './area';

export default area(
  {
    labels: {
      PERSON: 'osoba',
      ORG: 'firma',
      LOCATION: 'miejsce',
      PESEL: 'PESEL',
      NIP: 'NIP',
      REGON: 'REGON',
      KRS: 'KRS',
      PL_ID: 'dowód osobisty',
      PL_PASSPORT: 'paszport',
      DRIVING_LICENCE: 'prawo jazdy',
      IBAN: 'IBAN',
      CREDIT_CARD: 'karta płatnicza',
      EMAIL: 'e-mail',
      LINK: 'link do profilu',
      PHONE: 'telefon',
      POSTAL_CODE: 'kod pocztowy',
      SECRET: 'sekret',
      IP_ADDRESS: 'adres IP',
      MAC_ADDRESS: 'adres MAC',
      ADDRESS: 'adres',
      PLATE: 'tablica rejestracyjna',
      VIN: 'VIN',
      DATE: 'data',
      BIRTH_DATE: 'data urodzenia',
      TAX_ID: 'numer podatkowy',
      COMPANY_ID: 'numer rejestrowy firmy',
      BANK_ACCOUNT: 'konto bankowe',
      OTHER: 'inne',
      CUSTOM: 'własne słowo',
    },
    groups: {
      people: 'Osoby i firmy',
      ids: 'Identyfikatory',
      contact: 'Kontakt',
      places: 'Adresy i miejsca',
      finance: 'Finanse',
      secrets: 'Sekrety i klucze API',
      dates: 'Daty',
      technical: 'Techniczne',
      other: 'Inne',
    },
    modes: {
      token: 'znacznik',
      tokenHint: 'Zamieniaj na znacznik, np. <OSOBA_1>',
      general: 'ogólnie',
      generalHint: 'Zamieniaj na ogólny opis, np. [osoba]',
      switchLabel: (name: string) => `${name}: domyślnie zamieniaj na`,
    },
    categories: {
      title: 'Kategorie',
      hint:
        'Rodzaje danych, których szuka AInonim. Odznaczonych nie pokazuje w panelu, nie podświetla ' +
        'i nie maskuje. Własne słowa działają niezależnie od tych ustawień.',
      modeHint:
        'Obok każdej kategorii wybierasz, na co domyślnie zamieniać jej dane: „znacznik” (np. ' +
        '<OSOBA_1>, odpowiedź czatu da się odtworzyć) albo „ogólnie” (np. [osoba]). Od tego ' +
        'zaczyna przełącznik w panelu przy polu i tak maskuje maskowanie automatyczne.',
      ownWords: 'Własne słowa',
      secretsHint:
        'Hasła, klucze API, tokeny, klucze prywatne i hasła w adresach baz danych. ' +
        'Odznaczone trafiają do czatu jawnie.',
      selectAll: 'Zaznacz wszystkie',
      deselectAll: 'Odznacz wszystkie',
      saveError: 'Nie udało się zapisać ustawień kategorii.',
    },
    words: {
      title: 'Własne słowa',
      hint:
        'Słowa i frazy, które AInonim ma zawsze maskować, np. nazwy projektów czy klientów. ' +
        'Zwykły wpis pasuje jako całe słowo, bez względu na wielkość liter. Wpis z jednym ze ' +
        'znaków [ ] \\ + * ? { } ( ) | ^ $ jest wyrażeniem regularnym. W tekście stają się ' +
        'znacznikami <SLOWO_1>, <SLOWO_2>… Lista jest przechowywana w ustawieniach przeglądarki ' +
        '(synchronizowanych z jej kontem) i nigdzie indziej nie trafia.',
      fileName: 'ainonim-wlasne-slowa.json',
      notJson: 'To nie jest plik JSON.',
      notWordsFile: 'To nie jest plik z listą własnych słów AInonim.',
      unsupportedVersion: 'Ta wersja pliku nie jest obsługiwana.',
      tooLarge: (kb: string) =>
        `Lista jest za duża, by ją zapisać (limit synchronizacji to ${kb} KB). Usuń lub skróć część wpisów.`,
      saveError: 'Nie udało się zapisać listy.',
      delete: 'Usuń',
      cancel: 'Anuluj',
      add: '+ Dodaj słowo',
      clearAll: 'Usuń wszystkie',
      export: 'Eksportuj',
      import: 'Importuj',
      kindPattern: 'wzorzec',
      kindWord: 'słowo',
      skipped: (problem: string) => `${problem} – wpis jest pomijany.`,
      inputLabel: 'Słowo, fraza lub wyrażenie regularne',
      inputPlaceholder: 'np. Projekt Feniks albo KS-\\d+/\\d+',
      deleteEntry: 'Usuń wpis',
      confirmClearAll: (count: number) => `Usunąć wszystkie wpisy (${String(count)})?`,
      importFailed: (error: string) => `Nie zaimportowano: ${error}`,
      imported: (added: number, skipped: number) =>
        `Zaimportowano. Dodano: ${String(added)}, pominięto: ${String(skipped)} (duplikaty lub nieprawidłowe wpisy).`,
    },
    problems: {
      invalid: 'Nieprawidłowe wyrażenie regularne',
      slow: 'Wzorzec może działać zbyt wolno (zagnieżdżone powtórzenia)',
      empty: 'Wzorzec pasuje do pustego tekstu',
    },
    log: {
      title: 'Dziennik maskowania',
      hint:
        'Kiedy, na jakiej stronie i ile danych jakiego rodzaju zamaskowano, ręcznie albo ' +
        'automatycznie. Dziennik nie zawiera treści ani samych danych i zostaje na tym komputerze.',
      disabled:
        'Zapisywanie dziennika jest wyłączone (zakładka „Ogólne”). Nowe maskowania nie są zapisywane.',
      empty: 'Dziennik jest pusty.',
      exportCsv: 'Eksportuj CSV',
      report: 'Raport PDF',
      reportHint: 'Otwiera raport do wydruku; w oknie drukowania wybierz „Zapisz jako PDF”.',
      clear: 'Wyczyść dziennik',
      clearQuestion: 'Usunąć wszystkie wpisy dziennika?',
      clearYes: 'Tak, wyczyść',
      clearError: 'Nie udało się wyczyścić dziennika.',
      more: 'Pokaż więcej',
      recent: 'Ostatnie maskowania',
      topCategories: 'Najczęstsze kategorie',
      sites: 'Strony (liczba maskowań)',
      csvFileName: (day: string) => `ainonim-dziennik-${day}.csv`,
    },
    sources: {
      manual: 'ręcznie',
      auto: 'automatycznie',
    },
    csv: {
      header: ['data', 'strona', 'sposób', 'zamaskowane', 'uogólnione', 'razem', 'kategorie'],
    },
  },
  {
    labels: {
      PERSON: 'person',
      ORG: 'company',
      LOCATION: 'place',
      PESEL: 'PESEL',
      NIP: 'NIP',
      REGON: 'REGON',
      KRS: 'KRS',
      PL_ID: 'ID card',
      PL_PASSPORT: 'passport',
      DRIVING_LICENCE: 'driving licence',
      IBAN: 'IBAN',
      CREDIT_CARD: 'payment card',
      EMAIL: 'email',
      LINK: 'profile link',
      PHONE: 'phone',
      POSTAL_CODE: 'postcode',
      SECRET: 'secret',
      IP_ADDRESS: 'IP address',
      MAC_ADDRESS: 'MAC address',
      ADDRESS: 'address',
      PLATE: 'licence plate',
      VIN: 'VIN',
      DATE: 'date',
      BIRTH_DATE: 'date of birth',
      TAX_ID: 'tax number',
      COMPANY_ID: 'company registration number',
      BANK_ACCOUNT: 'bank account',
      OTHER: 'other',
      CUSTOM: 'own word',
    },
    groups: {
      people: 'People and companies',
      ids: 'Identifiers',
      contact: 'Contact',
      places: 'Addresses and places',
      finance: 'Finance',
      secrets: 'Secrets and API keys',
      dates: 'Dates',
      technical: 'Technical',
      other: 'Other',
    },
    modes: {
      token: 'token',
      tokenHint: 'Replace with a token, e.g. <OSOBA_1>',
      general: 'general',
      generalHint: 'Replace with a general description, e.g. [person]',
      switchLabel: (name: string) => `${name}: replace by default with`,
    },
    categories: {
      title: 'Categories',
      hint:
        'The kinds of data AInonim looks for. Unchecked ones are not shown in the panel, ' +
        'highlighted or masked. Own words work regardless of these settings.',
      modeHint:
        'Next to each category you choose what its data is replaced with by default: “token” ' +
        '(e.g. <OSOBA_1>, so the chat reply can be restored) or “general” (e.g. [person]). The ' +
        'switch in the panel next to the field starts from this, and automatic masking uses it.',
      ownWords: 'Own words',
      secretsHint:
        'Passwords, API keys, tokens, private keys and passwords in database URLs. ' +
        'Unchecked, they reach the chat in clear.',
      selectAll: 'Select all',
      deselectAll: 'Deselect all',
      saveError: 'Could not save the category settings.',
    },
    words: {
      title: 'Own words',
      hint:
        'Words and phrases AInonim should always mask, e.g. project or client names. A plain ' +
        'entry matches as a whole word, ignoring case. An entry with one of the characters ' +
        '[ ] \\ + * ? { } ( ) | ^ $ is a regular expression. In the text they become the tokens ' +
        "<SLOWO_1>, <SLOWO_2>… The list is kept in the browser's settings (synced with its " +
        'account) and goes nowhere else.',
      fileName: 'ainonim-own-words.json',
      notJson: 'This is not a JSON file.',
      notWordsFile: 'This is not an AInonim own words file.',
      unsupportedVersion: 'This file version is not supported.',
      tooLarge: (kb: string) =>
        `The list is too large to save (the sync limit is ${kb} KB). Delete or shorten some entries.`,
      saveError: 'Could not save the list.',
      delete: 'Delete',
      cancel: 'Cancel',
      add: '+ Add word',
      clearAll: 'Delete all',
      export: 'Export',
      import: 'Import',
      kindPattern: 'pattern',
      kindWord: 'word',
      skipped: (problem: string) => `${problem} – the entry is skipped.`,
      inputLabel: 'Word, phrase or regular expression',
      inputPlaceholder: 'e.g. Project Phoenix or KS-\\d+/\\d+',
      deleteEntry: 'Delete entry',
      confirmClearAll: (count: number) => `Delete all entries (${String(count)})?`,
      importFailed: (error: string) => `Not imported: ${error}`,
      imported: (added: number, skipped: number) =>
        `Imported. Added: ${String(added)}, skipped: ${String(skipped)} (duplicates or invalid entries).`,
    },
    problems: {
      invalid: 'Invalid regular expression',
      slow: 'The pattern may be too slow (nested repetition)',
      empty: 'The pattern matches empty text',
    },
    log: {
      title: 'Masking log',
      hint:
        'When, on which site and how much data of which kind was masked, manually or ' +
        'automatically. The log holds no text or data itself and stays on this computer.',
      disabled: 'Logging is off (the “General” tab). New maskings are not logged.',
      empty: 'The log is empty.',
      exportCsv: 'Export CSV',
      report: 'PDF report',
      reportHint: 'Opens a printable report; in the print dialog choose “Save as PDF”.',
      clear: 'Clear log',
      clearQuestion: 'Delete all log entries?',
      clearYes: 'Yes, clear',
      clearError: 'Could not clear the log.',
      more: 'Show more',
      recent: 'Latest maskings',
      topCategories: 'Top categories',
      sites: 'Sites (number of maskings)',
      csvFileName: (day: string) => `ainonim-log-${day}.csv`,
    },
    sources: {
      manual: 'manual',
      auto: 'automatic',
    },
    csv: {
      header: ['date', 'site', 'how', 'masked', 'generalised', 'total', 'categories'],
    },
  },
);
