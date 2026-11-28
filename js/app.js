
/* =========================================
   HOMEFIT TRACKER
   ========================================= */

// NAVIGATION
const navButtons = document.querySelectorAll(".nav-btn");
const sections = document.querySelectorAll(".section");
const pageTitle = document.getElementById("page-title");

const sectionTitles = {
    dashboard: "Dashboard",
    workouts: "Treningi",
    exercises: "Ćwiczenia",
    progress: "Postępy"
};

navButtons.forEach(button => {
    button.addEventListener("click", () => {
        const target = button.dataset.section;

        navButtons.forEach(btn => btn.classList.remove("active"));
        sections.forEach(section => section.classList.remove("active"));

        button.classList.add("active");

        const targetSection = document.getElementById(target);
        if (targetSection) {
            targetSection.classList.add("active");
        }

        if (pageTitle) {
            pageTitle.textContent = sectionTitles[target] || target;
        }
    });
});


// HTML SECURITY HELPER
function escapeHTML(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}


// DATA
let exercises = [];
let workoutItems = [];
let savedWorkouts = [];

const DRAFT_KEY = "homefit-workout-draft";
const SAVED_WORKOUTS_KEY = "homefit-saved-workouts";


// EXERCISE LIBRARY ELEMENTS
const exerciseList = document.getElementById("exercise-list");
const exerciseCount = document.getElementById("exercise-count");

const searchInput = document.getElementById("exercise-search");
const muscleFilter = document.getElementById("muscle-filter");
const equipmentFilter = document.getElementById("equipment-filter");
const resetFilters = document.getElementById("reset-filters");


// WORKOUT BUILDER ELEMENTS
const workoutName = document.getElementById("workout-name");
const workoutExerciseSelect =
    document.getElementById("workout-exercise-select");

const addExerciseButton = document.getElementById("add-exercise-btn");

const workoutItemsContainer = document.getElementById("workout-items");
const workoutItemCount = document.getElementById("workout-item-count");
const workoutSummaryCount = document.getElementById("workout-summary-count");


// SAVED WORKOUT ELEMENTS
const savedWorkoutNameInput =
    document.getElementById("saved-workout-name");

const saveWorkoutButton =
    document.getElementById("save-workout-btn");

const savedWorkoutsList =
    document.getElementById("saved-workouts-list");


// =========================================
// EXERCISE LIBRARY
// =========================================

function renderExercises() {
    if (!exerciseList) return;

    const searchTerm = searchInput
        ? searchInput.value.trim().toLowerCase()
        : "";

    const selectedMuscle = muscleFilter
        ? muscleFilter.value
        : "";

    const selectedEquipment = equipmentFilter
        ? equipmentFilter.value
        : "";

    const filteredExercises = exercises.filter(exercise => {
        const matchesSearch =
            exercise.name.toLowerCase().includes(searchTerm) ||
            exercise.muscleGroup.toLowerCase().includes(searchTerm) ||
            exercise.description.toLowerCase().includes(searchTerm);

        const matchesMuscle =
            !selectedMuscle ||
            exercise.muscleGroup === selectedMuscle;

        const matchesEquipment =
            !selectedEquipment ||
            exercise.equipment === selectedEquipment;

        return matchesSearch && matchesMuscle && matchesEquipment;
    });

    exerciseList.innerHTML = filteredExercises.map(exercise => `
        <article class="exercise-card">
            <div class="exercise-card-header">
                <h3>${escapeHTML(exercise.name)}</h3>
                <span class="difficulty">
                    ${escapeHTML(exercise.difficulty || "Nie określono")}
                </span>
            </div>

            <div class="exercise-meta">
                <span>${escapeHTML(exercise.muscleGroup)}</span>
                <span>${escapeHTML(exercise.equipment)}</span>
            </div>

            <p>${escapeHTML(exercise.description)}</p>

            <details>
                <summary>Instrukcja wykonania</summary>
                <div class="exercise-instructions">
                    ${Array.isArray(exercise.instructions)
                        ? exercise.instructions.map(step =>
                            `<p>${escapeHTML(step)}</p>`
                        ).join("")
                        : escapeHTML(exercise.instructions || "")
                    }
                </div>
            </details>
        </article>
    `).join("");

    if (exerciseCount) {
        exerciseCount.textContent = filteredExercises.length;
    }
}


