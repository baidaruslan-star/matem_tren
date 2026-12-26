import { num, signOf, sumOf, textMarkup } from "../core/expression";
import { choice } from "../core/expressionTask";
import {
  byVariable, determinant, equation, equationText, multiply, systemText, through,
  type Index, type LinearEquation, type LinearSystem, type Variables,
} from "../core/linearSystem";
import {
  checkPair, conclusionText, nextStep, pairField, type Expressed, type Method, type Point, type Preparation, type Solving,
} from "../core/linearSystemSteps";
import { gcd, lcm } from "../core/numbers";
import { chance, pick, randomInt, randomNonZero, until } from "../core/random";
import { line } from "../core/solution";
import { walk } from "../core/steps";
import type { Level, Task, Trainer } from "../core/types";
import { right, wrongSeeSolution } from "../core/verdict";

/** Умова: рівняння такі, як їх бачить учень, і зведені до вигляду ax + by = c */
interface SystemTask {
  texts: string[];
  equations: LinearSystem;
  preparation?: Preparation;
  /** Які рівняння треба звести */
  unprepared?: Index[];
  expressed?: Expressed;
}
type Pair = readonly [number, number];
const randomSign = () => (chance(0.5) ? 1 : -1);

/* ---------- системи стандартного вигляду ---------- */

const PAIRS = [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [4, 6], [5, 6], [3, 7], [6, 9]] as const;

/** Система, зручна для способу; solution — пара (своя змінна, змінна, яку виражаємо чи усуваємо) */
function convenientSystem(method: Method, level: Level, solution: Pair): LinearSystem {
  const line = (a: number, b: number) => through(a, b, solution);
  if (method === "sub") {
    if (level <= 2) {
      return [
        line(randomNonZero(-5, 5), level === 2 && chance(0.25) ? -1 : 1),
        line(randomInt(2, 5), randomNonZero(-5, 5)),
      ];
    }
    // спільний множник: спершу зручно поділити рівняння на нього
    const factor = chance(0.5) ? randomInt(2, 4) : 1;
    return [
      line(factor * randomNonZero(-4, 4), factor * (factor === 1 ? -1 : randomSign())),
      line(randomInt(3, 9), randomNonZero(-9, 9)),
    ];
  }
  if (level === 1) {
    const b = randomNonZero(-6, 6);
    return [line(randomInt(1, 6), b), line(randomNonZero(-3, 6), -b)];
  }
  if (level === 2) {
    const [b, m] = [randomInt(1, 4), randomInt(1, 3)];
    const first = line(randomInt(1, 5), randomSign() * b);
    const [a, d] = [randomInt(1, 5), randomSign() * b * m];
    return [first, line(a, m === 1 ? first.coefficients[1] : d)];
  }
  const [[b, d], [a, c]] = [pick(PAIRS), pick(PAIRS)];
  return [line(a, randomSign() * b), line(c, randomSign() * d)];
}
function standardSystem(method: Method, level: Level, [x, y]: Pair): LinearSystem {
  const isSwapped = chance(0.5);
  const system = until(() => {
    const candidate = convenientSystem(method, level, isSwapped ? [y, x] : [x, y]);
    return !determinant(candidate) || candidate.some((e) => Math.abs(e.constant) > 70) ? null : candidate;
  });
  const swap = ({ coefficients: [a, b], constant }: LinearEquation) => (isSwapped ? equation(b, a, constant) : equation(a, b, constant));
  const [p, q] = system;
  return chance(0.5) ? [swap(p), swap(q)] : [swap(q), swap(p)];
}

