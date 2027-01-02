/* =========================================
   HOMEFIT TRACKER
   ========================================= */

// ---------- CONSTANTS ----------

const DRAFT_KEY = "homefit-workout-draft";
const SAVED_WORKOUTS_KEY = "homefit-saved-workouts";
const WORKOUT_HISTORY_KEY = "homefit-workout-history";
const EXERCISES_URL = "data/exercises.json";
const DEFAULT_SECTION = "dashboard";

const SECTION_TITLES = {
    dashboard: "Dashboard",
    workouts: "Treningi",
    exercises: "Ćwiczenia",
    progress: "Postępy"
};

// Jedno źródło prawdy dla parametrów serii (walidacja + atrybuty inputów)
const PARAMS = {
    sets: { label: "Serie", min: 1, max: 50, integer: true, fallback: 3 },
    reps: { label: "Powtórzenia", min: 1, max: 500, integer: true, fallback: 10 },
    weight: { label: "Ciężar (kg)", min: 0, max: 1000, integer: false, fallback: 0, step: 0.5 }
};

// ---------- STATE ----------

let exercises = [];
let workoutItems = [];
let savedWorkouts = [];
let workoutHistory = [];

// Blokada zapisu chroni surowe dane, jeśli nie uda się odczytać wszystkich rekordów.
let savedWorkoutsStorageWritable = true;
let workoutHistoryStorageWritable = true;

// ---------- DOM ----------

const navButtons = document.querySelectorAll(".nav-item");
const sections = document.querySelectorAll(".content-section");
const pageTitle = document.getElementById("page-title");

const statExercises = document.getElementById("stat-exercises");
const statWorkouts = document.getElementById("stat-workouts");
const statWeek = document.getElementById("stat-week");

const exerciseList = document.getElementById("exercise-list");
const exerciseCount = document.getElementById("exercise-count");
const searchInput = document.getElementById("exercise-search");
const muscleFilter = document.getElementById("muscle-filter");
const equipmentFilter = document.getElementById("equipment-filter");
const resetFilters = document.getElementById("reset-filters");

const workoutName = document.getElementById("workout-name");
const workoutExerciseSelect = document.getElementById("workout-exercise-select");
const addExerciseButton = document.getElementById("add-exercise-btn");
const workoutItemsContainer = document.getElementById("workout-items");
const workoutItemCount = document.getElementById("workout-item-count");
const workoutSummaryCount = document.getElementById("workout-summary-count");

const savedWorkoutNameInput = document.getElementById("saved-workout-name");
const saveWorkoutButton = document.getElementById("save-workout-btn");
const savedWorkoutsList = document.getElementById("saved-workouts-list");

// ---------- HELPERS ----------

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function asText(value) {
    return typeof value === "string" ? value : "";
}

// 1 ćwiczenie, 2–4 ćwiczenia, 5+ ćwiczeń (z wyjątkiem 12–14)
function exerciseWord(count) {
    if (count === 1) return "ćwiczenie";
    const lastTwo = count % 100;
    const last = count % 10;
    return last >= 2 && last <= 4 && !(lastTwo >= 12 && lastTwo <= 14)
        ? "ćwiczenia"
        : "ćwiczeń";
}

function makePlanId() {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
        return globalThis.crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

function clampParam(field, value) {
    const { min, max, integer, fallback } = PARAMS[field];
    let number = Number(value);
    if (!Number.isFinite(number)) number = fallback;
    if (integer) number = Math.floor(number);
    return Math.min(max, Math.max(min, number));
}

// ---------- TOAST (zamiast alert) ----------

let toastElement = null;
let toastTimer = null;

function createToast() {
    toastElement = document.createElement("div");
    toastElement.className = "toast";
    toastElement.setAttribute("role", "status");
    toastElement.setAttribute("aria-live", "polite");
    document.body.appendChild(toastElement);
}

function showToast(message, type = "info") {
    if (!toastElement) createToast();

    toastElement.textContent = message;
    toastElement.dataset.type = type;
    toastElement.classList.add("visible");

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastElement.classList.remove("visible"), 3200);
}

// ---------- NAVIGATION (routing po hashu) ----------

function sectionFromHash() {
    const name = location.hash.slice(1);
    return Object.prototype.hasOwnProperty.call(SECTION_TITLES, name) ? name : DEFAULT_SECTION;
}

function showSection(name) {
    const targetSection = document.getElementById(name);
    if (!targetSection || !targetSection.classList.contains("content-section")) return;

    navButtons.forEach((button) => {
        const isActive = button.dataset.section === name;
        button.classList.toggle("active", isActive);
        if (isActive) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
    });

    sections.forEach((section) => section.classList.toggle("active", section === targetSection));

    const title = SECTION_TITLES[name] || name;
    if (pageTitle) pageTitle.textContent = title;
    document.title = name === DEFAULT_SECTION ? "HomeFit Tracker" : `${title} · HomeFit Tracker`;

    window.scrollTo({ top: 0, behavior: "instant" });
}

navButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const target = button.dataset.section;
        if (location.hash === `#${target}`) showSection(target);
        else location.hash = target; // wywoła hashchange
    });
});

window.addEventListener("hashchange", () => showSection(sectionFromHash()));

// ---------- NORMALIZATION ----------

// Akceptuje string lub tablicę stringów i zawsze zwraca tablicę
function normalizeList(value) {
    return (Array.isArray(value) ? value : [value])
        .filter((item) => typeof item === "string" && item.trim() !== "")
        .map((item) => item.trim());
}

function normalizeExercise(exercise) {
    if (!exercise || typeof exercise !== "object") return null;

    return {
        ...exercise,
        id: exercise.id == null ? "" : String(exercise.id),
        name: asText(exercise.name),
        muscleGroup: asText(exercise.muscleGroup),
        equipment: normalizeList(exercise.equipment),
        difficulty: asText(exercise.difficulty),
        type: asText(exercise.type),
        description: asText(exercise.description),
        secondaryMuscles: Array.isArray(exercise.secondaryMuscles)
            ? exercise.secondaryMuscles.filter((item) => typeof item === "string")
            : [],
        instructions: Array.isArray(exercise.instructions)
            ? exercise.instructions.filter((item) => typeof item === "string")
            : []
    };
}

function normalizeWorkoutItem(item) {
    if (!item || typeof item !== "object") return null;

    return {
        id: item.id == null ? "" : String(item.id),
        name: asText(item.name),
        sets: clampParam("sets", item.sets),
        reps: clampParam("reps", item.reps),
        weight: clampParam("weight", item.weight)
    };
}

function normalizePlan(plan) {
    if (!plan || typeof plan !== "object" || !Array.isArray(plan.items)) return null;

    const hasId = plan.id != null && String(plan.id).trim() !== "";

    const items = plan.items.map(normalizeWorkoutItem).filter(Boolean);
    if (items.length !== plan.items.length) return null;

    return {
        id: hasId ? String(plan.id) : makePlanId(),
        name: asText(plan.name).trim() || "Plan bez nazwy",
        items
    };
}

// ---------- DASHBOARD ----------

