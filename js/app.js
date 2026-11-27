const navigationButtons = document.querySelectorAll(".nav-item");
const sections = document.querySelectorAll(".content-section");
const pageTitle = document.querySelector("#page-title");

navigationButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const targetSection = button.dataset.section;

        navigationButtons.forEach((item) => item.classList.remove("active"));
        sections.forEach((section) => section.classList.remove("active"));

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

async function loadExercises() {
    const exerciseList = document.querySelector("#exercise-list");
    const exerciseCount = document.querySelector("#exercise-count");

    try {
        const response = await fetch("data/exercises.json");

        if (!response.ok) {
            throw new Error(`Nie udało się pobrać danych: ${response.status}`);
        }

        const exercises = await response.json();

        exerciseList.innerHTML = "";
        exerciseCount.textContent = exercises.length;

        exercises.forEach((exercise) => {
            const card = document.createElement("article");
            card.className = "exercise-card";

            card.innerHTML = `
                <span class="exercise-type">${exercise.type}</span>
                <h3>${exercise.name}</h3>
                <p>${exercise.description}</p>
                <small>${exercise.muscleGroup} • ${exercise.equipment}</small>
            `;

            exerciseList.appendChild(card);
        });
    } catch (error) {
        console.error(error);
        exerciseList.innerHTML = `
            <div class="loading-message">
                Nie udało się wczytać ćwiczeń z pliku danych.
            </div>
        `;
        exerciseCount.textContent = "0";
    }
}

loadExercises();
