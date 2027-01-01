HomeFit Tracker — wersja 0.3.2

Instalowalna aplikacja PWA do tworzenia treningów domowych, przeglądania biblioteki ćwiczeń, prowadzenia historii i zabezpieczania danych przez eksport/import kopii JSON.

Funkcje

• przeglądanie i filtrowanie bazy ćwiczeń (wyszukiwarka, grupa mięśniowa, sprzęt),
• tworzenie własnego treningu z ćwiczeń z biblioteki,
• ustawianie liczby serii, powtórzeń i ciężaru,
• automatyczne zapisywanie wersji roboczej treningu w przeglądarce,
• zapisywanie, wczytywanie i usuwanie własnych planów treningowych,
• nawigacja po sekcjach z obsługą przycisku „wstecz” (#workouts, #exercises itd.),
• responsywny układ i obsługa klawiatury,
• aktywny tryb treningu z odhaczaniem serii i timerem przerw,
• historia ukończonych sesji z czasem trwania i szczegółami ćwiczeń,
• statystyki aktywności, wykonanych serii i objętości treningowej,
• analiza ostatnich wyników poszczególnych ćwiczeń.

Technologie

• HTML5,
• CSS3,
• JavaScript (bez bibliotek),
• Local Storage,
• Fetch API,
• Service Worker (PWA).

Uruchomienie

Repozytorium można uruchomić przez dowolny lokalny serwer HTTP, na przykład:

python -m http.server 8000

Następnie otwórz w przeglądarce:

http://localhost:8000

Nie otwieraj aplikacji bezpośrednio przez file://, ponieważ przeglądarka może blokować wczytywanie data/exercises.json przez Fetch API.

Struktura projektu

.
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   ├── storage.js
│   └── pwa.js
├── data/
│   └── exercises.json
└── icons/
    ├── homefit-192.png
    └── homefit-512.png

Format ćwiczenia (data/exercises.json)

{
  "id": "chest-push-up",
  "name": "Pompki klasyczne",
  "muscleGroup": "Klatka piersiowa",
  "secondaryMuscles": ["Triceps", "Barki"],
  "equipment": ["Masa ciała"],
  "difficulty": "Początkujący",
  "type": "Siłowe",
  "description": "Krótki opis ćwiczenia.",
  "instructions": ["Krok 1.", "Krok 2."]
}
• id musi być unikalne i stałe, bo zapisane plany odwołują się do niego.
• equipment jest tablicą (ćwiczenie może wymagać jednego z kilku rodzajów sprzętu).

Przechowywanie danych

Aplikacja zapisuje dane lokalnie w przeglądarce przy użyciu localStorage:

• homefit-workout-draft — aktualna wersja robocza treningu,
• homefit-saved-workouts — zapisane plany treningowe,
• homefit-workout-history — historia ukończonych treningów.

Dane nie są synchronizowane między urządzeniami ani wysyłane na serwer.

## Wersja 0.3 — PWA 1.0

HomeFit Tracker można instalować z obsługiwanej przeglądarki jako aplikację PWA.
- manifest aplikacji z ikonami PNG 192×192 i 512×512 oraz dodatkowymi wariantami SVG,
- Service Worker z cache zasobów aplikacji i ikon,
- podstawowy tryb offline po pierwszym poprawnym załadowaniu aplikacji online,
- informacja o stanie połączenia i przycisk instalacji, jeśli przeglądarka udostępnia taką możliwość.

Po pierwszym uruchomieniu online poczekaj na aktywację Service Workera, zanim przetestujesz tryb offline. Instalacja PWA i obsługa offline zależą od przeglądarki i wymagają bezpiecznego kontekstu (HTTPS; lokalnie localhost).

Dane treningowe nadal są przechowywane lokalnie w przeglądarce (Local Storage). PWA nie synchronizuje ich między urządzeniami. Dane użytkownika nie są wysyłane na serwer.

## Bezpieczeństwo danych przy aktualizacjach

- Przed migracją formatu planów lub historii aplikacja tworzy pierwszą kopię surowych danych w Local Storage (klucze z końcówką -backup-v1).
- Jeśli rekord ma nierozpoznany format albo kolekcji nie można odczytać, aplikacja nie zapisuje pustej tablicy w miejsce oryginalnych danych.
- Zapis danej kolekcji jest blokowany do czasu poprawnego odczytu i zabezpieczenia danych, aby nowa wersja nie nadpisała ich niekompletną zawartością.
- Dane pozostają lokalne dla konkretnej przeglądarki i jej profilu; nie są automatycznie synchronizowane między urządzeniami.

## Testy bezpieczeństwa danych

Testy regresyjne modułu Local Storage uruchomisz poleceniem:

```bash
npm test
```

GitHub Actions uruchamia je przy zmianach w pull requeście oraz pushu do głównej i roboczej gałęzi.

## Portfolio autora

Więcej aplikacji i projektów: [Project Lab — portfolio projektów](https://markucjusz.github.io/Project-Hub/).

Autor: Markucjusz


## Wersja 0.3.1 — kopia zapasowa JSON

- Eksport planów, historii treningów i wersji roboczej do pliku JSON.
- Import kopii JSON po sprawdzeniu formatu i rekordów.
- Przed importem aplikacja prosi o potwierdzenie zastąpienia bieżących danych.
- Przed nadpisaniem tworzone są lokalne kopie dotychczasowych danych.
- Interfejs pokazuje datę ostatniego eksportu kopii na danym urządzeniu/przeglądarce.
- Kopie są plikami użytkownika; aplikacja nie wysyła ich do chmury ani na serwer.


## Wersja 0.3.2 — stabilizacja i bezpieczeństwo danych

- Zapis ukończonego treningu jest potwierdzany dopiero po udanym zapisie historii; przy błędzie widok treningu pozostaje otwarty.
- Uszkodzona lub nierozpoznana wersja robocza jest zabezpieczana surową kopią, a jej zapis zostaje zablokowany, aby nie nadpisać oryginału.
- Walidacja historii odrzuca rekordy z niefinitywnymi wartościami liczbowymi i ogranicza wartości do rozsądnych zakresów.
- Rozszerzono automatyczne testy modułu bezpiecznego przechowywania danych.
- Testy PWA i pełnego interfejsu wymagają dodatkowej weryfikacji w przeglądarce; nie są zastępowane testami jednostkowymi.