function updateDashboard() {
    if (statExercises) {
        statExercises.textContent = exercises.length > 0 ? String(exercises.length) : "--";
    }
}

// ---------- EXERCISE LIBRARY ----------

function renderExercises() {
    if (!exerciseList) return;

    const searchTerm = searchInput ? searchInput.value.trim().toLocaleLowerCase("pl") : "";
    const selectedMuscle = muscleFilter ? muscleFilter.value : "";
    const selectedEquipment = equipmentFilter ? equipmentFilter.value : "";

    const filteredExercises = exercises.filter((exercise) => {
        const searchableText = [
            exercise.name,
            exercise.muscleGroup,
            exercise.equipment.join(" "),
            exercise.type,
            exercise.description,
            exercise.secondaryMuscles.join(" ")
        ].join(" ").toLocaleLowerCase("pl");

        return searchableText.includes(searchTerm) &&
            (!selectedMuscle || exercise.muscleGroup === selectedMuscle) &&
            (!selectedEquipment || exercise.equipment.includes(selectedEquipment));
    });

    if (exerciseCount) exerciseCount.textContent = String(filteredExercises.length);

    if (filteredExercises.length === 0) {
        exerciseList.innerHTML = `
            <div class="placeholder-card">
                <h2>Nie znaleziono ćwiczeń</h2>
                <p>Zmień wyszukiwanie lub filtry.</p>
            </div>
        `;
        return;
    }

    exerciseList.innerHTML = filteredExercises.map((exercise) => {
        const instructions = exercise.instructions
            .map((instruction) => `<li>${escapeHTML(instruction)}</li>`)
            .join("");
        const secondaryMuscles = exercise.secondaryMuscles
            .map(escapeHTML)
            .join(", ");

        return `
            <article class="exercise-card">
                <div class="exercise-card-top">
                    <span class="exercise-category">${escapeHTML(exercise.type || "Ćwiczenie")}</span>
                    <span class="exercise-difficulty">${escapeHTML(exercise.difficulty || "Nie określono")}</span>
                </div>
                <h3>${escapeHTML(exercise.name || "Ćwiczenie bez nazwy")}</h3>
                <p class="exercise-description">${escapeHTML(exercise.description)}</p>
                <div class="exercise-meta">
                    <div><span class="meta-label">Grupa mięśniowa</span><span>${escapeHTML(exercise.muscleGroup || "Nie określono")}</span></div>
                    <div><span class="meta-label">Sprzęt</span><span>${escapeHTML(exercise.equipment.join(", ") || "Nie określono")}</span></div>
                </div>
                <div class="exercise-secondary">
                    <span class="meta-label">Dodatkowo angażuje</span>
                    <span>${secondaryMuscles || "Brak"}</span>
                </div>
                <details class="exercise-details">
                    <summary>Instrukcja wykonania</summary>
                    <ol>${instructions || "<li>Brak instrukcji.</li>"}</ol>
                </details>
            </article>
        `;
    }).join("");
}

function fillSelect(select, placeholder, values) {
    if (!select) return;

    const previous = select.value;
    select.innerHTML = `<option value="">${placeholder}</option>` + values
        .map((value) => `<option value="${escapeHTML(value)}">${escapeHTML(value)}</option>`)
        .join("");

    if (values.includes(previous)) select.value = previous;
}

function populateFilters() {
    const unique = (key) => [...new Set(exercises.flatMap((exercise) => exercise[key]).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, "pl"));

    fillSelect(muscleFilter, "Wszystkie grupy", unique("muscleGroup"));
    fillSelect(equipmentFilter, "Dowolny sprzęt", unique("equipment"));
}

if (searchInput) searchInput.addEventListener("input", renderExercises);
if (muscleFilter) muscleFilter.addEventListener("change", renderExercises);
if (equipmentFilter) equipmentFilter.addEventListener("change", renderExercises);

if (resetFilters) {
    resetFilters.addEventListener("click", () => {
        if (searchInput) searchInput.value = "";
        if (muscleFilter) muscleFilter.value = "";
        if (equipmentFilter) equipmentFilter.value = "";
        renderExercises();
    });
}

// Ponowna próba po błędzie ładowania
if (exerciseList) {
    exerciseList.addEventListener("click", (event) => {
        if (event.target.closest("#retry-load-btn")) loadExercises();
    });
}

// ---------- WORKOUT DRAFT ----------

let workoutDraftStorageWritable = true;

function saveWorkoutDraft() {
    if (!workoutDraftStorageWritable) {
        showToast("Zapis wersji roboczej zablokowany, aby nie nadpisać nierozpoznanych danych.", "error");
        return false;
    }
    try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({
            name: workoutName ? workoutName.value : "",
            items: workoutItems
        }));
        return true;
    } catch (error) {
        console.error("Nie udało się zapisać wersji roboczej:", error);
        showToast("Nie udało się zapisać wersji roboczej. Sprawdź wolne miejsce w pamięci przeglądarki.", "error");
        return false;
    }
}

function loadWorkoutDraft() {
    const result = homeFitStorage.loadJsonSafely({
        storage: localStorage,
        key: DRAFT_KEY,
        validate: homeFitStorage.isValidWorkoutDraft
    });
    if (result.error) {
        workoutDraftStorageWritable = false;
        console.error("Nie udało się bezpiecznie wczytać wersji roboczej:", result.error);
        showToast(
            result.backupCreated
                ? "Wersja robocza ma nieprawidłowy format. Oryginał zabezpieczono; zapis jest zablokowany."
                : "Nie udało się odczytać lub zabezpieczyć wersji roboczej. Zapis jest zablokowany.",
            "error"
        );
        return;
    }
    if (!result.value) return;
    if (workoutName) workoutName.value = asText(result.value.name);
    workoutItems = result.value.items.map(normalizeWorkoutItem);
}

// ---------- WORKOUT BUILDER ----------

function populateWorkoutSelect() {
    if (!workoutExerciseSelect) return;

    workoutExerciseSelect.innerHTML = `<option value="">Wybierz ćwiczenie...</option>` +
        exercises.map((exercise) =>
            `<option value="${escapeHTML(exercise.id)}">${escapeHTML(exercise.name)}</option>`
        ).join("");
}

function addExerciseToWorkout() {
    if (!workoutExerciseSelect) return;

    const selectedId = workoutExerciseSelect.value;
    if (!selectedId) {
        showToast("Wybierz ćwiczenie z listy.", "error");
        return;
    }

    const exercise = exercises.find((item) => item.id === selectedId);
    if (!exercise) return;

    if (workoutItems.some((item) => item.id === exercise.id)) {
        showToast("To ćwiczenie znajduje się już w treningu.", "error");
        return;
    }

    workoutItems.push({
        id: exercise.id,
        name: exercise.name,
        sets: PARAMS.sets.fallback,
        reps: PARAMS.reps.fallback,
        weight: PARAMS.weight.fallback
    });

    workoutExerciseSelect.value = "";
    renderWorkout();
    saveWorkoutDraft();
    showToast(`Dodano: ${exercise.name}`, "success");
}

