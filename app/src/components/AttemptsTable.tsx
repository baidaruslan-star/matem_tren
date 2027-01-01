import { useState } from "react";
import { formatClock, formatDateTime } from "../lib/format";
import type { AttemptRow } from "../lib/grades";
import { sumPoints } from "../lib/scoring";

const STEP = 100;

interface Props {
  attempts: AttemptRow[];
  /** Ім'я учня; без нього стовпця немає */
  studentName?: (id: string) => string;
}

export function AttemptsTable({ attempts, studentName }: Props) {
  const [shown, setShown] = useState(STEP);
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {studentName && <th scope="col">Учень</th>}
              <th scope="col">Тест</th>
              <th scope="col">Бал</th>
              <th scope="col">За завдання</th>
              <th scope="col">Час</th>
              <th scope="col">Здано</th>
            </tr>
          </thead>
          <tbody>
            {attempts.slice(0, shown).map((a) => (
              <tr key={a.id}>
                {studentName && <th scope="row">{studentName(a.student_id)}</th>}
                <td><a href={`#/test/${a.test_id}`}>{a.topic}</a>, {a.grade} клас</td>
                <td className="n"><b>{sumPoints(a.points)}</b> з {a.points.length}</td>
                <td>
                  <span className="dots" role="img" aria-label={a.points.map((p, i) => `${i + 1}: ${p}`).join(", ")}>
                    {a.points.map((p, i) => <i key={i} className={p ? "y" : ""} title={`${i + 1}`} />)}
                  </span>
                </td>
                <td className="n">{formatClock(a.duration_s)}</td>
                <td className="n">{formatDateTime(new Date(a.finished_at)).slice(0, -3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {attempts.length > shown && (
        <p><button className="btn ghost sm" type="button" onClick={() => setShown(shown + STEP)}>Показати ще</button></p>
      )}
    </>
  );
}
