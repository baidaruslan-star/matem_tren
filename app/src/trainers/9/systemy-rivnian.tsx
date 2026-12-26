import type { ReactElement } from "react";
import { inBrackets, num, plus, ratio, signOf, sumOf, times } from "../core/expression";
import { choice, number, numbers, sectionTrainer, type Draft, type Section } from "../core/expressionTask";
import { FunctionGraph, type Curve } from "../core/FunctionGraph";
import { signKeys } from "../core/keypads";
import { pairsAnswer, pairsText, pairText, satisfies, uniquePairs, type Pair } from "../core/pairsAnswer";
import { chance, pick, randomInt, randomNonZero, shuffle, until } from "../core/random";
import * as problems from "../core/systemProblems";
import type { ModelProblem, Problem } from "../core/systemProblems";
import { CIRCLE, formText, formValue, linearText, PRODUCT, quadraticText, substitute, type CurveForm } from "../core/systems";
import { ERASE, OK } from "../core/input";

/* ---------- система ---------- */

const system = (equations: string[]) => `⟦${equations.map((e) => `$${e}$`).join("|")}⟧`;
const inOneLine = (equations: string[]) => equations.map((e) => `$${e}$`).join(" і ");

interface SystemTask {
  equations: [string, string];
  solutions: Pair[];
  hint: string;
  solution: string[];
}
function solveSystem({ equations, solutions: all, hint, solution }: SystemTask, prompt = "Розв'яжи систему рівнянь"): Draft {
  const solutions = uniquePairs(all);
  return {
    prompt,
    question: system(equations),
    record: inOneLine(equations),
    hint,
    solution: [...solution, `Відповідь: ${pairsText(solutions)}`],
    answer: pairsAnswer(solutions, equations),
  };
}

/* ---------- лінійне рівняння і крива: спосіб підстановки ---------- */

interface LinearAndCurve {
  forms: CurveForm[];
  /** Напрямки прямої: кроки по x та y між спільними точками */
  directions: Pair[];
  /** Лінійне рівняння вже має вигляд y = kx + b */
  isExpressed?: boolean;
  isCurveFirst?: boolean;
  /** Завжди два розв'язки */
  hasTwoSolutions?: boolean;
}
const linearAndCurve = ({ forms, directions, isExpressed, isCurveFirst, hasTwoSolutions }: LinearAndCurve): SystemTask =>
  until(() => {
    const [dx, dy] = pick(directions);
    const form = pick(forms);
    const start: Pair = [randomInt(-7, 7), randomInt(-7, 7)];
    const t = randomNonZero(-7, 7);
    const finish: Pair = [start[0] + t * dx, start[1] + t * dy];
    const value = formValue(form, start);
    if (Math.max(...finish.map(Math.abs)) > 9 || value !== formValue(form, finish)) return null;
    // уздовж прямої форма є квадратним тричленом зі старшим коефіцієнтом leading
    const leading = form[0] * dx * dx + form[1] * dx * dy + form[2] * dy * dy;
    if (!leading) return null;
    const [a, b] = dy < 0 || (!dy && dx > 0) ? [-dy, dx] : [dy, -dx];
    const c = a * start[0] + b * start[1];

    const isEllipse = 4 * form[0] * form[2] > form[1] ** 2;
    const extreme = value - (leading * t * t) / 4;
    const kind = hasTwoSolutions ? 1 : Math.random();
    let k = value;
    if (kind < 0.08) {
      // пряма не перетинає криву
      k = leading > 0 ? Math.floor(extreme) - randomInt(1, 3) : Math.ceil(extreme) + randomInt(1, 3);
      if (isEllipse && k <= 0) return null;
    } else if (kind < 0.16) {
      // пряма дотикається до кривої
      if (t % 2) return null;
      k = extreme;
    }
    if (Math.abs(k) > 90 || Math.abs(c) > 25 || (isEllipse && !k)) return null;

    const { solutions, expressed, solution } = substitute([a, b, c], form, k);
    const linear = isExpressed ? expressed : `${linearText(a, b)} = ${num(c)}`;
    const curve = `${formText(form)} = ${num(k)}`;
    return {
      equations: isCurveFirst ? [curve, linear] : [linear, curve],
      solutions,
      hint: "Вирази одну змінну з лінійного рівняння і підстав у друге",
      solution: isExpressed ? solution.slice(1) : solution,
    };
  });

const DIAGONAL: Pair[] = [[1, 1], [1, -1]];
const STEEP: Pair[] = [[1, 2], [1, -2], [2, 1], [2, -1], [1, 3], [3, -1]];
const bySubstitution = (options: LinearAndCurve) => () => solveSystem(linearAndCurve(options));