const standard = (method: Method, level: Level, solution: Pair, variables: Variables): SystemTask => {
  const equations = standardSystem(method, level, solution);
  return { equations, texts: equations.map((e) => equationText(e, variables)) };
};
/** Одну змінну вже виражено через іншу */
function withExpressedVariable(solution: Pair, variables: Variables): SystemTask {
  const variable = randomInt(0, 1) as Index;
  const rest = variable ? 0 : 1;
  const { slope, free, expressedEquation, second } = until(() => {
    const k = randomNonZero(-4, 4);
    const b = solution[variable] - k * solution[rest];
    const candidate = { slope: k, free: b, expressedEquation: byVariable(variable, 1, -k, b), second: through(randomInt(1, 5), randomNonZero(-4, 5), solution) };
    return !determinant([candidate.expressedEquation, candidate.second]) || Math.abs(candidate.second.constant) > 50 ? null : candidate;
  });
  const text = sumOf([slope, variables[rest]], [free, ""]);
  const source = randomInt(0, 1) as Index;
  const texts = [`${variables[variable]} = ${text}`, equationText(second, variables)];
  return {
    equations: source ? [second, expressedEquation] : [expressedEquation, second],
    texts: source ? texts.reverse() : texts,
    expressed: { variable, slope, free, text, source },
  };
}

/* ---------- рівняння, які треба спростити ---------- */

function withBrackets(method: Method, solution: Pair, variables: Variables): SystemTask {
  const [x, y] = variables;
  const equations = standardSystem(method, 2, solution);
  const texts = equations.map(({ coefficients: [a, b], constant }) => {
    const { m, sign } = until(() => {
      const bracket = { m: randomInt(2, 5), sign: randomSign() };
      return bracket.m === a && bracket.m * bracket.sign === b ? null : bracket;
    });
    const [restX, restY] = [a - m, b - m * sign];
    const rest = restX && ` ${signOf(restX)} ${sumOf([Math.abs(restX), x])}`;
    return `${m}(${x} ${signOf(sign)} ${y})${rest || ""} = ${sumOf([constant, ""], [-restY, y])}`;
  });
  return { equations, texts, preparation: { type: "brackets" }, unprepared: [0, 1] };
}

const DENOMINATORS: Record<Method, [number, number][]> = {
  sub: [[2, 4], [3, 6], [2, 6], [4, 2], [6, 3]],
  add: [[2, 3], [3, 2], [2, 5], [3, 4], [4, 6], [5, 2]],
};
function withFractions(method: Method, [x, y]: Variables): SystemTask & { solution: Pair } {
  const [d, h] = pick(DENOMINATORS[method]);
  const common = lcm(d, h);
  const sign = randomSign();
  const solution = until((): Pair | null => {
    const pair = [d * randomInt(-2, 3), h * randomInt(-2, 3)] as const;
    return pair[0] || pair[1] ? pair : null;
  });
  const whole = through(common / d, (sign * common) / h, solution);
  const second = until(() => {
    const candidate = through(randomInt(1, 4), randomNonZero(-4, 4), solution);
    return determinant([whole, candidate]) ? candidate : null;
  });
  const source = randomInt(0, 1) as Index;
  const texts = [
    `${x}/${d} ${signOf(sign)} ${y}/${h} = ${num(whole.constant / common)}`,
    equationText(second, [x, y]),
  ];
  return {
    solution,
    equations: source ? [second, whole] : [whole, second],
    texts: source ? texts.reverse() : texts,
    preparation: { type: "fractions", denominator: common },
    unprepared: [source],
  };
}

function lineThroughPoints(): SystemTask & { solution: Pair } {
  const [k, b] = [randomNonZero(-4, 4), randomNonZero(-7, 7)];
  const x1 = randomNonZero(-4, 5);
  const x2 = until(() => {
    const x = randomNonZero(-4, 5);
    return x === x1 ? null : x;
  });
  const points = [x1, x2].map((x): Point => [x, k * x + b]) as [Point, Point];
  const name = (letter: string, [x, y]: Point) => `${letter}(${num(x)}; ${num(y)})`;
  return {
    solution: [k, b],
    equations: points.map(([x, y]) => equation(x, 1, y)) as [LinearEquation, LinearEquation],
    texts: [name("A", points[0]), name("B", points[1])],
    preparation: { type: "points", points },
    unprepared: [0, 1],
  };
}

/* ---------- завдання ---------- */

