// The options page (entrypoints/options/index.html) and its tabs "Ogólne", "Strony" and
// "O autorze" (lib/pages/options/general.ts, sites.ts, about.ts).
import { area } from './area';
import { enPlural, plPlural } from '../plural';

export default area(
  {
    pageTitle: 'AInonim – ustawienia',
    subtitle: 'Ustawienia',
    tabs: {
      label: 'Ustawienia',
      general: 'Ogólne',
      sites: 'Strony',
      categories: 'Kategorie',
      words: 'Własne słowa',
      log: 'Dziennik',
      about: 'O autorze',
    },
    general: {
      title: 'Ogólne',
      displayLegend: 'W odpowiedziach czatu pokazuj',
      displayRestore: 'Oryginały',
      displayRestoreHint:
        'Znaczniki są zamieniane na prawdziwe dane; po najechaniu widać, co wysłano do modelu.',
      displayPeek: 'Znaczniki',
      displayPeekHint: 'Tekst zostaje ze znacznikami; prawdziwe dane widać po najechaniu.',
      maskLegend: 'Maskowanie',
      maskManual: 'Ręcznie',
      maskManualHint:
        'Nic nie dzieje się samo. AInonim pokazuje przy polu, co znalazł, a Ty maskujesz ' +
        'przyciskiem „Zamaskuj zaznaczone” w panelu.',
      maskAuto: 'Automatycznie przy wysyłce',
      maskAutoHint:
        'Gdy wysyłasz wiadomość w czacie AI, znalezione dane zostają najpierw zamaskowane, a ' +
        'dopiero potem wiadomość idzie dalej (wybory z panelu są uwzględniane). Działa w ChatGPT, ' +
        'Claude, Gemini, Groku, Perplexity, Kimi, DeepSeeku, Le Chat, Copilocie i Qwenie; na ' +
        'innych stronach maskujesz ręcznie z panelu.',
      maskTyping: 'Automatycznie podczas pisania',
      maskTypingHint:
        'Chwilę po tym, jak przestaniesz pisać, znalezione dane zostają zamaskowane w polu, bez ' +
        'klikania, na każdej stronie, na której AInonim działa. Na co je zamienić, decydują ' +
        'ustawienia w zakładce „Kategorie”. „Cofnij” w panelu przywraca tekst i AInonim nie ' +
        'maskuje go znowu, dopóki czegoś nie dopiszesz. W czatach AI dane są też maskowane przy ' +
        'wysyłce, gdyby coś zostało.',
      pasteSwitch: 'Maskuj przy wklejaniu',
      pasteSwitchHint:
        'Wklejany tekst trafia do pola dopiero po zamaskowaniu znalezionych danych (wg ustawień ' +
        'w zakładce „Kategorie”), więc strona nigdy nie widzi oryginału. Wklejenie może chwilę ' +
        'potrwać, a formatowanie wklejanego tekstu jest pomijane. Gdy analiza się nie uda, nic ' +
        'nie zostaje wklejone; ponowne wklejenie w ciągu kilku sekund wkleja tekst bez maskowania.',
      shortcut: (key: string) =>
        `Skrót ${key} maskuje pole, w którym piszesz. Zmienisz go na stronie ` +
        'chrome://extensions/shortcuts.',
      shortcutUnset:
        'Skrót maskujący pole, w którym piszesz, nie jest ustawiony. Ustawisz go na stronie ' +
        'chrome://extensions/shortcuts.',
      logSwitch: 'Zapisuj dziennik maskowania',
      logSwitchHint:
        'Tylko liczby: kiedy, na jakiej stronie i ile danych jakiego rodzaju zamaskowano. ' +
        'Bez treści i bez samych danych. Dziennik jest w zakładce „Dziennik”.',
      languageHint: 'Język okienka, ustawień, panelu przy polu i dziennika.',
    },
    sites: {
      title: 'Strony',
      titleHint:
        'Na jakich stronach AInonim sprawdza wpisywany tekst. Ustawienia są synchronizowane ' +
        'z kontem przeglądarki.',
      scopeLegend: 'Gdzie działa AInonim',
      scopeAll: 'Na wszystkich stronach',
      scopeAllHint:
        'AInonim sprawdza pola tekstowe na każdej stronie, a w czatach AI także przywraca dane ' +
        'w odpowiedziach. Chrome poprosi o zgodę na dostęp do wszystkich stron.',
      scopeChats: 'Tylko w czatach AI',
      scopeChatsHint:
        'Tylko na stronach czatów z listy poniżej. Na pozostałych stronach AInonim nic nie robi.',
      scopeList: 'Tylko na wybranych stronach',
      scopeListHint:
        'Tylko na stronach dopisanych do listy poniżej – również czat AI trzeba na nią dodać. ' +
        'Chrome poprosi o zgodę na dostęp do każdej dodanej strony.',
      accessAllMissing: 'AInonim nie ma jeszcze uprawnień do działania na wszystkich stronach.',
      accessListMissing: (count: number) =>
        `Brak dostępu do ${String(count)} ${plPlural(count, 'strony', 'stron', 'stron')} z listy.`,
      grantAccess: 'Zezwól',
      add: 'Dodaj',
      remove: 'Usuń',
      removeSite: (site: string) => `Usuń ${site}`,
      tooMany: (max: number) =>
        `Lista może mieć najwyżej ${String(max)} ${plPlural(max, 'stronę', 'strony', 'stron')}.`,
      tooLarge: (kb: string) =>
        `Lista jest za duża, by ją zapisać (limit synchronizacji to ${kb} KB).`,
      saveFailed: 'Nie udało się zapisać zmiany.',
      chatsTitle: 'Obsługiwane czaty AI',
      chatsHint:
        'Na tych stronach AInonim zna pole wiadomości i odpowiedzi modelu: maskuje przy wysyłce ' +
        'i przywraca dane w odpowiedziach.',
      allowedTitle: 'Wybrane strony',
      allowedHint:
        'Wpisz adres strony, np. example.com. „*.example.com” obejmuje example.com i wszystkie ' +
        'jej subdomeny.',
      allowedEmpty: 'Lista jest pusta – AInonim nie działa teraz na żadnej stronie.',
      allowedPlaceholder: 'np. example.com albo *.example.com',
      blockedTitle: 'Wyłączone strony',
      blockedHint:
        'Tu AInonim nie działa, bez względu na wybór powyżej. Stronę możesz też wyłączyć ' +
        'w okienku rozszerzenia („Wyłączone”).',
      blockedEmpty: 'Brak wyłączonych stron.',
      blockedPlaceholder: 'np. example.com',
      problems: {
        empty: 'Wpisz adres strony.',
        invalid: 'To nie jest poprawny adres strony, np. example.com albo *.example.com.',
        wildcard: 'Tutaj wpisz jedną stronę, bez „*.”.',
        'too-broad': 'Gwiazdka obejmuje całą domenę najwyższego poziomu – podaj np. *.example.com.',
      },
    },
    about: {
      title: 'O autorze',
      author: 'Autor',
      version: 'Wersja',
      text:
        'AInonim wykrywa i maskuje polskie dane osobowe, zanim trafią do czatu AI. Całe ' +
        'wykrywanie działa lokalnie w przeglądarce: wtyczka nie wysyła tekstu, nie zbiera ' +
        'statystyk i nie łączy się z żadnym serwerem.',
    },
  },
  {
    pageTitle: 'AInonim – settings',
    subtitle: 'Settings',
    tabs: {
      label: 'Settings',
      general: 'General',
      sites: 'Sites',
      categories: 'Categories',
      words: 'Own words',
      log: 'Log',
      about: 'About',
    },
    general: {
      title: 'General',
      displayLegend: 'In chat replies show',
      displayRestore: 'Originals',
      displayRestoreHint:
        'Tokens are replaced with the real data; hover to see what was sent to the model.',
      displayPeek: 'Tokens',
      displayPeekHint: 'The text keeps its tokens; hover to see the real data.',
      maskLegend: 'Masking',
      maskManual: 'Manual',
      maskManualHint:
        'Nothing happens on its own. AInonim shows next to the field what it found, and you ' +
        'mask it with the “Mask selected” button in the panel.',
      maskAuto: 'Automatically on send',
      maskAutoHint:
        'When you send a message in an AI chat, the data found is masked first and only then ' +
        'is the message sent (your choices in the panel are kept). Works in ChatGPT, Claude, ' +
        'Gemini, Grok, Perplexity, Kimi, DeepSeek, Le Chat, Copilot and Qwen; on other sites ' +
        'you mask manually from the panel.',
      maskTyping: 'Automatically while typing',
      maskTypingHint:
        'Shortly after you stop typing, the data found is masked in the field, without a ' +
        'click, on every site where AInonim works. The “Categories” tab decides what it is ' +
        'replaced with. “Undo” in the panel restores the text, and AInonim does not mask it ' +
        'again until you type something more. In AI chats data is also masked on send, in ' +
        'case anything is left.',
      shortcut: (key: string) =>
        `The shortcut ${key} masks the field you are typing in. Change it at ` +
        'chrome://extensions/shortcuts.',
      shortcutUnset:
        'No shortcut is set to mask the field you are typing in. Set one at ' +
        'chrome://extensions/shortcuts.',
      pasteSwitch: 'Mask on paste',
      pasteSwitchHint:
        'Pasted text reaches the field only after the data found in it is masked (as the ' +
        '“Categories” tab says), so the page never sees the original. A paste may take a ' +
        'moment, and the formatting of the pasted text is dropped. If the analysis fails, ' +
        'nothing is pasted; pasting again within a few seconds pastes the text unmasked.',
      logSwitch: 'Keep a masking log',
      logSwitchHint:
        'Numbers only: when, on which site, and how much data of which kind was masked. ' +
        'No text and no data itself. The log is in the “Log” tab.',
      languageHint: 'Language of the popup, the settings, the panel next to the field and the log.',
    },
    sites: {
      title: 'Sites',
      titleHint:
        'On which sites AInonim checks the text you type. The settings sync with your browser ' +
        'account.',
      scopeLegend: 'Where AInonim works',
      scopeAll: 'On all sites',
      scopeAllHint:
        'AInonim checks text fields on every site, and in AI chats also restores the data in ' +
        'replies. Chrome will ask you to allow access to all sites.',
      scopeChats: 'Only in AI chats',
      scopeChatsHint: 'Only on the chat sites listed below. On other sites AInonim does nothing.',
      scopeList: 'Only on chosen sites',
      scopeListHint:
        'Only on the sites added to the list below – AI chats must be added too. Chrome will ' +
        'ask you to allow access to each site you add.',
      accessAllMissing: 'AInonim is not yet allowed to work on all sites.',
      accessListMissing: (count: number) =>
        `No access to ${String(count)} ${enPlural(count, 'site', 'sites')} on the list.`,
      grantAccess: 'Allow',
      add: 'Add',
      remove: 'Remove',
      removeSite: (site: string) => `Remove ${site}`,
      tooMany: (max: number) =>
        `The list can have at most ${String(max)} ${enPlural(max, 'site', 'sites')}.`,
      tooLarge: (kb: string) => `The list is too large to save (the sync limit is ${kb} KB).`,
      saveFailed: 'Could not save the change.',
      chatsTitle: 'Supported AI chats',
      chatsHint:
        "On these sites AInonim knows the message field and the model's replies: it masks on " +
        'send and restores the data in replies.',
      allowedTitle: 'Chosen sites',
      allowedHint:
        'Type a site address, e.g. example.com. “*.example.com” covers example.com and all ' +
        'its subdomains.',
      allowedEmpty: 'The list is empty – AInonim does not work on any site now.',
      allowedPlaceholder: 'e.g. example.com or *.example.com',
      blockedTitle: 'Disabled sites',
      blockedHint:
        'AInonim does not work here, whatever is chosen above. You can also turn a site off ' +
        'in the extension popup (“Off”).',
      blockedEmpty: 'No disabled sites.',
      blockedPlaceholder: 'e.g. example.com',
      problems: {
        empty: 'Type a site address.',
        invalid: 'This is not a valid site address, e.g. example.com or *.example.com.',
        wildcard: 'Type a single site here, without “*.”.',
        'too-broad': 'The asterisk covers a whole top-level domain – use e.g. *.example.com.',
      },
    },
    about: {
      title: 'About',
      author: 'Author',
      version: 'Version',
      text:
        'AInonim detects and masks Polish personal data before it reaches an AI chat. All ' +
        'detection runs locally in the browser: the extension sends no text, collects no ' +
        'statistics and connects to no server.',
    },
  },
);