function renderParameterField(index, key, value) {
    const { label, min, max, step } = PARAMS[key];
    const inputId = `param-${index}-${key}`;
    const stepAttribute = step ? ` step="${step}" inputmode="decimal"` : "";

    return `
        <div class="workout-parameter">
            <label for="${inputId}">${label}</label>
            <input id="${inputId}" type="number" min="${min}" max="${max}"${stepAttribute}
                value="${value}" data-index="${index}" data-field="${key}">
        </div>
    `;
}

function renderWorkout() {
    if (!workoutItemsContainer) return;

    const count = workoutItems.length;
    if (workoutItemCount) workoutItemCount.textContent = `${count} ${exerciseWord(count)}`;
    if (workoutSummaryCount) workoutSummaryCount.textContent = String(count);

    if (count === 0) {
        workoutItemsContainer.innerHTML = `
            <div class="workout-empty-state">
                <p>Twój trening jest pusty.</p>
                <p>Dodaj pierwsze ćwiczenie powyżej.</p>
            </div>
        `;
        return;
    }

    workoutItemsContainer.innerHTML = workoutItems.map((item, index) => `
        <article class="workout-item" data-index="${index}">
            <div class="workout-item-header">
                <div>
                    <span class="workout-item-number">Ćwiczenie ${index + 1}</span>
                    <h3>${escapeHTML(item.name || "Ćwiczenie")}</h3>
                </div>
                <button class="remove-workout-exercise" data-index="${index}" type="button"
                    aria-label="Usuń ćwiczenie: ${escapeHTML(item.name || index + 1)}">Usuń</button>
            </div>
            <div class="workout-parameters">
                ${renderParameterField(index, "sets", item.sets)}
                ${renderParameterField(index, "reps", item.reps)}
                ${renderParameterField(index, "weight", item.weight)}
            </div>
        </article>
    `).join("");
}

if (addExerciseButton) addExerciseButton.addEventListener("click", addExerciseToWorkout);

if (workoutItemsContainer) {
    workoutItemsContainer.addEventListener("click", (event) => {
        const button = event.target.closest(".remove-workout-exercise");
        if (!button) return;

        const index = Number(button.dataset.index);
        if (!Number.isInteger(index) || index < 0 || index >= workoutItems.length) return;

        workoutItems.splice(index, 1);
        renderWorkout();
        saveWorkoutDraft();
    });

    workoutItemsContainer.addEventListener("change", (event) => {
        const input = event.target;
        if (!input.matches || !input.matches("input[data-field]")) return;

        const index = Number(input.dataset.index);
        const field = input.dataset.field;
        if (!Number.isInteger(index) || !workoutItems[index] || !PARAMS[field]) return;

        const value = clampParam(field, input.value);
        workoutItems[index][field] = value;
        input.value = String(value);
        saveWorkoutDraft();
    });
}

if (workoutName) workoutName.addEventListener("input", saveWorkoutDraft);

// ---------- SAVED WORKOUTS ----------

// Wspólny moduł przechowywania jest również testowany automatycznie w CI.
const homeFitStorage = window.HomeFitStorage;

function readStoredArray(key, label) {
    return homeFitStorage.loadCollectionSafely({
        storage: localStorage,
        key,
        label,
        normalize: value => value
    });
}

function backupRawStorage(key, raw) {
    return homeFitStorage.backupRawStorage(localStorage, key, raw);
}

function loadSavedWorkouts() {
    const result = readStoredArray(SAVED_WORKOUTS_KEY, "zapisane plany");
    const normalized = result.records.map(normalizePlan).filter(Boolean);
    const hasUnrecognizedRecords = normalized.length !== result.records.length;
    const needsMigration = !hasUnrecognizedRecords && JSON.stringify(normalized) !== JSON.stringify(result.records);
    const backupOk = needsMigration ? backupRawStorage(SAVED_WORKOUTS_KEY, result.raw) : true;
    savedWorkoutsStorageWritable = result.writable && !hasUnrecognizedRecords && backupOk;

    if (hasUnrecognizedRecords) {
        backupRawStorage(SAVED_WORKOUTS_KEY, result.raw);
        savedWorkoutsStorageWritable = false;
        console.warn("Część zapisanych planów ma nieobsługiwany format. Oryginalne dane zachowano w kopii.", { backupOk });
        showToast("Niektóre plany wymagają sprawdzenia. Oryginalne dane zostały zabezpieczone; zapis zmian jest tymczasowo zablokowany.", "error");
    } else if (!result.writable || !backupOk) {
        showToast("Nie udało się bezpiecznie przygotować zapisanych planów. Zapis jest zablokowany.", "error");
    }

    savedWorkouts = normalized;
}

function persistSavedWorkouts(plans) {
    if (!savedWorkoutsStorageWritable) {
        showToast("Zapis planów zablokowany, aby nie nadpisać nierozpoznanych danych.", "error");
        return false;
    }

    try {
        const saved = homeFitStorage.saveCollectionSafely({
            storage: localStorage,
            key: SAVED_WORKOUTS_KEY,
            records: plans,
            writable: savedWorkoutsStorageWritable
        });
        if (!saved) throw new Error("Nie udało się bezpiecznie zapisać planów.");
        savedWorkouts = plans;
        return true;
    } catch (error) {
        console.error("Nie udało się zapisać planów:", error);
        showToast("Nie udało się zapisać planów w pamięci przeglądarki.", "error");
        return false;
    }
}

function renderSavedWorkouts() {
    if (!savedWorkoutsList) return;

    if (savedWorkouts.length === 0) {
        savedWorkoutsList.innerHTML = `<p class="empty-message">Nie masz jeszcze zapisanych planów.</p>`;
        return;
    }

    savedWorkoutsList.innerHTML = savedWorkouts.map((plan) => `
        <article class="saved-workout-card" data-id="${escapeHTML(plan.id)}">
            <div class="saved-workout-info">
                <h4>${escapeHTML(plan.name)}</h4>
                <p>${plan.items.length} ${exerciseWord(plan.items.length)}</p>
            </div>
            <div class="saved-workout-actions">
                <button type="button" class="load-saved-workout" data-id="${escapeHTML(plan.id)}">Wczytaj</button>
                <button type="button" class="delete-saved-workout" data-id="${escapeHTML(plan.id)}">Usuń</button>
            </div>
        </article>
    `).join("");
}

function saveCurrentWorkout() {
    // Nazwa planu: pole "Nazwa planu", a jeśli puste — nazwa treningu z kreatora
    const name = (savedWorkoutNameInput ? savedWorkoutNameInput.value.trim() : "") ||
        (workoutName ? workoutName.value.trim() : "");

    if (!name) {
        showToast("Podaj nazwę planu.", "error");
        if (savedWorkoutNameInput) savedWorkoutNameInput.focus();
        return;
    }
    if (workoutItems.length === 0) {
        showToast("Dodaj przynajmniej jedno ćwiczenie do planu.", "error");
        return;
    }
    if (savedWorkouts.some((plan) => plan.name.localeCompare(name, "pl", { sensitivity: "accent" }) === 0)) {
        showToast("Plan o tej nazwie już istnieje. Wybierz inną nazwę.", "error");
        if (savedWorkoutNameInput) savedWorkoutNameInput.focus();
        return;
    }

    const plan = {
        id: makePlanId(),
        name,
        items: workoutItems.map((item) => ({ ...item }))
    };

    if (!persistSavedWorkouts([...savedWorkouts, plan])) return;

    renderSavedWorkouts();
    if (savedWorkoutNameInput) savedWorkoutNameInput.value = "";
    showToast("Plan treningowy został zapisany.", "success");
}

