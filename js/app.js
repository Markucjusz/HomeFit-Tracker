/* =========================================
   HOMEFIT TRACKER
   ========================================= */

// NAVIGATION — selectors match index.html.
const navButtons = document.querySelectorAll(".nav-item");
const sections = document.querySelectorAll(".content-section");
const pageTitle = document.getElementById("page-title");

const sectionTitles = {
    dashboard: "Dashboard",
    workouts: "Treningi",
    exercises: "Ćwiczenia",
    progress: "Postępy"
};

navButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const target = button.dataset.section;
        const targetSection = document.getElementById(target);

        if (!targetSection || !targetSection.classList.contains("content-section")) return;

        navButtons.forEach((item) => item.classList.toggle("active", item === button));
        sections.forEach((section) => section.classList.toggle("active", section === targetSection));

        if (pageTitle) pageTitle.textContent = sectionTitles[target] || target;
    });
});

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

let exercises = [];
let workoutItems = [];
let savedWorkouts = [];

const DRAFT_KEY = "homefit-workout-draft";
const SAVED_WORKOUTS_KEY = "homefit-saved-workouts";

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

function asText(value) {
    return typeof value === "string" ? value : "";
}

function normalizeExercise(exercise) {
    if (!exercise || typeof exercise !== "object") return null;

    return {
        ...exercise,
        id: exercise.id == null ? "" : String(exercise.id),
        name: asText(exercise.name),
        muscleGroup: asText(exercise.muscleGroup),
        equipment: asText(exercise.equipment),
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

    const numberOrDefault = (value, fallback, minimum) => {
        const number = Number(value);
        return Number.isFinite(number) ? Math.max(minimum, number) : fallback;
    };

    return {
        id: item.id == null ? "" : String(item.id),
        name: asText(item.name),
        sets: numberOrDefault(item.sets, 3, 1),
        reps: numberOrDefault(item.reps, 10, 1),
        weight: numberOrDefault(item.weight, 0, 0)
    };
}

function normalizePlan(plan, index = 0) {
    if (!plan || typeof plan !== "object" || !Array.isArray(plan.items)) return null;

    const items = plan.items.map(normalizeWorkoutItem).filter(Boolean);
    const id = plan.id == null || String(plan.id).trim() === ""
        ? `legacy-${index}-${Date.now()}-${Math.random().toString(36).slice(2)}`
        : String(plan.id);

    return {
        id,
        name: asText(plan.name).trim() || "Plan bez nazwy",
        items
    };
}

function renderExercises() {
    if (!exerciseList) return;

    const searchTerm = searchInput ? searchInput.value.trim().toLocaleLowerCase("pl") : "";
    const selectedMuscle = muscleFilter ? muscleFilter.value : "";
    const selectedEquipment = equipmentFilter ? equipmentFilter.value : "";

    const filteredExercises = exercises.filter((exercise) => {
        const searchableText = [exercise.name, exercise.muscleGroup, exercise.description]
            .join(" ")
            .toLocaleLowerCase("pl");

        return searchableText.includes(searchTerm) &&
            (!selectedMuscle || exercise.muscleGroup === selectedMuscle) &&
            (!selectedEquipment || exercise.equipment === selectedEquipment);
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
                    <div><span class="meta-label">Sprzęt</span><span>${escapeHTML(exercise.equipment || "Nie określono")}</span></div>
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

function populateFilters() {
    if (muscleFilter) {
        const muscles = [...new Set(exercises.map((exercise) => exercise.muscleGroup).filter(Boolean))].sort();
        muscleFilter.innerHTML = `<option value="">Wszystkie grupy</option>` + muscles
            .map((muscle) => `<option value="${escapeHTML(muscle)}">${escapeHTML(muscle)}</option>`)
            .join("");
    }

    if (equipmentFilter) {
        const equipment = [...new Set(exercises.map((exercise) => exercise.equipment).filter(Boolean))].sort();
        equipmentFilter.innerHTML = `<option value="">Dowolny sprzęt</option>` + equipment
            .map((item) => `<option value="${escapeHTML(item)}">${escapeHTML(item)}</option>`)
            .join("");
    }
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

function saveWorkoutDraft() {
    try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({
            name: workoutName ? workoutName.value : "",
            items: workoutItems
        }));
        return true;
    } catch (error) {
        console.error("Nie udało się zapisać wersji roboczej:", error);
        return false;
    }
}

function loadWorkoutDraft() {
    try {
        const stored = localStorage.getItem(DRAFT_KEY);
        if (!stored) return;

        const draft = JSON.parse(stored);
        if (!draft || typeof draft !== "object") throw new Error("Nieprawidłowy format wersji roboczej.");

        if (workoutName) workoutName.value = asText(draft.name);
        workoutItems = Array.isArray(draft.items)
            ? draft.items.map(normalizeWorkoutItem).filter(Boolean)
            : [];
    } catch (error) {
        console.error("Nie udało się wczytać wersji roboczej:", error);
        workoutItems = [];
    }
}

function populateWorkoutSelect() {
    if (!workoutExerciseSelect) return;

    workoutExerciseSelect.innerHTML = `<option value="">Wybierz ćwiczenie...</option>` +
        exercises.map((exercise) => `
            <option value="${escapeHTML(exercise.id)}">${escapeHTML(exercise.name)}</option>
        `).join("");
}

function addExerciseToWorkout() {
    if (!workoutExerciseSelect) return;

    const selectedId = workoutExerciseSelect.value;
    if (!selectedId) return;

    const exercise = exercises.find((item) => String(item.id) === String(selectedId));
    if (!exercise) return;

    if (workoutItems.some((item) => String(item.id) === String(exercise.id))) {
        alert("To ćwiczenie znajduje się już w treningu.");
        return;
    }

    workoutItems.push({ id: exercise.id, name: exercise.name, sets: 3, reps: 10, weight: 0 });
    workoutExerciseSelect.value = "";
    renderWorkout();
    saveWorkoutDraft();
}

function renderWorkout() {
    if (!workoutItemsContainer) return;

    if (workoutItemCount) {
        const count = workoutItems.length;
        workoutItemCount.textContent = `${count} ${count === 1 ? "ćwiczenie" : "ćwiczeń"}`;
    }
    if (workoutSummaryCount) workoutSummaryCount.textContent = String(workoutItems.length);

    if (workoutItems.length === 0) {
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
                <button class="remove-workout-exercise" data-index="${index}" type="button">Usuń</button>
            </div>
            <div class="workout-parameters">
                <div class="workout-parameter"><label>Serie</label><input type="number" min="1" max="50" value="${item.sets}" data-index="${index}" data-field="sets"></div>
                <div class="workout-parameter"><label>Powtórzenia</label><input type="number" min="1" max="500" value="${item.reps}" data-index="${index}" data-field="reps"></div>
                <div class="workout-parameter"><label>Ciężar (kg)</label><input type="number" min="0" max="1000" step="0.5" value="${item.weight}" data-index="${index}" data-field="weight"></div>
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
        if (!input.matches("input[data-field]")) return;

        const index = Number(input.dataset.index);
        const field = input.dataset.field;
        if (!Number.isInteger(index) || !workoutItems[index] || !["sets", "reps", "weight"].includes(field)) return;

        let value = Number(input.value);
        if (!Number.isFinite(value)) value = field === "weight" ? 0 : 1;
        if (field === "sets" || field === "reps") value = Math.min(field === "sets" ? 50 : 500, Math.max(1, Math.floor(value)));
        if (field === "weight") value = Math.min(1000, Math.max(0, value));

        workoutItems[index][field] = value;
        input.value = String(value);
        saveWorkoutDraft();
    });
}

if (workoutName) workoutName.addEventListener("input", saveWorkoutDraft);

function loadSavedWorkouts() {
    try {
        const stored = localStorage.getItem(SAVED_WORKOUTS_KEY);
        const parsed = stored ? JSON.parse(stored) : [];
        if (!Array.isArray(parsed)) throw new Error("Nieprawidłowy format zapisanych planów.");
        savedWorkouts = parsed.map((plan, index) => normalizePlan(plan, index)).filter(Boolean);
    } catch (error) {
        console.error("Nie udało się wczytać zapisanych planów:", error);
        savedWorkouts = [];
    }
}

function persistSavedWorkouts(plans) {
    try {
        localStorage.setItem(SAVED_WORKOUTS_KEY, JSON.stringify(plans));
        savedWorkouts = plans;
        return true;
    } catch (error) {
        console.error("Nie udało się zapisać planów:", error);
        alert("Nie udało się zapisać planów w pamięci przeglądarki.");
        return false;
    }
}

function renderSavedWorkouts() {
    if (!savedWorkoutsList) return;

    const validPlans = savedWorkouts.map(normalizePlan).filter(Boolean);
    if (validPlans.length === 0) {
        savedWorkoutsList.innerHTML = `<p class="empty-message">Nie masz jeszcze zapisanych planów.</p>`;
        return;
    }

    savedWorkoutsList.innerHTML = validPlans.map((plan) => `
        <article class="saved-workout-card" data-id="${escapeHTML(plan.id)}">
            <div class="saved-workout-info">
                <h4>${escapeHTML(plan.name)}</h4>
                <p>${plan.items.length} ${plan.items.length === 1 ? "ćwiczenie" : "ćwiczeń"}</p>
            </div>
            <div class="saved-workout-actions">
                <button type="button" class="load-saved-workout" data-id="${escapeHTML(plan.id)}">Wczytaj</button>
                <button type="button" class="delete-saved-workout" data-id="${escapeHTML(plan.id)}">Usuń</button>
            </div>
        </article>
    `).join("");
}

function makePlanId() {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
        return globalThis.crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

function saveCurrentWorkout() {
    const name = savedWorkoutNameInput ? savedWorkoutNameInput.value.trim() : "";
    if (!name) {
        alert("Podaj nazwę planu.");
        if (savedWorkoutNameInput) savedWorkoutNameInput.focus();
        return;
    }
    if (workoutItems.length === 0) {
        alert("Dodaj przynajmniej jedno ćwiczenie do planu.");
        return;
    }
    if (savedWorkouts.some((plan) => plan.name.localeCompare(name, "pl", { sensitivity: "accent" }) === 0)) {
        alert("Plan o tej nazwie już istnieje. Wybierz inną nazwę.");
        if (savedWorkoutNameInput) savedWorkoutNameInput.focus();
        return;
    }

    const plan = {
        id: makePlanId(),
        name,
        items: workoutItems.map((item) => ({ ...item }))
    };
    const nextPlans = [...savedWorkouts, plan];

    if (!persistSavedWorkouts(nextPlans)) return;
    renderSavedWorkouts();
    if (savedWorkoutNameInput) savedWorkoutNameInput.value = "";
    alert("Plan treningowy został zapisany!");
}

if (saveWorkoutButton) {
    saveWorkoutButton.type = "button";
    saveWorkoutButton.addEventListener("click", saveCurrentWorkout);
}

function loadSavedWorkout(id) {
    const plan = savedWorkouts.find((item) => String(item.id) === String(id));
    if (!plan || !Array.isArray(plan.items)) return;

    if (!confirm("Wczytanie planu zastąpi aktualny trening w kreatorze. Kontynuować?")) return;

    workoutItems = plan.items.map(normalizeWorkoutItem).filter(Boolean);
    if (workoutName) workoutName.value = plan.name;
    renderWorkout();
    saveWorkoutDraft();
    alert("Plan został wczytany do kreatora.");
}

function deleteSavedWorkout(id) {
    const plan = savedWorkouts.find((item) => String(item.id) === String(id));
    if (!plan || !confirm(`Czy na pewno chcesz usunąć plan „${plan.name}”?`)) return;

    const nextPlans = savedWorkouts.filter((item) => String(item.id) !== String(id));
    if (!persistSavedWorkouts(nextPlans)) return;
    renderSavedWorkouts();
}

if (savedWorkoutsList) {
    savedWorkoutsList.addEventListener("click", (event) => {
        const loadButton = event.target.closest(".load-saved-workout");
        const deleteButton = event.target.closest(".delete-saved-workout");
        if (loadButton) loadSavedWorkout(loadButton.dataset.id);
        else if (deleteButton) deleteSavedWorkout(deleteButton.dataset.id);
    });
}

async function initializeApp() {
    try {
        const response = await fetch("data/exercises.json");
        if (!response.ok) throw new Error(`Nie udało się pobrać bazy ćwiczeń (${response.status}).`);

        const data = await response.json();
        if (!Array.isArray(data)) throw new Error("Baza ćwiczeń ma nieprawidłowy format.");
        exercises = data.map(normalizeExercise).filter((exercise) => exercise && exercise.id && exercise.name);

        populateFilters();
        renderExercises();
        populateWorkoutSelect();
        loadWorkoutDraft();
        renderWorkout();
        loadSavedWorkouts();
        renderSavedWorkouts();
    } catch (error) {
        console.error("Błąd HomeFit Tracker:", error);
        if (exerciseList) {
            exerciseList.innerHTML = `
                <div class="placeholder-card">
                    <h2>Nie udało się załadować ćwiczeń</h2>
                    <p>Sprawdź plik data/exercises.json i odśwież stronę.</p>
                </div>
            `;
        }
    }
}

initializeApp();
