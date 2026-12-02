// The popup (entrypoints/popup/index.html, lib/pages/popup.ts, lib/pages/tab-target.ts).
import { area } from './area';

export default area(
  {
    levelLegend: 'Na tej stronie',
    levelWarn: 'Ostrzegaj',
    levelOff: 'Wyłączone',
    allowSite: 'Dodaj do listy',
    allowSiteFailed: 'Nie udało się dodać strony do listy.',
    accessMissing: 'AInonim nie ma jeszcze dostępu do tej strony.',
    grantAccess: 'Zezwól',
    maskLegend: 'Maskowanie',
    maskManual: 'Ręcznie',
    maskManualHint: 'Maskujesz z panelu przy polu',
    maskAuto: 'Przy wysyłce',
    maskAutoHint:
      'W obsługiwanych czatach AI (ChatGPT, Claude, Gemini i innych) przed wysłaniem wiadomości wszystkie znalezione dane zostają zamienione na znaczniki',
    maskTyping: 'Przy pisaniu',
    maskTypingHint:
      'Automatycznie podczas pisania: chwilę po tym, jak przestaniesz pisać, znalezione dane zostają zamaskowane według ustawień kategorii, na każdej stronie',
    displayLegend: 'W odpowiedziach czatu pokazuj',
    displayRestore: 'Oryginały',
    displayRestoreHint:
      'Znaczniki są zamieniane na prawdziwe dane; po najechaniu widać, co wysłano do modelu',
    displayPeek: 'Znaczniki',
    displayPeekHint: 'Tekst zostaje ze znacznikami; prawdziwe dane widać po najechaniu',
    settingsLink: 'Ustawienia: strony, kategorie, własne słowa…',
    localOnly: 'Wykrywanie działa lokalnie w przeglądarce, tekst nigdzie nie jest wysyłany.',
    unsupported: {
      'browser-page': 'Na stronach przeglądarki AInonim nie działa.',
      'web-store': 'Chrome nie pozwala rozszerzeniom działać w Chrome Web Store.',
      file: 'Na plikach otwartych z dysku AInonim nie działa.',
      unknown: 'Nie udało się odczytać adresu tej karty.',
    },
    access: {
      all: 'Działa na tej stronie.',
      chat: 'Działa na tej stronie.',
      listed: 'Działa na tej stronie (jest na liście stron).',
      blocked: 'Wyłączone na tej stronie.',
      'not-chat': 'Wyłączone: w ustawieniach wybrano „Tylko w czatach AI”.',
      'not-listed': 'Wyłączone: tej strony nie ma na liście wybranych stron.',
    },
  },
  {
    levelLegend: 'On this site',
    levelWarn: 'Warn',
    levelOff: 'Off',
    allowSite: 'Add to the list',
    allowSiteFailed: 'Could not add the site to the list.',
    accessMissing: "AInonim doesn't have access to this site yet.",
    grantAccess: 'Allow',
    maskLegend: 'Masking',
    maskManual: 'Manual',
    maskManualHint: 'You mask from the panel next to the field',
    maskAuto: 'On send',
    maskAutoHint:
      'In supported AI chats (ChatGPT, Claude, Gemini and others) all data found is replaced with tokens before the message is sent',
    maskTyping: 'While typing',
    maskTypingHint:
      'Automatically while you type: shortly after you stop typing, the data found is masked according to the category settings, on every site',
    displayLegend: 'In chat replies show',
    displayRestore: 'Originals',
    displayRestoreHint: 'Tokens are replaced with the real data; hover to see what the model got',
    displayPeek: 'Tokens',
    displayPeekHint: 'The text keeps its tokens; hover to see the real data',
    settingsLink: 'Settings: sites, categories, own words…',
    localOnly: 'Detection runs locally in the browser; no text is sent anywhere.',
    unsupported: {
      'browser-page': 'AInonim does not work on browser pages.',
      'web-store': 'Chrome does not let extensions run in the Chrome Web Store.',
      file: 'AInonim does not work on files opened from disk.',
      unknown: "Could not read this tab's address.",
    },
    access: {
      all: 'Active on this site.',
      chat: 'Active on this site.',
      listed: 'Active on this site (it is on the list of sites).',
      blocked: 'Off on this site.',
      'not-chat': 'Off: the settings say “Only in AI chats”.',
      'not-listed': 'Off: this site is not on the list of chosen sites.',
    },
  },
);
