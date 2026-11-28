
const navigationButtons = document.querySelectorAll(".nav-item");
const sections = document.querySelectorAll(".content-section");
const pageTitle = document.querySelector("#page-title");

// Nawigacja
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

// Bezpieczne wyświetlanie tekstu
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

// Ładowanie biblioteki i filtrów
async function loadExercises() {

    const exerciseList = document.querySelector("#exercise-list");
    const exerciseCount = document.querySelector("#exercise-count");
    const searchInput = document.querySelector("#exercise-search");
    const muscleFilter = document.querySelector("#muscle-filter");
    const equipmentFilter = document.querySelector("#equipment-filter");
    const resetButton = document.querySelector("#reset-filters");

    if (!exerciseList) return;

    try {

        const response = await fetch("data/exercises.json");

        if (!response.ok) {
            throw new Error("Błąd pobierania bazy ćwiczeń.");
        }

        const exercises = await response.json();

        // Tworzenie list filtrów
        const muscles = [...new Set(
            exercises.map(exercise => exercise.muscleGroup)
        )].sort();

        const equipment = [...new Set(
            exercises.map(exercise => exercise.equipment)
        )].sort();

        muscles.forEach(muscle => {
            const option = document.createElement("option");
            option.value = muscle;
            option.textContent = muscle;
            muscleFilter.appendChild(option);
        });

        equipment.forEach(item => {
            const option = document.createElement("option");
            option.value = item;
            option.textContent = item;
            equipmentFilter.appendChild(option);
        });

        // Wyświetlanie kart
        function renderExercises() {

            const searchTerm = searchInput.value.trim().toLowerCase();
            const selectedMuscle = muscleFilter.value;
            const selectedEquipment = equipmentFilter.value;

            const filteredExercises = exercises.filter(exercise => {

                const matchesSearch = exercise.name
                    .toLowerCase()
                    .includes(searchTerm);

                const matchesMuscle = !selectedMuscle ||
                    exercise.muscleGroup === selectedMuscle;

                const matchesEquipment = !selectedEquipment ||
                    exercise.equipment === selectedEquipment;

                return matchesSearch &&
                    matchesMuscle &&
                    matchesEquipment;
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

            exerciseList.innerHTML = filteredExercises.map(exercise => {

                const instructions = (exercise.instructions || [])
                    .map(instruction =>
                        `<li>${escapeHTML(instruction)}</li>`
                    )
                    .join("");

                const secondaryMuscles = (exercise.secondaryMuscles || [])
                    .map(muscle => escapeHTML(muscle))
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
                                <span class="meta-label">
                                    Grupa mięśniowa
                                </span>
                                <span>
                                    ${escapeHTML(exercise.muscleGroup)}
                                </span>
                            </div>

                            <div>
                                <span class="meta-label">Sprzęt</span>
                                <span>
                                    ${escapeHTML(exercise.equipment)}
                                </span>
                            </div>
                        </div>

                        <div class="exercise-secondary">
                            <span class="meta-label">
                                Dodatkowo angażuje
                            </span>

                            <span>
                                ${secondaryMuscles || "Brak"}
                            </span>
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

        // Reakcja na filtry
        searchInput.addEventListener("input", renderExercises);
        muscleFilter.addEventListener("change", renderExercises);
        equipmentFilter.addEventListener("change", renderExercises);

        // Reset filtrów
        resetButton.addEventListener("click", () => {
            searchInput.value = "";
            muscleFilter.value = "";
            equipmentFilter.value = "";
            renderExercises();
        });

        // Pierwsze wyświetlenie
        renderExercises();

    } catch (error) {

        exerciseList.innerHTML = `
            <div class="placeholder-card">
                <h2>Nie udało się załadować ćwiczeń</h2>
                <p>Sprawdź plik data/exercises.json.</p>
            </div>
        `;

        console.error("Błąd biblioteki:", error);
    }
}

loadExercises();
