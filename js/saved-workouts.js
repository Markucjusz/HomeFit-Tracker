(() => {
    const saveButton = document.querySelector("#save-workout-btn");
    const nameInput = document.querySelector("#saved-workout-name");
    const savedList = document.querySelector("#saved-workouts-list");

    if (!saveButton || !nameInput || !savedList) return;

    const STORAGE_KEY = "homefit-saved-workouts";
    let statusMessage;

    function setStatus(message, isError = false) {
        if (!statusMessage) {
            statusMessage = document.createElement("p");
            statusMessage.setAttribute("role", "status");
            savedList.before(statusMessage);
        }

        statusMessage.textContent = message;
        statusMessage.style.color = isError ? "#b42318" : "";
    }

    function getSavedWorkouts() {
        try {
            const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            console.error("Nie udało się odczytać zapisanych planów.", error);
            setStatus("Nie udało się odczytać zapisanych planów.", true);
            return [];
        }
    }

    function renderSavedWorkouts() {
        const plans = getSavedWorkouts();
        savedList.replaceChildren();

        if (plans.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "empty-message";
            emptyMessage.textContent = "Nie masz jeszcze zapisanych planów.";
            savedList.appendChild(emptyMessage);
            return;
        }

        plans.forEach((plan) => {
            if (!plan || typeof plan.name !== "string" || !Array.isArray(plan.items)) return;

            const card = document.createElement("article");
            card.className = "saved-workout-card";

            const title = document.createElement("h4");
            title.textContent = plan.name;

            const count = document.createElement("p");
            count.textContent = `${plan.items.length} ćwiczeń`;

            const loadButton = document.createElement("button");
            loadButton.type = "button";
            loadButton.dataset.action = "load";
            loadButton.dataset.id = String(plan.id);
            loadButton.textContent = "Wczytaj plan";

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.dataset.action = "delete";
            deleteButton.dataset.id = String(plan.id);
            deleteButton.textContent = "Usuń";

            card.append(title, count, loadButton, deleteButton);
            savedList.appendChild(card);
        });
    }

    saveButton.type = "button";
    saveButton.addEventListener("click", () => {
        const name = nameInput.value.trim();

        if (!name) {
            setStatus("Podaj nazwę planu przed zapisaniem.", true);
            nameInput.focus();
            return;
        }

        if (!Array.isArray(workoutItems) || workoutItems.length === 0) {
            setStatus("Dodaj przynajmniej jedno ćwiczenie do treningu.", true);
            return;
        }

        try {
            const plans = getSavedWorkouts();
            plans.push({
                id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                name,
                items: JSON.parse(JSON.stringify(workoutItems))
            });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(plans));
            nameInput.value = "";
            setStatus("Plan treningowy został zapisany.");
            renderSavedWorkouts();
        } catch (error) {
            console.error("Nie udało się zapisać planu.", error);
            setStatus("Nie udało się zapisać planu. Sprawdź dostępne miejsce w pamięci przeglądarki.", true);
        }
    });

    savedList.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const plans = getSavedWorkouts();
        const plan = plans.find((item) => String(item.id) === button.dataset.id);
        if (!plan) return;

        if (button.dataset.action === "load") {
            workoutItems = JSON.parse(JSON.stringify(plan.items));
            workoutName.value = plan.name;
            renderWorkout();
            saveWorkoutDraft();
            setStatus(`Wczytano plan „${plan.name}”.`);
            return;
        }

        if (button.dataset.action === "delete") {
            try {
                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify(plans.filter((item) => String(item.id) !== button.dataset.id))
                );
                setStatus("Plan został usunięty.");
                renderSavedWorkouts();
            } catch (error) {
                console.error("Nie udało się usunąć planu.", error);
                setStatus("Nie udało się usunąć planu.", true);
            }
        }
    });

    renderSavedWorkouts();
})();