// FILTERS
function populateFilters() {
    if (!muscleFilter || !equipmentFilter) return;

    const muscles = [...new Set(
        exercises.map(exercise => exercise.muscleGroup)
    )].sort();

    const equipment = [...new Set(
        exercises.map(exercise => exercise.equipment)
    )].sort();

    muscleFilter.innerHTML = `
        <option value="">Wszystkie grupy mięśniowe</option>
        ${muscles.map(muscle => `
            <option value="${escapeHTML(muscle)}">
                ${escapeHTML(muscle)}
            </option>
        `).join("")}
    `;

    equipmentFilter.innerHTML = `
        <option value="">Cały sprzęt</option>
        ${equipment.map(item => `
            <option value="${escapeHTML(item)}">
                ${escapeHTML(item)}
            </option>
        `).join("")}
    `;
}

if (searchInput) {
    searchInput.addEventListener("input", renderExercises);
}

if (muscleFilter) {
    muscleFilter.addEventListener("change", renderExercises);
}

if (equipmentFilter) {
    equipmentFilter.addEventListener("change", renderExercises);
}

if (resetFilters) {
    resetFilters.addEventListener("click", () => {
        if (searchInput) searchInput.value = "";
        if (muscleFilter) muscleFilter.value = "";
        if (equipmentFilter) equipmentFilter.value = "";

        renderExercises();
    });
}


// =========================================
// WORKOUT DRAFT
// =========================================