const PLAN: Record<Method, { title: string; how: string; rules: string[] }> = {
  sub: {
    title: "Спосіб підстановки",
    how: "способом підстановки",
    rules: [
      "Вирази одну змінну через іншу",
      "Підстав цей вираз в інше рівняння",
      "Розв'яжи рівняння з однією змінною",
      "Знайди другу змінну",
    ],
  },
  add: {
    title: "Спосіб додавання",
    how: "способом додавання",
    rules: [
      "Домнож рівняння, щоб коефіцієнти при одній змінній стали протилежними",
      "Додай рівняння почленно",
      "Розв'яжи рівняння з однією змінною",
      "Підстав і знайди другу змінну",
    ],
  },
};
const PREPARE = {
  standard: "Зведи рівняння до вигляду $ax + by = c$",
  points: "Склади систему за координатами точок",
};

function solve(method: Method, variables: Variables, solution: Pair, task: SystemTask): Task {
  const { equations, texts, preparation, unprepared = [], expressed } = task;
  const solving: Solving = { method, variables, solution, equations, preparation, unprepared, expressed };
  const first = nextStep(solving);
  const { lines, total } = walk(first);
  const conclusion = textMarkup(conclusionText(solving));
  const isLine = preparation?.type === "points";
  const { how, title } = PLAN[method];
  const answerText = `(${num(solution[0])};${num(solution[1])})`;
  return {
    prompt: textMarkup(
      isLine ? `Пряма $y = kx + b$ проходить через точки A і B. Знайди k і b ${how}` : `Розв'яжи систему ${how}`,
    ),
    question: isLine ? texts.join(", ") : textMarkup(systemText(texts)),
    lead: textMarkup(`Запиши відповідь парою чисел (${variables.join("; ")})`),
    hint: first.hint,
    explanation: title,
    solution: [...lines, conclusion].map((text) => line(text)),
    record: isLine ? ["y = kx + b", texts.join(", ")].join("; ") : texts.join("; "),
    topic: preparation ? `${method}-${isLine ? "points" : "standard"}` : method,
    steps: { first, total, conclusion, answer: answerText },
    answer: {
      ...pairField(variables),
      check(text: string) {
        const verdict = checkPair(solving, text);
        if (!verdict) return right;
        return verdict.result === "wrong" ? wrongSeeSolution(verdict.message) : verdict;
      },
    },
  };
}

const COUNTS = { one: "Один", none: "Жодного", many: "Безліч" };
function countSolutions(variables: Variables, solution: Pair): Task {
  const m = pick([-3, -2, 2, 3]);
  const [a, b] = until((): Pair | null => {
    const pair = [randomInt(1, 4), randomNonZero(-5, 5)] as const;
    return gcd(...pair) > 1 ? null : pair;
  });
  const simple = through(a, b, solution);
  const count = pick(["one", "none", "many"] as const);
  const scaled = multiply(simple, m);
  const second = equation(
    scaled.coefficients[0],
    count === "one" ? -scaled.coefficients[1] : scaled.coefficients[1],
    scaled.constant + (count === "none" ? randomNonZero(-4, 4) : 0),
  );
  const isReversed = chance(0.5);
  const texts = [simple, second].map((e) => equationText(e, variables));
  const [first, last] = isReversed ? ["друге", "першим"] : ["перше", "другим"];
  const why = {
    one: `Коефіцієнти при ${variables[1]} різні, тож прямі перетинаються: один розв'язок`,
    none: "Ліві частини однакові, а праві різні: розв'язків немає",
    many: "Рівняння однакові: розв'язків безліч",
  }[count];
  if (isReversed) texts.reverse();
  return {
    prompt: "Скільки розв'язків має система?",
    question: textMarkup(systemText(texts)),
    lead: "Порівняй коефіцієнти двох рівнянь",
    hint: "Помнож одне рівняння так, щоб коефіцієнти при першій змінній стали однаковими",
    explanation: `Помнож ${first} рівняння на ${num(m)} і порівняй із ${last}`,
    solution: [systemText([equationText(scaled, variables), equationText(second, variables)]), why].map((text) => line(textMarkup(text))),
    record: texts.join("; "),
    topic: "count",
    explainsRight: true,
    answer: { ...choice(Object.values(COUNTS), COUNTS[count]), check: (key: string) => (key === COUNTS[count] ? right : wrongSeeSolution()) },
  };
}