function knownX(): Draft {
  const [r, [x0, y]] = pick([
    [25, [3, 4]], [25, [4, 3]], [100, [6, 8]], [100, [8, 6]], [169, [5, 12]], [169, [12, 5]],
  ] as const);
  const x = x0 * pick([1, -1]);
  return solveSystem({
    equations: [`x = ${num(x)}`, `x² + y² = ${r}`],
    solutions: [[x, -y], [x, y]],
    hint: "Підстав значення x у друге рівняння",
    solution: [`$${inBrackets(x)}² + y² = ${r}$`, `$y² = ${y * y}$, $y = ${y}$ або $y = ${num(-y)}$`],
  });
}

/* ---------- графіки рівнянь ---------- */

interface EquationGraph {
  equation: string;
  name: string;
  curve: Curve;
}
const circle = (squaredRadius: number): EquationGraph => ({
  equation: `x² + y² = ${squaredRadius}`,
  name: "коло",
  curve: {
    path(X, Y) {
      const [left, right] = [X(-Math.sqrt(squaredRadius)), X(Math.sqrt(squaredRadius))];
      const radius = (right - left) / 2;
      return `M${left} ${Y(0)}A${radius} ${radius} 0 1 0 ${right} ${Y(0)}A${radius} ${radius} 0 1 0 ${left} ${Y(0)}`;
    },
  },
});
const functionGraph = (formula: string, name: string, equation = `y = ${formula}`): EquationGraph => ({ equation, name, curve: { formula } });
const straight = (k: number, b: number) => functionGraph(k ? plus(times(k), b) : num(b), "пряма");
const parabola = (a: number, b: number, c: number) => functionGraph(quadraticText(a, b, c), "парабола");
const hyperbola = (k: number) => functionGraph(`${num(k)}/x`, "гіпербола", `xy = ${num(k)}`);

const drawBoth = (first: EquationGraph, second: EquationGraph, points: Pair[] = []): ReactElement => (
  <FunctionGraph curves={[first.curve, { ...second.curve, style: "second" }]} points={points} label="Графіки двох рівнянь системи" />
);

interface Crossing {
  first: EquationGraph;
  second: EquationGraph;
  points: Pair[];
}
const DIVISORS = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
/** Крива і пряма зі спільними точками в цілих координатах */
const crossing = (kind: "parabola" | "circle" | "hyperbola"): Crossing =>
  until(() => {
    let curve: EquationGraph;
    let points: [Pair, Pair];
    let slope: number;
    if (kind === "parabola") {
      const [s, m, n, i, j] = [pick([1, -1]), randomInt(-2, 2), randomInt(-4, 4), randomInt(-2, 2), randomInt(-2, 2)];
      if (i >= j) return null;
      points = [[m + i, s * i * i + n], [m + j, s * j * j + n]];
      slope = s * (i + j);
      curve = parabola(s, -2 * s * m, s * m * m + n);
    } else if (kind === "circle") {
      const squaredRadius = pick([5, 10, 13, 25, 25]);
      const coordinates = [0, ...DIVISORS].sort((a, b) => a - b);
      const onCircle = coordinates.flatMap((x) =>
        coordinates.filter((y) => x * x + y * y === squaredRadius).map((y): Pair => [x, y]),
      );
      points = [pick(onCircle), pick(onCircle)];
      const [p, q] = points;
      if (p[0] >= q[0]) return null;
      slope = (q[1] - p[1]) / (q[0] - p[0]);
      curve = circle(squaredRadius);
    } else {
      const k = randomNonZero(-6, 6);
      const abscissas = DIVISORS.filter((x) => k % x === 0 && Math.abs(k / x) < 6);
      const [x1, x2] = [pick(abscissas), pick(abscissas)];
      if (x1 >= x2) return null;
      points = [[x1, k / x1], [x2, k / x2]];
      slope = -k / (x1 * x2);
      curve = hyperbola(k);
    }
    if (!Number.isInteger(slope) || Math.abs(slope) > 3) return null;
    const free = points[0][1] - slope * points[0][0];
    if (points.flat().some((v) => Math.abs(v) > 5) || Math.abs(free) > 8) return null;
    return { first: curve, second: straight(slope, free), points };
  });

const describe = (first: EquationGraph, second: EquationGraph) => `Перше рівняння — ${first.name}, друге — ${second.name}`;
const readGraph = (kinds: Parameters<typeof crossing>[0][]) => () => {
  const { first, second, points } = crossing(kinds.length > 1 ? pick(kinds) : kinds[0]!);
  const draft = solveSystem(
    {
      equations: [first.equation, second.equation],
      solutions: points,
      hint: "Розв'язки системи — координати спільних точок графіків",
      solution: [describe(first, second), `Спільні точки: ${pairsText(points)}`],
    },
    "Розв'яжи систему за графіком",
  );
  return { ...draft, picture: drawBoth(first, second), solution: [...draft.solution, drawBoth(first, second, points)] };
};

