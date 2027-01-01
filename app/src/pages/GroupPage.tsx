import { useEffect, useState } from "react";
import { AttemptsTable } from "../components/AttemptsTable";
import { CopyButton, Gate, NameForm, useAction } from "../components/Gate";
import { downloadCsv } from "../lib/csv";
import { formatClock, formatDateTime } from "../lib/format";
import { buildMatrix, byName, type Student } from "../lib/grades";
import { average, formatAverage, scoreLevel } from "../lib/insights";
import { sumPoints } from "../lib/scoring";
import { fullName } from "../lib/people";
import { joinLink, loadGroup, updateGroup, type GroupData } from "../services/groups";
import { call } from "../services/supabase";
import { OverviewTab, studentHref, StudentView, TestsTab } from "./GroupInsights";
import { GroupForm, teacherProblem } from "./TeacherPage";
import { useReload } from "./useReload";
import "../styles/insights.css";

type Reload = () => Promise<void>;

function Settings({ group, reload }: { group: GroupData["group"]; reload: Reload }) {
  const [editing, setEditing] = useState(false);
  const [rotating, setRotating] = useState(false);
  const { busy, error, run } = useAction();
  const change = (action: () => Promise<unknown>) => void run(async () => {
    await action();
    await reload();
  });
  return (
    <section className="panel stack" aria-label="Налаштування групи">
      {group.archived ? <p>Група в архіві: приєднатися до неї не можна.</p>
        : group.join_open ? (
          <div className="inline">
            <code className="join-link">{joinLink(group.join_code)}</code>
            <CopyButton text={joinLink(group.join_code)}>Скопіювати посилання</CopyButton>
          </div>
        ) : <p>Набір закрито: посилання не діє.</p>}
      <div className="inline">
        {!group.archived && (
          <button className="btn ghost sm" type="button" disabled={busy} onClick={() => change(() => updateGroup(group.id, { join_open: !group.join_open }))}>
            {group.join_open ? "Закрити набір" : "Відкрити набір"}
          </button>
        )}
        {!group.archived && group.join_open && !rotating && (
          <button className="btn ghost sm" type="button" onClick={() => setRotating(true)}>Замінити посилання</button>
        )}
        <button className="btn ghost sm" type="button" aria-expanded={editing} onClick={() => setEditing(!editing)}>Змінити назву</button>
        <button className="btn ghost sm" type="button" disabled={busy} onClick={() => change(() => updateGroup(group.id, { archived: !group.archived }))}>
          {group.archived ? "Повернути з архіву" : "До архіву"}
        </button>
      </div>
      {rotating && (
        <div className="warn">
          <p>Старе посилання перестане діяти. Учні, які вже приєдналися, лишаться в групі.</p>
          <div className="inline">
            <button className="btn ghost sm" type="button" disabled={busy} onClick={() => change(async () => {
              await call("rotate_join_code", { p_group: group.id });
              setRotating(false);
            })}>Замінити</button>
            <button className="btn ghost sm" type="button" onClick={() => setRotating(false)}>Скасувати</button>
          </div>
        </div>
      )}
      {editing && (
        <GroupForm
          initial={{ school: group.school, class_name: group.class_name }}
          submit="Зберегти"
          onSubmit={async (name) => {
            await updateGroup(group.id, name);
            await reload();
            setEditing(false);
          }}
        />
      )}
      {error && <p className="err" role="alert">{error}</p>}
    </section>
  );
}

const LEVELS = ["1–3", "4–6", "7–9", "10–12"];

