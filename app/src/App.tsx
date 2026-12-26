import { useState, useSyncExternalStore } from "react";
import { ThemeButton } from "./components/ThemeButton";
import { NO_FILTERS } from "./lib/catalog";
import { HomePage } from "./pages/HomePage";
import { TestPage } from "./pages/TestPage";

// Адреси виду #/test/8/kvadratni-koreni: GitHub Pages не потребує для них налаштувань.
const TEST_ROUTE = "#/test/";

function useHash() {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener("hashchange", notify);
      return () => window.removeEventListener("hashchange", notify);
    },
    () => window.location.hash,
  );
}

export function App() {
  const hash = useHash();
  // Живуть тут, щоб не скидатися після повернення з тесту.
  const [filters, setFilters] = useState(NO_FILTERS);

  if (!hash.startsWith(TEST_ROUTE)) return <HomePage filters={filters} onFilters={setFilters} />;

  const id = hash.slice(TEST_ROUTE.length);
  return (
    <div className="wrap">
      <header className="top">
        <a className="back" href="#/">На головну</a>
        <ThemeButton />
      </header>
      <TestPage key={id} id={id} />
    </div>
  );
}
