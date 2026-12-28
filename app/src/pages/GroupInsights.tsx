import { useState } from "react";
import { AttemptsTable } from "../components/AttemptsTable";
import { FiguresContext, Formula } from "../components/Formula";
import { ScoreChart } from "../components/ScoreChart";
import { formatDateTime } from "../lib/format";
import type { AttemptRow, Student } from "../lib/grades";
import { formatAverage, overview, studentStats, taskStats, testStats, type TestStats } from "../lib/insights";
import { fullName } from "../lib/people";
import { plural } from "../lib/scoring";
import { variantCount } from "../lib/variants";
import type { GroupData } from "../services/groups";
import { loadTest } from "../services/tests";
import { useLoaded } from "./useLoaded";

export const studentHref = (groupId: string, studentId: string) => `#/teacher/group/${groupId}/student/${studentId}`;
export const membersOf = (data: GroupData) => data.students.filter((s) => s.group_id === data.group.id);

function Names({ groupId, students }: { groupId: string; students: Student[] }) {
  return (
    <ul className="names">
      {students.map((s) => <li key={s.id}><a href={studentHref(groupId, s.id)}>{fullName(s)}</a></li>)}
    </ul>
  );
}

function Meter({ value, max }: { value: number; max: number }) {
  return <span className="meter" aria-hidden="true"><i style={{ width: `${(value / max) * 100}%` }} /></span>;
}

export function OverviewTab({ data, onTest }: { data: GroupData; onTest: (id: string) => void }) {
  const [now] = useState(() => Date.now());
  const view = overview(membersOf(data), data.attempts, now);
  if (!view.members) return <p>У групі ще немає учнів. Надішли їм посилання.</p>;
  return (
    <>
      <dl className="totals">
        <div><dt>Здали хоча б один тест</dt><dd>{view.active} <small>з {view.members}</small></dd></div>
        <div><dt>Середній бал</dt><dd>{formatAverage(view.average)}</dd></div>
        <div><dt>Спроб за 7 днів</dt><dd>{view.week}</dd></div>
      </dl>
      <div className="columns">
        <section className="panel" aria-labelledby="o-attention">
          <h2 className="part" id="o-attention">Потребують уваги</h2>
          {!view.low.length && !view.idle.length && <p>Усі здають тести, і ні в кого середній бал не нижчий за 4.</p>}
          {view.low.length > 0 && (
            <>
              <h3>Середній бал нижчий за 4</h3>
              <ul className="names">
                {view.low.map((s) => (
                  <li key={s.student.id}><a href={studentHref(data.group.id, s.student.id)}>{fullName(s.student)}</a> <b>{formatAverage(s.average)}</b></li>
                ))}
              </ul>
            </>
          )}
          {view.idle.length > 0 && (
            <>
              <h3>Ще не здавали тестів</h3>
              <Names groupId={data.group.id} students={view.idle} />
            </>
          )}
        </section>
        <section className="panel" aria-labelledby="o-hard">
          <h2 className="part" id="o-hard">Найважчі теми</h2>
          {view.tests.length ? (
            <>
              <p className="hint">Середній бал за першу спробу, із 12.</p>
              <ul className="ranking">
                {view.tests.slice(0, 5).map((t) => (
                  <li key={t.id}>
                    <button className="link" type="button" onClick={() => onTest(t.id)}>{t.topic}</button>
                    <Meter value={t.first} max={12} />
                    <b>{formatAverage(t.first)}</b>
                  </li>
                ))}
              </ul>
            </>
          ) : <p>Поки що ніхто не здав жодного тесту.</p>}
        </section>
      </div>
    </>
  );
}