const countRoots = (a: number, b: number, c: number) => 1 + Math.sign(b * b - 4 * a * c);
type Counted = [first: EquationGraph, second: EquationGraph, count: number];

function circleAndHorizontal(): Counted {
  const r = randomInt(2, 5);
  const b = pick([randomInt(-r + 1, r - 1), r, -r, r + 1, -r - 1]);
  return [circle(r * r), straight(0, b), 1 + Math.sign(r - Math.abs(b))];
}
const circleAndParabola = (): Counted =>
  until(() => {
    const [r, s] = [randomInt(2, 4), pick([1, -1])];
    // c — ордината вершини для віток угору
    const c = pick([r, r + 1, -r, -r, -r - 1, -r - 1, randomInt(1 - r, r - 1), -r * r - 1]);
    if (c < -5 || (r === 2 && c === -4)) return null;
    const D = 1 + 4 * (c + r * r);
    const ordinates = D < 0 ? [] : D ? [(-1 - Math.sqrt(D)) / 2, (-1 + Math.sqrt(D)) / 2] : [-0.5];
    const count = ordinates.reduce((sum, y) => sum + (Math.abs(y - c) < 1e-9 ? 1 : y > c ? 2 : 0), 0);
    return [circle(r * r), parabola(s, 0, s * c), count];
  });
function circleAndHyperbola(): Counted {
  const k = randomNonZero(-6, 6);
  const squaredRadius = pick([4, 9, 16, 25, 2 * Math.abs(k)]);
  return [circle(squaredRadius), hyperbola(k), 2 + 2 * Math.sign(squaredRadius - 2 * Math.abs(k))];
}
const parabolaAndLine = (): Counted =>
  until(() => {
    const [s, m, n] = [pick([1, -1]), randomInt(-2, 2), randomInt(-3, 3)];
    const [k, shift] = [randomInt(-2, 2), pick([0, 0, 1, -1, 3, -3])];
    const [b, c] = [-2 * s * m, s * m * m + n];
    /** Пряма y = kx + tangent дотикається до параболи */
    const tangent = c - (b - k) ** 2 / (4 * s);
    const free = tangent + shift;
    if (!Number.isInteger(tangent) || Math.abs(free) > 5) return null;
    return [parabola(s, b, c), straight(k, free), countRoots(s, b - k, c - free)];
  });
function hyperbolaAndLine(): Counted {
  const [k, m, b] = [randomNonZero(-6, 6), pick([1, -1, 2, -2]), randomInt(-5, 5)];
  return [hyperbola(k), straight(m, b), countRoots(m, b, -k)];
}

function countSolutions(kinds: (() => Counted)[], showsGraph = false): Draft {
  const [first, second, count] = (kinds.length > 1 ? pick(kinds) : kinds[0]!)();
  const graph = drawBoth(first, second);
  return {
    prompt: "Скільки розв'язків має система?",
    question: system([first.equation, second.equation]),
    record: `кількість розв'язків: ${inOneLine([first.equation, second.equation])}`,
    picture: showsGraph ? graph : undefined,
    hint: showsGraph ? "Порахуй спільні точки графіків" : "Уяви або накресли графіки обох рівнянь",
    solution: [describe(first, second), `Спільних точок: ${count}`, ...(showsGraph ? [] : [graph])],
    answer: number(num(count)),
  };
}

