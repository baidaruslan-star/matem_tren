import { Formula } from "../../components/Formula";
import { gcd } from "../core/numbers";
import {
  areReduced, expandAll, formatLinear, formatNumber, formatProducts, formatQuadratic, minus, plainToMarkup, randomSigned,
  type Linear, type Product, type Quadratic,
} from "../core/quadratic";
import { chance, pick, randomInt, until } from "../core/random";
import { enter, erase, keys, NO_ROOTS, noRootsKey, ROOT_KEYBOARD, rootsAnswer } from "../core/rootsAnswer";
import { rational } from "../core/signed";
import { line, note } from "../core/solution";
import * as Surd from "../core/surd";
import { formatRational, splitRoot } from "../core/surd";
import type { Level, Task, TextKeypad, Trainer } from "../core/types";
import { retry, right, wrongSeeSolution } from "../core/verdict";

/** onlySquare: ax² = 0, noConstant: ax² + bx = 0, noLinear: ax² + c = 0 */
type Kind = "onlySquare" | "noConstant" | "noLinear";
const kindOf = ([, b, c]: Quadratic): Kind => (c ? "noLinear" : b ? "noConstant" : "onlySquare");

const RULES: Record<Kind, string> = {
  onlySquare: "Якщо ax² = 0, то x² = 0, а отже x = 0",
  noConstant: "Винесемо x за дужки. Добуток дорівнює нулю, коли хоча б один множник дорівнює нулю",
  noLinear: "Виразимо x². Якщо x² дорівнює додатному числу — два протилежні корені, якщо від’ємному — коренів немає",
};
const HINTS: Record<Kind, string> = {
  onlySquare: "Поділи обидві частини на a: x² = 0",
  noConstant: "Винеси x за дужки: x(ax + b) = 0",
  noLinear: "Перенеси число вправо і поділи на a: x² = −c/a",
};

/* ---------- розв'язання ---------- */

interface Solved {
  roots: Surd.Surd[];
  steps: string[];
}

function solveOnlySquare(a: number): Solved {
  const steps = [`${formatQuadratic([a, 0, 0])} = 0`, "x = 0"];
  if (a !== 1) steps.splice(1, 0, "x² = 0");
  return { roots: [Surd.fromInteger(0)], steps };
}

function solveByFactoring(a: number, b: number): Solved {
  const g = gcd(a, b) * Math.sign(a);
  const inside: Linear = [a / g, b / g];
  const root = rational(-b, a);
  const outside = g === 1 ? "" : g === -1 ? "−" : formatNumber(g);
  const middle = inside[0] === 1 ? "" : `, \u00a0${inside[0]}x = ${formatNumber(-inside[1])}`;
  return {
    roots: [Surd.fromInteger(0), Surd.surd(root)],
    steps: [
      `${formatQuadratic([a, b, 0])} = 0`,
      `${outside}x${formatLinear(inside)} = 0`,
      `x = 0 \u00a0або\u00a0 ${formatQuadratic(inside)} = 0${middle}, \u00a0x = ${formatRational(root)}`,
    ],
  };
}

function solveBySquareRoot(a: number, c: number): Solved {
  const square = rational(-c, a);
  const steps = [`${formatQuadratic([a, 0, c])} = 0`];
  if (a !== 1) steps.push(`${formatQuadratic([a, 0, 0])} = ${formatNumber(-c)}`);
  const [top, bottom] = [-c * Math.sign(a), Math.abs(a)];
  const isReduced = top === square.top && bottom === square.bottom;
  steps.push(
    bottom === 1
      ? `x² = ${formatRational(square)}`
      : `x² = ⟦${formatNumber(top)}¦${bottom}⟧${isReduced ? "" : ` = ${formatRational(square)}`}`,
  );
  if (square.top < 0) return { roots: [], steps: [...steps, "Квадрат числа не може бути від’ємним — коренів немає"] };
  const root = Surd.squareRoot(square);
  const raw = square.bottom === 1 ? `√${square.top}` : `√(${formatRational(square)})`;
  const simplified = Surd.format(root);
  steps.push(`x₁,₂ = ±${raw}${raw === simplified ? "" : ` = ±${simplified}`}`);
  return { roots: [root, Surd.negate(root)], steps };
}

function solve([a, b, c]: Quadratic): Solved {
  if (c) return solveBySquareRoot(a, c);
  return b ? solveByFactoring(a, b) : solveOnlySquare(a);
}

/* ---------- перевірка ---------- */

