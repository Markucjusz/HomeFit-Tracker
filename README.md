# HomeFit Tracker

Prosty aplikacja webowa do tworzenia treningów domowych i przeglądania biblioteki ćwiczeń.

## Funkcje

- przeglądanie i filtrowanie bazy ćwiczeń,
- tworzenie własnego treningu z ćwiczeń z biblioteki,
- ustawianie liczby serii, powtórzeń i ciężaru,
- zapisywanie wersji roboczej treningu w przeglądarce,
- zapisywanie, wczytywanie i usuwanie własnych planów treningowych,
- responsywne menu i przełączanie sekcji.

## Technologie

- HTML5,
- CSS3,
- JavaScript,
- Local Storage,
- Fetch API.

## Uruchomienie

Repozytorium można uruchomić przez dowolny lokalny serwer HTTP, na przykład:

```bash
python -m http.server 8000
```

Następnie otwórz w przeglądarce:

```text
http://localhost:8000
```

Nie otwieraj aplikacji bezpośrednio przez `file://`, ponieważ przeglądarka może blokować wczytywanie `data/exercises.json` przez Fetch API.

## Struktura projektu

```text
.
├── index.html
├── css/
│   └── style.css
├── js/
│   └── app.js
└── data/
    └── exercises.json
```

## Przechowywanie danych

Aplikacja zapisuje dane lokalnie w przeglądarce przy użyciu `localStorage`:

- `homefit-workout-draft` — aktualna wersja robocza treningu,
- `homefit-saved-workouts` — zapisane planu treningowe.

Dane nie są synchronizowane między urządzeniami ani wysyłane na serwer.

## Autor

Markucjusz
