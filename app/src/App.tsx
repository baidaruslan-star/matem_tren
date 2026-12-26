import { useState, useSyncExternalStore } from "react";
import { ThemeButton } from "./components/ThemeButton";
import { NO_FILTERS } from "./lib/catalog";
import { HomePage } from "./pages/HomePage";
import { TestPage } from "./pages/TestPage";
import { TrainerPage } from "./pages/TrainerPage";

// Адреси виду #/test/8/kvadratni-koreni та #/trainer/5/zvychaini-droby: GitHub Pages не потребує для них налаштувань.
const ROUTE = /^#\/(test|trainer)\/(.+)$/;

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

  const route = ROUTE.exec(hash);
  if (!route) return <HomePage filters={filters} onFilters={setFilters} />;

  const id = route[2]!;
  return (
    <div className="wrap">
      <header className="top">
        <a className="back" href="#/">На головну</a>
        <ThemeButton />
      </header>
      {route[1] === "test" ? <TestPage key={id} id={id} /> : <TrainerPage key={id} id={id} />}
    </div>
  );
}
