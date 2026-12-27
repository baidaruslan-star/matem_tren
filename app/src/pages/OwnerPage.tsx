import { useEffect, useState } from "react";
import { Gate, useAction } from "../components/Gate";
import { downloadCsv } from "../lib/csv";
import { formatDateTime } from "../lib/format";
import { fullName } from "../lib/people";
import { listTeachers, loadEverything, type Teacher } from "../services/groups";
import { call } from "../services/supabase";
import { GroupList } from "./TeacherPage";
import { useReload } from "./useReload";

const day = (iso: string | null) => (iso ? formatDateTime(new Date(iso)).slice(0, 10) : "–");

/** Чотири файли: вчителі, групи, учні, спроби. id дають змогу зв'язати їх між собою. */
async function downloadEverything() {
  const { teachers, groups, students, attempts } = await loadEverything();
  const files = {
    "Вчителі": [["id", "Прізвище", "Ім’я", "Пошта", "Зареєстровано"],
      ...teachers.map((t) => [t.id, t.last_name, t.first_name, t.email, t.created_at])],
    "Групи": [["id", "id вчителя", "Школа", "Клас", "Архів"],
      ...groups.map((g) => [g.id, g.teacher_id, g.school, g.class_name, g.archived ? "так" : "ні"])],
    "Учні": [["id", "id групи", "Прізвище", "Ім’я"],
      ...students.map((s) => [s.id, s.group_id, s.last_name, s.first_name])],
    "Спроби": [["id", "id учня", "id групи", "id тесту", "Тема", "Клас", "Бал", "Бали за завдання", "Секунд", "Здано"],
      ...attempts.map((a) => [a.id, a.student_id, a.group_id, a.test_id, a.topic, a.grade, a.score,
        a.points.join(" "), a.duration_s, a.finished_at])],
  };
  const date = new Date().toISOString().slice(0, 10);
  for (const [name, rows] of Object.entries(files)) {
    downloadCsv(`${date} ${name}`, rows);
    // Без паузи браузер зберігає лише частину файлів.
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
}

function TeacherRow({ teacher, reload }: { teacher: Teacher; reload: () => Promise<void> }) {
  const [asked, setAsked] = useState(false);
  const { busy, error, run } = useAction();
  const setBlocked = (blocked: boolean) => void run(async () => {
    await call("set_blocked", { p_teacher: teacher.id, p_blocked: blocked });
    await reload();
    setAsked(false);
  });
  return (
    <tr>
      <th scope="row">
        <a href={`#/owner/teacher/${teacher.id}`}>{fullName(teacher)}</a>
        <small>{teacher.email}</small>
      </th>
      <td className="n">{teacher.groups}</td>
      <td className="n">{teacher.students}</td>
      <td className="n">{teacher.attempts}</td>
      <td className="n">{day(teacher.last_attempt)}</td>
      <td className="n">{day(teacher.created_at)}</td>
      <td>
        {teacher.is_owner ? "Власник"
          : teacher.blocked ? <button className="btn ghost sm" type="button" disabled={busy} onClick={() => setBlocked(false)}>Розблокувати</button>
          : asked ? <button className="btn ghost sm" type="button" disabled={busy} onClick={() => setBlocked(true)}>Точно заблокувати?</button>
          : <button className="btn ghost sm" type="button" onClick={() => setAsked(true)}>Заблокувати</button>}
        {error && <p className="err" role="alert">{error}</p>}
      </td>
    </tr>
  );
}

function Dashboard({ teacherId }: { teacherId?: string }) {
  const [teachers, reload] = useReload(listTeachers);
  const [query, setQuery] = useState("");
  const { busy, error, run } = useAction();
  if (teachers === "loading") return <p role="status">Завантажую…</p>;
  if (typeof teachers === "string") return <p role="alert">Не вдалося завантажити дані. Перевір інтернет і онови сторінку.</p>;

  if (teacherId) {
    const teacher = teachers.find((t) => t.id === teacherId);
    if (!teacher) return <p role="alert">Такого вчителя немає.</p>;
    return (
      <>
        <p className="sub"><a href="#/owner">Усі вчителі</a> / {fullName(teacher)}, {teacher.email}</p>
        <GroupList key={teacher.id} teacherId={teacher.id} canCreate={false} />
      </>
    );
  }

  const sum = (key: "groups" | "students" | "attempts") => teachers.reduce((n, t) => n + t[key], 0);
  const q = query.trim().toLowerCase();
  const found = teachers.filter((t) => `${fullName(t)} ${t.email ?? ""}`.toLowerCase().includes(q));
  return (
    <>
      <dl className="totals">
        <div><dt>Вчителі</dt><dd>{teachers.length}</dd></div>
        <div><dt>Групи</dt><dd>{sum("groups")}</dd></div>
        <div><dt>Учні</dt><dd>{sum("students")}</dd></div>
        <div><dt>Спроби</dt><dd>{sum("attempts")}</dd></div>
      </dl>
      <div className="bar-row">
        <input type="text" placeholder="Ім’я або пошта вчителя" aria-label="Пошук вчителя" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn ghost sm" type="button" disabled={busy} onClick={() => void run(downloadEverything)}>
          {busy ? "Готую файли…" : "Завантажити всі дані"}
        </button>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["Вчитель", "Групи", "Учні", "Спроби", "Остання спроба", "Зареєстровано", "Доступ"].map((h) => <th scope="col" key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>{found.map((t) => <TeacherRow key={t.id} teacher={t} reload={reload} />)}</tbody>
        </table>
      </div>
      {!found.length && <p>Нічого не знайдено.</p>}
    </>
  );
}

export default function OwnerPage({ teacherId }: { teacherId?: string }) {
  useEffect(() => {
    document.title = "Адмін";
  }, []);
  return (
    <main>
      <h1>Адмін</h1>
      <Gate reason="Увійди як власник сайту.">
        {(profile) => (profile.is_owner ? <Dashboard key={profile.id} teacherId={teacherId} /> : <p role="alert">Цей розділ лише для власника сайту.</p>)}
      </Gate>
    </main>
  );
}
