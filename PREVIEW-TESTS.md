# HomeFit Tracker 0.3.2 — testy podglądu

Ten pakiet jest przeznaczony wyłącznie do testów gałęzi roboczej. Nie publikuje zmian na GitHub Pages i nie zmienia produkcyjnej aplikacji.

## Uruchomienie lokalne

1. Pobierz artefakt `homefit-0.3.2-preview.zip` z przebiegu GitHub Actions o nazwie **HomeFit 0.3.2 preview artifact**.
2. Rozpakuj ZIP do osobnego folderu.
3. Uruchom w tym folderze lokalny serwer HTTP, np.:
   ```bash
   python -m http.server 8000
   ```
4. Otwórz `http://localhost:8000`.

Nie uruchamiaj przez `file://`; aplikacja korzysta z Fetch API i Service Workera.

## Ważne przed testem

- Testuj w osobnym profilu przeglądarki lub nowym profilu tymczasowym.
- Nie importuj kopii zawierającej prywatne lub ważne dane do testowej aplikacji.
- Nie czyść danych obecnej aplikacji produkcyjnej.
- Dane testowej aplikacji na localhost są oddzielone od danych na domenie GitHub Pages.

## Lista testów ręcznych

### A. Podstawowe działanie
- [ ] Panel główny ładuje się bez błędów.
- [ ] Lista ćwiczeń ładuje się i wyszukiwarka/filtry działają.
- [ ] Można utworzyć i zapisać plan.
- [ ] Plan pozostaje po odświeżeniu strony.
- [ ] Można rozpocząć i zakończyć trening.
- [ ] Zakończony trening pojawia się w historii po odświeżeniu.

### B. Eksport i import
- [ ] Wyeksportuj kopię JSON.
- [ ] Sprawdź, czy plik zawiera plans, history i draft.
- [ ] Zaimportuj tę samą kopię i potwierdź zastąpienie danych.
- [ ] Sprawdź plan, historię i wersję roboczą po imporcie.
- [ ] Spróbuj zaimportować niepoprawny JSON — aplikacja powinna go odrzucić bez zmiany bieżących danych.
- [ ] Spróbuj zaimportować poprawny JSON o nieprawidłowym kształcie planu/ćwiczenia — import powinien zostać odrzucony.

### C. PWA i offline
- [ ] Otwórz aplikację online i poczekaj na aktywację Service Workera.
- [ ] W DevTools → Application → Service Workers sprawdź, czy Service Worker jest aktywny.
- [ ] W DevTools → Network przełącz na Offline i odśwież stronę.
- [ ] Sprawdź, czy panel i lokalne zasoby aplikacji nadal się ładują.
- [ ] Wróć do Online i odśwież stronę ponownie.

### D. Błąd zapisu
Symulacja wymaga DevTools i powinna być wykonywana wyłącznie w tymczasowym profilu:
- [ ] W DevTools → Application → Local Storage sprawdź klucze `homefit-workout-draft`, `homefit-saved-workouts` i `homefit-workout-history`.
- [ ] Nie wymuszaj awarii na danych produkcyjnych.
- [ ] Jeżeli nie masz pewnej metody bezpiecznej symulacji błędu quota, pomiń ten test i zgłoś to — nie eksperymentuj na ważnych danych.

## Zgłaszanie wyniku

Zapisz przeglądarkę/urządzenie, numer testu, oczekiwany wynik i to, co faktycznie się wydarzyło. Nie wysyłaj plików kopii JSON, jeśli zawierają Twoje dane treningowe.