/** Рівняння кожного виду і пояснення, як його впізнати */
const GRAPH_TYPES = {
  "Пряма": {
    equations: [
      () => `${linearText(pick([1, 2, 3]), randomNonZero(-3, 3))} = ${num(randomNonZero(-9, 9))}`,
      () => straight(randomNonZero(-4, 4), randomNonZero(-9, 9)).equation,
    ],
    reason: "Обидві змінні в першому степені: пряма",
  },
  "Парабола": {
    equations: [
      () => parabola(randomNonZero(-3, 3), 0, randomInt(-9, 9)).equation,
      () => `x² ${pick(["+", "−"])} y = ${num(randomNonZero(-9, 9))}`,
    ],
    reason: "Одна змінна у квадраті, інша в першому степені: парабола",
  },
  "Коло": {
    equations: [
      () => circle(randomInt(1, 9) ** 2).equation,
      () => `(x − ${randomInt(1, 5)})² + (y + ${randomInt(1, 5)})² = ${randomInt(1, 6) ** 2}`,
    ],
    reason: "Сума квадратів обох змінних: коло",
  },
  "Гіпербола": {
    equations: [
      () => hyperbola(randomNonZero(-12, 12)).equation,
      () => `y = ${num(randomNonZero(-9, 9))}/x`,
    ],
    reason: "Добуток змінних дорівнює числу: гіпербола",
  },
};
function nameGraph(): Draft {
  const names = Object.keys(GRAPH_TYPES) as (keyof typeof GRAPH_TYPES)[];
  const name = pick(names);
  const { equations, reason } = GRAPH_TYPES[name];
  return {
    prompt: "Що є графіком рівняння?",
    question: `$${pick(equations)()}$`,
    hint: "Подивись, чи є в рівнянні квадрати змінних або добуток xy",
    solution: [reason],
    answer: choice(names, name),
  };
}
function isSolution(): Draft {
  const { equations, solutions } = linearAndCurve({
    forms: [CIRCLE, PRODUCT, [1, 0, 0, 0, 1], [1, 0, 0, 0, -1]],
    directions: DIAGONAL,
    hasTwoSolutions: true,
  });
  const pair: Pair = [...pick(uniquePairs(solutions))];
  if (!chance(0.5)) {
    const changed = randomInt(0, 1);
    pair[changed]! += pick([1, -1, 2]);
  }
  const [fitsFirst, fitsSecond] = equations.map((equation) => satisfies(equation, pair));
  const equality = (isTrue?: boolean) => `рівність ${isTrue ? "правильна" : "неправильна"}`;
  return {
    prompt: `Чи є пара (${num(pair[0])}; ${num(pair[1])}) розв'язком системи?`,
    question: system(equations),
    record: inOneLine(equations),
    hint: "Підстав числа в обидва рівняння",
    solution: [`Перше рівняння: ${equality(fitsFirst)}`, `Друге рівняння: ${equality(fitsSecond)}`],
    answer: choice(["Так", "Ні"], fitsFirst && fitsSecond ? "Так" : "Ні"),
  };
}

function parameterOfSystem(): Draft {
  const r = randomInt(2, 9);
  const kind = randomInt(0, 3);
  const { equation: round } = circle(r * r);
  const task = (count: "один розв'язок" | "три розв'язки", equations: string[], severalValues = false) => ({
    prompt: `При ${severalValues ? "яких значеннях" : "якому значенні"} a система має ${count}?`,
    question: system(equations),
    record: `${count}: ${inOneLine(equations)}`,
  });
  if (kind === 0) {
    return {
      ...task("один розв'язок", [round, "y = a"], true),
      hint: "Пряма y = a має дотикатися до кола",
      solution: [`Радіус кола ${r}`, `Пряма дотикається до кола при $a = ${r}$ і $a = ${num(-r)}$`],
      answer: numbers([num(r), num(-r)], { placeholder: "число або числа через ;" }),
    };
  }
  const vertex = `Вершина параболи (0; a), радіус кола ${r}`;
  if (kind === 1) {
    return {
      ...task("три розв'язки", [round, "y = x² + a"]),
      hint: "Вершина параболи має лежати на колі",
      solution: [vertex, `Три спільні точки буде, коли вершина в найнижчій точці кола: $a = ${num(-r)}$`],
      answer: number(num(-r)),
    };
  }
  if (kind === 2) {
    return {
      ...task("один розв'язок", [round, "y = x² + a"]),
      hint: "Парабола має лише дотикатися до кола",
      solution: [vertex, `Одна спільна точка буде, коли вершина в найвищій точці кола: $a = ${r}$`],
      answer: number(num(r)),
    };
  }
  const [k, b] = until(() => {
    const [slope, middle] = [randomNonZero(-6, 6), randomNonZero(-6, 6)];
    return (middle - slope) % 2 || middle === slope ? null : [slope, middle];
  }) as [number, number];
  const c = randomInt(-5, 5);
  const a = c - (b - k) ** 2 / 4;
  return {
    ...task("один розв'язок", [parabola(1, b, c).equation, `y = ${times(k)} + a`]),
    hint: "Прирівняй праві частини і прирівняй дискримінант до нуля",
    solution: [
      `$${quadraticText(1, b - k, c)} − a = 0$`,
      `D = $${inBrackets(b - k)}² − 4·(${num(c)} − a) = 0$`,
      `$a = ${num(a)}$`,
    ],
    answer: number(num(a)),
  };
}

/* ---------- додавання і заміна змінних ---------- */

