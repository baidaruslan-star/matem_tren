import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import catalog from "virtual:catalog";
import { Celebration } from "../components/Celebration";
import {
  achievements, dayKey, mergeGames, parseGame, recordSolved, summarize,
  type Game, type GameAttempt, type Solved, type Summary,
} from "../lib/game";
import { gradeOf } from "../lib/scoring";
import { useAuth } from "./auth";
import { myAttempts } from "./groups";
import { readPending, type Attempt } from "./results";
import { readJson, removeKey, writeJson } from "./storage";

const GUEST = "guest";
const gameKey = (owner: string) => `game:${owner}`;
const EFFECTS_KEY = "effects";

// Тести іспитів не належать до тем класу, тож для відзнаки «Усі теми класу» не потрібні.
const tests = catalog.filter((item) => !item.trainer && !item.exam);
const GRADES = [...new Set(tests.map((item) => item.grade))]
  .map((grade) => tests.filter((item) => item.grade === grade).map((item) => item.href.slice("#/test/".length)));

const toGameAttempt = (a: Attempt): GameAttempt =>
  ({ id: a.id, test_id: a.testId, score: gradeOf(a.points), finished_at: a.finishedAt });

const unique = (attempts: GameAttempt[]) => [...new Map(attempts.map((a) => [a.id, a])).values()];

export const removeGame = (userId: string) => removeKey(gameKey(userId));

interface GameContextValue {
  /** null: вчитель, або результати тестів ще не завантажено */
  summary: Summary | null;
  solved: (task: Solved) => void;
  /** Скільки разів учень здав тест; 0, поки результати не завантажено */
  taken: (testId: string) => number;
  /** Повертає досвід, здобутий за тест */
  finished: (attempt: Attempt) => number;
  effects: boolean;
  setEffects: (on: boolean) => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function useGame() {
  const game = use(GameContext);
  if (!game) throw new Error("useGame поза GameProvider");
  return game;
}

function openGame(owner: string): Game {
  const game = parseGame(readJson(gameKey(owner)));
  const guest = readJson(gameKey(GUEST));
  if (owner === GUEST || !guest) return game;
  const merged = mergeGames(game, parseGame(guest));
  writeJson(gameKey(owner), merged);
  removeKey(gameKey(GUEST));
  return merged;
}

interface State {
  owner: string;
  game: Game;
  /** null, поки не завантажено: без них рівень був би менший за справжній */
  attempts: GameAttempt[] | null;
}

/** Дерево сторінок не залежить від акаунта: вихід в іншій вкладці не має переривати тест. */
export function GameProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  // Поки акаунт завантажується, розв'язане йде в гостьову гру, а після входу додається до своєї.
  const owner = auth.status !== "ready" ? GUEST : auth.profile.role === "teacher" ? null : auth.profile.id;
  const isKnown = auth.status !== "loading" && auth.status !== "failed";
  const [state, setState] = useState<State | null>(null);
  const [notice, setNotice] = useState<{ id: number; lines: string[] } | null>(null);
  const [effects, setEffects] = useState(() => readJson(EFFECTS_KEY) !== false);
  const today = dayKey(new Date());

  useEffect(() => {
    if (owner === null) return;
    setState({ owner, game: openGame(owner), attempts: owner === GUEST ? [] : null });
    if (owner === GUEST) return;
    let current = true;
    myAttempts(owner).then(
      (rows) => current && setState((old) => old && {
        ...old,
        attempts: unique([...rows, ...readPending(owner).map(toGameAttempt), ...(old.attempts ?? [])]),
      }),
      () => {}, // без інтернету рівень не показуємо
    );
    return () => {
      current = false;
    };
  }, [owner]);

  const live = state?.owner === owner ? state : null;
  const summary = useMemo(
    () => (isKnown && live?.attempts ? summarize(live.game, live.attempts, GRADES, today) : null),
    [isKnown, live, today],
  );

  const value = useMemo<GameContextValue>(() => {
    /** Зберігає новий стан і святкує те, що змінилося. Повертає здобутий досвід. */
    function update(next: State): number {
      setState(next);
      if (!summary || !next.attempts) return 0;
      const after = summarize(next.game, next.attempts, GRADES, dayKey(new Date()));
      const lines = achievements(summary, after);
      if (lines.length) setNotice({ id: Date.now(), lines });
      return after.xp - summary.xp;
    }
    return {
      summary,
      solved(task) {
        if (!live) return;
        // Сховище читаємо щоразу: тренажер може бути відкритий у двох вкладках.
        const saved = readJson(gameKey(live.owner));
        const game = recordSolved(saved ? parseGame(saved) : live.game, task, dayKey(new Date()));
        writeJson(gameKey(live.owner), game);
        update({ ...live, game });
      },
      taken: (testId) => live?.attempts?.filter((a) => a.test_id === testId).length ?? 0,
      finished: (attempt) =>
        live?.attempts ? update({ ...live, attempts: unique([...live.attempts, toGameAttempt(attempt)]) }) : 0,
      effects,
      setEffects(on) {
        setEffects(on);
        writeJson(EFFECTS_KEY, on);
      },
    };
  }, [summary, live, effects]);

  return (
    <GameContext value={value}>
      {children}
      <Celebration notice={notice} effects={effects} onEnd={() => setNotice(null)} />
    </GameContext>
  );
}
