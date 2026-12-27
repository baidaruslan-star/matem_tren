import { useEffect, useState } from "react";
import { CopyButton, Gate, useAction } from "../components/Gate";
import { formatDateTime } from "../lib/format";
import { plural } from "../lib/scoring";
import type { Profile } from "../services/auth";
import { createGroup, joinLink, listGroups, type GroupSummary } from "../services/groups";
import { useReload } from "./useReload";

export interface GroupName {
  school: string;
  class_name: string;
}

export function GroupForm({ initial, submit, onSubmit }: {
  initial: GroupName;
  submit: string;
  onSubmit: (group: GroupName) => Promise<unknown>;
}) {
  const [group, setGroup] = useState<GroupName>(initial);
  const { busy, error, run } = useAction();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await onSubmit({ school: group.school.trim(), class_name: group.class_name.trim() });
          setGroup({ ...group, class_name: initial.class_name }); // наступний клас зазвичай у тій самій школі
        });
      }}
    >
      <div className="fields two">
        <label className="f">
          Школа
          <input type="text" maxLength={120} value={group.school} onChange={(e) => setGroup({ ...group, school: e.target.value })} />
        </label>
        <label className="f">
          Клас або група
          <input type="text" maxLength={40} placeholder="8-А" value={group.class_name} onChange={(e) => setGroup({ ...group, class_name: e.target.value })} />
        </label>
      </div>
      <button className="btn sm" type="submit" disabled={busy || !group.school.trim() || !group.class_name.trim()}>{submit}</button>
      <p className="err" role="alert">{error}</p>
    </form>
  );
}

function GroupCard({ group }: { group: GroupSummary }) {
  return (
    <li className="panel group">
      <div>
        <h3><a href={`#/teacher/group/${group.id}`}>{group.class_name}</a></h3>
        <p className="hint">{group.school}</p>
        <p>
          {group.students} {plural(group.students, ["учень", "учні", "учнів"])},{" "}
          {group.attempts} {plural(group.attempts, ["спроба", "спроби", "спроб"])}
          {group.last_attempt && `, остання ${formatDateTime(new Date(group.last_attempt)).slice(0, -3)}`}
        </p>
      </div>
      {!group.archived && (group.join_open
        ? <div><CopyButton text={joinLink(group.join_code)}>Скопіювати посилання для учнів</CopyButton></div>
        : <p className="hint">Набір закрито</p>)}
    </li>
  );
}

export function GroupList({ teacherId, canCreate }: { teacherId: string; canCreate: boolean }) {
  const [groups, reload] = useReload(() => listGroups(teacherId));
  if (groups === "loading") return <p role="status">Завантажую групи…</p>;
  if (typeof groups === "string") return <p role="alert">Не вдалося завантажити групи. Перевір інтернет і онови сторінку.</p>;
  const active = groups.filter((g) => !g.archived);
  const archived = groups.filter((g) => g.archived);
  return (
    <>
      {active.length > 0 && <ul className="groups">{active.map((g) => <GroupCard key={g.id} group={g} />)}</ul>}
      {!active.length && !canCreate && <p>Активних груп немає.</p>}
      {canCreate && (
        <section className="panel">
          <h2 className="part">Нова група</h2>
          {!groups.length && <p>Створи групу для класу й надішли учням посилання. Вони увійдуть через Google і з’являться тут.</p>}
          <GroupForm
            initial={{ school: groups[0]?.school ?? "", class_name: "" }}
            submit="Створити групу"
            onSubmit={async (group) => {
              await createGroup(group);
              await reload();
            }}
          />
        </section>
      )}
      {archived.length > 0 && (
        <details>
          <summary>Архів ({archived.length})</summary>
          <ul className="groups">{archived.map((g) => <GroupCard key={g.id} group={g} />)}</ul>
        </details>
      )}
    </>
  );
}

/** Повідомлення замість кабінету для тих, кому він недоступний. */
export function teacherProblem(profile: Profile): string | null {
  if (profile.role !== "teacher") return "Цей розділ лише для вчителів.";
  return profile.blocked ? "Доступ до кабінету закрито. Звернися до власника сайту." : null;
}

export default function TeacherPage() {
  useEffect(() => {
    document.title = "Мої групи";
  }, []);
  return (
    <main>
      <h1>Мої групи</h1>
      <Gate reason="Увійди, щоб керувати групами й бачити результати учнів.">
        {(profile) => {
          const problem = teacherProblem(profile);
          return problem ? <p role="alert">{problem}</p> : <GroupList key={profile.id} teacherId={profile.id} canCreate />;
        }}
      </Gate>
    </main>
  );
}