function TestDetails({ stats, attempts, groupId }: { stats: TestStats; attempts: AttemptRow[]; groupId: string }) {
  const loaded = useLoaded(() => loadTest(stats.id));
  const view = typeof loaded === "object" ? taskStats(loaded.test, attempts) : null;
  return (
    <>
      <dl className="totals">
        <div><dt>Здали</dt><dd>{stats.passed} <small>з {stats.passed + stats.missing.length}</small></dd></div>
        <div><dt>Середній бал першої спроби</dt><dd>{formatAverage(stats.first)}</dd></div>
        <div><dt>Середній найкращий бал</dt><dd>{formatAverage(stats.best)}</dd></div>
      </dl>
      {stats.missing.length > 0 && (
        <section className="panel stack" aria-labelledby="t-missing">
          <h2 className="part" id="t-missing">Ще не здали</h2>
          <Names groupId={groupId} students={stats.missing} />
        </section>
      )}
      <section aria-labelledby="t-tasks">
        <h2 className="part" id="t-tasks">Завдання від найважчого</h2>
        {loaded === "loading" ? <p role="status">Завантажую завдання…</p>
          : typeof loaded === "string" ? <p role="alert">Не вдалося завантажити завдання цього тесту.</p>
          : !view?.count ? <p>Тест змінено після здачі, тому за завданнями результатів немає.</p>
          : (
            <FiguresContext value={loaded.figures}>
              <p className="hint">Частка здобутих балів у перших спробах, {view.count} {plural(view.count, ["учень", "учні", "учнів"])}.
                {variantCount(loaded.test) > 1 && " Перша спроба завжди з варіантом 1, його й показано."}</p>
              <ol className="tasks">
                {view.tasks.map((t) => (
                  <li key={t.number}>
                    <span className="num">{t.number}</span>
                    <div className="body"><Formula>{loaded.test.tasks[t.number - 1]!.question}</Formula></div>
                    <div className="rate"><b>{Math.round(t.success * 100)}%</b><Meter value={t.success} max={1} /></div>
                  </li>
                ))}
              </ol>
            </FiguresContext>
          )}
      </section>
    </>
  );
}

export function TestsTab({ data, testId, onTest }: { data: GroupData; testId: string | null; onTest: (id: string) => void }) {
  const tests = testStats(membersOf(data), data.attempts).sort((a, b) => a.topic.localeCompare(b.topic, "uk"));
  const stats = tests.find((t) => t.id === testId) ?? tests[0];
  if (!stats) return <p>Поки що ніхто з учнів групи не здав жодного тесту.</p>;
  const ids = new Set(membersOf(data).map((s) => s.id));
  return (
    <>
      <label className="f pick">
        Тест
        <select value={stats.id} onChange={(e) => onTest(e.target.value)}>
          {tests.map((t) => <option key={t.id} value={t.id}>{t.topic}, {t.id.split("/")[0]} клас</option>)}
        </select>
      </label>
      <TestDetails
        key={stats.id}
        stats={stats}
        groupId={data.group.id}
        attempts={data.attempts.filter((a) => a.test_id === stats.id && ids.has(a.student_id))}
      />
    </>
  );
}

export function StudentView({ data, id }: { data: GroupData; id: string }) {
  const student = data.students.find((s) => s.id === id);
  const back = <p><a href={`#/teacher/group/${data.group.id}`}>До групи {data.group.class_name}</a></p>;
  if (!student) return <>{back}<p role="alert">Такого учня в групі немає.</p></>;
  const attempts = data.attempts.filter((a) => a.student_id === id);
  const stats = studentStats(student, attempts);
  const done = new Set(attempts.map((a) => a.test_id));
  const missing = testStats(membersOf(data), data.attempts).filter((t) => !done.has(t.id));
  return (
    <>
      {back}
      <h1>{fullName(student)}</h1>
      <p className="sub">{data.group.class_name}, {data.group.school}{student.group_id !== data.group.id && ". Уже не в групі"}</p>
      {attempts.length > 0 ? (
        <>
          <dl className="totals">
            <div><dt>Середній найкращий бал</dt><dd>{formatAverage(stats.average)}</dd></div>
            <div><dt>Тестів здано</dt><dd>{stats.tests}</dd></div>
            <div><dt>Спроб</dt><dd>{stats.attempts}</dd></div>
            <div><dt>Остання спроба</dt><dd>{formatDateTime(new Date(stats.last!)).slice(0, 5)}</dd></div>
          </dl>
          <ScoreChart attempts={attempts} />
        </>
      ) : <p>Цей учень ще не здавав тестів.</p>}
      {missing.length > 0 && (
        <section className="panel stack" aria-labelledby="s-missing">
          <h2 className="part" id="s-missing">Група здавала, а цей учень ні</h2>
          <ul className="names">{missing.map((t) => <li key={t.id}>{t.topic}</li>)}</ul>
        </section>
      )}
      {attempts.length > 0 && (
        <>
          <h2 className="part">Усі спроби</h2>
          <AttemptsTable attempts={attempts} />
        </>
      )}
    </>
  );
}