function addSquares(): Draft {
  const [x, y] = [randomInt(1, 7), randomNonZero(-9, 9)];
  const [a, b] = [x * x + y, x * x - y];
  return solveSystem({
    equations: [`x² + y = ${num(a)}`, `x² − y = ${num(b)}`],
    solutions: [[-x, y], [x, y]],
    hint: "Додай рівняння: y зникне",
    solution: [
      `Додаємо: $2x² = ${2 * x * x}$, $x² = ${x * x}$`,
      `$x = ${num(-x)}$ або $x = ${x}$`,
      `$y = ${num(a)} − ${x * x} = ${num(y)}$`,
    ],
  });
}
function subtractProducts(): Draft {
  const [x, y] = [randomNonZero(-7, 7), randomNonZero(-7, 7)];
  return solveSystem({
    equations: [`xy + x = ${num(x * y + x)}`, `xy − x = ${num(x * y - x)}`],
    solutions: [[x, y]],
    hint: "Відніми від першого рівняння друге",
    solution: [
      `Віднімаємо: $2x = ${num(2 * x)}$, $x = ${num(x)}$`,
      `Додаємо: $2xy = ${num(2 * x * y)}$, $xy = ${num(x * y)}$`,
      `$y = ${num(y)}$`,
    ],
  });
}

function fourSolutions(): Draft {
  const x = randomInt(1, 6);
  const y = ((x + randomInt(0, 4)) % 6) + 1;
  const p = pick([1, 1, 2, 3]);
  const difference = x * x - y * y;
  return solveSystem({
    equations: [`${times(p, "x²")} + y² = ${p * x * x + y * y}`, `x² − y² = ${num(difference)}`],
    solutions: [[-x, -y], [-x, y], [x, -y], [x, y]],
    hint: "Додай рівняння. Розв'язків буде чотири",
    solution: [
      `Додаємо: $${p + 1}x² = ${(p + 1) * x * x}$, $x² = ${x * x}$`,
      `$y² = ${x * x} − ${inBrackets(difference)} = ${y * y}$`,
      `x = ±${x}, y = ±${y} у будь-якому поєднанні`,
    ],
  });
}
function equalProducts(): Draft {
  const [x, y] = until(() => {
    const pair = [randomNonZero(-6, 6), randomNonZero(-6, 6)] as const;
    return pair[0] === pair[1] ? null : pair;
  });
  const [a, d] = [x * y + x, x - y];
  const { solutions, solution } = substitute([1, -1, d], [0, 1, 0, 1, 0], a);
  return solveSystem({
    equations: [`xy + x = ${num(a)}`, `xy + y = ${num(x * y + y)}`],
    solutions,
    hint: "Відніми від першого рівняння друге",
    solution: [`Віднімаємо: $x − y = ${num(d)}$`, ...solution],
  });
}
function differenceOfSquares(): Draft {
  const [x, y] = until(() => {
    const pair = [randomNonZero(-9, 9), randomNonZero(-9, 9)] as const;
    return Math.abs(pair[0]) === Math.abs(pair[1]) ? null : pair;
  });
  const s = pick([1, -1]);
  const [given, found] = [x + s * y, x - s * y];
  const product = num(given * found);
  return solveSystem({
    equations: [`x² − y² = ${product}`, `x ${signOf(s)} y = ${num(given)}`],
    solutions: [[x, y]],
    hint: "Розклади різницю квадратів на множники",
    solution: [
      `$(x − y)(x + y) = ${product}$`,
      `x ${signOf(-s)} y = ${product} : ${inBrackets(given)} = ${num(found)}`,
      `Додаємо: $2x = ${num(2 * x)}$, $x = ${num(x)}$, $y = ${num(y)}$`,
    ],
  });
}

function squareOfSum(): Draft {
  const [x, y] = [randomNonZero(-7, 7), randomNonZero(-7, 7)];
  const [sum, difference] = [Math.abs(x + y), Math.abs(x - y)];
  const plusMinus = (n: number) => `${n ? "±" : ""}${n}`;
  const solutions: Pair[] = [[x, y], [y, x], [-x, -y], [-y, -x]];
  return solveSystem({
    equations: [`x² + y² = ${x * x + y * y}`, `xy = ${num(x * y)}`],
    solutions: solutions.sort((p, q) => p[0] - q[0]),
    hint: "Помнож друге рівняння на 2 і додай до першого: вийде квадрат суми",
    solution: [
      `Додаємо подвоєне друге: $(x + y)² = ${sum * sum}$`,
      `Віднімаємо подвоєне друге: $(x − y)² = ${difference * difference}$`,
      `x + y = ${plusMinus(sum)}, x − y = ${plusMinus(difference)}`,
    ],
  });
}
function inverseUnknowns(): Draft {
  const { x, y, first, second } = until(() => {
    const [p, q] = [randomNonZero(-6, 6), randomNonZero(-6, 6)];
    const part = () => randomNonZero(-3, 4);
    const [i, j, k, l] = [part(), part(), part(), part()];
    const isUseless = i * l === j * k || p * i < 0 || p * k < 0 || (Math.abs(p) === 1 && Math.abs(q) === 1) || (i + j === 0 && k + l === 0);
    const equation = (m: number, n: number) => ({ a: p * m, b: q * n, right: num(m + n) });
    return isUseless ? null : { x: p, y: q, first: equation(i, j), second: equation(k, l) };
  });
  const [given, replaced] = [
    ({ a, b, right }: typeof first) => `${a}/x ${signOf(b)} ${Math.abs(b)}/y = ${right}`,
    ({ a, b, right }: typeof first) => `$${sumOf([a, "u"], [b, "v"])} = ${right}$`,
  ];
  return solveSystem({
    equations: [given(first), given(second)],
    solutions: [[x, y]],
    hint: "Введи нові змінні: $u = 1/x$, $v = 1/y$",
    solution: [
      "Заміна $u = 1/x$, $v = 1/y$",
      `${replaced(first)} і ${replaced(second)}`,
      `$u = ${ratio(Math.sign(x), Math.abs(x))}$, $v = ${ratio(Math.sign(y), Math.abs(y))}$`,
    ],
  });
}