function Grades({ data, name, onTest }: { data: GroupData; name: string; onTest: (id: string) => void }) {
  const { tests, rows } = buildMatrix(data.students, data.attempts);
  if (!tests.length) return <p>Поки що ніхто не здав жодного тесту.</p>;
  return (
    <>
      <div className="bar-row">
        <div>
          <p className="hint">Жирним найкращий бал із 12. Якщо спроб кілька, перед ним бал першої.</p>
          <p className="legend">{LEVELS.map((label, i) => <span key={label}><i className={`l${i}`} />{label}</span>)}</p>
        </div>
        <button
          className="btn ghost sm"
          type="button"
          onClick={() => downloadCsv(`Оцінки ${name}`, [
            ["Учень", ...tests.map((t) => t.topic)],
            ...rows.map((r) => [fullName(r.student), ...r.cells.map((c) => c?.best ?? null)]),
          ])}
        >
          Завантажити CSV
        </button>
      </div>
      <div className="scroll">
        <table className="matrix">
          <thead>
            <tr>
              <th scope="col">Учень</th>
              <th scope="col">Середній</th>
              {tests.map((t) => <th scope="col" key={t.id}><button className="link" type="button" onClick={() => onTest(t.id)}>{t.topic}</button></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ student, cells }) => (
              <tr key={student.id}>
                <th scope="row"><a href={studentHref(data.group.id, student.id)}>{fullName(student)}</a></th>
                <td className="n">{formatAverage(average(cells.flatMap((c) => c?.best ?? [])))}</td>
                {cells.map((c, i) => (
                  <td className={`n${c ? ` l${scoreLevel(c.best)}` : ""}`} key={tests[i]!.id} title={c ? `Спроб: ${c.count}` : undefined}>
                    {c ? <>{c.count > 1 && <small>{c.first} → </small>}<b>{c.best}</b></> : "–"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Середній</th>
              <td />
              {tests.map((t, i) => <td className="n" key={t.id}>{formatAverage(average(rows.flatMap((r) => r.cells[i]?.best ?? [])))}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}

function Attempts({ data, name }: { data: GroupData; name: string }) {
  const [query, setQuery] = useState("");
  const names = new Map(data.students.map((s) => [s.id, fullName(s)]));
  const studentName = (id: string) => names.get(id) ?? "Невідомий учень";
  const q = query.trim().toLowerCase();
  const attempts = data.attempts.filter((a) => `${studentName(a.student_id)} ${a.topic}`.toLowerCase().includes(q));
  if (!data.attempts.length) return <p>Поки що ніхто не здав жодного тесту.</p>;
  return (
    <>
      <div className="bar-row">
        <input type="text" placeholder="Учень або тема" aria-label="Пошук спроб" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button
          className="btn ghost sm"
          type="button"
          disabled={!attempts.length}
          onClick={() => downloadCsv(`Спроби ${name}`, [
            ["Учень", "Тест", "Клас", "Бал", "Максимум", "Час", "Здано", "Бали за завдання"],
            ...attempts.map((a) => [
              studentName(a.student_id), a.topic, a.grade, sumPoints(a.points), a.points.length,
              formatClock(a.duration_s), formatDateTime(new Date(a.finished_at)), a.points.join(" "),
            ]),
          ])}
        >
          Завантажити CSV
        </button>
      </div>
      {attempts.length ? <AttemptsTable attempts={attempts} studentName={studentName} /> : <p>Нічого не знайдено.</p>}
    </>
  );
}

function StudentRow({ student, reload }: { student: Student; reload: Reload }) {
  const [mode, setMode] = useState<"view" | "rename" | "remove">("view");
  const { busy, error, run } = useAction();
  if (mode === "rename") {
    return (
      <li>
        <NameForm
          initial={student}
          submit="Зберегти"
          onSubmit={async ({ first_name, last_name }) => {
            await call("rename_student", { p_student: student.id, p_first_name: first_name, p_last_name: last_name });
            await reload();
            setMode("view");
          }}
        />
      </li>
    );
  }
  return (
    <li>
      <div className="inline">
        <span className="grow">{student.group_id ? <a href={studentHref(student.group_id, student.id)}>{fullName(student)}</a> : fullName(student)}</span>
        {mode === "view" ? (
          <>
            <button className="btn ghost sm" type="button" onClick={() => setMode("rename")}>Виправити ім’я</button>
            <button className="btn ghost sm" type="button" onClick={() => setMode("remove")}>Вилучити</button>
          </>
        ) : (
          <>
            <span>Вилучити з групи? Результати лишаться.</span>
            <button className="btn ghost sm" type="button" disabled={busy} onClick={() => void run(async () => {
              await call("remove_student", { p_student: student.id });
              await reload();
            })}>Так, вилучити</button>
            <button className="btn ghost sm" type="button" onClick={() => setMode("view")}>Скасувати</button>
          </>
        )}
      </div>
      {error && <p className="err" role="alert">{error}</p>}
    </li>
  );
}

function Students({ data, reload }: { data: GroupData; reload: Reload }) {
  const members = data.students.filter((s) => s.group_id === data.group.id).sort(byName);
  const former = data.students.filter((s) => s.group_id !== data.group.id).sort(byName);
  return (
    <>
      {members.length
        ? <ul className="people">{members.map((s) => <StudentRow key={s.id} student={s} reload={reload} />)}</ul>
        : <p>У групі ще немає учнів. Надішли їм посилання.</p>}
      {former.length > 0 && <p className="hint">Здавали тести, але вже не в групі: {former.map(fullName).join(", ")}.</p>}
    </>
  );
}

const TABS = { overview: "Огляд", grades: "Оцінки", tests: "Тести", attempts: "Усі спроби", students: "Учні" };

function GroupView({ id, student }: { id: string; student?: string }) {
  const [data, reload] = useReload(() => loadGroup(id));
  const [tab, setTab] = useState<keyof typeof TABS>("overview");
  const [testId, setTestId] = useState<string | null>(null);
  const openTest = (test: string) => {
    setTestId(test);
    setTab("tests");
  };
  const name = typeof data === "object" ? `${data.group.class_name}, ${data.group.school}` : "Група";
  useEffect(() => {
    document.title = name;
  }, [name]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [student]);

  if (data === "loading") return <p role="status">Завантажую групу…</p>;
  if (data === "missing") return <p role="alert">Такої групи немає або вона належить іншому вчителю.</p>;
  if (data === "failed") return <p role="alert">Не вдалося завантажити групу. Перевір інтернет і онови сторінку.</p>;
  if (student) return <StudentView data={data} id={student} />;
  return (
    <>
      <h1>{data.group.class_name}</h1>
      <p className="sub">{data.group.school}</p>
      <div className="row tabs" role="group" aria-label="Розділ">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((key) => (
          <button className="chip" type="button" key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>{TABS[key]}</button>
        ))}
        <button className="chip" type="button" onClick={() => void reload()}>Оновити</button>
      </div>
      {tab === "overview" && <OverviewTab data={data} onTest={openTest} />}
      {tab === "grades" && <Grades data={data} name={name} onTest={openTest} />}
      {tab === "tests" && <TestsTab data={data} testId={testId} onTest={setTestId} />}
      {tab === "attempts" && <Attempts data={data} name={name} />}
      {tab === "students" && <Students data={data} reload={reload} />}
      {(tab === "overview" || tab === "students") && (
        <>
          <h2 className="part">Посилання й налаштування групи</h2>
          <Settings group={data.group} reload={reload} />
        </>
      )}
    </>
  );
}

export default function GroupPage({ id, student }: { id: string; student?: string }) {
  return (
    <main>
      <Gate reason="Увійди, щоб побачити групу.">
        {(profile) => {
          const problem = teacherProblem(profile);
          return problem ? <p role="alert">{problem}</p> : <GroupView key={profile.id} id={id} student={student} />;
        }}
      </Gate>
    </main>
  );
}
