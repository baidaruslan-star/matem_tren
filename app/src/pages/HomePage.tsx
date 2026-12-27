import { useEffect, type PointerEvent, type ReactNode } from "react";
import catalog from "virtual:catalog";
import { Header } from "../components/Header";
import { filterCatalog, NO_FILTERS, type CatalogItem, type Filters } from "../lib/catalog";
import { plural } from "../lib/scoring";
import "../styles/home.css";

const GRADES = [5, 6, 7, 8, 9, 10, 11];
const TRAINER_GRADES = GRADES.filter((g) => catalog.some((item) => item.trainer && item.grade === g));
const SUBJECTS = ["Математика", "Алгебра", "Геометрія"] as const;
const HUES: Record<number, number> = { 5: 195, 6: 160, 7: 45, 8: 15, 9: 340, 10: 270, 11: 230 };
const STEPS = [
  "Увійди через Google за посиланням від вчителя",
  "Розв’язуй завдання, поки йде таймер",
  "Натисни «Завершити», щоб надіслати результат",
];

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button className="chip" type="button" aria-pressed={active} onClick={onClick}>{children}</button>;
}

const canTilt = matchMedia("(hover:hover)").matches && !matchMedia("(prefers-reduced-motion:reduce)").matches;

function tilt(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 5}deg`);
  e.currentTarget.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 5}deg`);
}

function resetTilt(e: PointerEvent<HTMLElement>) {
  e.currentTarget.style.setProperty("--rx", "0deg");
  e.currentTarget.style.setProperty("--ry", "0deg");
}

function Card({ item }: { item: CatalogItem }) {
  const content = (
    <>
      <span className="cell" aria-hidden="true">{item.grade}</span>
      <div>
        <h3>{item.title}</h3>
        <div className="meta">
          <span>{item.trainer && "Тренажер, "}{item.grade} клас</span>
          <span>{item.subject}</span>
          {!item.trainer && <span>12 балів</span>}
        </div>
        <span className="go">
          {!item.href ? "Скоро буде" : item.trainer ? "Розпочати тренажер" : "Розпочати тест"}
        </span>
      </div>
    </>
  );
  const style = { "--hue": HUES[item.grade] ?? 220 } as React.CSSProperties;
  return item.href ? (
    <a
      className="card"
      style={style}
      href={item.href}
      onPointerMove={canTilt ? tilt : undefined}
      onPointerLeave={canTilt ? resetTilt : undefined}
    >
      {content}
    </a>
  ) : (
    <div className="card soon" style={style}>{content}</div>
  );
}

interface Props {
  filters: Filters;
  onFilters: (filters: Filters) => void;
}

export function HomePage({ filters, onFilters }: Props) {
  const items = filterCatalog(catalog, filters);
  const set = (change: Partial<Filters>) => onFilters({ ...filters, ...change });

  useEffect(() => {
    document.title = "Тести з математики, 5–11 класи";
  }, []);

  return (
    <div className="home">
      <div className="wrap">
        <Header home />
      </div>
      <section className="hero">
        <div className="wrap">
          <h1>Тести з математики для 5–11 класів</h1>
          <p className="lead">
            <span>Обери тему, розв’яжи завдання до кінця таймера, і результат одразу надійде вчителю.</span>
          </p>
          <button
            className="btn"
            type="button"
            onClick={() => document.getElementById("tests")?.scrollIntoView({ behavior: "smooth" })}
          >
            Обрати тест
          </button>
        </div>
      </section>
      <main className="wrap">
        <ol className="steps">
          {STEPS.map((step, i) => <li className="step" key={step}><b>{i + 1}</b><p>{step}</p></li>)}
        </ol>
        <section id="tests" aria-labelledby="t-title">
          <h2 id="t-title">Усі тести</h2>
          <div className="tools">
            <input
              className="search"
              type="search"
              placeholder="Знайти тему, наприклад «степінь»"
              aria-label="Пошук тесту за темою"
              autoComplete="off"
              value={filters.query}
              onChange={(e) => set({ query: e.target.value })}
            />
            <div className="row" role="group" aria-label="Клас">
              <span className="lab">Клас</span>
              <Chip active={filters.grade === null} onClick={() => set({ grade: null, trainers: false })}>Усі</Chip>
              {GRADES.map((g) => (
                <Chip
                  key={g}
                  active={filters.grade === g && !filters.trainers}
                  onClick={() => set({ grade: g, trainers: false })}
                >
                  {g} клас
                </Chip>
              ))}
              {TRAINER_GRADES.map((g) => (
                <Chip
                  key={`trainer-${g}`}
                  active={filters.grade === g && filters.trainers}
                  onClick={() => set({ grade: g, trainers: true })}
                >
                  Тренажери {g} клас
                </Chip>
              ))}
            </div>
            <div className="row" role="group" aria-label="Предмет">
              <span className="lab">Предмет</span>
              <Chip active={filters.subject === null} onClick={() => set({ subject: null })}>Усі</Chip>
              {SUBJECTS.map((s) => (
                <Chip key={s} active={filters.subject === s} onClick={() => set({ subject: s })}>{s}</Chip>
              ))}
            </div>
          </div>
          <p className="count" aria-live="polite">
            {items.length > 0 && `Знайдено: ${items.length} ${plural(items.length, ["тест", "тести", "тестів"])}`}
          </p>
          {items.length > 0 ? (
            <ul className="grid">
              {items.map((item) => (
                <li key={`${item.grade}-${item.trainer}-${item.href ?? item.title}`}><Card item={item} /></li>
              ))}
            </ul>
          ) : (
            <div className="empty">
              <p>За цим запитом тестів немає. Спробуй іншу тему чи клас.</p>
              <button className="chip" type="button" onClick={() => onFilters(NO_FILTERS)}>Скинути фільтри</button>
            </div>
          )}
        </section>
      </main>
      <footer className="footer">
        <div className="wrap">
          Сайт вчителя математики Байди Руслана Петровича. <a href="#/welcome">Вчителям: створити групу</a>{" "}
          <a href="#/privacy">Які дані ми зберігаємо</a>
        </div>
      </footer>
    </div>
  );
}