function loadSavedWorkout(id) {
    const plan = savedWorkouts.find((item) => item.id === String(id));
    if (!plan) return;

    if (workoutItems.length > 0 &&
        !confirm("Wczytanie planu zastąpi aktualny trening w kreatorze. Kontynuować?")) return;

    workoutItems = plan.items.map((item) => ({ ...item }));
    if (workoutName) workoutName.value = plan.name;
    renderWorkout();
    saveWorkoutDraft();
    showToast(`Wczytano plan: ${plan.name}`, "success");
}

function deleteSavedWorkout(id) {
    const plan = savedWorkouts.find((item) => item.id === String(id));
    if (!plan || !confirm(`Czy na pewno chcesz usunąć plan „${plan.name}”?`)) return;

    const nextPlans = savedWorkouts.filter((item) => item.id !== plan.id);
    if (!persistSavedWorkouts(nextPlans)) return;

    renderSavedWorkouts();
    showToast("Plan został usunięty.");
}

if (saveWorkoutButton) {
    saveWorkoutButton.type = "button";
    saveWorkoutButton.addEventListener("click", saveCurrentWorkout);
}

if (savedWorkoutNameInput) {
    savedWorkoutNameInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") saveCurrentWorkout();
    });
}

if (savedWorkoutsList) {
    savedWorkoutsList.addEventListener("click", (event) => {
        const loadButton = event.target.closest(".load-saved-workout");
        const deleteButton = event.target.closest(".delete-saved-workout");

        if (loadButton) loadSavedWorkout(loadButton.dataset.id);
        else if (deleteButton) deleteSavedWorkout(deleteButton.dataset.id);
    });
}

// ---------- INIT ----------

// Dane lokalne nie zależą od sieci, więc wczytujemy je zawsze —
// także gdy exercises.json się nie załaduje.
function initializeLocalData() {
    loadWorkoutDraft();
    renderWorkout();
    loadSavedWorkouts();
    renderSavedWorkouts();
}

async function loadExercises() {
    if (exerciseList) {
        exerciseList.innerHTML = `<div class="loading-message">Ładowanie ćwiczeń...</div>`;
    }

    try {
        const response = await fetch(EXERCISES_URL);
        if (!response.ok) throw new Error(`Nie udało się pobrać bazy ćwiczeń (${response.status}).`);

        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("Baza ćwiczeń ma nieprawidłowy format.");

        exercises = data
            .map(normalizeExercise)
            .filter((exercise) => exercise && exercise.id && exercise.name);

        populateFilters();
        renderExercises();
        populateWorkoutSelect();
    } catch (error) {
        console.error("Błąd HomeFit Tracker:", error);
        exercises = [];

        if (exerciseCount) exerciseCount.textContent = "0";
        if (exerciseList) {
            exerciseList.innerHTML = `
                <div class="placeholder-card">
                    <h2>Nie udało się załadować ćwiczeń</h2>
                    <p>Sprawdź plik data/exercises.json i spróbuj ponownie.</p>
                    <button type="button" id="retry-load-btn" class="btn-primary">Spróbuj ponownie</button>
                </div>
            `;
        }
    }

    updateDashboard();
}

createToast();
showSection(sectionFromHash());
initializeLocalData();
loadExercises();


// ---------- ACTIVE WORKOUT: INITIAL SESSION VIEW ----------
let activeWorkoutPlan = null;
let activeWorkoutChecks = {};
let activeWorkoutStartedAt = null;

function startSavedWorkout(id) {
    const plan = savedWorkouts.find((item) => item.id === String(id));
    if (!plan || !plan.items.length) {
        showToast("Ten plan nie zawiera ćwiczeń.", "error");
        return;
    }
    activeWorkoutPlan = { name: plan.name, items: plan.items.map((item) => ({ ...item })) };
    activeWorkoutChecks = {};
    activeWorkoutStartedAt = Date.now();
    renderActiveWorkoutScreen();
}

function renderActiveWorkoutScreen() {
    let screen = document.getElementById("active-workout-screen");
    if (!screen) {
        screen = document.createElement("section");
        screen.id = "active-workout-screen";
        screen.className = "active-workout-screen";
        screen.setAttribute("aria-modal", "true");
        screen.setAttribute("role", "dialog");
        screen.setAttribute("aria-labelledby", "active-workout-title");
        document.body.appendChild(screen);
    }
    if (!activeWorkoutPlan) return;
    const exerciseCards = activeWorkoutPlan.items.map((item, index) => {
        const completed = activeWorkoutChecks[String(index)] || [];
        const setRows = Array.from({ length: item.sets }, (_, setIndex) => {
            const checked = completed.includes(setIndex);
            return `<label class="active-set-row">
                <input type="checkbox" data-exercise="${index}" data-set="${setIndex}" ${checked ? "checked" : ""}>
                <span>Seria ${setIndex + 1}</span><span>${item.reps} powt.</span>
                <span>${item.weight > 0 ? escapeHTML(item.weight) + " kg" : "Bez dodatkowego ciężaru"}</span>
            </label>`;
        }).join("");
        return `<article class="active-exercise-card">
            <h3>${index + 1}. ${escapeHTML(item.name)}</h3>
            <p class="active-exercise-meta">${item.sets} serii · ${item.reps} powtórzeń · ${item.weight > 0 ? escapeHTML(item.weight) + " kg" : "bez dodatkowego ciężaru"}</p>
            <div class="active-sets-list">${setRows}</div>
        </article>`;
    }).join("");
    const allSets = activeWorkoutPlan.items.reduce((sum, item) => sum + item.sets, 0);
    const completedSets = Object.values(activeWorkoutChecks).reduce((sum, list) => sum + list.length, 0);
    screen.innerHTML = `<div class="active-workout-panel">
        <header class="active-workout-header">
            <div><p class="eyebrow">TRYB TRENINGU</p><h2 id="active-workout-title">${escapeHTML(activeWorkoutPlan.name)}</h2></div>
            <button type="button" class="active-workout-exit" id="active-workout-exit">Zamknij</button>
        </header>
        <div class="active-workout-progress"><strong>${completedSets} / ${allSets} serii</strong><span>Odznaczaj serie po ich wykonaniu.</span></div>
        <div class="active-workout-exercises">${exerciseCards}</div>
        <button type="button" class="btn-primary active-workout-finish" id="active-workout-finish">Zakończ tryb treningu</button>
    </div>`;
    screen.classList.add("visible");
    screen.querySelectorAll('input[type="checkbox"][data-exercise]').forEach((input) => {
        input.addEventListener("change", () => {
            const exerciseIndex = input.dataset.exercise;
            const setIndex = Number(input.dataset.set);
            const current = activeWorkoutChecks[exerciseIndex] || [];
            activeWorkoutChecks[exerciseIndex] = input.checked
                ? [...current.filter((value) => value !== setIndex), setIndex]
                : current.filter((value) => value !== setIndex);
            renderActiveWorkoutScreen();
        });
    });
    document.getElementById("active-workout-exit").addEventListener("click", closeActiveWorkout);
    document.getElementById("active-workout-finish").addEventListener("click", finishActiveWorkout);
}

