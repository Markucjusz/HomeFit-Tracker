
const navigationButtons = document.querySelectorAll(".nav-item");
const sections = document.querySelectorAll(".content-section");
const pageTitle = document.querySelector("#page-title");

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
