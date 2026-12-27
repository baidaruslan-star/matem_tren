import { useEffect, useState } from "react";
import { NameForm, SignIn } from "../components/Gate";
import { useAuth } from "../services/auth";
import { call, supabase } from "../services/supabase";
import { useLoaded } from "./useLoaded";

interface Preview {
  id: string;
  school: string;
  class_name: string;
  teacher: string;
}

export function JoinPage({ code }: { code: string }) {
  const auth = useAuth();
  const group = useLoaded(async () => (await call<Preview[]>("group_preview", { p_code: code }))[0] ?? null);
  const [misclick, setMisclick] = useState(false);

  useEffect(() => {
    document.title = "Приєднання до групи";
  }, []);

  if (!supabase) return <p role="alert">Вхід ще не налаштовано.</p>;
  if (group === "loading" || auth.status === "loading") return <p role="status">Завантажую групу…</p>;
  if (group === "missing") return <p role="alert">Це посилання не діє. Попроси у вчителя нове.</p>;
  if (group === "failed" || auth.status === "failed") {
    return <p role="alert">Не вдалося завантажити групу. Перевір інтернет і онови сторінку.</p>;
  }

  const title = `${group.class_name}, ${group.school}`;
  const profile = auth.status === "ready" ? auth.profile : null;
  const old = profile?.group ?? null;

  function content() {
    if (!group || typeof group === "string") return null;
    if (auth.status === "guest" || auth.status === "off") {
      return <SignIn><p>Увійди, щоб приєднатися. Результати тестів бачитиме твій вчитель.</p></SignIn>;
    }
    if (old?.id === group.id) {
      return (
        <div className="panel stack">
          <p>Ти в цій групі. Можна проходити тести.</p>
          <div><a className="btn link-btn" href="#/">Обрати тест</a></div>
        </div>
      );
    }
    if (profile?.role === "teacher" && !misclick) {
      return (
        <div className="panel stack">
          <p>Це посилання для учнів, а ти зареєстрований як вчитель.</p>
          <div><button className="btn ghost" type="button" onClick={() => setMisclick(true)}>Насправді я учень</button></div>
        </div>
      );
    }
    return (
      <div className="panel">
        <NameForm
          initial={profile ?? (auth.status === "new" ? auth.name : { first_name: "", last_name: "" })}
          submit={old ? "Перейти до цієї групи" : "Приєднатися"}
          onSubmit={async ({ first_name, last_name }) => {
            await call("join_group", {
              p_code: code, p_first_name: first_name, p_last_name: last_name, p_move: old !== null,
            });
            await auth.reload();
          }}
        >
          {old && (
            <p className="warn">
              Зараз ти в групі {old.class_name}, {old.school} ({old.teacher}). Після переходу нові результати бачитиме
              інший вчитель, а попередні лишаться в нинішнього.
            </p>
          )}
          <p>Перевір прізвище та ім’я: так тебе побачить вчитель.</p>
        </NameForm>
      </div>
    );
  }

  return (
    <main>
      <h1>{title}</h1>
      <p className="sub">Вчитель: {group.teacher}</p>
      {content()}
    </main>
  );
}
