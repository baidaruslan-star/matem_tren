import { expressionMarkup, inBrackets, isClose, num, sumOf, textMarkup } from "./expression";
import { lcm } from "./numbers";
import { signKeys } from "./keypads";
import { ERASE, OK } from "./input";
import {
  byVariable, equation, equationText, isEquivalent, multiply, other, readEquation, readLinear, systemText,
  type Index, type LinearEquation, type LinearSystem, type Variables,
} from "./linearSystem";
import { makeStep, type Step, type StepDone } from "./steps";
import type { TextAnswer, Verdict } from "./types";
import { retry, wrong } from "./verdict";

/** Розв'язування системи лінійних рівнянь за кроками: спосіб підстановки і спосіб додавання. */

export type Method = "sub" | "add";
/** Чому рівняння ще треба звести до вигляду ax + by = c */
export type Preparation =
  | { type: "brackets" }
  | { type: "fractions"; denominator: number }
  /** Рівняння y = kx + b для двох точок прямої */
  | { type: "points"; points: [Point, Point] };
export type Point = [x: number, y: number];

/** variable = slope·(інша змінна) + free */
export interface Expressed {
  variable: Index;
  slope: number;
  free: number;
  /** Як це записано: "5 − 2x" */
  text: string;
  /** З якого рівняння виражено */
  source: Index;
}
/** coefficient·variable = constant */
interface Reduced {
  variable: Index;
  coefficient: number;
  constant: number;
}
export interface Solving {
  method: Method;
  variables: Variables;
  solution: readonly [number, number];
  equations: LinearSystem;
  /** Які рівняння ще треба звести до стандартного вигляду */
  unprepared: Index[];
  preparation?: Preparation;
  expressed?: Expressed;
  /** Множники рівнянь; після множення зникає змінна eliminated */
  multiplied?: { factors: readonly [number, number]; eliminated: Index };
  reduced?: Reduced;
}

const INDEXES: readonly Index[] = [0, 1];
const ORDINAL = ["перше", "друге"] as const;
const coefficientOf = (e: LinearEquation, i: Index) => e.coefficients[i];
const clean = (value: number) => (isClose(value, Math.round(value)) ? Math.round(value) : value);
const replaceAt = ([p, q]: LinearSystem, i: Index, e: LinearEquation): LinearSystem => (i ? [p, e] : [e, q]);

/** Якщо рівняння треба зводити до стандартного вигляду, план починається саме з цього */
const ruleOf = ({ preparation }: Solving, rule: number) => rule + (preparation ? 1 : 0);

/* ---------- поле відповіді ---------- */

const keypad: TextAnswer["keypad"] = {
  columns: 5,
  keys: [...signKeys("789+−456()123=/0;"), { key: ERASE }, { key: OK, span: 2 }],
  keyboard: { ",": ";", "*": "·" },
};
/** "2(x + 3) = 4": рівність або кілька виразів через «;» */
const typedEquation = (text: string) =>
  text
    .split(/([=;])/)
    .map((part) => (part === "=" ? "\u00a0= " : part === ";" ? ";\u00a0" : part && expressionMarkup(part)))
    .join("");
const field = (placeholder: string, letters: readonly string[], prefix?: string): Omit<TextAnswer, "check"> => ({
  type: "text",
  keypad,
  maxLength: 40,
  letters: [...letters],
  placeholder: textMarkup(placeholder),
  prefix,
  toMarkup: typedEquation,
});
/** Відповідь "(2; −3)" */
export const pairField = (variables: Variables): Omit<TextAnswer, "check"> => ({
  ...field(`(${variables.join("; ")})`, variables),
  toMarkup: (text) => text.replace(/;/g, ";\u00a0").replace(/=/g, "\u00a0= ").replace(/[a-z]/g, "$$$&$$"),
});

