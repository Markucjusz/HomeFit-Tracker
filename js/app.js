
const navigationButtons = document.querySelectorAll(".nav-item");
const sections = document.querySelectorAll(".content-section");
const pageTitle = document.querySelector("#page-title");

// ==========================================
// 1. NAWIGACJA
// ==========================================

navigationButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const targetSection = button.dataset.section;

        navigationButtons.forEach((item) => {
            item.classList.remove("active");
        });

        sections.forEach((section) => {
            section.classList.remove("active");
        });

        button.classList.add("active");

        document.getElementById(targetSection).classList.add("active");

        const titles = {
            dashboard: "Dashboard",
            workouts: "Treningi",
            exercises: "Ćwiczenia",
            progress: "Postępy"
        };

        pageTitle.textContent = titles[targetSection];
    });
});

// ==========================================
// 2. ZABEZPIECZENIE TEKSTU
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}

// ==========================================
// 3. BAZA ĆWICZEŃ I FILTRY
// ==========================================

let exercises = [];
let workoutItems = [];

const exerciseList = document.querySelector("#exercise-list");
const exerciseCount = document.querySelector("#exercise-count");

const searchInput = document.querySelector("#exercise-search");
const muscleFilter = document.querySelector("#muscle-filter");
const equipmentFilter = document.querySelector("#equipment-filter");
const resetFilters = document.querySelector("#reset-filters");

const workoutName = document.querySelector("#workout-name");
const workoutExerciseSelect = document.querySelector("#workout-exercise-select");
const addExerciseButton = document.querySelector("#add-exercise-btn");
const workoutItemsContainer = document.querySelector("#workout-items");
const workoutItemCount = document.querySelector("#workout-item-count");
const workoutSummaryCount = document.querySelector("#workout-summary-count");

// ==========================================
// 4. FILTROWANIE BIBLIOTEKI
// ==========================================

function renderExercises() {

    if (!exerciseList) return;

    const searchTerm = searchInput.value.trim().toLowerCase();
    const selectedMuscle = muscleFilter.value;
    const selectedEquipment = equipmentFilter.value;

    const filteredExercises = exercises.filter((exercise) => {

        const matchesSearch = exercise.name
            .toLowerCase()
            .includes(searchTerm);

        const matchesMuscle = !selectedMuscle ||
            exercise.muscleGroup === selectedMuscle;

        const matchesEquipment = !selectedEquipment ||
            exercise.equipment === selectedEquipment;

        return matchesSearch && matchesMuscle && matchesEquipment;
    });

    exerciseCount.textContent = filteredExercises.length;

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

        const instructions = (exercise.instructions || [])
            .map((instruction) =>
                `<li>${escapeHTML(instruction)}</li>`
            )
            .join("");

        const secondaryMuscles = (exercise.secondaryMuscles || [])
            .map((muscle) => escapeHTML(muscle))
            .join(", ");

        return `
            <article class="exercise-card">

                <div class="exercise-card-top">

                    <span class="exercise-category">
                        ${escapeHTML(exercise.type)}
                    </span>

                    <span class="exercise-difficulty">
                        ${escapeHTML(exercise.difficulty)}
                    </span>

                </div>

                <h3>${escapeHTML(exercise.name)}</h3>

                <p class="exercise-description">
                    ${escapeHTML(exercise.description)}
                </p>

                <div class="exercise-meta">

                    <div>
                        <span class="meta-label">Grupa mięśniowa</span>
                        <span>${escapeHTML(exercise.muscleGroup)}</span>
                    </div>

                    <div>
                        <span class="meta-label">Sprzęt</span>
                        <span>${escapeHTML(exercise.equipment)}</span>
                    </div>

                </div>

                <div class="exercise-secondary">

                    <span class="meta-label">
                        Dodatkowo angażuje
                    </span>

                    <span>${secondaryMuscles || "Brak"}</span>

                </div>

                <details class="exercise-details">

                    <summary>Instrukcja wykonania</summary>

                    <ol>
                        ${instructions}
                    </ol>

                </details>

            </article>
        `;
    }).join("");
}

// ==========================================
// 5. FILTRY
// ==========================================

function populateFilters() {

    const muscles = [...new Set(
        exercises.map((exercise) => exercise.muscleGroup)
    )].sort();

    const equipment = [...new Set(
        exercises.map((exercise) => exercise.equipment)
    )].sort();

    muscles.forEach((muscle) => {

        const option = document.createElement("option");

        option.value = muscle;
        option.textContent = muscle;

        muscleFilter.appendChild(option);
    });

    equipment.forEach((item) => {

        const option = document.createElement("option");

        option.value = item;
        option.textContent = item;

        equipmentFilter.appendChild(option);
    });
}

searchInput.addEventListener("input", renderExercises);
muscleFilter.addEventListener("change", renderExercises);
equipmentFilter.addEventListener("change", renderExercises);

resetFilters.addEventListener("click", () => {

    searchInput.value = "";
    muscleFilter.value = "";
    equipmentFilter.value = "";

    renderExercises();
});

// ==========================================
// 6. KREATOR TRENINGU
// ==========================================

// Wczytywanie roboczego treningu
function loadWorkoutDraft() {

    try {

        const savedDraft = localStorage.getItem("homefit-workout-draft");

        if (!savedDraft) return;

        const draft = JSON.parse(savedDraft);

        workoutItems = Array.isArray(draft.items)
            ? draft.items
            : [];

        workoutName.value = draft.name || "";

    } catch (error) {

        workoutItems = [];

        console.error("Nie udało się odczytać treningu.", error);
    }
}

