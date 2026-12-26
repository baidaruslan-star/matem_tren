import { Formula } from "../../components/Formula";
import { gcd } from "../core/numbers";
import {
  discriminant, formatFactors, formatLinear, formatNumber, formatQuadratic, inBrackets, isSame, plainToMarkup, randomSigned,
  type Linear, type Quadratic,
} from "../core/quadratic";
import { chance, pick, randomInt, until } from "../core/random";
import * as F from "../core/rationalFunction";
import { enter, erase, keys, NO_ROOTS, noRootsKey, rootsAnswer } from "../core/rootsAnswer";
import * as Q from "../core/signed";
import { rational, type Rational } from "../core/signed";
import { line, note } from "../core/solution";
import { formatRational } from "../core/surd";
import type { Level, Task, TextKeypad, Trainer } from "../core/types";
import { retry, right, wrongSeeSolution } from "../core/verdict";

/* ---------- тричлени ---------- */

/** Дужка px − q без спільного множника */
function factor(p: number, q: number): Linear {
  const g = gcd(p, q) || 1;
  return [p / g, -q / g];
}
const constantFactor = (k: number) => (k === 1 ? "" : k === -1 ? "−" : formatNumber(k));

interface Trinomial {
  coefficients: Quadratic;
  D: number;
  roots: Rational[];
  /** Розклад, якщо він існує: k(p₁x + q₁)(p₂x + q₂) */
  factored?: string;
}

function trinomial(k: number, f: Linear, g: Linear): Trinomial {
  const coefficients: Quadratic = [k * f[0] * g[0], k * (f[0] * g[1] + f[1] * g[0]), k * f[1] * g[1]];
  const roots = (isSame(f, g) ? [f] : [f, g]).map(([p, q]) => rational(-q, p));
  return { coefficients, D: discriminant(coefficients), roots, factored: constantFactor(k) + formatFactors([f, g]) };
}
/** Тричлен із від'ємним дискримінантом */
const withoutRoots = (leading: number[]): Trinomial =>
  until(() => {
    const [a, b] = [pick(leading), randomSigned(0, 8)];
    const coefficients: Quadratic = [a, b, Math.floor((b * b) / (4 * Math.abs(a))) + randomInt(1, 6)];
    const D = discriminant(coefficients);
    return D < 0 ? { coefficients, D, roots: [] } : null;
  });

/** x − r з випадковим цілим r */
const randomUnit = (max: number): Linear => [1, -randomSigned(1, max)];
const randomPair = (max: number, isAllowed: (f: Linear, g: Linear) => boolean) =>
  until<[Linear, Linear]>(() => {
    const [f, g] = [randomUnit(max), randomUnit(max)];
    return isAllowed(f, g) ? [f, g] : null;
  });
const areDifferent = (f: Linear, g: Linear) => !isSame(f, g);
/** Різні й не протилежні корені: b ≠ 0 */
const haveLinearTerm = (f: Linear, g: Linear) => areDifferent(f, g) && f[1] !== -g[1];

function randomTrinomial(level: Level): Trinomial {
  const r = Math.random();
  switch (level) {
    case 1: {
      if (r < 0.15) return trinomial(1, [1, 0], randomUnit(9));
      if (r < 0.3) {
        const q = randomInt(1, 9);
        return trinomial(1, [1, -q], [1, q]);
      }
      return trinomial(1, ...randomPair(7, haveLinearTerm));
    }
    case 2: {
      if (r < 0.15) return withoutRoots([1]);
      if (r < 0.33) {
        const f = randomUnit(9);
        return trinomial(1, f, f);
      }
      if (r < 0.55) {
        const pair = randomPair(6, areDifferent);
        return trinomial(pick([2, 3, -1, -2, 5]), ...pair);
      }
      return trinomial(1, ...randomPair(12, haveLinearTerm));
    }
    case 3: {
      if (r < 0.13) return withoutRoots([2, 3, -1]);
      if (r < 0.25) {
        const f = factor(pick([2, 3]), randomSigned(1, 5));
        return trinomial(1, f, f);
      }
      if (r < 0.4) return trinomial(-1, ...randomPair(8, areDifferent));
      return until(() => {
        const f = factor(pick([2, 3]), randomSigned(1, 5));
        const g = randomUnit(6);
        return f[0] > 1 ? trinomial(pick([1, 1, 1, -1]), f, g) : null;
      });
    }
    case 4: {
      if (r < 0.12) return withoutRoots([2, 3, 4, 5, -2, -3]);
      return until(() => {
        const f = factor(randomInt(2, 5), randomSigned(1, 7));
        const g = factor(randomInt(1, 5), randomSigned(1, 7));
        if (f[0] < 2 || isSame(f, g)) return null;
        const result = trinomial(pick([1, 1, 1, -1, 2]), f, g);
        const [, b, c] = result.coefficients;
        return Math.abs(b) > 40 || Math.abs(c) > 40 ? null : result;
      });
    }
  }
}