function sumAndProduct(): Draft {
  const { u, v, bySum, byProduct } = until(() => {
    const [x, y] = [randomNonZero(-6, 6), randomNonZero(-6, 6)];
    const [sum, product] = [x + y, x * y];
    // друга пара значень: сума і добуток міняються місцями
    const D = product * product - 4 * sum;
    if (sum === product || !sum || (D >= 0 && !Number.isInteger(Math.sqrt(D)))) return null;
    if (Math.abs(sum * product) > 150) return null;
    const [t1, t2] = [(product - Math.sqrt(D)) / 2, (product + Math.sqrt(D)) / 2];
    const swapped: Pair[] = D < 0 ? [] : [[t1, t2], [t2, t1]];
    return { u: sum, v: product, bySum: [[x, y], [y, x]] as Pair[], byProduct: swapped };
  });
  const [A, B] = [u + v, u * v];
  const branch = (sum: number, product: number, pairs: Pair[]) =>
    `$x + y = ${num(sum)}$, $xy = ${num(product)}$: ${pairsText(uniquePairs(pairs))}`;
  return solveSystem({
    equations: [`x + y + xy = ${num(A)}`, `xy(x + y) = ${num(B)}`],
    solutions: [...bySum, ...byProduct],
    hint: "Введи нові змінні: $u = x + y$, $v = xy$",
    solution: [
      `Заміна $u = x + y$, $v = xy$: $u + v = ${num(A)}$, $uv = ${num(B)}$`,
      `u і v — корені рівняння $${quadraticText(1, -A, B, "t")} = 0$: ${num(Math.min(u, v))} і ${num(Math.max(u, v))}`,
      branch(u, v, bySum),
      branch(v, u, byProduct),
    ],
  });
}
function ratioOfUnknowns(): Draft {
  const [a, b] = pick([[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5]] as const);
  const [m, s] = [randomNonZero(-3, 3), pick([1, -1])];
  const [sum, t, inverse] = [ratio(a * a + b * b, a * b), ratio(a, b), ratio(b, a)];
  const linear = `x ${signOf(s)} y = ${num((a + s * b) * m)}`;
  return solveSystem({
    equations: [`x/y + y/x = ${sum}`, linear],
    solutions: [[a * m, b * m], [s * b * m, s * a * m]],
    hint: "Введи нову змінну $t = x/y$, тоді $y/x = 1/t$",
    solution: [
      `Заміна $t = x/y$: $t + 1/t = ${sum}$`,
      `$t = ${t}$ або $t = ${inverse}$`,
      `Отже, $x = ${t}·y$ або $x = ${inverse}·y$`,
      `Підставляємо в $${linear}$`,
    ],
  });
}
function sumAsUnknown(): Draft {
  const [u, w, d] = until(() => {
    const values = [randomInt(-9, 9), randomInt(-9, 9), randomNonZero(-7, 7)] as const;
    const [first, second, difference] = values;
    const isUseless = first === second || (first - difference) % 2 || (second - difference) % 2 || first + second === 0 || !first || !second;
    return isUseless ? null : values;
  });
  const [p, q] = [-(u + w), u * w];
  const withDifference = (sum: number): Pair => [(sum + d) / 2, (sum - d) / 2];
  return solveSystem({
    equations: [`(x + y)² ${signOf(p)} ${times(Math.abs(p), "(x + y)")} = ${num(-q)}`, `x − y = ${num(d)}`],
    solutions: [u, w].map(withDifference),
    hint: "Введи нову змінну $t = x + y$",
    solution: [
      `Заміна $t = x + y$: $${quadraticText(1, p, q, "t")} = 0$`,
      `$t = ${num(u)}$ або $t = ${num(w)}$`,
      ...[u, w].map((sum) => `$x + y = ${num(sum)}$, $x − y = ${num(d)}$: ${pairText(withDifference(sum))}`),
    ],
  });
}

/* ---------- прикладні задачі ---------- */