const CANNOT_READ = retry("Не можу прочитати запис — перевір дужки і знаки");
const NEEDS_EQUATION = retry("Запиши рівняння зі знаком =");
const math = (text: string) => textMarkup(`$${text}$`);
const wrongText = (text: string) => wrong(textMarkup(text));
const retryText = (text: string) => retry(textMarkup(text));

/* ---------- зведення до стандартного вигляду ---------- */

function prepare(s: Solving): Step {
  const i = s.unprepared[0]!;
  const target = s.equations[i];
  const { variables, preparation = { type: "brackets" } } = s;
  const [x, y] = variables;
  const isDone = (line: LinearEquation, text: string): StepDone => ({
    lines: [typedEquation(text)],
    next: nextStep({ ...s, equations: replaceAt(s.equations, i, line), unprepared: s.unprepared.slice(1) }),
  });
  const standard = equationText(target, variables);

  if (preparation.type === "points") {
    const [point, name, otherName] = [preparation.points[i], "AB"[i], "BA"[i]];
    const model = `${num(target.constant)} = ${sumOf([target.coefficients[0], x], [1, y])}`;
    return makeStep(
      {
        rule: 0,
        prompt: textMarkup(`Підстав координати точки ${name} у формулу $y = kx + b$`),
        hint: math(`x = ${num(point[0])}`) + ", " + math(`y = ${num(point[1])}`),
        answer: field("рівняння з k і b", variables),
        model: { text: model, lines: [math(model)] },
      },
      (text) => {
        if (!text.includes("=")) return NEEDS_EQUATION;
        const typed = readEquation(text, variables);
        if (!typed) return CANNOT_READ;
        if (isEquivalent(typed, target)) return isDone(typed, text);
        if (isEquivalent(typed, equation(point[1], 1, point[0]))) return wrongText("Переплутано координати: перша — x, друга — y");
        if (isEquivalent(typed, s.equations[other(i)])) return wrong(`Це рівняння для точки ${otherName}, а потрібна ${name}`);
        return wrongText(`У точки ${name}: $x = ${num(point[0])}$, $y = ${num(point[1])}$. Підстав їх замість x і y`);
      },
    );
  }

  const isFractional = preparation.type === "fractions";
  return makeStep(
    {
      rule: 0,
      prompt: textMarkup(
        isFractional
          ? `Позбудься дробів: домнож ${ORDINAL[i]} рівняння на спільний знаменник`
          : `Спрости ${ORDINAL[i]} рівняння до вигляду $a${x} + b${y} = c$`,
      ),
      hint: isFractional
        ? `Спільний знаменник ${preparation.denominator}: помнож на нього кожен доданок і праву частину`
        : "Розкрий дужки, перенеси змінні вліво, а числа вправо",
      answer: field("… = …", variables),
      model: { text: standard, lines: [math(standard)] },
    },
    (text) => {
      if (!text.includes("=")) return NEEDS_EQUATION;
      const typed = readEquation(text, variables);
      if (!typed) return CANNOT_READ;
      if (!isEquivalent(typed, target)) {
        const [[a, b], [c, d]] = [typed.coefficients, target.coefficients];
        if ((a || b) && isClose(a * d, b * c)) {
          return wrong(isFractional ? "На спільний знаменник множ і праву частину" : "Коефіцієнти зліва правильні, перевір праву частину");
        }
        return wrong(isFractional ? `Помнож кожен доданок на ${preparation.denominator}` : "Перевір розкриття дужок і знаки при перенесенні");
      }
      if (text.includes("/")) return retry("Ще лишилися дроби — домнож на спільний знаменник");
      const isStandard = /^−?\d*[a-z][+−]\d*[a-z]=−?\d+$/.test(text);
      return isStandard ? isDone(typed, text) : retryText(`Правильно, але спрости до кінця: ${x} і ${y} зліва, число справа`);
    },
  );
}

/* ---------- спосіб підстановки ---------- */

