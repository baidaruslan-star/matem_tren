import { useEffect, type PointerEvent, type ReactNode } from "react";
import catalog from "virtual:catalog";
import { GameStrip } from "../components/GamePanel";
import { CopyButton } from "../components/Gate";
import { Header } from "../components/Header";
import { Stars } from "../components/Stars";
import { Support } from "../components/Support";
import { filterCatalog, gradeOfClass, sectionName, sectionOf, type CatalogItem, type Filters } from "../lib/catalog";
import type { Draft } from "../lib/draft";
import { plural, pluralPoints } from "../lib/scoring";
import { SUPPORT_URL } from "../lib/support";
import { useAuth, type Auth } from "../services/auth";
import { readDraft } from "../services/drafts";
import { siteLink } from "../services/groups";
import { useGame } from "../services/game";
import "../styles/home.css";

const GRADES = [5, 6, 7, 8, 9, 10, 11];
const EXAMS = ["НМТ-2025", "НМТ-2026"] as const;
const EXAM_HUE = 100;
const SUBJECTS = ["Математика", "Алгебра", "Геометрія"] as const;
const HUES: Record<number, number> = { 5: 195, 6: 160, 7: 45, 8: 15, 9: 340, 10: 270, 11: 230 };
const TEST = "#/test/";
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
  const { summary } = useGame();
  const content = (
    <>
      <span className="cell" aria-hidden="true" data-exam={item.exam ? "" : undefined}>{item.exam ? item.exam.split("-")[0] : item.grade}</span>
      <div>
        <h3>{item.title}</h3>
        <div className="meta">
          <span>{item.trainer && "Тренажер, "}{sectionName(sectionOf(item))}</span>
          <span>{item.subject}</span>
          {item.points && <span>{item.points} {pluralPoints(item.points)}</span>}
        </div>
        <span className="go">
          {item.trainer ? "Розпочати тренажер" : "Розпочати тест"}
        </span>
        {summary && <Stars count={summary.stars[item.href] ?? 0} />}
      </div>
    </>
  );
  const style = { "--hue": item.exam ? EXAM_HUE : HUES[item.grade] ?? 220 } as React.CSSProperties;
  return (
    <a
      className="card"
      style={style}
      href={item.href}
      onPointerMove={canTilt ? tilt : undefined}
      onPointerLeave={canTilt ? resetTilt : undefined}
    >
      {content}
    </a>
  );
}

interface Props {
  filters: Filters;
  onFilters: (filters: Filters) => void;
}

const isTeacherAccount = (auth: Auth) => auth.status === "ready" && auth.profile.role === "teacher";

function Grid({ items }: { items: CatalogItem[] }) {
  const auth = useAuth();
  const isTeacher = isTeacherAccount(auth);
  return (
    <ul className="grid">
      {items.map((item) => (
        <li key={`${item.grade}-${item.trainer}-${item.href}`}>
          <Card item={item} />
          {isTeacher && (
            <CopyButton text={siteLink(item.href)} label={`Скопіювати посилання: ${item.trainer ? "тренажер" : "тест"} «${item.title}»`} />
          )}
        </li>
      ))}
    </ul>
  );
}