function checkRoots(text: string, equation: Quadratic, roots: Surd.Surd[]) {
  const kind = kindOf(equation);
  if (text === NO_ROOTS) {
    if (!roots.length) return right;
    return wrongSeeSolution(
      kind === "noLinear"
        ? plainToMarkup("Число в правій частині рівняння x² = … невід’ємне, тож корені є")
        : "Корені є: x = 0 підходить завжди, коли c = 0",
    );
  }
  const parsed = Surd.parseSurds(text);
  if (!parsed?.length) return retry(plainToMarkup("Запиши корені числами через «;», наприклад 0; 2/3 або ±√5"));
  const answer = Surd.unique(parsed);
  if (!roots.length) return wrongSeeSolution(plainToMarkup("x² не може дорівнювати від’ємному числу — коренів немає"));
  const zero = Surd.fromInteger(0);
  if (answer.length < roots.length && answer.every((x) => Surd.includes(roots, x))) {
    if (kind === "noLinear") return retry("Рівняння має два протилежні корені — запиши обидва (можна зі знаком ±)");
    return retry(
      Surd.includes(answer, zero)
        ? "Рівняння має два корені — знайди і другий"
        : "Не загуби корінь x = 0! Рівняння має два корені",
    );
  }
  if (answer.length === roots.length && roots.every((x) => Surd.includes(answer, x))) return right;
  return wrongSeeSolution(mistake(equation, roots, answer));
}

function mistake([a, , c]: Quadratic, roots: Surd.Surd[], answer: Surd.Surd[]): string | undefined {
  if (roots.length < 2) return undefined;
  if (!c) {
    if (!Surd.includes(answer, Surd.fromInteger(0))) return "Не можна ділити на x — так губиться корінь x = 0";
    return answer.length === 2 && Surd.includes(answer, Surd.negate(roots[1]!))
      ? plainToMarkup("Перевір знак другого кореня: ax + b = 0, тому x = −b/a")
      : undefined;
  }
  const [x, y] = answer;
  const forgotToDivide =
    Math.abs(a) !== 1 && x && y && answer.length === 2 && Surd.isEqual(x, Surd.negate(y)) &&
    Surd.isEqual(Surd.multiply(x, x)!, Surd.fromInteger(Math.abs(c)));
  return forgotToDivide ? plainToMarkup(`Не забудь поділити на a = ${formatNumber(a)}: x² = −c/a`) : undefined;
}

const KEYPAD: TextKeypad = {
  columns: 6,
  keys: [...keys("789√±"), erase, ...keys("456/−;1230()"), noRootsKey(3), ...enter(3)],
  keyboard: { ...ROOT_KEYBOARD, "+": "±" },
};

/* ---------- завдання ---------- */

interface Draft {
  question: string;
  /** Рівняння у вигляді ax² + bx + c = 0 */
  equation: Quadratic;
  explanation: string;
  hint: string;
  lead: string;
  roots: Surd.Surd[];
  steps: string[];
}
const task = ({ question, equation, explanation, hint, lead, roots, steps }: Draft): Task => ({
  prompt: "Розв’яжи рівняння",
  question: plainToMarkup(question),
  lead,
  hint: plainToMarkup(hint),
  solution: [note(plainToMarkup(explanation)), ...steps.map((s) => line(plainToMarkup(s)))],
  record: question,
  answer: rootsAnswer(
    { placeholder: "x₁; x₂", keypad: KEYPAD, check: (text) => checkRoots(text, equation, roots) },
    (text) => `x = ${text.replaceAll(";", "; ")}`,
  ),
});

function randomWithoutConstant(level: Level): Quadratic {
  switch (level) {
    case 1:
      return [1, randomSigned(1, 12), 0];
    case 2: {
      if (chance(0.15)) return [randomSigned(2, 9), 0, 0];
      const a = pick([2, 3, 4, 5, 6, -1, -2, -3]);
      return [a, -a * randomSigned(1, 8), 0];
    }
    case 3:
      return until(() => {
        const [a, b] = [randomInt(2, 9), randomSigned(1, 15)];
        return b % a ? [a, b, 0] : null;
      });
    case 4:
      return until(() => {
        const [a, b] = [randomSigned(2, 12), randomSigned(1, 30)];
        return b % a || chance(0.3) ? [a, b, 0] : null;
      });
  }
}

