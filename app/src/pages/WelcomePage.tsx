import { useEffect } from "react";
import { Gate, JoinByCode } from "../components/Gate";
import type { Profile } from "../services/auth";

function Ready({ profile }: { profile: Profile }) {
  const target = profile.role === "teacher" ? "#/teacher" : profile.group ? "#/" : null;
  useEffect(() => {
    // replace: кнопка «Назад» не має повертати на проміжну сторінку.
    if (target) window.location.replace(target);
  }, [target]);
  return target ? null : <div className="panel"><JoinByCode /></div>;
}

export function WelcomePage() {
  useEffect(() => {
    document.title = "Вхід";
  }, []);
  return (
    <main>
      <h1>Вхід</h1>
      <Gate reason="Увійди, щоб проходити тести або створити групу для своїх учнів.">
        {(profile) => <Ready profile={profile} />}
      </Gate>
    </main>
  );
}