/** Розпочаті, але не здані тести учня, від найновішого. */
function Unfinished() {
  const auth = useAuth();
  if (auth.status !== "ready") return null;
  const items = catalog
    .flatMap((item) => {
      if (!item.href.startsWith(TEST)) return [];
      const draft = readDraft(auth.profile.id, item.href.slice(TEST.length)) as Partial<Draft> | null;
      return typeof draft?.startedAt === "number" ? [{ item, startedAt: draft.startedAt }] : [];
    })
    .sort((a, b) => b.startedAt - a.startedAt);
  if (!items.length) return null;
  return (
    <section className="unfinished" aria-labelledby="u-title">
      <h2 id="u-title">Продовжити</h2>
      <ul>
        {items.map(({ item }) => (
          <li key={item.href}>
            <a href={item.href}>
              <b>{item.title}</b>
              <span>Тест, {sectionName(sectionOf(item))}. Не завершено</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HomePage({ filters, onFilters }: Props) {
  const auth = useAuth();
  const { summary } = useGame();
  const isTeacher = isTeacherAccount(auth);
  const group = auth.status === "ready" ? auth.profile.group : null;
  // Поки учень не обрав клас сам, беремо клас його групи.
  const grade = filters.grade ?? (group && gradeOfClass(group.class_name));
  const { query, trainers, subject } = filters;
  const isExam = typeof grade === "string";
  const isSearch = query.trim() !== "";
  const items = filterCatalog(catalog, { ...filters, grade });
  const subjects = SUBJECTS.filter((s) =>
    catalog.some((item) => sectionOf(item) === grade && item.trainer === trainers && item.subject === s));
  const set = (change: Partial<Filters>) => onFilters({ ...filters, ...change });
  const forms: [string, string, string] = isSearch ? ["тема", "теми", "тем"]
    : trainers ? ["тренажер", "тренажери", "тренажерів"] : ["тест", "тести", "тестів"];

  useEffect(() => {
    document.title = "Тести з математики, 5–11 класи";
  }, []);

  return (
    <div className="home">
      <div className="wrap">
        <Header home />
      </div>
      <main className="wrap">
        <h1>Тести й тренажери з математики</h1>
        {summary && (auth.status === "ready" || summary.xp > 0) && (
          <section className="progress" aria-label="Мій поступ">
            <GameStrip summary={summary} />
            <a href="#/me">Мої відзнаки: {summary.badges.filter((b) => b.earned).length} з {summary.badges.length}</a>
          </section>
        )}
        <Unfinished />
        <section aria-labelledby="t-title">
          <h2 id="t-title">{isTeacher ? "Клас" : grade === null ? "Обери свій клас" : "Твій клас"}</h2>
          <div className="grades" role="group" aria-label="Клас або іспит">
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                style={{ "--hue": HUES[g] } as React.CSSProperties}
                aria-label={`${g} клас`}
                aria-pressed={!isSearch && grade === g}
                onClick={() => set({ grade: g, subject: null, query: "" })}
              >
                {g}
              </button>
            ))}
            {EXAMS.map((exam) => (
              <button
                key={exam}
                className="exam"
                type="button"
                style={{ "--hue": EXAM_HUE } as React.CSSProperties}
                aria-pressed={!isSearch && grade === exam}
                onClick={() => set({ grade: exam, trainers: false, subject: null, query: "" })}
              >
                {exam.split("-")[0]}-<wbr />{exam.split("-")[1]}
              </button>
            ))}
          </div>
          <div className="tools">
            <input
              className="search"
              type="search"
              placeholder="Або знайди тему: степінь"
              aria-label="Пошук теми в усіх класах"
              autoComplete="off"
              value={query}
              onChange={(e) => set({ query: e.target.value })}
            />
            {!isSearch && grade !== null && !isExam && (
              <div className="switch" role="group" aria-label="Що показати">
                <button type="button" aria-pressed={!trainers} onClick={() => set({ trainers: false, subject: null })}>Тести</button>
                <button type="button" aria-pressed={trainers} onClick={() => set({ trainers: true, subject: null })}>Тренажери</button>
              </div>
            )}
            {!isSearch && subjects.length > 1 && (
              <div className="row" role="group" aria-label="Предмет">
                <Chip active={subject === null} onClick={() => set({ subject: null })}>Усі</Chip>
                {subjects.map((s) => (
                  <Chip key={s} active={subject === s} onClick={() => set({ subject: s })}>{s}</Chip>
                ))}
              </div>
            )}
          </div>
          {!isSearch && grade !== null && (
            <p className="hint kind">
              {isExam ? "Як на іспиті: 1 година на 22 завдання. Результат отримає вчитель." : trainers ? "Без таймера й оцінки: тренажер підкаже й пояснить помилку." : "На час, 12 балів. Результат отримає вчитель."}
            </p>
          )}
          <p className="count" aria-live="polite">
            {items.length > 0 && `${isSearch ? "Знайдено в усіх класах: " : ""}${items.length} ${plural(items.length, forms)}`}
          </p>
          {items.length > 0 && <Grid items={items} />}
          {isSearch && !items.length && (
            <div className="empty">
              <p>Такої теми немає. Спробуй інше слово.</p>
              <button className="chip" type="button" onClick={() => set({ query: "" })}>Очистити пошук</button>
            </div>
          )}
          {!isSearch && grade !== null && !items.length && (
            <div className="empty">
              <p>{trainers ? "Тренажерів" : "Тестів"} тут ще немає.</p>
              <button className="chip" type="button" onClick={() => set({ trainers: !trainers, subject: null })}>
                {trainers ? "Показати тести" : "Показати тренажери"}
              </button>
            </div>
          )}
        </section>
        <section aria-labelledby="h-title">
          <h2 id="h-title">Як пройти тест</h2>
          <ol className="steps">
            {STEPS.map((step, i) => <li className="step" key={step}><b>{i + 1}</b><p>{step}</p></li>)}
          </ol>
        </section>
      </main>
      <footer className="footer">
        <div className="wrap">
          <nav aria-label="Про сайт">
            <a href="#/welcome">Вчителям: створити групу</a>
            <a href="#/privacy">Які дані ми зберігаємо</a>
          </nav>
          <Support url={SUPPORT_URL} />
        </div>
      </footer>
    </div>
  );
}