function finishActiveWorkout() {
    if (!activeWorkoutPlan) return;
    const totalSets = activeWorkoutPlan.items.reduce((sum, item) => sum + item.sets, 0);
    const completedSets = Object.values(activeWorkoutChecks).reduce((sum, list) => sum + list.length, 0);
    if (completedSets === 0 && !confirm("Nie odznaczono żadnej serii. Zapisać trening mimo to?")) return;
    const finishedAt = Date.now();
    const startedAt = Number.isFinite(activeWorkoutStartedAt) ? activeWorkoutStartedAt : finishedAt;
    const record = {
        id: makePlanId(),
        name: activeWorkoutPlan.name,
        date: new Date(finishedAt).toISOString(),
        startedAt: new Date(startedAt).toISOString(),
        durationSeconds: Math.max(0, Math.round((finishedAt - startedAt) / 1000)),
        completedSets,
        totalSets,
        items: activeWorkoutPlan.items.map((item, index) => ({
            id: item.id || "",
            name: item.name, sets: item.sets, reps: item.reps, weight: item.weight,
            completed: (activeWorkoutChecks[String(index)] || []).length
        }))
    };
    const previousHistory = workoutHistory;
    workoutHistory = [record, ...previousHistory];
    if (!persistWorkoutHistory()) {
        workoutHistory = previousHistory;
        // Nie zamykaj widoku: użytkownik może ponowić próbę lub wyeksportować dane.
        return;
    }
    renderWorkoutHistory();
    updateWorkoutHistoryStats();
    showToast("Trening zapisany w historii! 💪", "success");
    closeActiveWorkout();
}

function closeActiveWorkout() {
    // Zatrzymaj licznik przerwy także wtedy, gdy użytkownik zamknie trening przed końcem.
    stopRestTimer();
    restTimerRemaining = 0;
    restTimerPaused = false;
    updateRestTimerDisplay();

    const screen = document.getElementById("active-workout-screen");
    if (screen) screen.classList.remove("visible");
    activeWorkoutPlan = null;
    activeWorkoutChecks = {};
    activeWorkoutStartedAt = null;
}

function renderSavedWorkoutsWithStart() {
    if (!savedWorkoutsList) return;
    if (savedWorkouts.length === 0) {
        savedWorkoutsList.innerHTML = `<p class="empty-message">Nie masz jeszcze zapisanych planów.</p>`;
        return;
    }
    savedWorkoutsList.innerHTML = savedWorkouts.map((plan) => `
        <article class="saved-workout-card" data-id="${escapeHTML(plan.id)}">
            <div class="saved-workout-info">
                <h4>${escapeHTML(plan.name)}</h4>
                <p>${plan.items.length} ${exerciseWord(plan.items.length)}</p>
            </div>
            <div class="saved-workout-actions">
                <button type="button" class="start-saved-workout btn-primary" data-id="${escapeHTML(plan.id)}">Rozpocznij</button>
                <button type="button" class="load-saved-workout" data-id="${escapeHTML(plan.id)}">Wczytaj</button>
                <button type="button" class="delete-saved-workout" data-id="${escapeHTML(plan.id)}">Usuń</button>
            </div>
        </article>
    `).join("");
}

renderSavedWorkouts = renderSavedWorkoutsWithStart;
renderSavedWorkoutsWithStart();

if (savedWorkoutsList) {
    savedWorkoutsList.addEventListener("click", (event) => {
        const startButton = event.target.closest(".start-saved-workout");
        if (startButton) startSavedWorkout(startButton.dataset.id);
    });
}



// ---------- DATA BACKUP / RESTORE ----------

const BACKUP_VERSION = 1;
const LAST_BACKUP_KEY = "homefit-last-backup-export";
const backupExportButton = document.getElementById("export-backup-btn");
const backupImportButton = document.getElementById("import-backup-btn");
const backupFileInput = document.getElementById("import-backup-file");
const lastBackupInfo = document.getElementById("last-backup-info");

function updateLastBackupInfo() {
    if (!lastBackupInfo) return;
    const value = localStorage.getItem(LAST_BACKUP_KEY);
    if (!value) {
        lastBackupInfo.textContent = "Nie utworzono jeszcze kopii zapasowej.";
        return;
    }
    const date = new Date(value);
    lastBackupInfo.textContent = Number.isFinite(date.getTime())
        ? `Ostatnia kopia: ${date.toLocaleString("pl-PL")}`
        : "Data ostatniej kopii jest niedostępna.";
}

