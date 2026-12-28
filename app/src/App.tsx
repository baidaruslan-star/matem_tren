import { lazy, Suspense, useState, useSyncExternalStore, type ReactNode } from "react";
import { Header } from "./components/Header";
import { parseRoute, type Route } from "./lib/route";
import { HomePage } from "./pages/HomePage";
import { JoinPage } from "./pages/JoinPage";
import { MePage } from "./pages/MePage";
import { PrivacyPage } from "./pages/PrivacyPage";
import { TestPage } from "./pages/TestPage";
import { TrainerPage } from "./pages/TrainerPage";
import { WelcomePage } from "./pages/WelcomePage";
import { readFilters, saveFilters } from "./services/filters";

// Кабінети потрібні лише вчителям, тож учні їхнього коду не завантажують.
const TeacherPage = lazy(() => import("./pages/TeacherPage"));
const GroupPage = lazy(() => import("./pages/GroupPage"));
const OwnerPage = lazy(() => import("./pages/OwnerPage"));

// Адреси виду #/test/8/kvadratni-koreni: GitHub Pages не потребує для них налаштувань.
function useHash() {
  return useSyncExternalStore(
    (notify) => {
      window.addEventListener("hashchange", notify);
      return () => window.removeEventListener("hashchange", notify);
    },
    () => window.location.hash,
  );
}

function page(route: Exclude<Route, { page: "home" }>): ReactNode {
  switch (route.page) {
    case "test": return <TestPage key={route.id} id={route.id} />;
    case "trainer": return <TrainerPage key={route.id} id={route.id} />;
    case "join": return <JoinPage key={route.id} code={route.id} />;
    case "welcome": return <WelcomePage />;
    case "me": return <MePage />;
    case "privacy": return <PrivacyPage />;
    case "teacher": return <TeacherPage />;
    case "group": return <GroupPage key={route.id} id={route.id} student={route.student} />;
    case "owner": return <OwnerPage />;
    case "owner-teacher": return <OwnerPage teacherId={route.id} />;
  }
}

const WIDE: Route["page"][] = ["teacher", "group", "owner", "owner-teacher", "me"];

export function App() {
  const route = parseRoute(useHash());
  // Живуть тут, щоб не скидатися після повернення з тесту.
  const [filters, setFilters] = useState(readFilters);

  if (route.page === "home") {
    return (
      <HomePage
        filters={filters}
        onFilters={(next) => {
          setFilters(next);
          saveFilters(next);
        }}
      />
    );
  }
  return (
    <div className={`wrap${WIDE.includes(route.page) ? " wide" : ""}`}>
      <Header />
      <Suspense fallback={<p role="status">Завантажую…</p>}>{page(route)}</Suspense>
    </div>
  );
}