function rootSteps({ coefficients, D, roots }: Trinomial): string[] {
  const [a, b, c] = coefficients;
  const steps = [
    `a = ${formatNumber(a)}, b = ${formatNumber(b)}, c = ${formatNumber(c)}`,
    `D = b² − 4ac = ${inBrackets(b)}² − 4·${inBrackets(a)}·${inBrackets(c)} = ${formatNumber(D)}`,
  ];
  if (D < 0) return [...steps, "D < 0 — коренів немає"];
  const [minusB, bottom] = [formatNumber(-b), `2·${inBrackets(a)}`];
  if (D === 0) return [...steps, `D = 0, корінь один: x = ⟦${minusB}¦${bottom}⟧ = ${formatRational(roots[0]!)}`];
  const root = Math.round(Math.sqrt(D));
  const [x1, x2] = [root, -root].map((s) => formatRational(rational(-b + s, 2 * a)));
  return [
    ...steps,
    `√D = ${root}, \u00a0x₁ = ⟦${minusB} + ${root}¦${bottom}⟧ = ${x1}, \u00a0x₂ = ⟦${minusB} − ${root}¦${bottom}⟧ = ${x2}`,
  ];
}

/* ---------- завдання ---------- */

interface Draft {
  prompt: string;
  question: string;
  lead: string;
  hint: string;
  explanation: string;
  steps: string[];
}
const task = ({ prompt, question, lead, hint, explanation, steps }: Draft, answer: Task["answer"]): Task => ({
  prompt,
  question: plainToMarkup(question),
  lead: plainToMarkup(lead),
  hint: plainToMarkup(hint),
  solution: [note(plainToMarkup(explanation)), ...steps.map((s) => line(plainToMarkup(s)))],
  record: question,
  answer,
});

/** x → x², інакше додає x² */
const edit = (text: string, key: string) => (key === "²" ? text + (/[x)]$/.test(text) ? "²" : "x²") : null);
/** noRoots — напис на клавіші для D < 0; без неї клавіша вимкнена */
const keypad = (noRoots: string | null, hasSemicolon: boolean): TextKeypad => ({
  columns: 6,
  keys: [
    ...keys("789x"), { key: "²", label: "x^2", name: "квадрат" }, erase, ...keys("456+−/123()"),
    { key: ";", disabled: !hasSemicolon }, { key: "0" },
    noRootsKey(3, { label: noRoots ?? "—", name: noRoots ?? undefined, disabled: !noRoots }), ...enter(2),
  ],
  keyboard: { х: "x" },
});
const ROOTS_KEYPAD: TextKeypad = keypad("Коренів немає", true);
const FACTORS_KEYPAD: TextKeypad = keypad("Не розкладається", false);
FACTORS_KEYPAD.keys = FACTORS_KEYPAD.keys.map((k) => (k.whole ? { ...k, whole: "не розкладається на лінійні множники" } : k));
const FRACTION_KEYPAD = keypad(null, false);

const withSpaces = (text: string) =>
  text
    .replaceAll("+", " + ").replaceAll("−", " − ").replaceAll(";", "; ")
    .replace(/^ − /, "−").replaceAll("( − ", "(−").replaceAll(";  − ", "; −")
    .replace(/\(([^()]*)\)\/\(([^()]*)\)|(\d*x|\d+)\/\(([^()]*)\)|\(([^()]*)\)\/(\d+)/g,
      (_, t1, b1, t2, b2, t3, b3) => `⟦${t1 ?? t2 ?? t3}¦${b1 ?? b2 ?? b3}⟧`);
const UNREADABLE = retry("Не можу прочитати запис — перевір дужки і знаки");

