(() => {
  const status = document.getElementById("network-status");
  const installButton = document.getElementById("install-app-btn");
  let installPrompt = null;

  function updateNetworkStatus() {
    if (!status) return;
    const online = navigator.onLine;
    status.textContent = online ? "Online" : "Tryb offline";
    status.classList.toggle("is-offline", !online);
  }

  window.addEventListener("online", updateNetworkStatus);
  window.addEventListener("offline", updateNetworkStatus);
  updateNetworkStatus();

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    if (installButton) installButton.hidden = false;
  });

  if (installButton) {
    installButton.addEventListener("click", async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      installButton.hidden = true;
    });
  }

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    if (installButton) installButton.hidden = true;
  });

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((error) => {
        console.error("HomeFit: nie udało się zarejestrować Service Workera.", error);
      });
    });
  }
})();