const LETTERS: Variables[] = [["x", "y"], ["x", "y"], ["x", "y"], ["a", "b"], ["m", "n"], ["p", "t"], ["u", "v"]];

function generate(level: Level, mode: string): Task {
  const method = mode === "mix" ? pick<Method>(["sub", "add"]) : (mode as Method);
  const variables = pick(LETTERS);
  const [min, max] = level === 1 ? [-3, 6] : [-6, 7];
  const pair: Pair = [randomInt(min!, max!), randomInt(min!, max!)];
  const solution: Pair = pair[0] || pair[1] ? pair : [2, -1];
  if (level < 4) {
    const isExpressed = level === 1 && method === "sub";
    return solve(method, variables, solution, isExpressed ? withExpressedVariable(solution, variables) : standard(method, level, solution, variables));
  }
  switch (pick(["brackets", "brackets", "fractions", "fractions", "line", "count"])) {
    case "brackets":
      return solve(method, variables, solution, withBrackets(method, solution, variables));
    case "fractions": {
      const task = withFractions(method, variables);
      return solve(method, variables, task.solution, task);
    }
    case "line": {
      const task = lineThroughPoints();
      return solve(method, ["k", "b"], task.solution, task);
    }
    default:
      return countSolutions(variables, solution);
  }
}

/* ---------- тренажер ---------- */

/** "x + y = 5; x/2 − y = 1" або "y = kx + b; A(1; 2), B(3; 4)" */
function recordToMarkup(record: string): string {
  const [first, second] = record.split(/; (.*)/);
  return [first!, second!].map((part) => (part.startsWith("A(") ? part : textMarkup(`$${part}$`))).join("; ");
}


const EXAMPLES: Record<Level, Record<Method, string>> = {
  1: { sub: "$y = 2x − 1$ і $3x + y = 9$", add: "$2x + 3y = 7$ і $4x − 3y = 5$" },
  2: { sub: "$x − 3y = 5$ і $2x + 5y = −1$", add: "$3x + 2y = 8$ і $5x − 4y = 6$" },
  3: { sub: "$3x + 9y = 39$ і $7x + 4y = 40$", add: "$4x + 9y = −24$ і $3x − 6y = −18$" },
  4: { sub: "$2(x − y) + 3x = −20 + 3y$, $x/2 + y/4 = 3$", add: "$5(x + y) − 2x = 1 + y$, $x/2 − y/3 = 3$" },
};
const topic = (title: string, rules: string[]) => ({ title, rules: rules.map(textMarkup), isPlan: true });

const trainer: Trainer = {
  storageKey: "systemy-v1",
  grade: 7,
  subject: "алгебра",
  title: "Системи лінійних рівнянь",
  intro:
    "Спосіб підстановки і спосіб додавання. Пиши кнопками або з клавіатури, пару чисел — через крапку з комою: (3;\u00a0−2). " +
    "Enter — перевірити.",
  modes: [
    { id: "sub", label: "Підстановка" },
    { id: "add", label: "Додавання" },
    { id: "mix", label: "Змішано" },
  ],
  defaultMode: "sub",
  withoutSteps: "Лише пара чисел",
  examples(level, mode) {
    const { sub, add } = EXAMPLES[level];
    const systems = mode === "mix" ? `${sub}; ${add}` : EXAMPLES[level][mode as Method];
    return textMarkup(systems) + (level === 4 ? ", пряма через дві точки, кількість розв'язків" : "");
  },
  topics: {
    ...Object.fromEntries(
      Object.entries(PLAN).flatMap(([method, { title, rules }]) => [
        [method, topic(title, rules)],
        [`${method}-standard`, topic(title, [PREPARE.standard, ...rules])],
        [`${method}-points`, topic(title, [PREPARE.points, ...rules])],
      ]),
    ),
    count: topic("Скільки розв'язків", [
      "Зрівняй коефіцієнти при одній змінній",
      "Коефіцієнти при другій різні: один розв'язок",
      "Ліві частини однакові, праві різні: жодного",
      "Рівняння однакові: безліч",
    ]),
  },
  generate,
  recordToMarkup,
};

export default trainer;
