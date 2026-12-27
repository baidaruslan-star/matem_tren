import { useEffect, useState } from "react";
import { AttemptsTable } from "../components/AttemptsTable";
import { Gate, JoinByCode, useAction } from "../components/Gate";
import { fullName } from "../lib/people";
import { useAuth, type Profile } from "../services/auth";
import { myAttempts } from "../services/groups";
import { call } from "../services/supabase";
import { useLoaded } from "./useLoaded";

function DeleteAccount() {
  const { signOut } = useAuth();
  const [asked, setAsked] = useState(false);
  const { busy, error, run } = useAction();
  if (!asked) return <button className="link" type="button" onClick={() => setAsked(true)}>Видалити акаунт</button>;
  return (
    <div className="warn">
      <p>Акаунт і всі результати зникнуть назавжди, вчитель теж їх не побачить.</p>
      <div className="inline">
        <button
          className="btn ghost sm"
          type="button"
          disabled={busy}
          onClick={() => void run(async () => {
            await call("delete_my_account");
            await signOut();
          })}
        >
          Видалити назавжди
        </button>
        <button className="btn ghost sm" type="button" onClick={() => setAsked(false)}>Залишити</button>
      </div>
      <p className="err" role="alert">{error}</p>
    </div>
  );
}

function Results({ profile }: { profile: Profile }) {
  const attempts = useLoaded(() => myAttempts(profile.id));
  return (
    <>
      <p className="sub">
        {fullName(profile)}
        {profile.group && `, ${profile.group.class_name}, ${profile.group.school}. Вчитель: ${profile.group.teacher}`}
      </p>
      {!profile.group && profile.role === "student" && <div className="panel"><JoinByCode /></div>}
      {attempts === "loading" ? <p role="status">Завантажую результати…</p>
        : typeof attempts === "string" ? <p role="alert">Не вдалося завантажити результати. Онови сторінку.</p>
        : attempts.length ? <AttemptsTable attempts={attempts} />
        : <p>Ти ще не здавав тестів. <a href="#/">Обрати тест</a></p>}
      <DeleteAccount />
    </>
  );
}

export function MePage() {
  useEffect(() => {
    document.title = "Мої результати";
  }, []);
  return (
    <main>
      <h1>Мої результати</h1>
      <Gate reason="Увійди, щоб побачити свої результати.">{(profile) => <Results key={profile.id} profile={profile} />}</Gate>
    </main>
  );
}