function checkRoots(text: string, { coefficients: [a], D, roots }: Trinomial) {
  if (text === NO_ROOTS) return roots.length ? wrongSeeSolution(`D = ${D}${D ? " > 0" : ""}, тож корені є`) : right;
  const parsed = text.split(";").filter((s) => s.trim()).map((s) => {
    const value = F.parse(s);
    return value && F.toNumber(value);
  });
  if (!parsed.length || parsed.includes(null)) {
    return retry(plainToMarkup("Запиши корені числами через «;», наприклад 2; −1/3"));
  }
  const answer = (parsed as Rational[]).filter((x, i, all) => all.findIndex((y) => Q.isEqual(x, y)) === i);
  if (!roots.length) return wrongSeeSolution("Перевір дискримінант: D < 0, коренів немає");
  if (roots.length === 2 && answer.length === 1 && roots.some((x) => Q.isEqual(x, answer[0]!))) {
    return retry("Один корінь правильний. Тричлен має два корені — запиши обидва через «;»");
  }
  const isScaled = (k: number) =>
    answer.length === roots.length && roots.every((x) => answer.some((y) => Q.isEqual(y, Q.multiply(x, rational(k)))));
  if (isScaled(1)) return right;
  if (isScaled(-1)) return wrongSeeSolution(plainToMarkup("Перевір знаки: x₁,₂ = (−b ± √D) / 2a"));
  return wrongSeeSolution(isScaled(a) ? `Не забудь поділити на 2a = ${formatNumber(2 * a)}` : undefined);
}

function rootsTask(level: Level): Task {
  const t = randomTrinomial(level);
  const [a, b, c] = t.coefficients;
  // цілі корені зведеного тричлена можна підібрати
  const canGuess = a === 1 && t.D > 0 && t.roots.every(Q.isWhole);
  return task(
    {
      prompt: "Знайди корені квадратного тричлена",
      question: formatQuadratic(t.coefficients),
      lead: "Корені розділи «;». Якщо коренів немає — натисни «Коренів немає»",
      hint: canGuess
        ? `Підбери два числа: сума ${formatNumber(-b)}, добуток ${formatNumber(c)}`
        : "Обчисли D = b² − 4ac, потім x₁,₂ = (−b ± √D) / 2a",
      explanation: `Прирівняй тричлен до нуля і знайди корені через дискримінант${canGuess ? " (або підбери за теоремою, оберненою до теореми Вієта)" : ""}`,
      steps: rootSteps(t),
    },
    rootsAnswer(
      { placeholder: "x₁; x₂", keypad: ROOTS_KEYPAD, edit, maxLength: 60, check: (text) => checkRoots(text, t) },
      (text) => `x = ${withSpaces(text)}`,
    ),
  );
}

function checkFactors(text: string, { coefficients, D, roots }: Trinomial) {
  if (text === NO_ROOTS) {
    return roots.length ? wrongSeeSolution(`D = ${D}${D ? " > 0" : ""} — корені є, тож тричлен розкладається`) : right;
  }
  const answer = F.parse(text);
  if (!answer) return UNREADABLE;
  const expected = F.fromCoefficients(...coefficients);
  if (F.isEqual(answer, expected)) {
    return F.isLinearProduct(text)
      ? right
      : retry("Значення правильне, але запиши тричлен у вигляді добутку лінійних множників");
  }
  if (!roots.length) return wrongSeeSolution("Перевір дискримінант: D < 0, тож розкласти не можна");
  const [a, b, c] = coefficients;
  const times = F.multiply(answer, F.fromCoefficients(a));
  if (a !== 1 && F.isEqual(times, expected)) return wrongSeeSolution(`Не забудь множник a = ${formatNumber(a)} перед дужками`);
  const hasWrongSigns = F.isEqual(answer, F.fromCoefficients(a, -b, c));
  return wrongSeeSolution(
    hasWrongSigns ? "Перевір знаки: корінь 3 дає множник (x − 3), а корінь −3 — множник (x + 3)" : undefined,
  );
}

/** a(x − x₁)(x − x₂) і той самий розклад без дробів */
function factoringStep({ coefficients, roots, factored }: Trinomial): string {
  const byRoot = (x: Rational) => (x.top ? `(x ${x.top > 0 ? "−" : "+"} ${formatRational(Q.abs(x))})` : "x");
  const byRoots = constantFactor(coefficients[0]) + (roots.length === 1 ? `${byRoot(roots[0]!)}²` : roots.map(byRoot).join(""));
  return `${formatQuadratic(coefficients)} = ${byRoots}${byRoots === factored ? "" : ` = ${factored}`}`;
}