/** Найзручніше виразити змінну так, щоб не було дробів і ділення */
function bestExpression({ equations, variables }: Solving): string {
  let best = { cost: Infinity, text: "" };
  for (const e of equations) for (const v of INDEXES) {
    const [a, b] = [coefficientOf(e, v), coefficientOf(e, other(v))];
    const [slope, free] = [-b / a, e.constant / a];
    const isWhole = Number.isInteger(slope) && Number.isInteger(free);
    const cost = (isWhole ? 0 : 100) + (Math.abs(a) === 1 ? 0 : 5) + (a < 0 ? 1 : 0) + Math.abs(slope) / 10;
    if (cost >= best.cost) continue;
    const rest = variables[other(v)];
    const sign = Math.sign(a);
    const expression = isWhole
      ? sumOf([slope, rest], [free, ""])
      : `(${sumOf([e.constant * sign, ""], [-b * sign, rest])})/${Math.abs(a)}`;
    best = { cost, text: `${variables[v]} = ${expression}` };
  }
  return best.text;
}

function express(s: Solving): Step {
  const { variables, equations } = s;
  const model = bestExpression(s);
  return makeStep(
    {
      rule: ruleOf(s, 0),
      prompt: "Вирази одну змінну через іншу",
      hint: textMarkup(`Найзручніше почати так: ${model.split("=")[0]}= …`),
      answer: field(`${variables[0]} = …  або  ${variables[1]} = …`, variables),
      model: { text: model, lines: [math(model)] },
    },
    (text) => {
      const [, letter, expression] = /^([a-z])=([^=]+)$/.exec(text) ?? [];
      const variable = variables.indexOf(letter ?? "") as Index | -1;
      if (variable < 0) return retryText(`Зліва має стояти лише змінна: ${variables[0]} = … або ${variables[1]} = …`);
      const v = variable as Index;
      if (expression!.includes(letter!)) return retryText(`Справа не має бути змінної ${letter}`);
      const typed = readLinear(expression!, variables);
      if (!typed) return CANNOT_READ;
      const [slope, free] = [typed.coefficients[other(v)], typed.constant];
      const line = byVariable(v, 1, -slope, free);
      const source = equations.findIndex((e) => isEquivalent(line, e));
      if (source < 0) {
        const hasWrongSign = equations.some((e) => {
          const a = Math.abs(coefficientOf(e, v));
          return isClose(Math.abs(coefficientOf(e, other(v))) / a, Math.abs(slope)) && isClose(Math.abs(e.constant) / a, Math.abs(free));
        });
        return wrong(
          hasWrongSign
            ? "Перевір знаки: при перенесенні через = знак змінюється"
            : "Це не випливає з жодного рівняння системи. Перенеси доданок і поділи на коефіцієнт",
        );
      }
      return {
        lines: [typedEquation(text)],
        next: nextStep({ ...s, expressed: { variable: v, slope, free, text: spaced(expression!), source: source as Index } }),
      };
    },
  );
}
/** "5−2x" → "5 − 2x" */
const spaced = (text: string) =>
  text.replace(/[+−]/g, " $& ").replace(/^ − /, "−").replace(/\( − /g, "(−");

/** Рівняння після підстановки: доданки ще не зведено */
function substitutedText({ equations, variables }: Solving, { variable, text, source }: Expressed): string {
  const target = equations[other(source)];
  const kept = other(variable);
  const terms: [number, string][] = [[coefficientOf(target, kept), variables[kept]], [coefficientOf(target, variable), `(${text})`]];
  return `${sumOf(...(variable ? terms : terms.reverse()))} = ${num(target.constant)}`;
}
function reduceBySubstitution({ equations }: Solving, { variable, slope, free, source }: Expressed): Reduced {
  const target = equations[other(source)];
  const kept = other(variable);
  const k = coefficientOf(target, variable);
  let [coefficient, constant] = [coefficientOf(target, kept) + k * slope, target.constant - k * free];
  if (![coefficient, constant].every((n) => isClose(n, Math.round(n)))) {
    const m = Math.abs(coefficientOf(equations[source], variable));
    [coefficient, constant] = [coefficient * m, constant * m];
  }
  return { variable: kept, coefficient: clean(coefficient), constant: clean(constant) };
}

function substitute(s: Solving, expressed: Expressed): Step {
  const { variables, equations } = s;
  const { variable, text: expression, slope, free, source } = expressed;
  const target = equations[other(source)];
  const [k, own] = [coefficientOf(target, variable), coefficientOf(target, other(variable))];
  const reduced = reduceBySubstitution(s, expressed);
  const model = substitutedText(s, expressed);

  function explain(a: number, c: number): string {
    const is = (p: number, q: number) => isClose(a * q, c * p);
    // учень помножив на k лише один доданок у дужках
    const { constant } = target;
    if (is(own + k * slope, constant - free) || is(own + k * slope, constant - Math.sign(k) * free) || is(own + slope, constant - k * free)) {
      return `Помнож на ${num(k)} кожен доданок у дужках`;
    }
    if (is(own + k * slope, constant + k * free)) return "Перевір знаки: число з дужок зі знаком множника, потім перенось";
    return `Візьми вираз у дужки: $${num(k)}·(${expression})$`;
  }
  return makeStep(
    {
      rule: ruleOf(s, 1),
      prompt: textMarkup(`Підстав вираз замість ${variables[variable]} в інше рівняння`),
      hint: textMarkup(`Візьми ${ORDINAL[other(source)]} рівняння і постав $(${expression})$ замість ${variables[variable]}`),
      answer: field(`рівняння з ${variables[other(variable)]}`, variables),
      model: { text: model, lines: [math(model), math(reducedText(variables, reduced))] },
    },
    (text) =>
      readReduced(s, reduced, text, {
        extraVariable: `Замість ${variables[variable]} має стояти вираз $(${expression})$`,
        explain,
        showsReduced: true,
      }),
  );
}

/* ---------- спосіб додавання ---------- */

const NOT_OPPOSITE = "Коефіцієнти не стають протилежними. Знайди їхнє найменше спільне кратне";

function multiplyBy(s: Solving, factors: readonly [number, number]): Solving {
  const [p, q] = s.equations;
  const eliminated = isClose(factors[0] * coefficientOf(p, 1), -factors[1] * coefficientOf(q, 1)) ? 1 : 0;
  return { ...s, multiplied: { factors, eliminated } };
}
const multipliedEquations = ({ equations, multiplied }: Solving) =>
  equations.map((e, i) => multiply(e, multiplied!.factors[i]!)) as [LinearEquation, LinearEquation];

/** Найменші множники, після яких коефіцієнти при одній змінній протилежні */
function bestFactors({ equations: [p, q] }: Solving): [number, number] {
  let best = { cost: Infinity, factors: [1, 1] as [number, number] };
  for (const v of [1, 0] as const) {
    const [a, b] = [coefficientOf(p, v), coefficientOf(q, v)];
    const common = Math.abs(lcm(a, b));
    const factors: [number, number] = [common / Math.abs(a), common / Math.abs(b)];
    if (a * b > 0) factors[factors[0] > factors[1] ? 0 : 1] *= -1;
    const cost = Math.abs(factors[0]) + Math.abs(factors[1]) + (a * b > 0 ? 0.5 : 0);
    if (cost < best.cost) best = { cost, factors };
  }
  return best.factors;
}
/** Система з множниками справа, а під нею — помножена */
function multiplicationLines(s: Solving): string[] {
  const { equations, variables, multiplied } = s;
  const withFactors = equations.map((e, i) => {
    const factor = multiplied!.factors[i]!;
    return math(equationText(e, variables)) + (factor === 1 ? "" : `\u00a0 ∣ ·\u00a0${inBrackets(factor)}`);
  });
  return [`⟦${withFactors.join("|")}⟧`, textMarkup(systemText(multipliedEquations(s).map((e) => equationText(e, variables))))];
}

function multiplyEquations(s: Solving): Step {
  const { equations: [p, q], variables } = s;
  const factors = bestFactors(s);
  const model = multiplyBy(s, factors);
  const { eliminated } = model.multiplied!;
  const isOpposite = (m: number, n: number) => INDEXES.some((v) => isClose(m * coefficientOf(p, v), -n * coefficientOf(q, v)));
  return makeStep(
    {
      rule: ruleOf(s, 0),
      prompt: "На які числа помножити перше і друге рівняння, щоб коефіцієнти при одній змінній стали протилежними?",
      hint: textMarkup(
        `Спробуй позбутися ${variables[eliminated]}: коефіцієнти ${num(coefficientOf(p, eliminated))} і ${num(coefficientOf(q, eliminated))}`,
      ),
      answer: field("… ; …", variables),
      model: { text: factors.map(num).join("; "), lines: multiplicationLines(model) },
    },
    (text) => {
      const parts = text.split(";");
      if (parts.length !== 2) return retry("Запиши два числа через крапку з комою, наприклад 1; −2");
      const [first, second] = parts.map((part) => part && readLinear(part, variables));
      if (!first || !second || [first, second].some(({ coefficients }) => coefficients.some(Boolean))) return CANNOT_READ;
      const [m, n] = [first.constant, second.constant];
      if (!m || !n) return wrong("На нуль множити не можна");
      if (isOpposite(m, n)) {
        const next = multiplyBy(s, [m, n]);
        return { lines: multiplicationLines(next), next: nextStep(next) };
      }
      if (isOpposite(m, -n)) return wrong("Коефіцієнти стануть однаковими, а потрібні протилежні. Зміни знак одного множника");
      if (isOpposite(n, m) || isOpposite(n, -m)) return wrong("Переплутано порядок: спочатку множник для першого рівняння");
      return wrong(NOT_OPPOSITE);
    },
  );
}

function addEquations(s: Solving, eliminated: Index): Step {
  const { variables } = s;
  const kept = other(eliminated);
  const [p, q] = multipliedEquations(s);
  const reduced: Reduced = {
    variable: kept,
    coefficient: coefficientOf(p, kept) + coefficientOf(q, kept),
    constant: p.constant + q.constant,
  };
  const model = reducedText(variables, reduced);
  return makeStep(
    {
      rule: ruleOf(s, 1),
      prompt: "Додай рівняння почленно і запиши результат",
      hint: textMarkup(`${variables[eliminated]} зникає. Додай коефіцієнти при ${variables[kept]} і праві частини`),
      answer: field("… = …", variables),
      model: { text: model, lines: [math(model)] },
    },
    (text) =>
      readReduced(s, reduced, text, {
        extraVariable: `Після додавання ${variables[eliminated]} має зникнути: коефіцієнти протилежні`,
        explain: (a, c) =>
          isClose(a, reduced.coefficient)
            ? "Коефіцієнт правильний, перевір суму правих частин"
            : isClose(c, reduced.constant)
              ? `Права частина правильна, перевір коефіцієнт при ${variables[kept]}`
              : `Додай окремо коефіцієнти при ${variables[kept]} і окремо праві частини`,
      }),
  );
}

/* ---------- рівняння з однією змінною ---------- */

const reducedText = (variables: Variables, { variable, coefficient, constant }: Reduced) =>
  `${sumOf([coefficient, variables[variable]])} = ${num(constant)}`;

interface ReducedMessages {
  /** Друга змінна не зникла */
  extraVariable: string;
  /** Чому рівняння coefficient·x = constant неправильне */
  explain: (coefficient: number, constant: number) => string;
  /** Дописати на дошку зведене рівняння, якщо учень записав його незведеним */
  showsReduced?: boolean;
}
/** Перевіряє рівняння, у якому мала лишитися одна змінна */
function readReduced(s: Solving, reduced: Reduced, text: string, { extraVariable, explain, showsReduced }: ReducedMessages): Verdict | StepDone {
  const { variables, solution } = s;
  const { variable: kept } = reduced;
  const [name, gone] = [variables[kept], variables[other(kept)]];
  if (!text.includes("=")) return NEEDS_EQUATION;
  const typed = readEquation(text, variables);
  if (!typed) return CANNOT_READ;
  const [coefficient, { constant }] = [coefficientOf(typed, kept), typed];
  if (text.includes(gone)) return wrongText(extraVariable);
  if (isClose(coefficient, 0)) {
    return isClose(constant, 0)
      ? wrong("Вийшла тотожність. Підставляй в інше рівняння, не в те, з якого виражено змінну")
      : wrongText(`У рівнянні має лишитися ${name}`);
  }
  if (!isClose(coefficient * reduced.constant, constant * reduced.coefficient)) return wrongText(explain(coefficient, constant));

  const line = typedEquation(text);
  // учень одразу записав "x = 3"
  if (new RegExp(`^${name}=−?\\d+$`).test(text)) return { lines: [line], next: findSecond(s, reduced), count: 2 };
  const isSimplified = new RegExp(`^−?\\d*${name}=−?\\d+$`).test(text);
  const equationToSolve = isSimplified ? { variable: kept, coefficient, constant } : reduced;
  return {
    lines: showsReduced && !isSimplified ? [line, math(reducedText(variables, reduced))] : [line],
    next: findValue({ ...s, reduced: equationToSolve }, kept, solution[kept]),
  };
}

/** Крок, у якому треба знайти значення однієї змінної */
function valueStep(s: Solving, i: Index, info: { rule: number; prompt: string; hint: string; lines: string[]; advice: string }, next: () => Step | null) {
  const name = s.variables[i];
  const value = s.solution[i];
  const { lines, advice, ...rest } = info;
  return makeStep(
    { ...rest, answer: field("число", s.variables, `$${name}$ =`), model: { text: num(value), lines } },
    (text) => {
      const typed = text.startsWith(`${name}=`) ? text.slice(2) : text;
      const read = readLinear(typed, s.variables);
      if (!read) return CANNOT_READ;
      if (/[a-z]/.test(typed)) return retry("Тут має бути число");
      if (!isClose(read.constant, value)) return isClose(read.constant, -value) ? wrong("Перевір знак") : wrongText(advice);
      if (!/^−?\d+$/.test(typed)) return retry("Обчисли до кінця");
      return { lines: [math(`${name} = ${num(value)}`)], next: next() };
    },
  );
}

function findValue(s: Solving, i: Index, value: number): Step {
  const reduced = s.reduced!;
  const name = s.variables[i];
  const { coefficient, constant } = reduced;
  const division = coefficient === 1 ? "" : `${num(constant)} : ${inBrackets(coefficient)}`;
  return valueStep(
    s,
    i,
    {
      rule: ruleOf(s, 2),
      prompt: textMarkup(`Знайди ${name}`),
      hint: textMarkup(`$${reducedText(s.variables, reduced)}$, поділи на ${num(coefficient)}`),
      lines: [textMarkup(division ? `${name} = ${division} = ${num(value)}` : `$${name} = ${num(value)}$`)],
      advice: `Поділи праву частину на коефіцієнт при ${name}`,
    },
    () => findSecond(s, reduced),
  );
}

function findSecond(s: Solving, { variable: known }: Reduced): Step {
  const { variables, solution, expressed, equations } = s;
  const i = other(known);
  const [name, knownName] = [variables[i], variables[known]];
  const [value, knownValue] = [num(solution[i]), solution[known]];
  return valueStep(
    s,
    i,
    {
      rule: ruleOf(s, 3),
      prompt: textMarkup(`Підстав $${knownName} = ${num(knownValue)}$ і знайди ${name}`),
      hint: expressed
        ? textMarkup(`Підстав у вираз $${name} = ${expressed.text}$`)
        : "Підстав знайдене число в будь-яке рівняння системи",
      lines: expressed ? [math(bySubstitution(expressed.text))] : [math(byEquation()), math(`${name} = ${value}`)],
      advice: `Підстав $${knownName} = ${num(knownValue)}$ і порахуй ще раз`,
    },
    () => null,
  );

  function bySubstitution(expression: string): string {
    const substituted = expression
      .replace(new RegExp(`(\\d?)${knownName}`), (_, digit: string) => `${digit && `${digit}·`}${inBrackets(knownValue)}`)
      .replace(/^\((−\d+)\)/, "$1");
    return substituted === value ? `${name} = ${value}` : `${name} = ${substituted} = ${value}`;
  }
  /** Підставляє в рівняння з меншим коефіцієнтом при невідомій */
  function byEquation(): string {
    const [p, q] = equations;
    const e = Math.abs(coefficientOf(p, i)) <= Math.abs(coefficientOf(q, i)) ? p : q;
    const [k, own] = [coefficientOf(e, known), coefficientOf(e, i)];
    const terms: [number, string][] = [[k, `${Math.abs(k) === 1 ? "" : "·"}${inBrackets(knownValue)}`], [own, name]];
    return `${sumOf(...(i ? terms : terms.reverse()))} = ${num(e.constant)}`;
  }
}

/* ---------- порядок кроків ---------- */

/** Перший крок розв'язування або той, який іде за виконаним */
export function nextStep(s: Solving): Step {
  if (s.unprepared.length) return prepare(s);
  if (s.method === "sub") return s.expressed ? substitute(s, s.expressed) : express(s);
  if (s.multiplied) return addEquations(s, s.multiplied.eliminated);
  const [p, q] = s.equations;
  // коефіцієнти вже протилежні: множити не треба
  const areOpposite = INDEXES.some((v) => isClose(coefficientOf(p, v), -coefficientOf(q, v)));
  return areOpposite ? nextStep(multiplyBy(s, [1, 1])) : multiplyEquations(s);
}

export const conclusionText = ({ preparation, solution: [a, b] }: Solving) =>
  preparation?.type === "points"
    ? `$k = ${num(a)}$, $b = ${num(b)}$: $y = ${sumOf([a, "x"], [b, ""])}$`
    : `Відповідь: (${num(a)}; ${num(b)})`;

/** Перевіряє пару чисел, яку учень знайшов сам */
export function checkPair(s: Solving, text: string): Verdict | null {
  const { variables: [x, y], solution, equations, preparation } = s;
  const bare = text.replace(/^\((.*)\)$/, "$1").replace(new RegExp(`^${x}=`), "").replace(new RegExp(`;${y}=`), ";");
  const [, first, second] = /^(−?\d+);(−?\d+)$/.exec(bare) ?? [];
  if (!first || !second) return retryText(`Запиши два числа через крапку з комою: (${x}; ${y})`);
  const [a, b] = [first, second].map((n) => Number(n.replace("−", "-"))) as [number, number];
  if (a === solution[0] && b === solution[1]) return null;
  if (a === solution[1] && b === solution[0]) return wrongText(`Переплутано порядок: спочатку ${x}, потім ${y}`);
  if (preparation?.type === "points") return wrong("Пара не підходить до умови");
  const [fitsFirst, fitsSecond] = equations.map((e) => e.coefficients[0] * a + e.coefficients[1] * b === e.constant);
  if (fitsFirst || fitsSecond) return wrong(`Пара підходить лише до ${fitsFirst ? "першого" : "другого"} рівняння`);
  return wrong("Пара не підходить до жодного рівняння");
}
