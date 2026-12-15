# Model zagrożeń AInonim

Przed czym AInonim chroni, a przed czym nie. To dokumentacja techniczna, nie porada prawna.
Ograniczenia samej biblioteki wykrywającej opisuje
[model zagrożeń polanon](https://github.com/boromat/polanon/blob/main/docs/THREAT_MODEL.md); tu
jest to, co dokłada rozszerzenie i przeglądarka.

Stan: opisany projekt (`v0.5.3`) jest zaimplementowany i pokryty testami e2e na stronach
testowych; adaptery czatów zostały sprawdzone na żywo tylko częściowo (zob. sekcję
„Ograniczenia” w [README](../README.md)).

## Do czego służy rozszerzenie

Użytkownik pisze w polu tekstowym (czat AI, formularz). AInonim wykrywa w tekście polskie dane
osobowe i po kliknięciu „Zamaskuj” (albo automatycznie w trybach „Przy wysyłce” i „Przy pisaniu”)
zastępuje je znacznikami, np. `<OSOBA_1>`. Do operatora strony trafia wtedy tekst ze znacznikami.
W obsługiwanych czatach AI (ChatGPT, Claude.ai, Gemini, Grok, Perplexity, Kimi, DeepSeek,
Mistral Le Chat, Microsoft Copilot i Qwen) znaczniki w odpowiedzi modelu są podmieniane z powrotem
na oryginały, tylko w widoku strony.

## Zasoby

| Zasób                               | Gdzie jest                                                                                | Wrażliwość                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Tekst edytowanego pola              | DOM strony; kopia w content scripcie, service workerze i offscreen                        | jak dane, które wpisał użytkownik               |
| Mapowanie znacznik → oryginał       | `storage.session` (pamięć), dostęp przez service worker; kopia robocza w content scripcie | jak oryginalne dane: odwraca maskowanie         |
| Przywrócone oryginały               | DOM strony czatu (tekst odpowiedzi i wysłanych wiadomości, atrybuty `title`, legenda)     | jak oryginalne dane                             |
| Ustawienia stron                    | `storage.sync`: nazwa hosta → tryb (`warn` / `off`)                                       | niska: lista hostów, bez treści pól             |
| Kod rozszerzenia (Pyodide, polanon) | paczka rozszerzenia                                                                       | integralność: decyduje o tym, co jest wykrywane |

## Granice zaufania

| Strefa                                 | Co widzi                                                              | Zaufana?                                                              |
| -------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Skrypty strony (np. chatgpt.com)       | cały DOM strony, w tym pole przed maskowaniem i przywrócone oryginały | **nie**; to ta sama strona, która wysyła prompt do dostawcy AI        |
| Content script (izolowany świat)       | tekst pola, wynik analizy, mapowanie bieżącej rozmowy                 | tak, ale działa w karcie razem z niezaufaną stroną i dzieli z nią DOM |
| Service worker                         | żądania z kart, mapowania wszystkich rozmów                           | tak                                                                   |
| Dokument offscreen (Pyodide + polanon) | tekst do analizy i mapowanie, które dostaje od service workera        | tak; przyjmuje żądania tylko spoza kart (`sender.tab` puste)          |
| Popup rozszerzenia                     | mapowania wszystkich rozmów (sekcja „Zapamiętane dane”)               | tak; strona rozszerzenia, poza DOM-em stron                           |
| Dostawca AI / operator formularza      | to, co strona wyśle: tekst po maskowaniu albo bez niego               | **nie**; to granica, dla której rozszerzenie istnieje                 |

Skrypty strony nie mają dostępu do pamięci izolowanego świata ani do API rozszerzenia. Mają za to
pełny dostęp do DOM-u, który content script czyta i zmienia.

Zasięg content scriptu: od instalacji tylko obsługiwane czaty AI (skrypt w manifeście). Na innych
stronach działa dopiero po zgodzie użytkownika na opcjonalne uprawnienie (`<all_urls>` albo
pojedyncze strony z listy); service worker rejestruje go wtedy przez `chrome.scripting` dokładnie
dla przyznanych źródeł (`lib/background/site-script.ts`). Cofnięcie zgody w Chrome usuwa
rejestrację, więc powierzchnia kontaktu z niezaufanymi stronami jest taka, na jaką użytkownik się
zgodził.

## Przed czym chroni

- **Dane osobowe w wysyłanym tekście, które użytkownik zamaskował.** Po kliknięciu „Zamaskuj”
  pole zawiera znaczniki; jeśli strona wysyła treść pola, do dostawcy trafiają znaczniki zamiast
  wykrytych wartości.
- **Wysyłanie danych przez samo rozszerzenie.** Rozszerzenie nie ma kodu sieciowego do serwerów
  zewnętrznych, telemetrii ani kont. Pyodide i polanon są w paczce; lock-file Pyodide ma pustą
  listę pakietów, więc interpreter nie ma czego pobierać z CDN.
- **Pola z sekretami.** Pola `type="password"`, pola z `autocomplete` `current-password`,
  `new-password`, `one-time-code` i `cc-*` oraz pola ukryte, wyłączone i tylko do odczytu nie są
  czytane (`lib/content/fields/editable.ts`).
- **Mapowanie poza zasięgiem strony.** Mapowania są w `storage.session` z domyślnym poziomem
  dostępu `TRUSTED_CONTEXTS`, więc content scripty nie czytają ich bezpośrednio, a skrypty strony
  w ogóle. Service worker oddaje mapowanie tylko dla rozmowy, której klucz zaczyna się od
  identyfikatora strony nadawcy (np. `chatgpt:` dla karty chatgpt.com)
  (`lib/background/mapping/access.ts`). Content script z chatgpt.com nie dostanie mapowania
  rozmowy z Claude.ai.
- **Podgląd i usuwanie mapowań tylko z popupu.** Wiadomości `ainonim/mappings-list`,
  `ainonim/mapping-delete` i `ainonim/mappings-clear` service worker obsługuje tylko wtedy, gdy
  nadawca to strona rozszerzenia: `sender.id` jest identyfikatorem AInonim, a `sender.url` leży
  w originie `chrome-extension://<id>/` (`isExtensionPage` w
  `lib/background/mapping/access.ts`). Content script, także na stronie czatu, dostaje `forbidden`, zanim wiadomość zostanie w ogóle
  sprawdzona. Popup wstawia oryginały wyłącznie przez `textContent` i ich nie loguje.

## Czego nie chroni

### Przywrócone oryginały są w DOM-ie strony

Po przywróceniu oryginały stoją w DOM-ie strony czatu jako zwykły tekst. Skrypty tej strony mogą
je odczytać tak samo, jak każdy inny tekst na ekranie, i np. wysłać do swojego serwera albo
zapisać w historii. Dotyczy to:

- tekstu odpowiedzi i własnych wysłanych wiadomości (podmienione `data` węzłów tekstowych),
- atrybutu `title` elementu z przywróconym tekstem: para oryginał – znacznik
  (`Jan Kowalski – wysłano jako <OSOBA_1>`), czyli te same dane, które już stoją w tekście obok,
- zakresów podświetlenia (CSS Custom Highlight API, `CSS.highlights`), które wskazują przywrócone
  wartości w tych samych węzłach tekstowych,
- legendy „znacznik → oryginał” przy edytowalnym bloku ChatGPT („writing block”). Legenda jest w
  zamkniętym shadow root (`attachShadow({ mode: 'closed' })` w `lib/content/restore/legend.ts`), co
  utrudnia odczyt przez `element.shadowRoot`, ale nie stanowi pełnej bariery (element jest
  wstawiony do DOM-u strony).

AInonim chroni przed wysłaniem danych **w prompcie**, nie przed odczytaniem przez stronę tego,
co wyświetla w swoim własnym DOM-ie. Przywracanie jest wygodą dla użytkownika, nie mechanizmem
ochrony. Kto nie chce, żeby oryginały pojawiły się na stronie, nie powinien polegać na
przywracaniu (może też użyć opcji pokazywania samych znaczników z podglądem po najechaniu).

Możliwa zmiana na przyszłość: pokazywanie oryginałów w panelu bocznym rozszerzenia (`side_panel`),
poza DOM-em strony, zamiast podmiany w odpowiedzi.

Ikona przy polu i panel z listą znalezionych wartości są w zamkniętych shadow root
(`lib/content/ui/badge.ts`, `lib/content/ui/icon.ts`); skrypty strony nie sięgają do ich treści
(a wartości i tak widzą w polu, z którego pochodzą).

### Pole przed maskowaniem

To, co użytkownik wpisuje, strona widzi od razu: skrypty strony mogą czytać pole przy każdym
naciśnięciu klawisza, zapisywać szkice albo wysyłać tekst do autouzupełniania, zanim AInonim
cokolwiek pokaże. Maskowanie działa na treść pola w chwili kliknięcia, nie cofa tego, co strona
już odczytała. Zalecenie: włączyć „Maskuj przy wklejaniu” albo przygotować tekst poza stroną.

**Maskowanie przy wklejaniu** (opcja w zakładce „Ogólne”, domyślnie wyłączona;
`lib/content/paste-mask.ts`): zdarzenie `paste` niosące tekst jest zatrzymywane w fazie capture na
`window`, zanim zobaczą je skrypty strony i edytor (`preventDefault`, `stopImmediatePropagation`).
Wklejany tekst jest analizowany sam, znalezione dane są zamieniane według domyślnych ustawień
kategorii, a wynik trafia w miejsce kursora; strona widzi tylko tekst zamaskowany. Ograniczenia:

- Listener rozszerzenia w fazie capture na `window` (`lib/content/paste-gate.ts`) skrypt treści
  dodaje przy `document_start`, zanim wykona się jakikolwiek skrypt strony, więc jest pierwszy
  także przed listenerem dodanym w `<head>`. Wyjątek: na karcie otwartej przed udzieleniem
  dostępu do strony okienko rozszerzenia wstrzykuje skrypt do już załadowanej strony; do jej
  przeładowania strona, która dodała własny listener, widzi schowek pierwsza. Wklejenie, zanim
  sesja maskowania wystartuje (parsowanie dokumentu, odczyt ustawień), przechodzi bez zmian.
  Strona może też skasować listenery rozszerzenia przez `document.open()`; sesja i tak startuje
  (stan parsowania sprawdza też timer), a listener wraca przy jej starcie, ale już za listenerem
  strony.
- Gdy analiza się nie uda albo potrwa dłużej niż 10 s, nic nie zostaje wklejone, a pole o tym
  informuje. Ponowne wklejenie do tego samego pola w ciągu 5 s przechodzi bez maskowania: to
  świadoma decyzja użytkownika, jak przy wstrzymanej wysyłce. Gdy pole nie przyjmie zamaskowanego
  tekstu, takiej drogi nie ma, bo odrzucenie może wymusić sama strona.
- Wklejenie z tekstem i plikiem (kopia z Worda czy Excela niesie też obraz tekstu) trafia do pola
  jako sam zamaskowany tekst, bez pliku: obraz pokazuje te same dane. Wklejenia samych plików
  (obrazy, załączniki) nie są zatrzymywane; dotyczy ich ostrzeżenie o załącznikach. Pola haseł i
  pola wykluczone nie są dotykane.
- Tekst jest wklejany jako zwykły tekst (bez formatowania). W edytorach (ProseMirror, Lexical,
  Quill) trafia przez ich własną obsługę wklejania, jako zdarzenie bez `isTrusted`; strona może je
  odróżnić od wklejenia użytkownika.

**Skrót „Zamaskuj pole”** (manifest `commands`, domyślnie Alt+Shift+M, na macOS Ctrl+Shift+M;
`lib/background/commands.ts`, `lib/content/mask-command.ts`): naciśnięcie obsługuje Chrome, nie
strona, więc działa też tam, gdzie strona przechwytuje klawisze. Service worker wysyła do aktywnej
karty wiadomość bez treści; skrypt treści w ramce z fokusem maskuje pole z fokusem tak jak
maskowanie przy wysyłce. Skrót nie zmienia tego, co strona odczytała przed jego naciśnięciem.

### Pisanie bez maskowania

W trybie ręcznym (domyślnym) nic nie jest maskowane automatycznie: odznaka tylko pokazuje, co
znalazła, a tekst wysłany bez kliknięcia „Zamaskuj” idzie w całości, z danymi. Tryb „Przy
wysyłce” działa tylko w obsługiwanych czatach dla Entera i przycisku wysyłania; tryb „Przy
pisaniu” maskuje po ok. 1,5 s przerwy (tekst wysłany wcześniej może wyjść bez maskowania). W trybie
`off` dla danej strony rozszerzenie nie działa wcale.

### Braki wykrywania

- W Pyodide polanon działa **bez NER** (`default_guards(with_ner=False)`; spaCy nie ma kół dla
  Pyodide). Wykrywanie imion i nazwisk opiera się na regułach: imię z listy plus pasujące
  nazwisko. Umyka m.in. samo nazwisko, nazwa miejscowości, nazwa firmy bez formy prawnej
  (`Sp. z o.o.`, `S.A.`), rzadkie i obce imiona, identyfikacja przez kontekst („dyrektor
  finansowy jedynej huty w Stalowej Woli”).
- Identyfikator z błędną sumą kontrolną (literówka w PESEL, NIP, IBAN) nie jest maskowany.
- Szczegóły: sekcja „What is not protected” w modelu zagrożeń polanon.

Odznaka z liczbą znalezionych danych może dawać fałszywe poczucie bezpieczeństwa: „0” znaczy „nic
nie wykryto”, nie „nic tu nie ma”. **Użytkownik musi przeczytać tekst przed wysłaniem.**

### Przycisk kopiowania w ChatGPT

Przyciski kopiowania strony (pod odpowiedzią, w edytowalnym bloku, który kopiuje atrybut
`data-markdown-copy-text`) kopiują wersję odpowiedzi, którą zna strona, więc skopiowany tekst
zawiera znaczniki, nie oryginały. AInonim tych przycisków ani atrybutów nie zmienia. Zamiast tego
po najechaniu na odpowiedź z przywróconymi danymi pokazuje własny przycisk „Kopiuj z oryginałami”
(`lib/content/restore/copy-button.ts`): kopiuje tekst odpowiedzi (albo markdown bloku) z
oryginałami w miejscu znaczników, także w trybie „Znaczniki”. Przycisk jest w zamkniętym shadow
root poza drzewem odpowiedzi. Po kliknięciu oryginały są w schowku systemowym, tak jak po
zaznaczeniu i skopiowaniu tekstu z ekranu; strona może je odczytać tylko przy wklejeniu albo z
uprawnieniem do odczytu schowka. Inne drogi, którymi strona czyta swoją wersję odpowiedzi
(eksport, udostępnianie rozmowy, historia na serwerze), nadal mają znaczniki.

### Luki w pokryciu pól

AInonim nie widzi albo nie zmienia tekstu w:

- polach w **zamkniętych** shadow root (zdarzenia z otwartych są znajdowane przez
  `composedPath()`),
- polach, których wartość skrypt strony ustawia bez zdarzeń `input`/`change`,
- edytorach rysowanych na `canvas` (np. Google Docs) i w ramkach `iframe` z innej domeny,
- tekstach dłuższych niż 50 000 znaków (nie są analizowane),
- **plikach i obrazach** wysyłanych do czatu: dokument, zrzut ekranu czy skan dowodu idą do
  dostawcy bez zmian. Nazwa pliku też nie jest sprawdzana.

Pola `input` i `textarea` nie mają podświetlenia wykrytych wartości (Custom Highlight API działa
tylko na węzłach tekstowych); odznaka i maskowanie działają.

### Zmiany selektorów w obsługiwanych czatach

Adaptery stron (`lib/sites/`) opierają się na znanych selektorach z zapasowymi wariantami. Po zmianie znaczników na stronie:

- przywracanie może przestać działać (odpowiedzi zostają ze znacznikami: niewygodne, bez wycieku),
- edytor wiadomości może zostać uznany za zwykłe pole contenteditable albo pominięty,
- w najgorszym razie odpowiedź modelu może zostać potraktowana jak pole do analizy.

Ogólne wykrywanie pól (`input`, `textarea`, contenteditable) nie zależy od selektorów stron.
Przed wydaniem selektory sprawdza ręczna lista z [release.md](release.md).

### Przechowywanie mapowań

- Mapowania są w `storage.session`: w pamięci, znikają po zamknięciu przeglądarki (także po
  wyłączeniu lub aktualizacji rozszerzenia). Po tym czasie odpowiedzi zostają ze znacznikami.
- Najwyżej 50 rozmów; najdawniej używane są usuwane.
- Moduł `lib/background/mapping/store.ts` działa tylko w service workerze, a content script dostaje
  mapowanie przez wiadomości ze sprawdzeniem prefiksu strony.
- Mapowanie bieżącej rozmowy jest też w pamięci content scriptu (izolowany świat), bo przywracanie
  odbywa się w karcie.
- Użytkownik może w popupie („Zapamiętane dane”) obejrzeć mapowania i usunąć jedną rozmowę albo
  wszystkie. Po usunięciu service worker wysyła do wszystkich kart powiadomienie
  `ainonim/mappings-changed` (bez żadnych danych ani kluczy); content script czatu pobiera wtedy
  mapowanie swojej rozmowy od nowa i przestaje przywracać usunięte znaczniki, a już przywrócone
  wracają do postaci znaczników. Treści, którą strona odczytała z DOM-u wcześniej, to nie cofa.
- Popup pokazuje oryginały na ekranie: kto patrzy na ekran, ten je widzi.
- Poza zakresem: inne rozszerzenie z szerokimi uprawnieniami, złośliwe oprogramowanie na
  komputerze, osoba z dostępem do odblokowanej sesji przeglądarki i narzędzi deweloperskich. Mogą
  odczytać pamięć przeglądarki, DOM i treść pól niezależnie od AInonim.
- Ustawienia są w `storage.sync`: jeśli synchronizacja Chrome jest włączona, lista hostów z
  trybem innym niż domyślny trafia na konto Google użytkownika. Bez treści pól i mapowań.

### Łańcuch dostaw

- Pyodide (`pyodide` 314.0.8 z npm) i koło polanon (`vendor/polanon-0.4.5-py3-none-any.whl`, w
  repozytorium) są w paczce; nic nie jest ładowane z CDN w czasie działania.
- Wszystkie zależności npm są w `devDependencies` z dokładnymi wersjami i `package-lock.json`;
  do paczki trafia kod zbundlowany przez WXT/Vite oraz skopiowane pliki Pyodide. Kompromitacja
  narzędzia budującego albo paczki npm w chwili instalacji nadal jest możliwa; ogranicza ją
  lock-file i przegląd diffu przed wydaniem (`docs/release.md`, sekcja 3).
- Automatyczne wysyłanie do Chrome Web Store (`docs/chrome-web-store.md`) używa refresh tokenu
  OAuth, który pozwala opublikować dowolną wersję wtyczki. Token jest tylko w sekretach środowiska
  GitHub `chrome-web-store` (wymagane zatwierdzenie, tylko tagi `v*`); widzi go wyłącznie
  `scripts/cws-publish.ts` z otagowanego commitu, bez instalacji zależności npm. Wyciek tokenu
  unieważnia się w ustawieniach konta Google albo przez usunięcie klienta OAuth.
- CSP stron rozszerzenia: `script-src 'self' 'wasm-unsafe-eval'; object-src 'self';`.
  `wasm-unsafe-eval` jest potrzebne dla WebAssembly; `unsafe-eval` nie jest włączone, więc ścieżki
  Emscripten z `eval` nie działają (zob. [spike T2](spikes/T2-pyodide.md)).
- Kod Pythona wykonywany w Pyodide to tylko polanon i `python/ainonim_bridge.py`; tekst
  użytkownika jest przekazywany jako dane (JSON), nie jako kod.
- Mostek testowy (`entrypoints/test-bridge.content.ts`, `window.postMessage` na `localhost`) jest
  budowany tylko w trybie `--mode e2e`; `scripts/check-production-build.js` przerywa `npm run build`,
  jeśli trafiłby do paczki.

### Prawo

Maskowanie to pseudonimizacja, nie anonimizacja w rozumieniu RODO. Rozszerzenie samo w sobie nie
zapewnia zgodności przetwarzania z przepisami. Treść wysłana do dostawcy AI (także ze
znacznikami i kontekstem) jest przetwarzana na jego zasadach.

## Ryzyko szczątkowe

Właściwy model myślowy: „do dostawcy trafia znacznie mniej danych osobowych”, nie „nie trafia
nic”. AInonim pomaga przy tekście, który użytkownik świadomie zamaskował, i tylko w polach, które
widzi.

## Zgłaszanie

Sposób na to, żeby wartość ze znacznikiem trafiła do wysyłanego tekstu, żeby strona dostała
mapowanie przez API rozszerzenia albo żeby rozszerzenie wysłało cokolwiek do sieci, to błąd
bezpieczeństwa. Prosimy o zgłoszenie prywatnie (adres kontaktowy w
[polityce prywatności](privacy-policy.md)), nie w publicznym zgłoszeniu.