const chooseOne = <T,>(variants: (() => T)[]) => (variants.length > 1 ? pick(variants) : variants[0]!);

const chooseModel = (variants: (() => ModelProblem)[]) => (): Draft => {
  const create = chooseOne(variants);
  const problem = until(() => {
    const candidate = create();
    const { equations, wrongSystems, values } = candidate;
    const areDifferent = new Set([equations, ...wrongSystems].map(String)).size === 4;
    const fits = wrongSystems.some((wrong) => wrong.every((equation) => satisfies(equation, values)));
    return areDifferent && !fits ? candidate : null;
  });
  const { story, unknowns, equations, wrongSystems } = problem;
  return {
    prompt: "Обери систему, яка відповідає умові",
    question: `${story} Нехай ${unknowns}.`,
    record: story,
    hint: "Перевір кожне рівняння: що означають його ліва і права частини?",
    solution: [`Перша умова: $${equations[0]}$`, `Друга умова: $${equations[1]}$`],
    answer: choice(shuffle([equations, ...wrongSystems]).map(system), system(equations)),
  };
};
const solveProblem = (variants: (() => Problem)[]) => (): Draft => {
  const { story, question, unknowns, equations, answer, traps = [], solution } = chooseOne(variants)();
  const messages = traps.filter(([value]) => value !== answer).map(([value, message]): [string, string] => [num(value), message]);
  return {
    prompt: question,
    question: story,
    hint: `Познач невідомі величини x і y, склади два рівняння за умовою. Нехай ${unknowns}`,
    solution: [`Нехай ${unknowns}`, system(equations), ...solution, `Відповідь: ${[answer].flat().join("; ")}`],
    answer: Array.isArray(answer)
      ? numbers(answer.map(num), { placeholder: "число або числа через ;" })
      : number(num(answer), { traps: messages }),
  };
};

/* ---------- тренажер ---------- */

const PARABOLAS: CurveForm[] = [[1, 0, 0, 0, 1], [1, 0, 0, 0, -1], [1, 0, 0, 0, 2], [0, 0, 1, 1, 0], [0, 0, 1, -1, 0]];
const ALL_DIRECTIONS = [...DIAGONAL, ...STEEP];