function randomWithoutLinear(level: Level): Quadratic {
  const r = Math.random();
  switch (level) {
    case 1:
      return r < 0.15 ? [1, 0, randomInt(1, 25)] : [1, 0, -(randomInt(1, 12) ** 2)];
    case 2: {
      if (r < 0.15) return [pick([1, 2, 3, 4]), 0, randomInt(1, 30)];
      if (r < 0.25) return [randomSigned(2, 9), 0, 0];
      const a = pick([2, 3, 4, 5, -1, -2, -3]);
      return [a, 0, -a * randomInt(1, 6) ** 2];
    }
    case 3: {
      if (r < 0.1) {
        const a = pick([2, 3, 5, -4]);
        return [a, 0, a * randomInt(1, 6)];
      }
      if (r < 0.6) {
        return until(() => {
          const [p, q] = [randomInt(1, 9), randomInt(2, 6)];
          return gcd(p, q) === 1 ? [q * q, 0, -p * p] : null;
        });
      }
      const n = pick([2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19]);
      const a = pick([1, 1, 2, 3]);
      return [a, 0, -a * n];
    }
    case 4: {
      if (r < 0.1) return [randomInt(2, 6), 0, randomInt(1, 20)];
      if (r < 0.55) {
        const [s, k, a] = [pick([2, 3, 5, 6, 7]), randomInt(2, 5), pick([1, 1, 2, 3])];
        return [a, 0, -a * k * k * s];
      }
      return until(() => {
        const [a, c] = [randomInt(2, 6), randomInt(1, 12)];
        const { top, bottom } = rational(c, a);
        if (bottom === 1 || splitRoot(top * bottom)[1] === 1) return null;
        return chance(0.5) ? [a, 0, -c] : [-a, 0, c];
      });
    }
  }
}

/** Готове неповне рівняння; члени можуть стояти в різних частинах. */
function plainTask(level: Level, equation: Quadratic): Task {
  const [a, b, c] = equation;
  const square: Quadratic = [a, 0, 0];
  const others: Quadratic = [0, -b || 0, -c || 0];
  let [left, rightSide]: [Quadratic, Quadratic] = [equation, [0, 0, 0]];
  if (b || c) {
    if (level >= 3 && chance(0.5)) [left, rightSide] = chance(0.5) ? [square, others] : [others, square];
    else if (level === 1 && chance(0.2)) [left, rightSide] = [square, others];
  }
  const question = `${formatQuadratic(left)} = ${formatQuadratic(rightSide)}`;
  const { roots, steps } = solve(equation);
  const kind = kindOf(equation);
  const isMoved = rightSide.some((x) => x);
  // ax² = k: переносити нічого, одразу виражаємо x²
  const isReady = kind === "noLinear" && (left[0] ? !left[2] : !rightSide[2]);
  return task({
    question,
    equation,
    lead: "Корені розділяй «;» або пиши зі знаком ±",
    explanation: (isMoved && !isReady ? "Перенесемо всі члени в ліву частину. " : "") + RULES[kind],
    hint: HINTS[kind],
    roots,
    steps: isReady ? [question, ...steps.slice(a === -1 ? 1 : 2)] : isMoved ? [question, ...steps] : steps,
  });
}

/* ---------- рівняння з дужками ---------- */

const product = (f: Linear, g: Linear, sign = 1): Product => ({ sign, factors: [f, g] });
const linear = (p: number[], max: number): Linear => [pick(p), randomSigned(1, max)];
const twice = (f: Linear) => product(f, f);
/** (px − q)(px + q) */
const conjugates = (p: number, q: number) => product([p, -q], [p, q]);

function randomProducts(level: Level): Product[] {
  if (level === 1) return chance(0.5) ? [conjugates(1, randomInt(1, 9))] : [product([1, 0], [1, randomSigned(1, 9)])];
  const kind = randomInt(0, 2);
  if (level === 2) {
    if (kind === 0) return [twice([1, randomSigned(1, 7)])];
    if (kind === 1) return [product([1, randomSigned(1, 7)], [1, randomSigned(1, 7)])];
    return [conjugates(1, randomInt(1, 8))];
  }
  if (level === 3) {
    if (kind === 0) return [conjugates(randomInt(2, 4), randomSigned(1, 7))];
    return kind === 1 ? [product(linear([2, 3], 6), linear([1, 2], 6))] : [twice(linear([2, 3], 5))];
  }
  if (kind === 0) {
    const u = randomInt(1, 7);
    return [twice([1, u]), twice([1, -u])];
  }
  if (kind === 1) return [twice(linear([2, 3], 5)), product(linear([1], 6), linear([1], 6), -1)];
  const first = product(linear([1, 2, 3], 6), linear([1, 2], 6));
  const sign = pick([1, -1]);
  return [first, product([1, 0], linear([1, 2], 6), sign)];
}

