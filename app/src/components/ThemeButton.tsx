import { useEffect, useState } from "react";

type Theme = "light" | "dark";
const KEY = "theme"; // той самий ключ, що й на старих сторінках

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // сховище недоступне
  }
  return matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light";
}

export function ThemeButton() {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // сховище недоступне
    }
  }

  return (
    <button className="theme" type="button" aria-label="Змінити тему оформлення" onClick={toggle}>
      <span className="wide-only">{theme === "dark" ? "Світла тема" : "Темна тема"}</span>
      <span className="narrow-only" aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
    </button>
  );
}
