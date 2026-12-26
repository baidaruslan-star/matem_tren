import { useSyncExternalStore } from "react";
import { ThemeButton } from "./components/ThemeButton";
import { TestPage } from "./pages/TestPage";
import { testIds } from "./services/tests";

// Адреси виду #/test/8/kvadratni-koreni: GitHub Pages не потребує для них налаштувань.
const HOME_URL = "../index.html";
const ROUTE = "#/test/";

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
  const id = hash.startsWith(ROUTE) ? hash.slice(ROUTE.length) : null;
  return (
    <div className="wrap">
      <header className="top">
        <a className="back" href={HOME_URL}>На головну</a>
        <ThemeButton />
      </header>
      {id ? (
        <TestPage key={id} id={id} homeUrl={HOME_URL} />
      ) : (
        <main>
          <h1>Перенесені тести</h1>
          <ul className="list">
            {testIds.map((t) => <li key={t}><a href={ROUTE + t}>{t}</a></li>)}
          </ul>
        </main>
      )}
    </div>
  );
}