/** Неповне рівняння з заданим коефіцієнтом при x² */
function randomIncomplete(level: Level, a: number): Quadratic {
  const r = Math.random();
  if (r < 0.5) return [a, level <= 2 ? -a * randomSigned(1, 7) : randomSigned(1, 14), 0];
  if (r >= 0.9 && level > 1) return [a, 0, a * randomInt(1, 9)];
  if (level <= 2 || chance(0.6)) return [a, 0, -a * randomInt(0, 7) ** 2];
  return [a, 0, -a * (level === 3 ? randomInt(2, 15) : pick([2, 3, 5, 6, 7, 8, 12, 18, 20, 27]))];
}

const bracketTask = (level: Level): Task =>
  until(() => {
    const products = randomProducts(level);
    const expanded = expandAll(products);
    if (!expanded[0] || !areReduced(products)) return null;
    const equation = randomIncomplete(level, expanded[0]);
    const rightSide = minus(expanded, equation);
    if (rightSide.some((x) => Math.abs(x) > 60)) return null;
    const question = `${formatProducts(products)} = ${formatQuadratic(rightSide)}`;
    const { roots, steps } = solve(equation);
    return task({
      question,
      equation,
      lead: "Спершу розкрий дужки і зведи подібні",
      explanation:
        "Розкриємо дужки, перенесемо всі члени в ліву частину і зведемо подібні — отримаємо неповне квадратне рівняння",
      hint: "Розкрий дужки, перенеси все вліво і зведи подібні: x² має лишитися, а один із членів bx або c — зникнути",
      roots,
      steps: [question, `${formatQuadratic(expanded)} = ${formatQuadratic(rightSide)}`, ...steps],
    });
  });

const trainer: Trainer = {
  storageKey: "nepovni-v1",
  grade: 8,
  subject: "алгебра",
  title: "Неповні квадратні рівняння",
  intro:
    "Корені записуй через «;» (наприклад 0; 2/3) або зі знаком ± (±√5). Корінь — кнопкою √ або клавішею v, знак ± — клавішею +. Якщо коренів немає — кнопка «Коренів немає». Enter — перевірити.",
  modes: [
    { id: "c0", label: "ax² + bx = 0" },
    { id: "b0", label: "ax² + c = 0" },
    { id: "red", label: "Спершу спростити" },
    { id: "mix", label: "Змішано" },
  ],
  defaultMode: "c0",
  examples: {
    1: plainToMarkup("x² − 5x = 0, x² − 49 = 0, (x − 2)(x + 2) = 5"),
    2: plainToMarkup("3x² − 12x = 0, −2x² + 32 = 0, (x + 3)² = 6x + 25"),
    3: plainToMarkup("5x² = 3x, 4x² − 9 = 0, x² − 7 = 0, (2x − 3)(2x + 3) = 7"),
    4: plainToMarkup("x² = 12, 3x² − 2 = 0, (x + 3)² + (x − 3)² = 36"),
  },
  rules: (
    <>
      <div className="f"><Formula>{"**ax^2 + bx = 0** (c = 0): винеси x за дужки — x(ax + b) = 0, тому x = 0 або x = −{b/a}. Завжди **два корені**."}</Formula></div>
      <div className="f"><Formula>{"**ax^2 + c = 0** (b = 0): x^2 = −{c/a}. Якщо −{c/a} > 0 — два корені x = ±√{−{c/a}}; якщо −{c/a} < 0 — **коренів немає**."}</Formula></div>
      <div className="f"><Formula>{"**ax^2 = 0** (b = c = 0): один корінь **x = 0**."}</Formula></div>
      <p className="note">
        <Formula>{"Ділити обидві частини рівняння на x не можна — так губиться корінь x = 0. Рівняння x^2 = 9 має два корені: 3 і −3. Ірраціональні корені спрощуй: √{12} = 2√{3}, а дріб під коренем звільняй від ірраціональності: √{{2/3}} = {√{6}/3}."}</Formula>
      </p>
    </>
  ),
  generate(level, chosenMode) {
    const mode = chosenMode === "mix" ? pick(["c0", "b0", "red"]) : chosenMode;
    if (mode === "red") return bracketTask(level);
    return plainTask(level, mode === "c0" ? randomWithoutConstant(level) : randomWithoutLinear(level));
  },
  recordToMarkup: plainToMarkup,
};

export default trainer;
