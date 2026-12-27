import { useAuth } from "../services/auth";
import { ThemeButton } from "./ThemeButton";

function Account() {
  const auth = useAuth();
  if (auth.status === "guest") {
    return <button className="theme" type="button" onClick={() => void auth.signIn()}>Увійти</button>;
  }
  if (auth.status === "new") return <a className="back" href="#/welcome">Завершити реєстрацію</a>;
  if (auth.status !== "ready") return null;
  const { profile } = auth;
  return (
    <>
      {profile.is_owner && <a className="back" href="#/owner">Адмін</a>}
      {profile.role === "teacher"
        ? <a className="back" href="#/teacher">Мої групи</a>
        : <a className="back" href="#/me"><span className="wide-only">Мої </span>результати</a>}
      <button
        className="theme"
        type="button"
        title={`${profile.last_name} ${profile.first_name}`}
        onClick={() => void auth.signOut()}
      >
        Вийти
      </button>
    </>
  );
}

export function Header({ home = false }: { home?: boolean }) {
  return (
    <header className="top">
      {home ? <a className="logo" href="#/">Мате<i>ма</i>тика</a> : <a className="back" href="#/">На головну</a>}
      <nav className="account" aria-label="Акаунт">
        <Account />
        <ThemeButton />
      </nav>
    </header>
  );
}