function factorTask(level: Level): Task {
  const t = randomTrinomial(level);
  const [a] = t.coefficients;
  const explanation =
    !t.factored ? "Знайдемо корені тричлена. Якщо D < 0, коренів немає і тричлен не розкладається на лінійні множники"
    : t.roots.length === 1 ? "D = 0, тому ax² + bx + c = a(x − x₀)²"
    : `Знайдемо корені і скористаємося формулою ax² + bx + c = a(x − x₁)(x − x₂)${t.roots.every(Q.isWhole) ? "" : ". Дробовий корінь зручно «сховати» в дужку, помноживши її на знаменник"}`;
  return task(
    {
      prompt: "Розклади на лінійні множники",
      question: formatQuadratic(t.coefficients),
      lead: "Запиши тричлен у вигляді a(x − x₁)(x − x₂)",
      hint: t.factored ? `Знайди корені, потім запиши ${constantFactor(a)}(x − x₁)(x − x₂)` : "Обчисли дискримінант",
      explanation,
      steps: [...rootSteps(t), t.factored ? factoringStep(t) : "Тричлен не розкладається на лінійні множники"],
    },
    rootsAnswer(
      { placeholder: "a(x − x₁)(x − x₂)", keypad: FACTORS_KEYPAD, edit, maxLength: 60, check: (text) => checkFactors(text, t) },
      (text) => `= ${withSpaces(text)}`,
    ),
  );
}

/* ---------- скорочення дробів ---------- */

/** Чисельник або знаменник: k · common · other */
interface Side {
  k: number;
  other: Linear | null;
}
const randomFactor = (p: number[], max: number) => factor(pick(p), randomSigned(1, max));
const inRandomOrder = <T,>(p: number, a: T, b: T): [T, T] => (chance(p) ? [b, a] : [a, b]);

function randomFraction(level: Level): { common: Linear; top: Side; bottom: Side } {
  switch (level) {
    case 1: {
      const [common, other] = [randomUnit(7), randomUnit(7)];
      const [top, bottom] = inRandomOrder<Linear | null>(0.5, null, other);
      return { common, top: { k: 1, other: top }, bottom: { k: 1, other: bottom } };
    }
    case 2: {
      const [common, first] = [randomUnit(8), randomUnit(8)];
      const second: Linear = chance(0.35) ? [1, -common[1]] : randomUnit(8);
      const [top, bottom] = inRandomOrder(0.5, first, second);
      return { common, top: { k: 1, other: top }, bottom: { k: 1, other: bottom } };
    }
    case 3: {
      const common = randomFactor([1, 2, 2, 3], 5);
      const first = randomFactor([1, 2], 6);
      const second = chance(0.3) ? null : randomFactor([1, 2], 6);
      const [top, bottom] = inRandomOrder<Linear | null>(0.4, first, second);
      const [k1, k2] = chance(0.3) ? [top ? 1 : pick([2, 3]), bottom ? 1 : pick([2, 3])] : [1, 1];
      return { common, top: { k: k1, other: top }, bottom: { k: k2, other: bottom } };
    }
    case 4: {
      const common = randomFactor([2, 3, 4], 5);
      const [first, second] = [randomFactor([1, 2, 3, 5], 7), randomFactor([1, 2, 3, 4], 7)];
      const [k1, k2] = pick([[1, 1], [1, 1], [2, 1], [1, 3], [2, 3], [3, 2]] as const);
      const [top, bottom] = inRandomOrder(0.5, first, second);
      return { common, top: { k: k1, other: top }, bottom: { k: k2, other: bottom } };
    }
  }
}

