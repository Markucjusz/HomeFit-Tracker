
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

// Ładowanie biblioteki ćwiczeń
async function loadExercises() {
    const exerciseList = document.querySelector("#exercise-list");
    const exerciseCount = document.querySelector("#exercise-count");

    if (!exerciseList) return;

    try {
        const response = await fetch("data/exercises.json");

        if (!response.ok) {
            throw new Error("Błąd pobierania bazy ćwiczeń.");
        }

        const exercises = await response.json();

        exerciseCount.textContent = exercises.length;

        exerciseList.innerHTML = exercises.map((exercise) => {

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

    } catch (error) {
        exerciseList.innerHTML = `
            <div class="placeholder-card">
                <h2>Nie udało się załadować ćwiczeń</h2>
                <p>Sprawdź plik data/exercises.json.</p>
            </div>
        `;

        console.error(error);
    }
}

loadExercises();
