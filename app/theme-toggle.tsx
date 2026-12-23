"use client";

function setTheme(theme: "light" | "dark") {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // Stockage indisponible : le choix vaut pour cette visite seulement.
  }
}

export function ThemeToggle() {
  return (
    <div className="theme-toggle" role="group" aria-label="Thème">
      <button
        type="button"
        data-choice="light"
        aria-label="Thème clair"
        title="Thème clair"
        onClick={() => setTheme("light")}
      >
        ☀
      </button>
      <button
        type="button"
        data-choice="dark"
        aria-label="Thème sombre"
        title="Thème sombre"
        onClick={() => setTheme("dark")}
      >
        ☾
      </button>
    </div>
  );
}
