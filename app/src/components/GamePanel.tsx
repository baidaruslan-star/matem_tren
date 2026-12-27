import { DAILY_GOAL, RANKS, type Summary } from "../lib/game";
import { plural } from "../lib/scoring";
import { useAuth } from "../services/auth";
import { useGame } from "../services/game";
import "../styles/game.css";

/** Звання, досвід, ціль на сьогодні й серія днів */
export function GameStrip({ summary }: { summary: Summary }) {
  const rank = RANKS[summary.rank]!;
  const next = RANKS[summary.rank + 1];
  const today = Math.min(summary.today, DAILY_GOAL);
  return (
    <div className="game-strip">
      <div className="rank">
        <span className="rank-cell" aria-hidden="true">{summary.rank + 1}</span>
        <div>
          <b>{rank.name}</b>
          <progress max={next ? next.from - rank.from : 1} value={next ? summary.xp - rank.from : 1} aria-label="Поступ до наступного звання" />
          <small>{next ? `Досвід: ${summary.xp}. До звання «${next.name}»: ${next.from - summary.xp}` : `Досвід: ${summary.xp}. Найвище звання!`}</small>
        </div>
      </div>
      <div>
        <b>{summary.today >= DAILY_GOAL ? "Ціль на сьогодні виконано" : `Сьогодні ${summary.today} з ${DAILY_GOAL}`}</b>
        <span className="ticks" aria-hidden="true">
          {Array.from({ length: DAILY_GOAL }, (_, i) => <i key={i} className={i < today ? "on" : undefined} />)}
        </span>
        <small>
          {summary.streak > 0
            ? `Серія: ${summary.streak} ${plural(summary.streak, ["день", "дні", "днів"])}`
            : "Виконай ціль, щоб почати серію днів"}
        </small>
      </div>
    </div>
  );
}

export function GamePanel() {
  const { summary, effects, setEffects } = useGame();
  const auth = useAuth();
  if (!summary) return null;
  const earned = summary.badges.filter((b) => b.earned).length;
  return (
    <section className="game" aria-labelledby="g-title">
      <h2 className="part" id="g-title">Мій поступ</h2>
      <GameStrip summary={summary} />
      <h3>Відзнаки: {earned} з {summary.badges.length}</h3>
      <ul className="badges">
        {summary.badges.map((b) => (
          <li key={b.id} className={b.earned ? "earned" : undefined}>
            <span className="badge" aria-hidden="true">{b.sign}</span>
            <div>
              <b>{b.name}</b>
              <small>{b.how}{b.earned && ". Є!"}</small>
            </div>
          </li>
        ))}
      </ul>
      <label className="effects">
        <input type="checkbox" checked={effects} onChange={(e) => setEffects(e.target.checked)} /> Святкова анімація
      </label>
      <details>
        <summary>Як це працює</summary>
        <ul>
          <li>Тренажер: від 10 до 25 досвіду за завдання без підказок, що вищий рівень, то більше. За інші розв’язані завдання 3.</li>
          <li>Тест: 10 досвіду за кожен бал найкращого результату.</li>
          <li>Зірки за тест: 4, 7 і 10 балів. Зірки за тренажер ростуть від завдань без підказок, на вищому рівні швидше.</li>
          <li>Ціль на день: {DAILY_GOAL} завдань або балів у тестах. Один пропущений день серію не перериває.</li>
          <li>На оцінки це не впливає.</li>
        </ul>
      </details>
      <p className="hint">
        Поступ у тренажерах зберігається в цьому браузері.
        {auth.status !== "ready" && " Увійди, щоб додати до нього тести."}
      </p>
    </section>
  );
}
