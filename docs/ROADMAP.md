# Plan rozwoju (Roadmap) AInonim

Kamienie milowe od obecnej wersji `v0.7.0` do `v1.0.0`, ułożone według wartości dla użytkowników i
firm (RODO, EU AI Act, kancelarie, biura rachunkowe, HR, działy IT) oraz nakładu prac.

Każdy etap zakłada zachowanie zasad z [CONTRIBUTING.md](../CONTRIBUTING.md) (pokrycie testami,
granice modułów w `lib/`, brak telemetrii i połączeń sieciowych, dwujęzyczność PL/EN w `lib/i18n/`)
oraz aktualizację [modelu zagrożeń](THREAT_MODEL.md) i [polityki prywatności](privacy-policy.md),
jeśli zmienia się zakres danych lub uprawnień.

## Kamień milowy 0 (`v0.7.1`) – Stabilizacja adapterów i pierwsza publikacja

**Cel:** wejście na rynek bez niezweryfikowanych adapterów i uruchomienie kanału dystrybucji.

- Weryfikacja na żywo adapterów czatów (`lib/sites/deepseek.ts`, `perplexity.ts`, `copilot.ts`,
  wysłane wiadomości w `claude.ts`, `kimi.ts`, `qwen.ts`, `mistral.ts`) i dodanie selektora
  przycisku wysyłania w DeepSeek.
- Pierwsza publikacja w **Chrome Web Store** (`.github/workflows/release.yml`).
- **Kryterium ukończenia:** wszystkie 10 adapterów zweryfikowane lub wyraźnie oznaczone w opisie;
  wtyczka opublikowana w CWS; zielone CI (unit, e2e, privacy, measure).

## Kamień milowy 1 (`v0.8.0`) – Domknięcie codziennych luk UX i bezpieczeństwa

**Cel:** usunięcie największych bólów w codziennej pracy z czatami AI (bez nowych uprawnień
manifestu).

- **Maskowanie przy wklejaniu (`paste`)**: opcjonalne przechwycenie `paste` w fazie capture w
  `lib/content/` (zanim strona zobaczy surowy tekst w szkicu lub autosave) oraz skrót klawiszowy do
  natychmiastowego zamaskowania aktywnego pola.
- **Ostrzeżenie przy załącznikach**: dyskretny komunikat przy `input[type="file"]`, `drop` i
  `paste` z plikami lub obrazami w czatach (przypomnienie, że załącznik nie jest skanowany).
- **Kopiowanie z oryginałami**: akcja przy przywróconej odpowiedzi (m.in. w ChatGPT, gdzie natywny
  przycisk kopiuje znaczniki z `data-markdown-copy-text`).
- **Kryterium ukończenia:** testy jednostkowe (≥95% / 90% pokrycia) i E2E dla `paste`, załączników
  i kopiowania; aktualizacja [THREAT_MODEL.md](THREAT_MODEL.md) i zrzutów w `assets/store/`.

## Kamień milowy 2 (`v0.9.0`) – Rozszerzenie grup docelowych (IT, kancelarie, HR, księgowość)

**Cel:** wyjście poza samo polskie RODO i skrócenie czasu konfiguracji dla nowych użytkowników.

- **Kategoria „Sekrety i klucze API”**: lokalne wykrywanie tokenów (AWS, GitHub, OpenAI, Stripe,
  JWT, klucze PEM, connection stringi, `.env`) w `lib/background/refine.ts` lub bezpośrednio w
  `polanon`.
- **Presety branżowe (1 klik)** w zakładce `Kategorie` (`lib/pages/options/categories.ts`):
  _Domyślny_, _Kancelaria / Prawo_, _Księgowość / Finanse_, _HR / Rekrutacja_, _IT / Dev_.
- **Ekran powitalny (onboarding)** po pierwszej instalacji: krótka interaktywna piaskownica z
  przykładowym tekstem, pokazująca wykrywanie i odmianę znacznika w 10 sekund.
- **Kryterium ukończenia:** brak regresji wydajności (`npm run measure`), testy reguł sekretów pod
  kątem fałszywych alarmów, onboarding pokryty w E2E.

## Kamień milowy 3 (`v0.10.0`) – Gotowość B2B / Enterprise i zasięg korporacyjny

**Cel:** umożliwienie wdrożeń firmowych i w administracji (IOD, działy IT, korporacje, SSC/BPO).

- **Chrome Enterprise Policy (`storage.managed`)**: schemat JSON (`managed_schema`) i warstwa
  nadpisywania/blokowania ustawień w `lib/settings/` (tryb „Przy wysyłce”, firmowa lista własnych
  słów, zakres stron, wymuszony dziennik) z oznaczeniem w UI „Zarządzane przez organizację”.
- **Publikacja w Microsoft Edge Add-ons**: ta sama paczka MV3 oraz dokumentacja wdrożenia GPO/MDM
  dla administratorów IT.
- **Kryterium ukończenia:** przetestowany schemat `storage.managed` (fallback bez polityk), paczka
  zaakceptowana w Edge Add-ons, dokumentacja wdrożenia firmowego.

## Kamień milowy 4 (`v1.0.0`) – Praca na plikach i tryb najwyższej prywatności

**Cel:** dwa największe wyróżniki produktowe dla użytkowników o wysokich wymaganiach zgodności.

- **Lokalna anonimizacja plików przed uploadem**: dedykowana zakładka/strona rozszerzenia do
  anonimizacji `.txt`, `.csv`, `.md`, `.json` (w kolejnym kroku `.docx` / `.pdf`) przez istniejący
  silnik `polanon` w Pyodide, ze wspólnym mapowaniem sesji i pobraniem oczyszczonego pliku.
- **Opcjonalny `side_panel` dla przywróconych odpowiedzi**: wyświetlanie oryginałów wyłącznie w
  panelu bocznym rozszerzenia (nigdy nie wracają do DOM-u strony czatu).
- **Kryterium ukończenia:** aktualizacja [THREAT_MODEL.md](THREAT_MODEL.md) i
  [privacy-policy.md](privacy-policy.md) pod kątem uprawnienia `sidePanel` i przetwarzania plików;
  zachowana zasada zero-egress (potwierdzona w `tests/e2e/privacy.spec.ts`).