const sections: Record<string, Section> = {
  gr: {
    label: "Графічний спосіб",
    title: "Графічний спосіб",
    rules: [
      "Розв'язок системи — пара чисел (x; y), яка задовольняє обидва рівняння",
      "$x² + y² = r²$ — коло з центром (0; 0) і радіусом r",
      "$xy = k$ — гіпербола, $y = ax² + bx + c$ — парабола",
      "Скільки спільних точок у графіків, стільки розв'язків має система",
    ],
    examples: [
      "графік $x² + y² = 16$, чи є пара розв'язком",
      "розв'язки за графіком, їх кількість",
      "скільки розв'язків: $x² + y² = 9$ і $y = 3$",
      "$x² + y² = 4$ і $y = x² − 2$, параметр a",
    ],
    tasks: {
      1: [nameGraph, isSolution, readGraph(["parabola"])],
      2: [
        readGraph(["circle", "hyperbola"]),
        () => countSolutions([circleAndHorizontal, circleAndParabola, circleAndHyperbola, hyperbolaAndLine], true),
        readGraph(["parabola", "circle"]),
      ],
      3: [
        () => countSolutions([circleAndHorizontal]),
        () => countSolutions([parabolaAndLine, hyperbolaAndLine]),
        readGraph(["circle", "hyperbola"]),
      ],
      4: [() => countSolutions([circleAndParabola]), () => countSolutions([circleAndHyperbola]), parameterOfSystem],
    },
  },
  sub: {
    label: "Підстановка",
    title: "Спосіб підстановки",
    rules: [
      "Вирази одну змінну через іншу з простішого рівняння",
      "Підстав цей вираз у друге рівняння",
      "Розв'яжи рівняння з однією змінною",
      "Для кожного кореня знайди другу змінну",
      "Запиши пари: спочатку x, потім y",
    ],
    examples: [
      "$y = x + 1$ і $xy = 6$",
      "$x + y = 5$ і $xy = 6$",
      "$x − y = 1$ і $x² + y² = 25$",
      "$x + 2y = 5$ і $x² + xy + y² = 7$",
    ],
    tasks: {
      1: [
        bySubstitution({
          forms: [[1, 0, 0, 0, -1]],
          directions: [[1, 1], [1, -1], [1, 2], [1, -2], [1, 3]],
          isExpressed: true,
          hasTwoSolutions: true,
        }),
        bySubstitution({ forms: [PRODUCT], directions: DIAGONAL, isExpressed: true, hasTwoSolutions: true }),
        knownX,
      ],
      2: [
        bySubstitution({ forms: [PRODUCT], directions: DIAGONAL }),
        bySubstitution({ forms: PARABOLAS, directions: DIAGONAL }),
        bySubstitution({ forms: [CIRCLE], directions: DIAGONAL, isExpressed: true }),
      ],
      3: [
        bySubstitution({ forms: [CIRCLE], directions: DIAGONAL }),
        bySubstitution({ forms: [PRODUCT], directions: STEEP }),
        bySubstitution({ forms: [[1, 1, 0, 0, 0], [0, 1, 1, 0, 0], [0, 1, 0, 1, 0], [0, 1, 0, 0, 1]], directions: DIAGONAL }),
      ],
      4: [
        bySubstitution({ forms: [CIRCLE, [1, 0, 2, 0, 0], [2, 0, -1, 0, 0], [1, 0, -2, 0, 0]], directions: STEEP }),
        bySubstitution({
          forms: [[1, 1, 1, 0, 0], [1, -1, 1, 0, 0], [1, -1, -1, 0, 0], [1, 3, 1, 0, 0]],
          directions: ALL_DIRECTIONS,
          isCurveFirst: true,
        }),
        bySubstitution({
          forms: [[1, 1, 0, 0, -1], [1, 0, 1, 1, 1], [1, 0, 1, -2, 0], [1, -1, 0, 2, 0]],
          directions: ALL_DIRECTIONS,
          isCurveFirst: true,
        }),
      ],
    },
  },
  add: {
    label: "Додавання і заміна",
    title: "Додавання і заміна змінних",
    rules: [
      "Додай або відніми рівняння, щоб одна змінна зникла",
      "$x² − y² = (x − y)(x + y)$",
      "$x² + y² + 2xy = (x + y)²$",
      "Однакові вирази познач новою змінною, наприклад $u = x + y$, $v = xy$",
    ],
    examples: [
      "$x² + y = 7$ і $x² − y = 1$",
      "$x² + y² = 13$ і $x² − y² = 5$",
      "$x² + y² = 10$ і $xy = 3$",
      "$x + y + xy = 5$ і $xy(x + y) = 6$",
    ],
    tasks: {
      1: [addSquares, subtractProducts],
      2: [fourSolutions, equalProducts, differenceOfSquares],
      3: [squareOfSum, inverseUnknowns],
      4: [sumAndProduct, ratioOfUnknowns, sumAsUnknown],
    },
  },
  word: {
    label: "Прикладні задачі",
    title: "Прикладні задачі",
    rules: [
      "Познач дві невідомі величини буквами x і y",
      "Кожну умову запиши рівнянням",
      "Розв'яжи систему",
      "Перевір, чи відповідають знайдені числа змісту задачі",
      "Рух: $t = s/v$. Робота: разом за одиницю часу $1/x + 1/y$",
    ],
    examples: [
      "склади систему за умовою",
      "сторони прямокутника, два числа",
      "прямокутний трикутник, двоцифрове число, човен",
      "рух, спільна робота, ціна і кількість",
    ],
    tasks: {
      1: [
        chooseModel([problems.sumAndProduct, problems.differenceAndProduct, problems.rectangle]),
        solveProblem([problems.notebooksAndPens, problems.sumAndProduct]),
        chooseModel([problems.notebooksAndPens, problems.rowsInHall, problems.sumAndSquares]),
      ],
      2: [
        solveProblem([problems.differenceAndProduct, problems.rectangle, problems.rowsInHall]),
        solveProblem([problems.sumAndSquares, problems.rectangle, problems.differenceOfSquares]),
        chooseModel([problems.diagonal, problems.digitsOfNumber, problems.rightTriangle]),
      ],
      3: [
        solveProblem([problems.diagonal, problems.rightTriangle, problems.crossroads]),
        solveProblem([problems.digitsOfNumber, problems.boatOnRiver]),
        chooseModel([problems.twoCyclists, problems.jointWork, problems.boatOnRiver]),
      ],
      4: [
        solveProblem([problems.twoCyclists, problems.busAndCar]),
        solveProblem([problems.jointWork]),
        solveProblem([problems.cheaperPurchase]),
      ],
    },
  },
};

export default sectionTrainer(
  {
    storageKey: "systemy9-v1",
    grade: 9,
    subject: "алгебра",
    title: "Системи рівнянь з двома змінними",
    intro:
      "Розв'язки системи записуй парами, спочатку x, потім y: (2;\u00a03); (−1;\u00a04). " +
      "Порядок пар не важливий, дріб — через /.",
    defaultMode: "sub",
  },
  {
    keypad: {
      columns: 6,
      keys: [...signKeys("789()"), { key: ERASE }, ...signKeys("456;,−1230/"), { key: OK }],
    },
    maxLength: 64,
  },
  sections,
);