function saveWorkoutDraft() {
    try {
        const draft = {
            name: workoutName ? workoutName.value : "",
            items: workoutItems
        };

        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch (error) {
        console.error("Nie udało się zapisać wersji roboczej:", error);
    }
}

function loadWorkoutDraft() {
    try {
        const draft = localStorage.getItem(DRAFT_KEY);

        if (!draft) return;

        const parsedDraft = JSON.parse(draft);

        if (workoutName) {
            workoutName.value = parsedDraft.name || "";
        }

        workoutItems = Array.isArray(parsedDraft.items)
            ? parsedDraft.items
            : [];
    } catch (error) {
        console.error("Nie udało się wczytać wersji roboczej:", error);
        workoutItems = [];
    }
}


// =========================================
// WORKOUT BUILDER
// =========================================

function populateWorkoutSelect() {
    if (!workoutExerciseSelect) return;

    workoutExerciseSelect.innerHTML = `
        <option value="">Wybierz ćwiczenie</option>
        ${exercises.map(exercise => `
            <option value="${escapeHTML(exercise.id)}">
                ${escapeHTML(exercise.name)}
            </option>
        `).join("")}
    `;
}

function addExerciseToWorkout() {
    if (!workoutExerciseSelect) return;

    const selectedId = workoutExerciseSelect.value;

    if (!selectedId) {
        alert("Najpierw wybierz ćwiczenie.");
        return;
    }

    const exercise = exercises.find(
        item => String(item.id) === String(selectedId)
    );

    if (!exercise) return;

    const alreadyAdded = workoutItems.some(
        item => String(item.id) === String(exercise.id)
    );

    if (alreadyAdded) {
        alert("To ćwiczenie znajduje się już w planie.");
        return;
    }

    workoutItems.push({
        id: exercise.id,
        name: exercise.name,
        sets: 3,
        reps: 10,
        weight: 0
    });

    workoutExerciseSelect.value = "";

    renderWorkout();
    saveWorkoutDraft();
}

function renderWorkout() {
    if (!workoutItemsContainer) return;

    if (workoutItems.length === 0) {
        workoutItemsContainer.innerHTML = `
            <p class="empty-message">
                Dodaj ćwiczenia, aby stworzyć trening.
            </p>
        `;
    } else {
        workoutItemsContainer.innerHTML = workoutItems.map((item, index) => `
            <div class="workout-item" data-index="${index}">
                <div class="workout-item-header">
                    <h4>${escapeHTML(item.name)}</h4>

                    <button
                        type="button"
                        class="remove-workout-exercise"
                        data-index="${index}"
                        aria-label="Usuń ćwiczenie"
                    >
                        Usuń
                    </button>
                </div>

                <div class="workout-parameters">
                    <label>
                        Serie
                        <input
                            type="number"
                            min="1"
                            max="99"
                            value="${escapeHTML(item.sets)}"
                            data-index="${index}"
                            data-field="sets"
                        >
                    </label>

                    <label>
                        Powtórzenia
                        <input
                            type="number"
                            min="1"
                            max="999"
                            value="${escapeHTML(item.reps)}"
                            data-index="${index}"
                            data-field="reps"
                        >
                    </label>

                    <label>
                        Obciążenie (kg)
                        <input
                            type="number"
                            min="0"
                            max="999"
                            step="0.5"
                            value="${escapeHTML(item.weight)}"
                            data-index="${index}"
                            data-field="weight"
                        >
                    </label>
                </div>
            </div>
        `).join("");
    }

    if (workoutItemCount) {
        workoutItemCount.textContent = workoutItems.length;
    }

    if (workoutSummaryCount) {
        workoutSummaryCount.textContent = workoutItems.length;
    }
}


// ADD EXERCISE
if (addExerciseButton) {
    addExerciseButton.addEventListener("click", addExerciseToWorkout);
}


// REMOVE EXERCISE
if (workoutItemsContainer) {
    workoutItemsContainer.addEventListener("click", event => {
        const removeButton = event.target.closest(
            ".remove-workout-exercise"
        );

        if (!removeButton) return;

        const index = Number(removeButton.dataset.index);

        if (!Number.isInteger(index)) return;

        workoutItems.splice(index, 1);

        renderWorkout();
        saveWorkoutDraft();
    });

    // CHANGE PARAMETERS
    workoutItemsContainer.addEventListener("change", event => {
        const input = event.target;

        if (!input.matches("input[data-field]")) return;

        const index = Number(input.dataset.index);
        const field = input.dataset.field;

        if (!Number.isInteger(index) || !workoutItems[index]) return;

        let value = Number(input.value);

        if (!Number.isFinite(value)) {
            value = 0;
        }

        if (field === "sets" || field === "reps") {
            value = Math.max(1, Math.floor(value));
        }

        if (field === "weight") {
            value = Math.max(0, value);
        }

        workoutItems[index][field] = value;

        saveWorkoutDraft();
    });
}


// WORKOUT NAME
if (workoutName) {
    workoutName.addEventListener("input", saveWorkoutDraft);
}


// =========================================
// SAVED WORKOUTS
// =========================================

function loadSavedWorkouts() {
    try {
        const stored = localStorage.getItem(SAVED_WORKOUTS_KEY);

        savedWorkouts = stored ? JSON.parse(stored) : [];

        if (!Array.isArray(savedWorkouts)) {
            savedWorkouts = [];
        }
    } catch (error) {
        console.error("Nie udało się wczytać zapisanych planów:", error);
        savedWorkouts = [];
    }
}

function saveSavedWorkoutsToStorage() {
    try {
        localStorage.setItem(
            SAVED_WORKOUTS_KEY,
            JSON.stringify(savedWorkouts)
        );
    } catch (error) {
        console.error("Nie udało się zapisać planów:", error);
        alert("Nie udało się zapisać planów w pamięci przeglądarki.");
    }
}

function renderSavedWorkouts() {
    if (!savedWorkoutsList) return;

    if (savedWorkouts.length === 0) {
        savedWorkoutsList.innerHTML = `
            <p class="empty-message">
                Nie masz jeszcze zapisanych planów.
            </p>
        `;
        return;
    }

    savedWorkoutsList.innerHTML = savedWorkouts.map(plan => `
        <div class="saved-workout-card" data-id="${escapeHTML(plan.id)}">
            <div class="saved-workout-info">
                <h4>${escapeHTML(plan.name)}</h4>

                <p>
                    ${plan.items.length} ćwiczeń
                </p>
            </div>

            <div class="saved-workout-actions">
                <button
                    type="button"
                    class="load-saved-workout"
                    data-id="${escapeHTML(plan.id)}"
                >
                    Wczytaj
                </button>

                <button
                    type="button"
                    class="delete-saved-workout"
                    data-id="${escapeHTML(plan.id)}"
                >
                    Usuń
                </button>
            </div>
        </div>
    `).join("");
}


// SAVE PLAN
function saveCurrentWorkout() {
    const name = savedWorkoutNameInput
        ? savedWorkoutNameInput.value.trim()
        : "";

    if (!name) {
        alert("Podaj nazwę planu.");
        if (savedWorkoutNameInput) {
            savedWorkoutNameInput.focus();
        }
        return;
    }

    if (workoutItems.length === 0) {
        alert("Dodaj przynajmniej jedno ćwiczenie do planu.");
        return;
    }

    const plan = {
        id: String(Date.now()),
        name: name,
        items: workoutItems.map(item => ({
            ...item
        }))
    };

    savedWorkouts.push(plan);

    saveSavedWorkoutsToStorage();
    renderSavedWorkouts();

    if (savedWorkoutNameInput) {
        savedWorkoutNameInput.value = "";
    }

    alert("Plan treningowy został zapisany!");
}

if (saveWorkoutButton) {
    saveWorkoutButton.addEventListener("click", saveCurrentWorkout);
}


// LOAD PLAN
function loadSavedWorkout(id) {
    const plan = savedWorkouts.find(
        item => String(item.id) === String(id)
    );

    if (!plan) return;

    const confirmed = confirm(
        "Wczytanie planu zastąpi aktualny trening w kreatorze. Kontynuować?"
    );

    if (!confirmed) return;

    workoutItems = plan.items.map(item => ({
        ...item
    }));

    if (workoutName) {
        workoutName.value = plan.name;
    }

    renderWorkout();
    saveWorkoutDraft();

    alert("Plan został wczytany do kreatora.");
}


// DELETE PLAN
function deleteSavedWorkout(id) {
    const plan = savedWorkouts.find(
        item => String(item.id) === String(id)
    );

    if (!plan) return;

    const confirmed = confirm(
        `Czy na pewno chcesz usunąć plan "${plan.name}"?`
    );

    if (!confirmed) return;

    savedWorkouts = savedWorkouts.filter(
        item => String(item.id) !== String(id)
    );

    saveSavedWorkoutsToStorage();
    renderSavedWorkouts();
}


// SAVED PLAN BUTTONS
if (savedWorkoutsList) {
    savedWorkoutsList.addEventListener("click", event => {
        const loadButton = event.target.closest(".load-saved-workout");
        const deleteButton = event.target.closest(".delete-saved-workout");

        if (loadButton) {
            loadSavedWorkout(loadButton.dataset.id);
        }

        if (deleteButton) {
            deleteSavedWorkout(deleteButton.dataset.id);
        }
    });
}


// =========================================
// INITIALIZATION
// =========================================

async function initializeApp() {
    try {
        const response = await fetch("data/exercises.json");

        if (!response.ok) {
            throw new Error("Nie udało się pobrać bazy ćwiczeń.");
        }

        exercises = await response.json();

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
                <p class="empty-message">
                    Nie udało się załadować bazy ćwiczeń.
                </p>
            `;
        }
    }
}

initializeApp();
