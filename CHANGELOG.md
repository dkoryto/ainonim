# Changelog

Wszystkie istotne zmiany w AInonim. Format: [Keep a Changelog](https://keepachangelog.com/pl/1.1.0/),
wersje: [SemVer](https://semver.org/lang/pl/).

## [Unreleased]

### Dodane

- Więcej rodzajów sekretów: tymczasowe klucze AWS (`ASIA…`), sekrety webhooków Stripe, tokeny npm,
  Hugging Face, SendGrid, Twilio, Telegram, DigitalOcean i Shopify, webhooki Discorda, klucze w
  connection stringach Azure (`AccountKey=`, `SharedAccessKey=`) oraz sole i „pieprz” w plikach
  ustawień (`SESSION_SALT=`). Maskowane jako `<SEKRET_n>`, jak pozostałe sekrety.
- Osobna grupa „Sekrety i klucze API” w zakładce „Kategorie”, z opisem, co obejmuje. Sekrety
  były dotąd schowane w grupie „Techniczne”.

### Poprawione

- Wyłączona kategoria nie przepuszcza już danych z innych kategorii. Wyłączone kategorie były
  pomijane dopiero po analizie, więc wartość odczytana jako jej część znikała razem z nią: przy
  wyłączonym „e-mailu” hasło w adresie bazy danych (`postgres://app:hasło@serwer`) trafiało do
  pola jawnie. Teraz wyłączonych kategorii w ogóle się nie wykrywa, a hasło jest maskowane jako
  sekret.
- Odwołania do sekretów w kodzie i szablonach nie są już maskowane jako sekrety: zmienne
  (`${DB_PASSWORD}`, `$DB_PASSWORD`, `%DB_PASSWORD%`), szablony (`{{ db_password }}`), miejsca do
  uzupełnienia (`<twój token>`), odczyty zmiennych środowiskowych (`os.environ['API_KEY']`,
  `process.env.TOKEN`, `os.getenv(…)`) i puste wartości (`password: null`). Zakrywały kod, a nie
  ukrywały żadnego hasła.

## [0.8.0] - 2026-12-17

### Dodane

- Ostrzeżenie przy załącznikach: gdy w czacie AI dodajesz plik lub obraz (wybór pliku,
  przeciągnięcie albo wklejenie), ikona przy polu przypomina, że AInonim sprawdza tylko tekst
  wiadomości. Rozszerzenie odczytuje wyłącznie liczbę plików, nigdy ich nazw ani treści.
- Przycisk „Kopiuj z oryginałami” w rogu odpowiedzi czatu: kopiuje ją z oryginałami w miejscu
  znaczników, także odmienionymi i także przy wyświetlaniu „Znaczniki”.
- „Maskuj przy wklejaniu” (zakładka „Ogólne”, domyślnie wyłączone): wklejany tekst trafia do pola
  dopiero po zamaskowaniu znalezionych danych, więc strona nie widzi oryginału. Gdy analiza się nie
  uda, nic nie zostaje wklejone; ponowne wklejenie w ciągu 5 s wkleja tekst bez maskowania.
- Skrót „Zamaskuj pole”: Alt+Shift+M (macOS: Ctrl+Shift+M) maskuje pole, w którym piszesz, także
  na stronach przechwytujących klawisze. Zakładka „Ogólne” pokazuje aktualny skrót.

### Poprawione

- „Maskuj przy wklejaniu” przejmuje wklejenie także przed stroną, która nasłuchuje wklejeń od
  początku ładowania (skrypt w `<head>`): skrypt treści startuje przy `document_start`.
- Po zmianie języka interfejsu ikona przy polu, panel i legendy przerysowują się w nowym języku
  bez przeładowania strony.

## [0.7.1] - 2026-12-03

### Zmienione

- Narzędzia: typy sprawdza TypeScript 7 (natywny kompilator, kilka razy szybszy); ESLint dalej
  korzysta z TypeScript 6, bo typescript-eslint nie obsługuje jeszcze wersji 7.
- Odświeżone polskie zrzuty ekranu, transparent i wideo do sklepu.
- Pierwsze wydanie wysyłane do Chrome Web Store automatycznie przez GitHub Actions.

## [0.7.0] - 2026-12-02

### Zmienione

- Dostęp do stron innych niż czaty AI jest opcjonalny. Po instalacji AInonim działa tylko w
  obsługiwanych czatach AI (domyślny zakres „Tylko w czatach AI”), a Chrome przy instalacji pyta
  już tylko o te strony. Wybranie „Na wszystkich stronach” prosi o dostęp do wszystkich stron, a
  dodanie strony do listy w trybie „Tylko wybrane strony” – o dostęp tylko do niej.
- Nowe uprawnienie `scripting`: rejestruje skrypt treści na stronach, do których dano dostęp.
  Okienko po zgodzie uruchamia go od razu na bieżącej karcie, bez przeładowania.
- Polityka prywatności opisuje opcjonalny dostęp do stron (obowiązuje od 2 grudnia 2026 r.).

### Uwaga przy aktualizacji

- Kto miał dotąd zakres „Na wszystkich stronach” (także jako domyślny), zachowuje go, ale Chrome
  odbiera rozszerzeniu dostęp do stron innych niż czaty AI. Okienko i ustawienia pokazują wtedy
  przycisk „Zezwól”, który przywraca działanie na wszystkich stronach. Czaty AI działają bez zmian.

## [0.6.0] - 2026-12-02

### Dodane

- Angielska wersja interfejsu: okienko, ustawienia, panel przy polu, podpowiedzi w czacie, dziennik
  i raport. Domyślnie AInonim mówi językiem przeglądarki (polski dla polskiego Chrome, angielski
  dla pozostałych); w zakładce „Ogólne” można wybrać język na stałe. Opis rozszerzenia w Chrome i
  w sklepie też jest w obu językach.
- W wersji angielskiej uogólnienia wpisywane do tekstu są po angielsku (np. `[person]`, `[date]`),
  a eksport dziennika CSV ma angielskie nagłówki. Znaczniki (`<OSOBA_1>`) się nie zmieniają.

### Poprawione

- Maskowanie przy wysyłce: gdy czat na chwilę wyłącza przycisk wysyłania, ponowna wysyłka czeka, aż
  przycisk znów zadziała, zamiast go pomijać.
- Ikona przy polu ma większy obszar kliknięcia (24 px, zgodnie z WCAG 2.2), sam znak dalej ma 20 px.
- Zamknięcie dokumentu offscreen w trakcie jego otwierania nie zostawia już otwartego dokumentu.

### Bezpieczeństwo

- Błędy silnika w konsoli dokumentu offscreen nie zawierają już treści błędu, która mogła cytować
  analizowany tekst.
- Sprawdzanie własnych wzorców (wyrażeń regularnych) odrzuca więcej kształtów grożących bardzo
  wolnym działaniem: powtarzaną alternatywę, np. `(a|aa)+`, i powtarzane odwołanie wsteczne.

### Zmienione

- Reguły wykrywania (wyłączone kategorie, własne słowa) są trzymane w pamięci workera, a zapis
  ostatnio używanych rozmów pomija zbędne zapisy.

## [0.5.3] - 2026-12-01

### Poprawione

- Maskowanie przy wysyłce: kliknięcie wyłączonego przycisku wysyłania (np. gdy pole jest puste
  albo odpowiedź jeszcze się generuje) nie uruchamia już maskowania i ponownej wysyłki.
- Maskowanie przy wysyłce Enterem w czatach bez przycisku wysyłania: ponowna wysyłka zachowuje
  wciśnięty Ctrl lub Cmd, więc strona dostaje ten sam skrót co od użytkownika.

### Bezpieczeństwo

- Legenda z oryginałami pod odpowiedzią jest w zamkniętym shadow root: skrypty strony nie odczytają
  jej przez `shadowRoot`.

### Zmienione

- Przywracanie oryginałów szuka wiadomości na stronie od nowa tylko wtedy, gdy dochodzą nowe
  elementy. Przy samych zmianach tekstu, np. gdy odpowiedź się generuje, korzysta ze znanych już
  wiadomości.

- Polityka prywatności gotowa do publikacji: wydawca, e-mail kontaktowy, data 30 listopada 2026 r.
  i pełna lista dziesięciu obsługiwanych czatów (doszły Kimi, DeepSeek, Mistral Le Chat, Microsoft
  Copilot i Qwen). Workflow `pages.yml` publikuje ją na GitHub Pages pod adresem
  <https://dkoryto.github.io/ainonim/privacy/>, podanym w `docs/store-listing.md`.
- Silnik wykrywania polanon 0.4.4 → 0.4.5. Bez zmian w wykrywaniu: nowości wydania (arbiter
  FastPDN, pamięć podręczna filtra ML) dotyczą modeli niedostępnych w Pyodide.
- Narzędzia deweloperskie: eslint 10.16.0, vitest i @vitest/coverage-v8 5.1.2, @types/react
  19.3.3, @types/node 26.6.11; cross-spawn 7.1.2 (poprawka GHSA-ghv9-86vm-4v8m, zależność eslint,
  nie trafia do paczki).

## [0.5.2] - 2026-11-25

Bez zmian w działaniu wtyczki.

### Dodane

- Automatyczne wysyłanie paczki do Chrome Web Store po wydaniu: job `store` w workflow wydania
  wysyła zip z wydania GitHub i zgłasza go do weryfikacji, po zatwierdzeniu przez właściciela.
  Wymaga jednorazowej konfiguracji (`docs/chrome-web-store.md`); bez niej jest pomijany.
- Transparent promocyjny do sklepu 1400×560 (`assets/store/marquee-1400x560.png`).
- README: animacja pokazująca działanie wtyczki, link do wideo i zrzuty ekranu z opisami.

### Zmienione

- Angielskie podpisy zrzutów w `docs/store-listing.md` odpowiadają pięciu obecnym zrzutom.
- `@types/node` 26.6.6 (narzędzia deweloperskie).

## [0.5.1] - 2026-11-25

Bez zmian w działaniu wtyczki.

### Zmienione

- Najdłuższe moduły podzielone na mniejsze, bez zmiany ich publicznego API: sesja maskowania
  (`startMasking` z 359 do 68 linii), ikona i panel (`badge.ts` z 659 do 156 linii), przywracanie
  w odpowiedziach, zakładki ustawień i lista zapamiętanych danych; wiadomości (`lib/shared/messages/`)
  po jednym module na kanał. 1032 testy jednostkowe (było 947), pokrycie 99% instrukcji.
- Standardy repozytorium: `CONTRIBUTING.md` (zasady kodu, testów i commitów), `.editorconfig`,
  `.nvmrc`, Dependabot dla npm i akcji GitHub, limity rozmiaru w ESLint (funkcja do 80 linii,
  plik do 400, złożoność do 15).

## [0.5.0] - 2026-11-25

### Dodane

- Pełne teksty licencji dołączonych bibliotek w paczce (`licenses/`: MPL-2.0 dla Pyodide,
  licencja Pythona, Emscripten, polanon, WXT); `NOTICE.txt` wskazuje, który tekst dotyczy którego
  pliku.
- Licencja MIT kodu AInonim (`LICENSE`).

### Zmienione

- Silnik wykrywania polanon 0.4.1 → 0.4.4. Wykrywa nazwy miejscowości (po kodzie pocztowym i w
  polach formularzy), nazwiska w innych przypadkach niż pierwsze wystąpienie i imiona po znakach
  ucieczki (`\n`, `\u015b`) w tekście JSON i logach. Na dokumentach testowych 175 znalezionych
  wartości zamiast 160, bez utraty wcześniejszych; czas analizy bez zmian.

### Naprawione

- Pole, w którym tekst był już wpisany, zanim AInonim zaczął działać na stronie (wolne
  ładowanie, włączenie wtyczki dla strony w trakcie pisania), nie było analizowane, dopóki nie
  dopisano kolejnego znaku. Teraz jest analizowane od razu.

## [0.4.4] - 2026-11-24

Bez zmian w działaniu wtyczki.

### Naprawione

- Wideo demonstracyjne: część przywróconych wartości („Anno Nowak”, IBAN) nie była podświetlona.
  Przyczyną była strona czatu do nagrań, nie wtyczka: dopisywała strumieniowane słowa, odczytując
  tekst z DOM, w którym wtyczka zdążyła już wstawić oryginały, więc „wchłaniała” je jako zwykły
  tekst. Teraz, jak prawdziwe czaty, buduje tekst ze swojego stanu.

## [0.4.3] - 2026-11-24

### Dodane

- Wideo demonstracyjne 1080p (`assets/store/demo.mp4`, `npm run video`): wykrywanie, panel,
  maskowanie, przywracanie oryginałów i maskowanie przy wysyłce, z kursorem i podpisami.
- Zrzuty do sklepu także w 2560×1600 (`assets/store/hires/`), renderowane natywnie.

### Zmienione

- Zrzuty do sklepu odświeżone na obecny wygląd i ograniczone do 5 (tyle przyjmuje Chrome Web
  Store): panel, przywrócona odpowiedź, popup, „Ogólne”, „Kategorie”. Bez kursora tekstowego i bez
  technicznego identyfikatora rozmowy.
- Opis trybu „Automatycznie przy wysyłce” w ustawieniach i podpowiedź w popupie wymieniają wszystkie
  obsługiwane czaty, nie tylko pięć pierwszych; tak samo opis do sklepu.
- Strona czatu do zrzutów obsługuje wysyłanie (przycisk i Enter), więc tryb przy wysyłce działa na
  niej naprawdę.

## [0.4.2] - 2026-11-22

Bez zmian w działaniu wtyczki.

### Zmienione

- Testy jednostkowe dla całego kodu w `lib/`: 945 testów (było 754), pokrycie 99% instrukcji i
  97% gałęzi. Progi pokrycia w `vitest.config.ts` (95% instrukcji, funkcji i linii, 90% gałęzi,
  co najmniej 85%/75% w każdym pliku) zatrzymują CI przy spadku.
- Logika z `entrypoints/` przeniesiona do `lib/` (routing wiadomości service workera, start
  skryptu na stronie, odbiór wiadomości w dokumencie offscreen, okienko wtyczki, raport), żeby
  dało się ją testować; pliki w `entrypoints/` tylko łączą części.

## [0.4.1] - 2026-11-22

Bez zmian w działaniu wtyczki.

### Zmienione

- README przepisane: funkcje, instalacja, ustawienia, prywatność, architektura, rozwój,
  ograniczenia ze stanem sprawdzenia każdego czatu i spis dokumentacji.
- Nowa struktura kodu według kontekstu uruchomienia: `lib/shared`, `lib/settings` (dawny
  `settings.ts` podzielony na moduły), `lib/sites` (jeden plik na czat), `lib/content`,
  `lib/background`, `lib/offscreen`, `lib/log`, `lib/pages`; testy jednostkowe w tym samym
  układzie. Granice między katalogami pilnuje ESLint (`no-restricted-imports`), opis w
  `docs/ARCHITECTURE.md`.
- Zależności deweloperskie: Vitest i @vitest/coverage-v8 5.1.1, React 19.3, ProseMirror (strony
  testowe). TypeScript zostaje na 6.x, bo typescript-eslint nie obsługuje jeszcze wersji 7.

## [0.4.0] - 2026-11-22

### Dodane

- Tryb „Automatycznie podczas pisania”: po chwili przerwy w pisaniu (ok. 1,5 s) pole maskuje się
  samo, bez klikania „Zamaskuj zaznaczone”, na każdej stronie, na której działa AInonim. „Cofnij”
  działa jak zwykle; w czatach dodatkowo zostaje maskowanie przy wysyłce. Trzy tryby w ustawieniach
  i w okienku: Ręcznie, Przy wysyłce, Przy pisaniu.
- Domyślne zastąpienie dla każdej kategorii („znacznik” albo „ogólnie”) w zakładce „Kategorie”,
  także dla własnych słów; panel i maskowanie automatyczne zaczynają od tego ustawienia.
- Zakładka „Strony”: AInonim działa na wszystkich stronach, tylko w czatach AI albo tylko na
  stronach z Twojej listy (także `*.domena`); lista wyłączonych stron. Okienko mówi, czy wtyczka
  działa na bieżącej stronie, i pozwala dodać ją do listy.
- Kimi, DeepSeek, Mistral Le Chat, Microsoft Copilot i Qwen (pola wiadomości sprawdzone na żywo
  tam, gdzie strona je pokazuje bez konta; odpowiedzi według znanej budowy stron).
- „Podoba Ci się AInonim? Oceń · Poleć znajomym” w okienku i w zakładce „O autorze”; link „Postaw
  kawę autorowi” pojawi się po ustawieniu adresu.

## [0.3.4] - 2026-11-22

### Zmienione

- Przygotowanie do Chrome Web Store: nowa polityka prywatności (PL i EN) zgodna z obecnym
  przetwarzaniem danych, z oświadczeniem Limited Use; zaktualizowany opis do sklepu z
  uzasadnieniami uprawnień; sześć nowych zrzutów ekranu 1280×800.
- Paczka nie zawiera już nieużywanego adresu CDN z Pyodide; kontrola paczki wykrywa adresy CDN.

## [0.3.3] - 2026-11-21

### Zmienione

- Komunikat o błędzie analizy nigdy nie jest pusty: podaje etap (strona, service worker,
  dokument z silnikiem), nazwę błędu i ostatnią linię komunikatu, np.
  „worker:create-offscreen: Error: …”. Ułatwia to znalezienie przyczyny `engine`.

## [0.3.2] - 2026-11-21

### Zmienione

- Przy nieudanej analizie konsola strony pokazuje oprócz kodu błędu jego treść, chyba że zawiera
  choć jedno słowo analizowanego tekstu; wtedy „[szczegóły ukryte]”. Ułatwia to diagnozę.

## [0.3.1] - 2026-11-21

### Zmienione

- Zakładka „O autorze” nie pokazuje już wiersza „Silnik” z linkiem do polanon.

## [0.3.0] - 2026-11-21

### Dodane

- Gemini, Grok i Perplexity: wykrywanie w polu wiadomości, przywracanie oryginałów w
  odpowiedziach i wysłanych wiadomościach, zapamiętane dane i tryb automatyczny, jak w ChatGPT
  i Claude.ai. Gemini sprawdzony na żywej stronie, Grok częściowo (odpowiedzi wymagają konta),
  Perplexity według znanej budowy strony.
- Strona ustawień (link „Ustawienia” w okienku wtyczki) z zakładkami: Ogólne, Kategorie, Własne
  słowa, Dziennik, O autorze.
- Maskowanie automatyczne przy wysyłce (Ogólne, także przełącznik w okienku): Enter albo przycisk
  wysyłania w czacie najpierw zamienia znalezione dane na znaczniki, potem wysyła. Gdy analiza się
  nie uda, wiadomość nie wychodzi; drugie wysłanie w ciągu 5 s idzie bez maskowania.
- Kategorie: każdy rodzaj danych (osoba, PESEL, e-mail, adres…) można wyłączyć; wyłączone nie są
  pokazywane, maskowane ani zapamiętywane.
- Własne słowa: słowa, frazy i wyrażenia regularne do maskowania jako `<SLOWO_1>`, `<SLOWO_2>`…,
  z eksportem i importem listy (JSON) oraz „Usuń wszystkie”. Lista zostaje w ustawieniach
  przeglądarki (synchronizowanych z kontem).
- Dziennik maskowania: kiedy, na jakiej stronie, ręcznie czy automatycznie i ile danych jakiego
  rodzaju zamaskowano, bez treści i samych danych. Podsumowanie, eksport CSV, raport do
  zapisania jako PDF, czyszczenie; zapisywanie można wyłączyć.
- Zakładka „O autorze”.

### Zmienione

- Ikona po automatycznym maskowaniu pokazuje niebieską liczbę i „zamaskowano automatycznie (N)”.

### Poprawione

- Ukryte pole schowka edytora Quill (Gemini i inne strony) nie jest już traktowane jak pole
  tekstowe.

### Bezpieczeństwo

- Wpisy dziennika dopisuje tylko service worker; host bierze z adresu karty, czas z własnego
  zegara, a skrypt na stronie nie może dziennika odczytać. Eksport CSV neutralizuje formuły.
- Własne wzorce mają limity (długość, liczba wpisów i trafień); wzorce z zagnieżdżonymi
  powtórzeniami i dopasowujące pusty tekst są odrzucane.

## [0.2.0] - 2026-11-21

### Dodane

- Przełącznik w okienku wtyczki „W odpowiedziach czatu pokazuj: Oryginały | Znaczniki”. Przy
  „Znacznikach” odpowiedzi i wysłane wiadomości zostają ze znacznikami (`<OSOBA_1>`), które są
  podświetlone; prawdziwą wartość widać po najechaniu („<OSOBA_1> = Jan Kowalski”). Zmiana działa
  od razu w otwartych kartach.

### Zmienione

- Komunikat o błędzie w sekcji „Zapamiętane dane” podpowiada, że po aktualizacji wtyczkę trzeba
  przeładować w chrome://extensions i odświeżyć karty z czatem (wtedy działa jeszcze stary
  service worker, który nie zna nowych poleceń).

## [0.1.0] - 2026-11-21

### Dodane

- Ikona AInonim w rogu pola: pokazuje stan (analiza, liczba znalezionych danych, brak danych,
  błąd) i otwiera panel. Esc zamyka panel.
- Panel z listą znalezionych danych (wartość, typ, znacznik) i polem wyboru przy każdej pozycji;
  „Zamaskuj zaznaczone (N)” maskuje tylko zaznaczone. Powtórzona wartość ma jeden wiersz.
- Przełącznik „znacznik | ogólnie” przy każdej pozycji: zamiast znacznika można wstawić wartość
  uogólnioną regułami (data → rok, adres → miasto, PESEL → „[PESEL]” itd.). Uogólnionych wartości
  nie zapamiętuje się i nie przywraca.
- „Cofnij” przywraca tekst sprzed ostatniego maskowania, dopóki pole go nie zmieniło.
- Oryginały w Twoich wysłanych wiadomościach w ChatGPT i Claude.ai, nie tylko w odpowiedziach.
- Przywrócone wartości są podświetlone na turkusowo; po najechaniu widać znacznik, który
  wysłano do modelu.
- Okienko wtyczki: sekcja „Zapamiętane dane” z parami znacznik → oryginał dla każdej rozmowy,
  „Usuń” i „Usuń wszystko”. Po usunięciu otwarte czaty przestają przywracać te wartości.
- Każdy wykryty fragment ma w odpowiedzi silnika swój znacznik (`token`).

### Zmienione

- Panel nie otwiera się sam, tylko z ikony; stoi nad polem (albo pod nim) i nie zasłania tekstu.
- Odznaczenie pozycji usuwa jej podkreślenie w polu.
- Maskowanie nic nie zapisuje, gdy tekst zmienił się od analizy.
- Okienko wtyczki ma 300 px szerokości.

### Poprawione

- Tekst wklejony do edytora Claude.ai (ProseMirror) jest od razu analizowany; wcześniej dopiero
  po wpisaniu kolejnego znaku.

### Bezpieczeństwo

- Listę i usuwanie zapamiętanych danych obsługują tylko strony wtyczki; skrypt na stronie
  dostaje odmowę (`forbidden`).

## [0.0.1] - 2026-11-20

Pierwsza wersja (MVP).

### Dodane

- Wykrywanie polskich danych osobowych (PESEL, NIP, REGON, IBAN, imiona i nazwiska w odmianie,
  adresy, telefony, e-maile i inne) regułami polanon w Pyodide, w całości lokalnie.
- Działa w każdym polu tekstowym na każdej stronie; poziom „Ostrzegaj”/„Wyłączone” dla strony
  w okienku wtyczki.
- Podkreślenie wykrytych danych i znaczek z przyciskiem „Zamaskuj” (znaczniki `<OSOBA_1>`).
- Przywracanie oryginałów w odpowiedziach ChatGPT i Claude.ai, z odmianą (`<OSOBA_1:wołacz>`).
- Mapowania znacznik → oryginał tylko w pamięci sesji service workera, z kontrolą dostępu per strona.
- Testy jednostkowe i e2e, w tym test, że dane nie opuszczają przeglądarki; CI na GitHub Actions.

[Unreleased]: https://github.com/dkoryto/ainonim/compare/v0.8.0...HEAD
[0.8.0]: https://github.com/dkoryto/ainonim/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/dkoryto/ainonim/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/dkoryto/ainonim/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/dkoryto/ainonim/compare/v0.5.3...v0.6.0
[0.5.3]: https://github.com/dkoryto/ainonim/compare/v0.5.2...v0.5.3
[0.5.2]: https://github.com/dkoryto/ainonim/compare/v0.5.1...v0.5.2
[0.5.1]: https://github.com/dkoryto/ainonim/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/dkoryto/ainonim/compare/v0.4.4...v0.5.0
[0.4.4]: https://github.com/dkoryto/ainonim/compare/v0.4.3...v0.4.4
[0.4.3]: https://github.com/dkoryto/ainonim/compare/v0.4.2...v0.4.3
[0.4.2]: https://github.com/dkoryto/ainonim/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/dkoryto/ainonim/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/dkoryto/ainonim/compare/v0.3.4...v0.4.0
[0.3.4]: https://github.com/dkoryto/ainonim/compare/v0.3.3...v0.3.4
[0.3.3]: https://github.com/dkoryto/ainonim/compare/v0.3.2...v0.3.3
[0.3.2]: https://github.com/dkoryto/ainonim/compare/v0.3.1...v0.3.2
[0.3.1]: https://github.com/dkoryto/ainonim/compare/v0.3.0...v0.3.1
[0.3.0]: https://github.com/dkoryto/ainonim/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/dkoryto/ainonim/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/dkoryto/ainonim/compare/v0.0.1...v0.1.0
[0.0.1]: https://github.com/dkoryto/ainonim/releases/tag/v0.0.1