// Zapisywanie roboczego treningu
function saveWorkoutDraft() {

    try {

        const draft = {
            name: workoutName.value,
            items: workoutItems
        };

        localStorage.setItem(
            "homefit-workout-draft",
            JSON.stringify(draft)
        );

    } catch (error) {

        console.error("Nie udało się zapisać treningu.", error);
    }
}

// Wypełnienie listy wyboru ćwiczeń
function populateWorkoutSelect() {

    workoutExerciseSelect.innerHTML = `
        <option value="">Wybierz ćwiczenie...</option>
    `;

    exercises.forEach((exercise) => {

        const option = document.createElement("option");

        option.value = exercise.id;
        option.textContent = exercise.name;

        workoutExerciseSelect.appendChild(option);
    });
}

// Dodawanie ćwiczenia
function addExerciseToWorkout() {

    const selectedId = workoutExerciseSelect.value;

    if (!selectedId) return;

    // Zapobieganie duplikatom
    const alreadyAdded = workoutItems.some(
        (item) => String(item.id) === String(selectedId)
    );

    if (alreadyAdded) {

        alert("To ćwiczenie znajduje się już w treningu.");

        return;
    }

    const exercise = exercises.find(
        (item) => String(item.id) === String(selectedId)
    );

    if (!exercise) return;

    workoutItems.push({

        id: exercise.id,
        name: exercise.name,

        sets: 3,
        reps: 10,
        weight: 0

    });

    workoutExerciseSelect.value = "";

    saveWorkoutDraft();
    renderWorkout();
}

// ==========================================
// 7. WYŚWIETLANIE TRENINGU
// ==========================================

function renderWorkout() {

    const count = workoutItems.length;

    workoutItemCount.textContent = `${count} ćwiczeń`;
    workoutSummaryCount.textContent = count;

    if (count === 0) {

        workoutItemsContainer.innerHTML = `
            <div class="workout-empty-state">
                <p>Twój trening jest pusty.</p>
                <p>Dodaj pierwsze ćwiczenie powyżej.</p>
            </div>
        `;

        return;
    }

    workoutItemsContainer.innerHTML = workoutItems.map((item, index) => {

        return `
            <article class="workout-item" data-index="${index}">

                <div class="workout-item-header">

                    <div>
                        <span class="workout-item-number">
                            Ćwiczenie ${index + 1}
                        </span>

                        <h3>${escapeHTML(item.name)}</h3>
                    </div>

                    <button
                        class="remove-workout-exercise"
                        data-index="${index}"
                        type="button"
                    >
                        Usuń
                    </button>

                </div>

                <div class="workout-parameters">

                    <div class="workout-parameter">

                        <label>Serie</label>

                        <input
                            type="number"
                            min="1"
                            max="50"
                            value="${item.sets}"
                            data-index="${index}"
                            data-field="sets"
                        >

                    </div>

                    <div class="workout-parameter">

                        <label>Powtórzenia</label>

                        <input
                            type="number"
                            min="1"
                            max="500"
                            value="${item.reps}"
                            data-index="${index}"
                            data-field="reps"
                        >

                    </div>

                    <div class="workout-parameter">

                        <label>Ciężar (kg)</label>

                        <input
                            type="number"
                            min="0"
                            max="1000"
                            step="0.5"
                            value="${item.weight}"
                            data-index="${index}"
                            data-field="weight"
                        >

                    </div>

                </div>

            </article>
        `;
    }).join("");
}

// ==========================================
// 8. OBSŁUGA ZMIAN W TRENINGU
// ==========================================

// Dodawanie
addExerciseButton.addEventListener("click", addExerciseToWorkout);

// Usuwanie
workoutItemsContainer.addEventListener("click", (event) => {

    const button = event.target.closest(".remove-workout-exercise");

    if (!button) return;

    const index = Number(button.dataset.index);

    workoutItems.splice(index, 1);

    saveWorkoutDraft();
    renderWorkout();
});

// Zmiana parametrów
workoutItemsContainer.addEventListener("change", (event) => {

    const input = event.target;

    if (!input.matches("input[data-field]")) return;

    const index = Number(input.dataset.index);
    const field = input.dataset.field;

    if (!workoutItems[index]) return;

    let value = Number(input.value);

    if (!Number.isFinite(value)) value = 0;

    if (field === "sets" || field === "reps") {
        value = Math.max(1, Math.floor(value));
    }

    if (field === "weight") {
        value = Math.max(0, value);
    }

    workoutItems[index][field] = value;

    saveWorkoutDraft();
    renderWorkout();
});

// Zmiana nazwy
workoutName.addEventListener("input", saveWorkoutDraft);

// ==========================================
// 9. INICJALIZACJA
// ==========================================

async function initializeApp() {

    try {

        const response = await fetch("data/exercises.json");

        if (!response.ok) {
            throw new Error("Błąd pobierania bazy ćwiczeń.");
        }

        exercises = await response.json();

        // Biblioteka
        populateFilters();
        renderExercises();

        // Kreator
        populateWorkoutSelect();
        loadWorkoutDraft();
        renderWorkout();

    } catch (error) {

        console.error("Błąd inicjalizacji HomeFit:", error);

        if (exerciseList) {

            exerciseList.innerHTML = `
                <div class="placeholder-card">
                    <h2>Nie udało się załadować ćwiczeń</h2>
                    <p>Sprawdź plik data/exercises.json.</p>
                </div>
            `;
        }
    }
}

initializeApp();