function exportHomeFitBackup() {
    try {
        const payload = {
            app: "HomeFit Tracker",
            formatVersion: BACKUP_VERSION,
            exportedAt: new Date().toISOString(),
            data: {
                draft: localStorage.getItem(DRAFT_KEY),
                plans: localStorage.getItem(SAVED_WORKOUTS_KEY),
                history: localStorage.getItem(WORKOUT_HISTORY_KEY)
            }
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const stamp = payload.exportedAt.replace(/[:.]/g, "-");
        link.href = url;
        link.download = `homefit-backup-${stamp}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        localStorage.setItem(LAST_BACKUP_KEY, payload.exportedAt);
        updateLastBackupInfo();
        showToast("Kopia zapasowa została przygotowana.", "success");
    } catch (error) {
        console.error("Eksport kopii HomeFit nie powiódł się:", error);
        showToast("Nie udało się utworzyć kopii zapasowej.", "error");
    }
}

function validateBackupPayload(payload) {
    if (!payload || typeof payload !== "object" || payload.app !== "HomeFit Tracker" ||
        payload.formatVersion !== BACKUP_VERSION || !payload.data || typeof payload.data !== "object") {
        throw new Error("Nieobsługiwany format pliku kopii.");
    }
    const data = payload.data;
    const parseCollection = (raw, label, normalizer) => {
        if (raw === null) return [];
        if (typeof raw !== "string") throw new Error(`Nieprawidłowe dane: ${label}.`);
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) throw new Error(`Nieprawidłowa kolekcja: ${label}.`);
        if (label === "plany" && parsed.some(plan => !homeFitStorage.isValidWorkoutPlan(plan))) {
            throw new Error("Kopia zawiera nieprawidłowy plan lub ćwiczenie.");
        }
        const normalized = parsed.map(normalizer);
        if (normalized.some(item => item == null)) throw new Error(`Kopia zawiera nieobsługiwane rekordy: ${label}.`);
        return normalized;
    };
    const plans = parseCollection(data.plans, "plany", normalizePlan);
    const history = parseCollection(data.history, "historia", normalizeHistoryRecord);
    let draft = null;
    if (data.draft !== null) {
        if (typeof data.draft !== "string") throw new Error("Nieprawidłowa wersja robocza.");
        draft = JSON.parse(data.draft);
        if (!homeFitStorage.isValidWorkoutDraft(draft)) {
            throw new Error("Wersja robocza zawiera nieprawidłowe dane lub ćwiczenia.");
        }
        draft = { name: asText(draft.name), items: draft.items.map(normalizeWorkoutItem) };
    }
    return {
        draft: draft === null ? null : JSON.stringify(draft),
        plans: JSON.stringify(plans),
        history: JSON.stringify(history)
    };
}

async function importHomeFitBackup(file) {
    if (!file) return;
    try {
        const payload = JSON.parse(await file.text());
        const values = validateBackupPayload(payload);
        const summary = [
            `Plany: ${JSON.parse(values.plans).length}`,
            `treningi w historii: ${JSON.parse(values.history).length}`
        ].join("\\n");
        if (!confirm(`Import zastąpi obecne plany, historię i wersję roboczą.\\n\\n${summary}\\n\\nPrzed importem zostanie utworzona kopia obecnych danych. Kontynuować?`)) return;

        const keys = [DRAFT_KEY, SAVED_WORKOUTS_KEY, WORKOUT_HISTORY_KEY];
        const previous = Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)]));
        const backupStamp = new Date().toISOString().replace(/[:.]/g, "-");
        const createdBackupKeys = [];
        try {
            keys.forEach((key, index) => {
                const oldValue = previous[key];
                if (oldValue !== null) {
                    const backupKey = `homefit-pre-import-${backupStamp}-${key}`;
                    localStorage.setItem(backupKey, oldValue);
                    if (localStorage.getItem(backupKey) !== oldValue) {
                        throw new Error("Nie udało się potwierdzić utworzenia kopii przed importem.");
                    }
                    createdBackupKeys.push(backupKey);
                }
                const nextValue = [values.draft, values.plans, values.history][index];
                if (nextValue === null) localStorage.removeItem(key);
                else localStorage.setItem(key, nextValue);
                if (localStorage.getItem(key) !== nextValue) {
                    throw new Error("Nie udało się potwierdzić zapisu wszystkich danych importu.");
                }
            });
        } catch (writeError) {
            // Usuń tymczasowe kopie, aby zwolnić miejsce potrzebne do odtworzenia danych.
            createdBackupKeys.forEach(backupKey => {
                try { localStorage.removeItem(backupKey); }
                catch (cleanupError) {
                    console.error("Nie udało się usunąć tymczasowej kopii importu:", cleanupError);
                }
            });
            keys.forEach(key => {
                try {
                    if (previous[key] === null) localStorage.removeItem(key);
                    else localStorage.setItem(key, previous[key]);
                    if (localStorage.getItem(key) !== previous[key]) {
                        throw new Error(`Nie potwierdzono odtworzenia danych: ${key}`);
                    }
                } catch (rollbackError) {
                    console.error("Nie udało się w pełni przywrócić danych po błędzie importu:", rollbackError);
                }
            });
            throw writeError;
        }
        showToast("Kopia została zaimportowana. Odśwież aplikację, aby wczytać dane.", "success");
        updateLastBackupInfo();
    } catch (error) {
        console.error("Import kopii HomeFit nie powiódł się:", error);
        showToast(error.message || "Nie udało się zaimportować kopii.", "error");
    } finally {
        if (backupFileInput) backupFileInput.value = "";
    }
}

if (backupExportButton) backupExportButton.addEventListener("click", exportHomeFitBackup);
if (backupImportButton && backupFileInput) {
    backupImportButton.addEventListener("click", () => backupFileInput.click());
    backupFileInput.addEventListener("change", () => importHomeFitBackup(backupFileInput.files?.[0]));
}
updateLastBackupInfo();

// ---------- WORKOUT HISTORY ----------
function normalizeHistoryRecord(record) {
    if (!record || typeof record !== "object" || !record.date || !record.name) return null;
    const date = new Date(record.date);
    if (!Number.isFinite(date.getTime())) return null;
    if (record.items != null && !Array.isArray(record.items)) return null;
    const rawItems = Array.isArray(record.items) ? record.items : [];
    if (rawItems.some(item => !item || typeof item !== "object")) return null;
    const boundedNumber = homeFitStorage.normalizeBoundedNumber;
    const items = rawItems.map(item => {
        const sets = boundedNumber(item.sets, 0, 50);
        const reps = boundedNumber(item.reps, 0, 500);
        const weight = boundedNumber(item.weight, 0, 1000, false);
        const completedRaw = boundedNumber(item.completed, 0, 50);
        if (sets === null || reps === null || weight === null || completedRaw === null) return null;
        const completed = Math.min(sets, completedRaw);
        return {
            id: typeof item.id === "string" ? item.id : "",
            name: typeof item.name === "string" ? item.name : "Ćwiczenie",
            sets, reps, weight, completed
        };
    });
    if (items.some(item => item === null)) return null;
    const derivedTotal = items.reduce((sum, item) => sum + item.sets, 0);
    const derivedCompleted = items.reduce((sum, item) => sum + item.completed, 0);
    const duration = Number(record.durationSeconds);
    const storedCompleted = boundedNumber(record.completedSets, 0, 100000);
    const storedTotal = boundedNumber(record.totalSets, 0, 100000);
    return {
        ...record,
        id: typeof record.id === "string" && record.id ? record.id : makePlanId(),
        name: String(record.name),
        date: date.toISOString(),
        completedSets: storedCompleted === null ? derivedCompleted : storedCompleted,
        totalSets: storedTotal === null ? derivedTotal : storedTotal,
        durationSeconds: Number.isFinite(duration) && duration >= 0 ? Math.floor(duration) : null,
        items
    };
}

function loadWorkoutHistory() {
    const result = readStoredArray(WORKOUT_HISTORY_KEY, "historia treningów");
    const normalized = result.records.map(normalizeHistoryRecord).filter(Boolean);
    const hasUnrecognizedRecords = normalized.length !== result.records.length;
    const needsMigration = !hasUnrecognizedRecords && JSON.stringify(normalized) !== JSON.stringify(result.records);
    const backupOk = needsMigration ? backupRawStorage(WORKOUT_HISTORY_KEY, result.raw) : true;
    workoutHistoryStorageWritable = result.writable && !hasUnrecognizedRecords && backupOk;

    if (hasUnrecognizedRecords) {
        backupRawStorage(WORKOUT_HISTORY_KEY, result.raw);
        workoutHistoryStorageWritable = false;
        console.warn("Część wpisów historii ma nieobsługiwany format. Oryginalne dane zachowano w kopii.", { backupOk });
        showToast("Część historii wymaga sprawdzenia. Oryginalne dane zabezpieczono; zapis historii jest tymczasowo zablokowany.", "error");
    } else if (!result.writable || !backupOk) {
        showToast("Nie udało się bezpiecznie przygotować historii. Zapis jest zablokowany.", "error");
    }

    workoutHistory = normalized;
}

function persistWorkoutHistory() {
    if (!workoutHistoryStorageWritable) {
        showToast("Zapis historii zablokowany, aby nie nadpisać nierozpoznanych danych.", "error");
        return false;
    }

    try {
        const saved = homeFitStorage.saveCollectionSafely({
            storage: localStorage,
            key: WORKOUT_HISTORY_KEY,
            records: workoutHistory,
            writable: workoutHistoryStorageWritable
        });
        if (!saved) showToast("Nie udało się zapisać historii treningów w pamięci przeglądarki.", "error");
        return saved;
    } catch (error) {
        console.error("Nie udało się zapisać historii treningów:", error);
        showToast("Nie udało się zapisać historii treningów.", "error");
        return false;
    }
}

function getWeekStart(date) {
    const start = new Date(date);
    const day = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - day);
    start.setHours(0, 0, 0, 0);
    return start;
}

function formatDuration(seconds) {
    if (!Number.isFinite(seconds)) return "Brak danych";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins < 1) return `${secs} s`;
    return secs ? `${mins} min ${secs} s` : `${mins} min`;
}

function getWorkoutVolume(record) {
    return (record.items || []).reduce((sum, item) => sum + item.completed * item.reps * item.weight, 0);
}

function getExerciseProgressRows() {
    const grouped = new Map();
    workoutHistory.slice().sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(record => {
        (record.items || []).forEach(item => {
            const key = item.name.trim().toLocaleLowerCase("pl");
            if (!key) return;
            if (!grouped.has(key)) grouped.set(key, { name: item.name, sessions: [] });
            grouped.get(key).sessions.push({
                date: record.date,
                completedReps: item.completed * item.reps,
                maxWeight: item.weight,
                volume: item.completed * item.reps * item.weight
            });
        });
    });
    return [...grouped.values()].map(group => ({
        name: group.name,
        sessions: group.sessions,
        latest: group.sessions[group.sessions.length - 1],
        previous: group.sessions.length > 1 ? group.sessions[group.sessions.length - 2] : null
    })).sort((a, b) => new Date(b.latest.date) - new Date(a.latest.date));
}

function updateWorkoutHistoryStats() {
    const now = new Date();
    const weekStart = getWeekStart(now);
    const workoutsThisWeek = workoutHistory.filter(item => {
        const date = new Date(item.date);
        return date >= weekStart && date <= now;
    }).length;
    const trackedExercises = getExerciseProgressRows().length;

    if (statWorkouts) statWorkouts.textContent = String(workoutHistory.length);
    if (statWeek) statWeek.textContent = String(workoutsThisWeek);
    const statProgress = document.getElementById("stat-progress");
    if (statProgress) statProgress.textContent = String(trackedExercises);
}

function renderProgressInsights() {
    const totalSets = workoutHistory.reduce((sum, item) => sum + item.completedSets, 0);
    const totalVolume = workoutHistory.reduce((sum, item) => sum + getWorkoutVolume(item), 0);
    const now = new Date();
    const weekStart = getWeekStart(now);
    const weekCount = workoutHistory.filter(item => {
        const date = new Date(item.date);
        return date >= weekStart && date <= now;
    }).length;

    const weeks = [];
    for (let offset = 7; offset >= 0; offset--) {
        const start = new Date(weekStart);
        start.setDate(start.getDate() - offset * 7);
        const end = new Date(start);
        end.setDate(end.getDate() + 7);
        const count = workoutHistory.filter(item => {
            const date = new Date(item.date);
            return date >= start && date < end;
        }).length;
        weeks.push({ label: start.toLocaleDateString("pl-PL", { day: "2-digit", month: "2-digit" }), count });
    }
    const maxWeekCount = Math.max(1, ...weeks.map(week => week.count));
    const bars = weeks.map(week => `
        <div class="weekly-bar-item" title="${escapeHTML(week.label)}: ${week.count} treningów">
            <div class="weekly-bar-track"><span style="height:${Math.max(5, week.count / maxWeekCount * 100)}%"></span></div>
            <small>${escapeHTML(week.label)}</small>
        </div>
    `).join("");

    const progressCards = getExerciseProgressRows().slice(0, 8).map(exercise => {
        const latest = exercise.latest;
        const previous = exercise.previous;
        let comparison = "Pierwszy zapis – kolejne treningi pokażą zmianę.";
        if (previous) {
            const useWeight = latest.maxWeight > 0 || previous.maxWeight > 0;
            const currentValue = useWeight ? latest.maxWeight : latest.completedReps;
            const previousValue = useWeight ? previous.maxWeight : previous.completedReps;
            const unit = useWeight ? "kg" : "powt.";
            const delta = currentValue - previousValue;
            const change = previousValue > 0 ? ` (${delta > 0 ? "+" : ""}${Math.round(delta / previousValue * 100)}%)` : "";
            comparison = `${useWeight ? "Ciężar" : "Wykonane powtórzenia"}: ${currentValue} ${unit} · poprzednio ${previousValue} ${unit}${change}`;
        }
        const latestDate = new Date(latest.date).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
        return `<article class="exercise-progress-card">
            <div><h4>${escapeHTML(exercise.name)}</h4><small>Ostatni zapis: ${escapeHTML(latestDate)}</small></div>
            <p>${escapeHTML(comparison)}</p>
            <small>${exercise.sessions.length} zapisów · ostatnia objętość z ciężarem: ${Math.round(latest.volume).toLocaleString("pl-PL")} kg</small>
        </article>`;
    }).join("");

    return `
        <div class="progress-stats-grid">
            <article class="stat-card"><p>Ukończone treningi</p><h3>${workoutHistory.length}</h3><small>W całej historii</small></article>
            <article class="stat-card"><p>Treningi w tym tygodniu</p><h3>${weekCount}</h3><small>Od poniedziałku</small></article>
            <article class="stat-card"><p>Wykonane serie</p><h3>${totalSets}</h3><small>Łącznie</small></article>
            <article class="stat-card"><p>Objętość z ciężarem</p><h3>${Math.round(totalVolume).toLocaleString("pl-PL")}</h3><small>kg · serie × powtórzenia × ciężar</small></article>
        </div>
        <div class="progress-panel">
            <div class="section-heading"><h3>Aktywność – ostatnie 8 tygodni</h3><p>Liczba ukończonych treningów w każdym tygodniu.</p></div>
            <div class="weekly-bars">${bars}</div>
        </div>
        <div class="progress-panel">
            <div class="section-heading"><h3>Progres ćwiczeń</h3><p>Porównanie ostatnich dwóch zapisów danego ćwiczenia. Starsze wpisy są uwzględniane.</p></div>
            <div class="exercise-progress-list">${progressCards || '<p class="empty-message">Zakończ trening, aby zobaczyć analizę progresu.</p>'}</div>
        </div>`;
}

function renderWorkoutHistory() {
    const section = document.getElementById("progress");
    const historyContainer = document.getElementById("workout-history-list");
    if (!section || !historyContainer) return;

    let insights = document.getElementById("progress-insights");
    if (!insights) {
        insights = document.createElement("div");
        insights.id = "progress-insights";
        section.insertBefore(insights, historyContainer);
    }
    insights.innerHTML = renderProgressInsights();

    if (!workoutHistory.length) {
        historyContainer.innerHTML = '<div class="placeholder-card"><h2>Brak ukończonych treningów</h2><p>Gdy zakończysz pierwszy trening w trybie aktywnym, pojawi się tutaj.</p></div>';
        return;
    }

    historyContainer.innerHTML = workoutHistory.map(item => {
        const dateText = new Date(item.date).toLocaleString("pl-PL", { dateStyle: "medium", timeStyle: "short" });
        const rows = item.items.map(ex => {
            const load = ex.weight > 0 ? ` · ${ex.weight} kg` : "";
            return `<li>${escapeHTML(ex.name)} — ${ex.completed}/${ex.sets} serii · ${ex.completed * ex.reps} powt.${load}</li>`;
        }).join("");
        const durationText = item.durationSeconds == null ? "Czas trwania: brak danych (starszy zapis)" : `Czas trwania: ${formatDuration(item.durationSeconds)}`;
        return `<article class="history-card">
            <div class="history-card-header"><h3>${escapeHTML(item.name)}</h3><span>${escapeHTML(dateText)}</span></div>
            <p><strong>${item.completedSets} / ${item.totalSets} serii</strong> · ${escapeHTML(durationText)}</p>
            <p class="history-volume">Objętość z dodatkowym ciężarem: ${Math.round(getWorkoutVolume(item)).toLocaleString("pl-PL")} kg</p>
            <details><summary>Szczegóły ćwiczeń</summary><ul>${rows}</ul></details>
        </article>`;
    }).join("");
}
loadWorkoutHistory();

// ---------- ACTIVE WORKOUT: REST TIMER + DEMO PLAN ----------
let activeRestSeconds = 60;
let restTimerRemaining = 0;
let restTimerInterval = null;
let restTimerPaused = false;

function formatRestTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
function stopRestTimer() {
    if (restTimerInterval) clearInterval(restTimerInterval);
    restTimerInterval = null;
}
function startRestTimer(seconds = activeRestSeconds) {
    stopRestTimer();
    restTimerRemaining = seconds;
    restTimerPaused = false;
    updateRestTimerDisplay();
    restTimerInterval = setInterval(() => {
        if (restTimerPaused) return;
        restTimerRemaining = Math.max(0, restTimerRemaining - 1);
        updateRestTimerDisplay();
        if (restTimerRemaining <= 0) {
            stopRestTimer();
            showToast("Przerwa zakończona — czas na kolejną serię!", "success");
        }
    }, 1000);
}
function updateRestTimerDisplay() {
    const display = document.getElementById("rest-timer-display");
    if (display) display.textContent = formatRestTime(restTimerRemaining);
    const pauseBtn = document.getElementById("rest-timer-pause");
    if (pauseBtn) pauseBtn.textContent = restTimerPaused ? "Wznów" : "Pauza";
}
function toggleRestTimerPause() {
    if (!restTimerInterval && restTimerRemaining > 0) {
        startRestTimer(restTimerRemaining);
        return;
    }
    restTimerPaused = !restTimerPaused;
    updateRestTimerDisplay();
}
function skipRestTimer() {
    stopRestTimer();
    restTimerRemaining = 0;
    restTimerPaused = false;
    updateRestTimerDisplay();
}
function attachRestTimerControls() {
    const pauseBtn = document.getElementById("rest-timer-pause");
    const skipBtn = document.getElementById("rest-timer-skip");
    const durationSelect = document.getElementById("rest-timer-duration");
    if (pauseBtn) pauseBtn.addEventListener("click", toggleRestTimerPause);
    if (skipBtn) skipBtn.addEventListener("click", skipRestTimer);
    if (durationSelect) durationSelect.addEventListener("change", () => {
        activeRestSeconds = Number(durationSelect.value) || 60;
        startRestTimer(activeRestSeconds);
    });
}

const originalRenderActiveWorkoutScreen = renderActiveWorkoutScreen;
renderActiveWorkoutScreen = function() {
    originalRenderActiveWorkoutScreen();
    const screen = document.getElementById("active-workout-screen");
    if (!screen || !activeWorkoutPlan) return;
    if (!screen.querySelector(".active-rest-timer")) {
        const timer = document.createElement("section");
        timer.className = "active-rest-timer";
        timer.innerHTML = `
            <h3>Timer przerwy</h3>
            <strong id="rest-timer-display">${formatRestTime(restTimerRemaining)}</strong>
            <div class="rest-timer-controls">
                <label for="rest-timer-duration">Długość przerwy</label>
                <select id="rest-timer-duration">
                    <option value="30">30 sekund</option>
                    <option value="60" selected>60 sekund</option>
                    <option value="90">90 sekund</option>
                    <option value="120">2 minuty</option>
                </select>
                <button type="button" id="rest-timer-pause">Pauza</button>
                <button type="button" id="rest-timer-skip">Pomiń przerwę</button>
            </div>`;
        screen.querySelector(".active-workout-progress").after(timer);
        attachRestTimerControls();
    }
    updateRestTimerDisplay();
    screen.querySelectorAll('input[type="checkbox"][data-exercise]').forEach((input) => {
        input.addEventListener("change", () => {
            if (input.checked) startRestTimer(activeRestSeconds);
        });
    });
};

const demoPlanItems = [
    { id: "legs-squat", name: "Przysiad klasyczny", sets: 2, reps: 10, weight: 0 },
    { id: "chest-knee-push-up", name: "Pompki na kolanach", sets: 2, reps: 8, weight: 0 },
    { id: "back-band-row", name: "Wiosłowanie gumą", sets: 2, reps: 10, weight: 0 },
    { id: "legs-glute-bridge", name: "Most biodrowy", sets: 2, reps: 12, weight: 0 },
    { id: "core-dead-bug", name: "Dead bug", sets: 2, reps: 8, weight: 0 }
];
function loadDemoPlanIntoBuilder() {
    if (workoutItems.length && !confirm("Wczytanie planu demo zastąpi obecny zestaw w kreatorze. Kontynuować?")) return;
    workoutItems = demoPlanItems.map(item => ({ ...item }));
    if (workoutName) workoutName.value = "Plan demonstracyjny — trening całego ciała";
    renderWorkout();
    saveWorkoutDraft();
    showToast("Wczytano plan demonstracyjny. Możesz go przetestować lub zmienić.", "success");
}
function addDemoPlanButton() {
    const header = document.querySelector(".workout-builder-header");
    if (!header || document.getElementById("load-demo-plan-btn")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.id = "load-demo-plan-btn";
    button.className = "load-demo-plan-btn";
    button.textContent = "Wypróbuj plan demonstracyjny";
    button.addEventListener("click", loadDemoPlanIntoBuilder);
    header.appendChild(button);
}
addDemoPlanButton();
renderWorkoutHistory();
updateWorkoutHistoryStats();