const fractionTask = (level: Level): Task =>
  until(() => {
    const { common, top, bottom } = randomFraction(level);
    const others = [top.other, bottom.other];
    if (others.some((f) => f && isSame(f, common)) || (others[0] && others[1] && isSame(others[0], others[1]))) return null;
    /** Коефіцієнти після множення */
    const expand = ({ k, other }: Side, shared: Linear | null) => {
      const [f, g] = [shared, other].filter((x) => x !== null);
      if (!f) return [k];
      return g ? trinomial(k, f, g).coefficients : f.map((c) => k * c);
    };
    const [wholeTop, wholeBottom] = [expand(top, common), expand(bottom, common)];
    if ([...wholeTop, ...wholeBottom].some((c) => Math.abs(c) > 60)) return null;

    const factored = ({ k, other }: Side) => constantFactor(k) + (other ? formatFactors([common, other]) : formatLinear(common));
    const g = gcd(top.k, bottom.k);
    const [shortTop, shortBottom]: [Side, Side] = [{ ...top, k: top.k / g }, { ...bottom, k: bottom.k / g }];
    const short = ({ k, other }: Side) => (!other ? `${k}` : k === 1 ? formatQuadratic(other) : k + formatLinear(other));
    const answer = short(shortBottom) === "1" ? short(shortTop) : `⟦${short(shortTop)}¦${short(shortBottom)}⟧`;
    const expected = F.divide(F.fromCoefficients(...expand(shortTop, null)), F.fromCoefficients(...expand(shortBottom, null)))!;
    const partial = (side: Side, whole: number[]) => (!side.other && side.k === 1 ? formatQuadratic(whole) : factored(side));

    return task(
      {
        prompt: "Скороти дріб",
        question: `⟦${formatQuadratic(wholeTop)}¦${formatQuadratic(wholeBottom)}⟧`,
        lead: "Розклади чисельник і знаменник на множники",
        hint: `Розклади на множники; спільний множник — ${formatLinear(common)}`,
        explanation: `Розклади квадратні тричлени на множники (через корені) і скороти спільний множник ${formatQuadratic(common)}`,
        steps: [
          ...(top.other ? [`${formatQuadratic(wholeTop)} = ${factored(top)}`] : []),
          ...(bottom.other ? [`${formatQuadratic(wholeBottom)} = ${factored(bottom)}`] : []),
          `⟦${partial(top, wholeTop)}¦${partial(bottom, wholeBottom)}⟧ = ${answer}`,
        ],
      },
      rootsAnswer(
        {
          placeholder: "скорочений дріб",
          keypad: FRACTION_KEYPAD,
          edit,
          maxLength: 60,
          check(text) {
            const value = F.parse(text);
            if (!value) return UNREADABLE;
            if (!F.isEqual(value, expected)) return wrongSeeSolution();
            return F.bottomDegree(value) > F.bottomDegree(expected)
              ? retry("Значення правильне, але дріб можна скоротити ще")
              : right;
          },
        },
        (text) => `= ${withSpaces(text)}`,
      ),
    );
  });

const trainer: Trainer = {
  storageKey: "trychlen-v1",
  grade: 8,
  subject: "алгебра",
  title: "Квадратний тричлен",
  intro:
    "Корені квадратного тричлена і розкладання його на лінійні множники. Пиши відповідь кнопками або з клавіатури: x^2 → x², корені розділяй «;», Enter — перевірити.",
  modes: [
    { id: "roots", label: "Корені тричлена" },
    { id: "fact", label: "Розклад на множники" },
    { id: "red", label: "Скорочення дробів" },
    { id: "mix", label: "Змішано" },
  ],
  defaultMode: "fact",
  examples: {
    1: plainToMarkup("x² − 5x + 6 = (x − 2)(x − 3), x² − 9, x² + 4x"),
    2: plainToMarkup("2x² − 6x − 20, x² − 6x + 9, x² + 2x + 7"),
    3: plainToMarkup("2x² − 5x + 2 = (x − 2)(2x − 1), −x² + 2x + 8, 9x² − 6x + 1"),
    4: plainToMarkup("6x² − x − 2 = (2x + 1)(3x − 2), ⟦2x² − 5x + 2¦4x² − 1⟧"),
  },
  rules: (
    <>
      <div className="f"><Formula>{"Якщо x_1 і x_2 — корені тричлена, то **ax^2 + bx + c = a(x − x_1)(x − x_2)**."}</Formula></div>
      <div className="f"><Formula>{"Корені: D = b^2 − 4ac, \u00a0x_{1,2} = {−b ± √{D}/2a}."}</Formula></div>
      <div className="f"><Formula>{"D = 0: **ax^2 + bx + c = a(x − x_0)^2**. \u00a0D < 0: тричлен **не розкладається** на лінійні множники."}</Formula></div>
      <p className="note">
        <Formula>{"Коли a = 1, корені зручно підбирати за теоремою, оберненою до теореми Вієта: x_1 + x_2 = −b, x_1·x_2 = c. Якщо корінь дробовий, множник a можна внести в дужку: 2(x − 2)(x − {1/2}) = (x − 2)(2x − 1). Щоб скоротити дріб, розклади чисельник і знаменник на множники і скороти однакові."}</Formula>
      </p>
    </>
  ),
  generate(level, chosenMode) {
    const mode = chosenMode === "mix" ? pick(["roots", "fact", "red"]) : chosenMode;
    if (mode === "roots") return rootsTask(level);
    return mode === "fact" ? factorTask(level) : fractionTask(level);
  },
  recordToMarkup: plainToMarkup,
};

export default trainer;
