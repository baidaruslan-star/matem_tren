import { inBrackets, num, plus, productWith, signOf, sumOf, times, xPlus } from "../core/expression";
import { choice, number, numbers, pictureChoice, sectionTrainer, type Draft, type Section, type Trap } from "../core/expressionTask";
import { FunctionGraph, plot } from "../core/FunctionGraph";
import { editInterval, end, INTERVAL_KEYBOARD, integersIn, interval, randomSign, ray, type End, type Sign } from "../core/interval";
import { intersectUnions, solveBySigns, unionText, type Factor, type SignScheme, type Union } from "../core/intervalUnion";
import { symbolKeys } from "../core/keypads";
import { formulaAnswer, pointAnswer, TWO_NUMBERS, type PointTrap } from "../core/pointAnswer";
import { chance, pick, randomInt, randomNonZero, shuffle, until } from "../core/random";
import { SignLine, UnionLine } from "../core/UnionLine";
import { unionAnswer } from "../core/unionAnswer";

/* ---------- квадратний тричлен ---------- */

type Quadratic = [a: number, b: number, c: number];
/** Вершина (m; n) і старший коефіцієнт k: y = k(x − m)² + n */
interface Vertex {
  k: number;
  m: number;
  n: number;
}

const quadratic = ([a, b, c]: Quadratic) => sumOf([a, "x²"], [b, "x"], [c, ""]);
const expand = ({ k, m, n }: Vertex): Quadratic => [k, -2 * k * m, k * m * m + n];
const parabola = (vertex: Vertex) => quadratic(expand(vertex));
const f = (formula: string) => `$f(x) = ${formula}$`;
const y = (formula: string) => `$y = ${formula}$`;
const branches = (a: number) => (a > 0 ? "вгору" : "вниз");
const twoRoots = ([first, second]: End[]) => `x_{1} = $${first!.text}$, x_{2} = $${second!.text}$`;
const trap = (value: number, message: string): Trap => [num(value), message];
const SEVERAL = "число або числа через ;";

interface Roots {
  roots: End[];
  solution: string[];
}
/** Корені тричлена і їх пошук словами */
function findRoots([a, b, c]: Quadratic): Roots {
  const D = b * b - 4 * a * c;
  const formula = `D = $${inBrackets(b)}² − 4·${inBrackets(a)}·${inBrackets(c)} = ${num(D)}$`;
  if (D < 0) return { roots: [], solution: [`${formula}, коренів немає`] };
  if (!D) {
    const root = end(-b, 2 * a);
    return { roots: [root], solution: [`D = $0$, один корінь $x = ${root.text}$`] };
  }
  const roots = [end(-b - Math.sqrt(D), 2 * a), end(-b + Math.sqrt(D), 2 * a)].sort((p, q) => p.value - q.value);
  const equation = `$${quadratic([a, b, c])} = 0$`;
  if (!b) return { roots, solution: [`${equation}, $x² = ${num(-c / a)}$, ${twoRoots(roots)}`] };
  if (!c) return { roots, solution: [`${equation}, виносимо x за дужки: ${twoRoots(roots)}`] };
  return { roots, solution: [equation, formula, twoRoots(roots)] };
}

/** Тричлен із цілими коренями; hasFraction — один із коренів дробовий, якщо a ≠ ±1 */
const randomQuadratic = (leading: number[], hasFraction = false): Quadratic =>
  until(() => {
    const [a, r] = [pick(leading), randomInt(-7, 7)];
    const [q, p] = [hasFraction ? Math.abs(a) : 1, randomInt(-9, 9)];
    if (p / q === r || (hasFraction && q > 1 && p % q === 0) || Math.abs(p / q) > 7) return null;
    const [b, c] = [-a * r - (a * p) / q, (a * r * p) / q];
    return Math.abs(b) > 40 || Math.abs(c) > 60 ? null : [a, Math.round(b), Math.round(c)];
  });

/* ---------- відповідь — об'єднання проміжків ---------- */

type Inequality = Omit<Draft, "answer">;
function unionTask(
  draft: Inequality,
  answer: Union,
  { scheme, letter = "x", anyBrackets }: { scheme?: SignScheme; letter?: string; anyBrackets?: boolean } = {},
): Draft {
  return {
    ...draft,
    solution: [
      ...draft.solution,
      `Відповідь: ${unionText(answer)}`,
      ...(scheme ? [<SignLine scheme={scheme} variable={letter} />] : []),
    ],
    answer: unionAnswer({ answer, letter, anyBrackets }),
  };
}
const schemeTask = (draft: Inequality, scheme: SignScheme, letter?: string) =>
  unionTask(draft, scheme.solution, { scheme, letter });

/** Проміжок від x = at до нескінченності, якщо isRight, інакше навпаки */
const halfLine = (at: number, isRight: boolean): Union => [isRight ? interval(at, null, true) : interval(null, at, false, true)];
const SOLVE = "Розв'яжи нерівність";
const simple = (root: End): Factor => ({ root, power: 1 });
const at = (root: number, power = 1): Factor => ({ root: end(root), power });
const inBottom = (root: number): Factor => ({ root: end(root), power: 1, isInBottom: true });

/* ---------- квадратична функція ---------- */

const VERTEX_HINT = "Спочатку x_{0} = $−b/(2a)$, потім підстав його у формулу";
const vertexTraps = ({ m, n }: Vertex, c: number): PointTrap[] => [
  [-m, n, "Перевір знак абсциси"],
  [m, c, "Ордината вершини — це $f(x)$ у точці вершини, а не c"],
];
const pairText = (a: number, b: number) => `Відповідь: (${num(a)}; ${num(b)})`;

function branchDirection(): Draft {
  const [a, b, c] = [randomNonZero(-7, 7), randomNonZero(-9, 9), randomNonZero(-9, 9)];
  const formula = chance(0.4)
    ? `${num(c)} ${signOf(b)} ${times(Math.abs(b))} ${signOf(a)} ${times(Math.abs(a), "x²")}`
    : quadratic([a, b, c]);
  return {
    prompt: "Куди напрямлені вітки параболи?",
    question: y(formula),
    hint: "Подивись на знак коефіцієнта при x²",
    solution: [`Коефіцієнт при $x²$ дорівнює ${num(a)}, він ${a > 0 ? "додатний, вітки вгору" : "від'ємний, вітки вниз"}`],
    answer: choice(["Вгору", "Вниз"], a > 0 ? "Вгору" : "Вниз"),
  };
}
function quadraticValue(): Draft {
  const [a, b, c, x] = [pick([1, 1, -1, 2, -2]), randomNonZero(-6, 6), randomNonZero(-9, 9), randomNonZero(-4, 4)];
  const [square, linear] = [a * x * x, b * x];
  const middle = `${Math.abs(b) === 1 ? "" : `${Math.abs(b)}·`}${inBrackets(x)}`;
  const answer = num(square + linear + c);
  return {
    prompt: `Знайди f(${num(x)})`,
    question: f(quadratic([a, b, c])),
    hint: `Підстав ${num(x)} замість x. Спочатку піднось до квадрата`,
    solution: [`$${plus(`${productWith(a, x)}² ${signOf(b)} ${middle}`, c)} = ${answer}$`],
    answer: number(answer, {
      traps: [trap(-square + linear + c, "Перевір знак першого доданка"), trap(square - linear + c, "Перевір знак другого доданка")],
    }),
  };
}
function crossingWithY(): Draft {
  const [a, b, c] = [randomNonZero(-5, 5), randomNonZero(-9, 9), randomNonZero(-9, 9)];
  return {
    prompt: "Знайди точку перетину параболи з віссю y",
    question: y(quadratic([a, b, c])),
    hint: "На осі y абсциса дорівнює нулю",
    solution: [`$f(0) = ${num(c)}$`, pairText(0, c)],
    answer: pointAnswer(0, c, [[c, 0, "Переплутано координати"]], TWO_NUMBERS),
  };
}

function vertexAbscissa(): Draft {
  const [m, k, c] = [randomNonZero(-7, 7), pick([1, 1, -1]), randomInt(-9, 9)];
  const b = -2 * k * m;
  return {
    prompt: "Знайди абсцису вершини параболи",
    question: y(quadratic([k, b, c])),
    hint: "x_{0} = $−b/(2a)$",
    solution: [`x_{0} = $−b/(2a) = ${num(m)}$`],
    answer: number(num(m), {
      traps: [trap(-m, "Перевір знак: у формулі стоїть −b"), trap(-b / k, "Не забудь поділити на 2a")],
    }),
  };
}
function vertexOfReduced(): Draft {
  const vertex: Vertex = { k: 1, m: randomNonZero(-6, 6), n: randomNonZero(-9, 9) };
  const { m, n } = vertex;
  const [a, b, c] = expand(vertex);
  return {
    prompt: "Знайди координати вершини параболи",
    question: y(quadratic([a, b, c])),
    hint: VERTEX_HINT,
    solution: [`x_{0} = $${num(-b)}/2 = ${num(m)}$`, `y_{0} = $f(${num(m)}) = ${num(n)}$`, pairText(m, n)],
    answer: pointAnswer(m, n, vertexTraps(vertex, c), TWO_NUMBERS),
  };
}
function zerosOfQuadratic(): Draft {
  const coefficients = randomQuadratic([1, 1, -1]);
  const { roots, solution } = findRoots(coefficients);
  return {
    prompt: "Знайди нулі квадратичної функції",
    question: y(quadratic(coefficients)),
    hint: "Розв'яжи рівняння $f(x) = 0$",
    solution,
    answer: numbers(roots.map((r) => r.text), { placeholder: SEVERAL }),
  };
}

function vertexOfQuadratic(): Draft {
  const vertex: Vertex = { k: pick([2, -2, 3, -3, -1, 0.5]), m: randomNonZero(-4, 4), n: randomNonZero(-9, 9) };
  const { m, n } = vertex;
  return {
    prompt: "Знайди координати вершини параболи",
    question: y(parabola(vertex)),
    hint: VERTEX_HINT,
    solution: [`x_{0} = $−b/(2a) = ${num(m)}$`, `y_{0} = $f(${num(m)}) = ${num(n)}$`, pairText(m, n)],
    answer: pointAnswer(m, n, vertexTraps(vertex, expand(vertex)[2]), TWO_NUMBERS),
  };
}
function rangeOfQuadratic(): Draft {
  const vertex: Vertex = { k: pick([1, -1, 2, -2, 3]), m: randomNonZero(-5, 5), n: randomNonZero(-9, 9) };
  const { k, m, n } = vertex;
  return unionTask(
    {
      prompt: "Знайди область значень функції. Відповідь запиши проміжком",
      question: y(parabola(vertex)),
      hint: "Знайди ординату вершини і напрям віток",
      solution: [`Вершина (${num(m)}; ${num(n)}), вітки напрямлені ${branches(k)}`],
    },
    halfLine(n, k > 0),
  );
}
function monotoneOfQuadratic(): Draft {
  const vertex: Vertex = { k: pick([1, -1, 2, -2, -3]), m: randomNonZero(-5, 5), n: randomNonZero(-9, 9) };
  const { k, m } = vertex;
  const wantsGrowth = chance(0.5);
  return unionTask(
    {
      prompt: `Знайди проміжок ${wantsGrowth ? "зростання" : "спадання"} функції. Відповідь запиши проміжком`,
      question: y(parabola(vertex)),
      hint: "Знайди абсцису вершини і напрям віток",
      solution: [`x_{0} = $${num(m)}$, вітки напрямлені ${branches(k)}`],
    },
    halfLine(m, k > 0 === wantsGrowth),
    { anyBrackets: true },
  );
}

function coefficientsByVertex(): Draft {
  const [m, n] = [randomNonZero(-6, 6), randomNonZero(-9, 9)];
  const [, b, c] = expand({ k: 1, m, n });
  return {
    prompt: `Вершина параболи — точка (${num(m)}; ${num(n)}). Знайди b і c, запиши відповідь як (b; c)`,
    question: "$y = x² + bx + c$",
    hint: "$−b/2$ дорівнює абсцисі вершини",
    solution: [
      `$−b/2 = ${num(m)}$, тому $b = ${num(b)}$`,
      `$c = ${num(n)} − ${inBrackets(m)}² − ${inBrackets(b)}·${inBrackets(m)} = ${num(c)}$`,
      pairText(b, c),
    ],
    answer: pointAnswer(b, c, [[-b, c, "Перевір знак b"]], TWO_NUMBERS),
  };
}
function greatestProduct(): Draft {
  const s = randomInt(3, 15) * 2;
  const half = s / 2;
  const [prompt, hint, message] = chance(0.5)
    ? [
        `Сума двох чисел дорівнює ${s}. Якого найбільшого значення може набувати їхній добуток?`,
        "Це квадратична функція з вітками вниз. Знайди ординату вершини",
        "Це одне з чисел, а потрібен добуток",
      ]
    : [
        `Периметр прямокутника ${2 * s} см. Якою найбільшою може бути його площа (у см²)?`,
        "Знайди ординату вершини параболи",
        "Це сторона прямокутника, а потрібна площа",
      ];
  return {
    prompt,
    question: y(`x(${s} − x)`),
    hint,
    solution: [`$y = −x² + ${s}x$, x_{0} = $${half}$`, `$${half}·${half} = ${half * half}$`],
    answer: number(num(half * half), { traps: [trap(half, message)] }),
  };
}
function flightOfBall(): Draft {
  const [time, start] = [randomInt(1, 5), randomInt(0, 9)];
  const height = 5 * time * time + start;
  const asksHeight = chance(0.5);
  return {
    prompt:
      "М'яч підкинули вгору, його висота змінюється за законом h(t). " +
      (asksHeight ? "Якої найбільшої висоти (у м) він досягне?" : "Через скільки секунд він буде найвище?"),
    question: `$h(t) = ${plus(`−5t² + ${10 * time}t`, start)}$`,
    hint: "Знайди вершину параболи",
    solution: [`t_{0} = $−b/(2a) = ${time}$`, ...(asksHeight ? [`$h(${time}) = ${height}$`] : [])],
    answer: asksHeight ? number(num(height), { traps: [trap(time, "Це час, а потрібна висота")] }) : number(num(time)),
  };
}
function coefficientByPoint(): Draft {
  const [a, b, c] = [randomNonZero(-4, 4), randomNonZero(-5, 5), randomNonZero(-9, 9)];
  const x = pick([-3, -2, -1, 1, 2, 3]);
  const value = a * x * x + b * x + c;
  const left = times(x * x, "a");
  return {
    prompt: `Графік проходить через точку A(${num(x)}; ${num(value)}). Знайди a`,
    question: `$y = ax² ${signOf(b)} ${times(Math.abs(b))} ${signOf(c)} ${Math.abs(c)}$`,
    hint: "Підстав координати точки у формулу",
    solution: [
      `$${num(value)} = ${plus(plus(left, b * x), c)}$`,
      `$${left} = ${num(a * x * x)}$, $a = ${num(a)}$`,
    ],
    answer: number(num(a)),
  };
}

/* ---------- графік параболи ---------- */

const READ_GRAPH = "$y = f(x)$";
interface DrawnParabola extends Vertex {
  formula: string;
  zeros: number[];
}
/** Парабола, вершину і нулі якої видно на сітці */
function drawnParabola(hasZeros = false): DrawnParabola {
  const [size, step] = pick([[1, 1], [1, 2], [0.5, 2], [2, 1]] as const);
  const [sign, m] = [pick([1, -1]), randomInt(-3, 3)];
  const k = size * sign;
  const n = hasZeros || chance(0.6) ? -k * step * step : sign * randomInt(1, 3);
  return { k, m, n, formula: parabola({ k, m, n }), zeros: n * sign < 0 ? [m - step, m + step] : [] };
}

function vertexFromGraph(): Draft {
  const { k, m, n, formula } = drawnParabola();
  return {
    prompt: "За графіком знайди координати вершини параболи",
    question: READ_GRAPH,
    picture: plot(formula),
    record: `вершина параболи: (${num(m)}; ${num(n)})`,
    hint: k > 0 ? "Вершина — найнижча точка параболи" : "Вершина — найвища точка параболи",
    solution: [`Вершина ${k > 0 ? "внизу" : "вгорі"}, з неї парабола змінює напрям`, pairText(m, n)],
    answer: pointAnswer(m, n, [[n, m, "Переплутано координати"]], TWO_NUMBERS),
  };
}
function zerosFromGraph(): Draft {
  const { formula, zeros } = drawnParabola(true);
  return {
    prompt: "За графіком знайди нулі функції",
    question: READ_GRAPH,
    picture: plot(formula),
    record: "нулі за графіком параболи",
    hint: "Нулі — абсциси точок перетину з віссю x",
    solution: [`Парабола перетинає вісь x при $x = ${num(zeros[0]!)}$ і $x = ${num(zeros[1]!)}$`],
    answer: numbers(zeros.map(num), { placeholder: SEVERAL }),
  };
}
function monotoneFromGraph(): Draft {
  const { k, m, formula } = drawnParabola();
  const wantsGrowth = chance(0.5);
  const name = wantsGrowth ? "зростання" : "спадання";
  return unionTask(
    {
      prompt: `За графіком знайди проміжок ${name}. Відповідь запиши проміжком`,
      question: READ_GRAPH,
      picture: plot(formula),
      record: `${name} за графіком параболи`,
      hint: "Напрям змінюється у вершині",
      solution: [`Вершина при $x = ${num(m)}$, вітки напрямлені ${branches(k)}`],
    },
    halfLine(m, k > 0 === wantsGrowth),
    { anyBrackets: true },
  );
}

function chooseParabola(leading: number[]): Draft {
  const [k, m, n] = [pick(leading), randomNonZero(-3, 3), randomNonZero(-3, 3)];
  const mistakes: Vertex[] = [
    { k, m: -m, n }, { k, m, n: -n }, { k: -k, m, n }, { k, m: -m, n: -n }, { k: -k, m: -m, n },
    ...(Math.abs(k) === 1 ? [] : [{ k: Math.sign(k), m, n }]),
  ];
  const formula = parabola({ k, m, n });
  const options = shuffle([formula, ...shuffle(mistakes).slice(0, 3).map(parabola)]);
  return {
    prompt: "Обери графік функції",
    question: y(formula),
    hint: "Знайди вершину параболи і напрям віток",
    solution: [`Вітки напрямлені ${branches(k)}`, `Вершина: x_{0} = $−b/(2a) = ${num(m)}$, y_{0} = $${num(n)}$`],
    answer: pictureChoice(options.map((option) => plot(option, { mini: true })), options.indexOf(formula)),
  };
}
function signsOfCoefficients(): Draft {
  const [sign, D, m] = [pick([1, -1]), pick([1, 0, -1]), randomInt(-3, 3)];
  const below = -sign * D * pick([1, 2, 4]);
  const k = sign * pick([1, 0.5]);
  const n = D < 0 ? sign * randomInt(1, 3) : below;
  const relation = (value: number) => (value > 0 ? "> 0" : value ? "< 0" : "= 0");
  const text = (a: number, d: number) => `$a ${relation(a)}$, D ${relation(d)}`;
  return {
    prompt: "Визнач за графіком знаки a і дискримінанта D",
    question: "$y = ax² + bx + c$",
    picture: plot(parabola({ k, m, n })),
    record: "знаки a і D за графіком",
    hint: "a показує напрям віток, D — кількість спільних точок з віссю x",
    solution: [
      `Вітки напрямлені ${branches(sign)}, тому $a ${relation(sign)}$`,
      `Спільних точок з віссю x: ${D > 0 ? 2 : D ? 0 : 1}, тому D ${relation(D)}`,
    ],
    answer: choice([1, -1].flatMap((a) => [1, 0, -1].map((d) => text(a, d))), text(sign, D)),
  };
}
function rangeFromGraph(): Draft {
  const { k, n, formula } = drawnParabola();
  return unionTask(
    {
      prompt: "За графіком знайди область значень. Відповідь запиши проміжком",
      question: READ_GRAPH,
      picture: plot(formula),
      record: "область значень за графіком параболи",
      hint: "Подивись на ординату вершини",
      solution: [`Ордината вершини $${num(n)}$, вітки напрямлені ${branches(k)}`],
    },
    halfLine(n, k > 0),
  );
}

function inequalityFromGraph(): Draft {
  const { k, formula, zeros } = drawnParabola(chance(0.8));
  const sign = randomSign();
  const isAbove = sign === ">" || sign === "≥";
  return schemeTask(
    {
      prompt: `За графіком розв'яжи нерівність f(x) ${sign} 0`,
      question: READ_GRAPH,
      picture: plot(formula),
      record: `$f(x) ${sign} 0$ за графіком`,
      hint: `Де графік розміщений ${isAbove ? "вище від" : "нижче від"} осі x?`,
      solution: [
        zeros.length ? `Нулі функції: $${num(zeros[0]!)}$ і $${num(zeros[1]!)}$` : "Графік не перетинає вісь x",
      ],
    },
    solveBySigns(zeros.map((zero) => at(zero)), k, sign),
  );
}
function writeParabola(leading: number[], maxShift: number, heights: number[]): Draft {
  const vertex: Vertex = { k: pick(leading), m: randomInt(-maxShift, maxShift), n: pick(heights) };
  const { k, m, n } = vertex;
  const formula = parabola(vertex);
  const mistakes: [Vertex, string][] = [
    [{ k, m: -m, n }, "Перевір знак абсциси вершини"],
    [{ k, m, n: -n }, "Перевір знак ординати вершини"],
    [{ k: -k, m, n }, "Перевір, куди напрямлені вітки"],
    [{ k: Math.sign(k), m, n }, "Перевір a: на скільки змінюється y, якщо відійти від вершини на 1?"],
  ];
  const traps = mistakes.map(([v, message]): Trap => [parabola(v), message]).filter(([wrong]) => wrong !== formula);
  return {
    prompt: "Запиши формулу квадратичної функції за графіком",
    question: "$y$ = ?",
    picture: plot(formula),
    record: `формула за графіком: $y = ${formula}$`,
    hint: "Скористайся записом $y = a(x − m)² + n$, де (m; n) — вершина. Щоб знайти a, відступи від вершини на 1",
    solution: [
      `Вершина (${num(m)}; ${num(n)}), $a = ${num(k)}$`,
      `$y = ${plus(times(k, m ? `(${xPlus(-m)})²` : "x²"), n)}$`,
      ...(m ? [`або $y = ${formula}$`] : []),
    ],
    answer: formulaAnswer(formula, traps),
  };
}
function compareWithLine(): Draft {
  const { drawn, level, step } = until(() => {
    const candidate = drawnParabola();
    const distance = randomInt(1, 2);
    const value = candidate.n + candidate.k * distance * distance;
    return value && Number.isInteger(value) && Math.abs(value) <= 5 ? { drawn: candidate, level: value, step: distance } : null;
  });
  const { k, m, formula } = drawn;
  const [left, right] = [m - step, m + step];
  const sign = randomSign();
  const draft = unionTask(
    {
      prompt: `За графіком розв'яжи нерівність f(x) ${sign} ${num(level)}`,
      question: READ_GRAPH,
      picture: plot(formula),
      record: `f(x) ${sign} ${num(level)} за графіком`,
      hint: `Уяви пряму y = ${num(level)} і порівняй з нею графік`,
      solution: [`Пряма y = ${num(level)} перетинає параболу при $x = ${num(left)}$ і $x = ${num(right)}$`],
    },
    solveBySigns([at(left), at(right)], k, sign).solution,
  );
  const picture = <FunctionGraph curves={[{ formula: num(level), style: "second" }, { formula }]} />;
  return { ...draft, solution: [...draft.solution, picture] };
}

/* ---------- квадратні нерівності ---------- */

interface SolvedInequality {
  /** "x² − 4 > 0" */
  text: string;
  steps: string[];
  scheme: SignScheme;
}
function solveQuadratic(coefficients: Quadratic, sign: Sign): SolvedInequality {
  const { roots, solution } = findRoots(coefficients);
  const factors = roots.length === 1 ? [{ root: roots[0]!, power: 2 }] : roots.map(simple);
  return {
    text: `${quadratic(coefficients)} ${sign} 0`,
    steps: [...solution, `Вітки параболи напрямлені ${branches(coefficients[0])}`],
    scheme: solveBySigns(factors, coefficients[0], sign),
  };
}
const FIND_ROOTS = "Знайди корені тричлена, зобрази схематично параболу і вибери потрібні проміжки";
function quadraticInequality(coefficients: Quadratic, sign: Sign, hint = FIND_ROOTS): Draft {
  const { text, steps, scheme } = solveQuadratic(coefficients, sign);
  return schemeTask({ prompt: SOLVE, question: `$${text}$`, hint, solution: steps }, scheme);
}
const BRANCHES_UP = "Вітки параболи напрямлені вгору";
const product = (roots: number[]) =>
  [...roots].sort((a, b) => Number(a !== 0) - Number(b !== 0)).map(bracket).join("");
const bracket = (root: number) => (root ? `(${xPlus(-root)})` : "x");

function squareInequality(): Draft {
  const [a, sign] = [randomInt(1, 10), randomSign()];
  return schemeTask(
    {
      prompt: SOLVE,
      question: `$x² ${sign} ${a * a}$`,
      hint: `Розв'яжи рівняння $x² = ${a * a}$ і подивись на параболу`,
      solution: [`$x² − ${a * a} ${sign} 0$, корені ${num(-a)} і ${a}`, BRANCHES_UP],
    },
    solveBySigns([at(-a), at(a)], 1, sign),
  );
}
function productInequality(): Draft {
  const roots = until(() => {
    const [a, b] = [randomInt(-8, 8), randomInt(-8, 8)];
    return a === b ? null : [a, b];
  });
  const sign = randomSign();
  const scheme = solveBySigns(roots.map((r) => at(r)), 1, sign);
  return schemeTask(
    {
      prompt: SOLVE,
      question: `$${product(roots)} ${sign} 0$`,
      hint: "Корені видно одразу: прирівняй кожен множник до нуля",
      solution: [twoRoots(scheme.factors.map((factor) => factor.root)), BRANCHES_UP],
    },
    scheme,
  );
}
const reducedInequality = () => quadraticInequality(randomQuadratic([1]), randomSign());
const inequalityWithoutConstant = () => quadraticInequality([1, randomNonZero(-9, 9), 0], randomSign());

const inequalityWithFraction = () => quadraticInequality(randomQuadratic([2, 3, -2, -3, 5], true), randomSign());
const negativeInequality = () => quadraticInequality(randomQuadratic([-1]), randomSign());
const inequalityOfSquare = () =>
  quadraticInequality(
    expand({ k: pick([1, 1, -1]), m: randomNonZero(-6, 6), n: 0 }),
    randomSign(),
    "Згорни вираз у квадрат. Парабола лише дотикається до осі x",
  );
function inequalityWithoutRoots(): Draft {
  const k = pick([1, 1, -1, 2]);
  const vertex: Vertex = { k, m: randomNonZero(-4, 4), n: Math.sign(k) * randomInt(1, 6) };
  return quadraticInequality(expand(vertex), randomSign(), "Знайди дискримінант. Чи перетинає парабола вісь x?");
}
function inequalityWithTwoSides(): Draft {
  const coefficients = randomQuadratic([1]);
  const [sign, d, e] = [randomSign(), randomNonZero(-6, 6), randomNonZero(-9, 9)];
  const [a, b, c] = coefficients;
  if (b + d === 0 || c + e === 0) return quadraticInequality(coefficients, sign);
  const { text, steps, scheme } = solveQuadratic(coefficients, sign);
  return schemeTask(
    {
      prompt: SOLVE,
      question: `$${quadratic([a, b + d, c + e])} ${sign} ${plus(times(d), e)}$`,
      hint: "Перенеси все ліворуч і зведи подібні доданки",
      solution: [`$${text}$`, ...steps],
    },
    scheme,
  );
}

function domainOfRoot(): Draft {
  const coefficients = randomQuadratic([1, -1, 1, -1]);
  const { text, steps, scheme } = solveQuadratic(coefficients, "≥");
  return schemeTask(
    {
      prompt: "Знайди область визначення функції",
      question: y(`√(${quadratic(coefficients)})`),
      hint: "Підкореневий вираз має бути невід'ємним",
      solution: [`$${text}$`, ...steps],
    },
    scheme,
  );
}
function countIntegers(): Draft {
  const { text, steps, scheme, integers } = until(() => {
    const coefficients = randomQuadratic([1, -1, 2, -2], chance(0.5));
    const solved = solveQuadratic(coefficients, randomSign());
    const [first, ...others] = solved.scheme.solution;
    if (!first?.low || !first.high || others.length) return null;
    const found = integersIn(first);
    return found.length && found.length <= 12 ? { ...solved, integers: found } : null;
  });
  return {
    prompt: "Скільки цілих розв'язків має нерівність?",
    question: `$${text}$`,
    hint: "Розв'яжи нерівність і перелічи цілі числа. Перевір, чи входять кінці",
    solution: [
      ...steps,
      `Розв'язок: ${unionText(scheme.solution)}`,
      `Цілі числа: ${integers.map(num).join("; ")}. Їх ${integers.length}`,
      <SignLine scheme={scheme} />,
    ],
    answer: number(num(integers.length)),
  };
}
function systemWithQuadratic(): Draft {
  const { quadraticPart, linearPart, solution } = until(() => {
    const first = solveQuadratic(randomQuadratic([1]), randomSign());
    const [bound, sign] = [randomInt(-6, 6), randomSign()];
    const hasSameEnd = first.scheme.solution.some((i) => i.low?.value === bound || i.high?.value === bound);
    if (hasSameEnd) return null;
    const common = intersectUnions(first.scheme.solution, [ray(sign, end(bound))]);
    return common.length || !chance(0.7) ? { quadraticPart: first, linearPart: { bound, sign }, solution: common } : null;
  });
  const { bound, sign } = linearPart;
  const k = randomInt(2, 5);
  const second = `${k}x ${sign} ${num(k * bound)}`;
  const draft = unionTask(
    {
      prompt: "Розв'яжи систему нерівностей",
      question: `⟦$${quadraticPart.text}$|$${second}$⟧`,
      record: `$${quadraticPart.text}$ і $${second}$`,
      hint: "Розв'яжи кожну нерівність і знайди спільну частину",
      solution: [
        ...quadraticPart.steps,
        `Перша: ${unionText(quadraticPart.scheme.solution)}`,
        `Друга: ${unionText([ray(sign, end(bound))])}`,
      ],
    },
    solution,
  );
  return solution.length ? { ...draft, solution: [...draft.solution, <UnionLine union={solution} />] } : draft;
}
function parameterOfRoots(): Draft {
  const n = randomInt(1, 6);
  const [condition, sign, required] = pick<[string, Sign, string]>([
    ["має два різні корені", ">", "додатним"],
    ["не має коренів", "<", "від'ємним"],
    ["має хоча б один корінь", "≥", "невід'ємним"],
  ]);
  const D = `m² − ${4 * n * n}`;
  return schemeTask(
    {
      prompt: `При яких значеннях m рівняння ${condition}?`,
      question: `$x² + mx + ${n * n} = 0$`,
      hint: `Дискримінант має бути ${required}`,
      solution: [`D = $${D}$`, `$${D} ${sign} 0$`],
    },
    solveBySigns([at(-2 * n), at(2 * n)], 1, sign),
    "m",
  );
}

/* ---------- метод інтервалів ---------- */

const differentRoots = (count: number): number[] => {
  const roots = new Set<number>();
  while (roots.size < count) roots.add(randomInt(-8, 8));
  return [...roots];
};
const INTERVALS_HINT = "Познач нулі на прямій, визнач знак на крайньому правому проміжку і рухайся ліворуч";

/** Нерівність із розкладеним на множники виразом; reversed — множник (a − x), знак якого протилежний */
interface Factored {
  top: Factor[];
  bottom?: number[];
  reversed?: number;
}
function solveFactored({ top, bottom = [], reversed }: Factored, sign: Sign): SolvedInequality {
  const leading = reversed === undefined ? 1 : -1;
  const scheme = solveBySigns([...top, ...bottom.map(inBottom)], leading, sign);

  const write = (roots: Factor[]) =>
    [...roots]
      .sort((a, b) => Number(a.root.value !== 0) - Number(b.root.value !== 0))
      .map(({ root: { value }, power }) => (value === reversed ? `(${num(value)} − x)` : bracket(value)) + (power === 2 ? "²" : ""))
      .join("");
  const wrap = (roots: Factor[]) => (roots.length > 1 ? `(${write(roots)})` : write(roots));
  const zeros = (isInBottom: boolean) =>
    scheme.factors.filter((factor) => !!factor.isInBottom === isInBottom).map(({ root }) => `$${root.text}$`).join("; ");
  const square = top.find(({ power }) => power === 2);
  return {
    text: `${bottom.length ? `${wrap(top)}/${wrap(bottom.map(inBottom))}` : write(top)} ${sign} 0`,
    steps: [
      bottom.length
        ? `Нулі чисельника: ${zeros(false)}. Нулі знаменника: ${zeros(true)}, ці точки завжди порожні`
        : `Нулі: ${zeros(false)}`,
      `На крайньому правому проміжку вираз ${leading > 0 ? "додатний" : "від'ємний"}`,
      ...(square ? [`Множник у квадраті: при переході через $${square.root.text}$ знак не змінюється`] : []),
    ],
    scheme,
  };
}
const BY_INTERVALS = "Розв'яжи нерівність методом інтервалів";
function factoredInequality(expression: Factored): Draft {
  const { text, steps, scheme } = solveFactored(expression, randomSign());
  return schemeTask({ prompt: BY_INTERVALS, question: `$${text}$`, hint: INTERVALS_HINT, solution: steps }, scheme);
}
const simpleRoots = (roots: number[]) => roots.map((r) => at(r));
const productOf = (count: number) => () => factoredInequality({ top: simpleRoots(differentRoots(count)) });

function signOnInterval(): Draft {
  const a = randomInt(-7, 6);
  const b = randomInt(a + 2, 8);
  const place = randomInt(0, 2);
  const isPositive = place !== 1;
  const range = [`(−∞; ${num(a)})`, `(${num(a)}; ${num(b)})`, `(${num(b)}; +∞)`][place];
  return {
    prompt: `Визнач знак виразу на проміжку ${range}`,
    question: `$${product(pick([[a, b], [b, a]]))}$`,
    hint: "Візьми будь-яке число з проміжку і підстав у вираз",
    solution: [
      `На цьому проміжку множники мають ${isPositive ? "однакові" : "різні"} знаки, добуток ${isPositive ? "додатний" : "від'ємний"}`,
      <SignLine scheme={solveBySigns([at(a), at(b)], 1, ">")} />,
    ],
    answer: choice(["Додатний", "Від'ємний"], isPositive ? "Додатний" : "Від'ємний"),
  };
}

/** Додатний корінь множника (a − x) і ще один, інший */
function reversedAndOther(): [number, number] {
  const a = randomInt(1, 8);
  const b = until(() => {
    const root = randomInt(-8, 8);
    return root === a ? null : root;
  });
  return [a, b];
}
function productWithReversed(): Draft {
  const roots = reversedAndOther();
  return factoredInequality({ top: simpleRoots(roots), reversed: roots[0] });
}
function fractionWithReversed(): Draft {
  const [a, b] = reversedAndOther();
  return factoredInequality({ top: [at(a)], bottom: [b], reversed: a });
}
/** Дріб із topCount множниками в чисельнику і bottomCount у знаменнику */
const fractionOf = (topCount: number, bottomCount: number) => () => {
  const roots = differentRoots(topCount + bottomCount);
  return factoredInequality({ top: simpleRoots(roots.slice(0, topCount)), bottom: roots.slice(topCount) });
};

function productWithSquare(): Draft {
  const [a, b] = differentRoots(2);
  return factoredInequality({ top: [at(a!, 2), at(b!)] });
}
function fractionWithSquare(): Draft {
  const [a, b, c] = differentRoots(3);
  return factoredInequality({ top: [at(a!, 2), at(b!)], bottom: [c!] });
}
function cubicInequality(): Draft {
  const [a, sign] = [randomInt(1, 7), randomSign()];
  const { steps, scheme } = solveFactored({ top: simpleRoots([-a, 0, a]) }, sign);
  return schemeTask(
    {
      prompt: BY_INTERVALS,
      question: `$x³ − ${times(a * a)} ${sign} 0$`,
      hint: "Розклади ліву частину на множники",
      solution: [`$x(${xPlus(-a)})(${xPlus(a)}) ${sign} 0$`, ...steps],
    },
    scheme,
  );
}
function fractionWithTrinomial(): Draft {
  const [a, b, c] = differentRoots(3) as [number, number, number];
  const sign = randomSign();
  const { steps, scheme } = solveFactored({ top: simpleRoots([a, b]), bottom: [c] }, sign);
  return schemeTask(
    {
      prompt: BY_INTERVALS,
      question: `$(${quadratic([1, -a - b, a * b])})/${bracket(c)} ${sign} 0$`,
      hint: "Розклади чисельник на множники",
      solution: [`$(${product([a, b])})/${bracket(c)} ${sign} 0$`, ...steps],
    },
    scheme,
  );
}
function fractionComparedWithNumber(): Draft {
  const [a, b] = differentRoots(2) as [number, number];
  const [k, sign] = [pick([2, 3, -1, -2]), randomSign()];
  const [slope, free] = [1 - k, k * b - a];
  const zero = end(-free, slope);
  const fraction = `${bracket(a)}/${bracket(b)}`;
  return schemeTask(
    {
      prompt: SOLVE,
      question: `$${fraction} ${sign} ${num(k)}$`,
      hint: "Не множ на знаменник: перенеси число ліворуч і зведи до спільного знаменника",
      solution: [
        `$${plus(fraction, -k)} ${sign} 0$`,
        `$(${plus(times(slope), free)})/${bracket(b)} ${sign} 0$`,
        `Нуль чисельника: $${zero.text}$, нуль знаменника: $${num(b)}$`,
      ],
    },
    solveBySigns([simple(zero), inBottom(b)], slope, sign),
  );
}

/* ---------- тренажер ---------- */

const sections: Record<string, Section> = {
  par: {
    label: "Квадратична функція",
    title: "Квадратична функція",
    rules: [
      "$y = ax² + bx + c$, де a не дорівнює нулю, графік — парабола",
      "$a > 0$: вітки вгору, $a < 0$: вітки вниз",
      "Вершина: x_{0} = $−b/(2a)$, y_{0} = $f(x)$ у цій точці",
      "Перетин з віссю y — точка (0; c)",
    ],
    examples: [
      "$y = −2x² + 3x$: куди вітки, $f(−1)$",
      "вершина і нулі $y = x² − 6x + 5$",
      "область значень $y = −2x² + 8x − 3$",
      "найбільший добуток, висота польоту м'яча",
    ],
    tasks: {
      1: [branchDirection, quadraticValue, crossingWithY],
      2: [vertexAbscissa, vertexOfReduced, zerosOfQuadratic],
      3: [vertexOfQuadratic, rangeOfQuadratic, monotoneOfQuadratic],
      4: [coefficientsByVertex, greatestProduct, flightOfBall, coefficientByPoint],
    },
  },
  gr: {
    label: "Графік параболи",
    title: "Графік параболи",
    rules: [
      "Вершина — найнижча точка, якщо вітки вгору, і найвища, якщо вниз",
      "D > 0: дві точки перетину з віссю x, D = 0: дотик, D < 0: спільних точок немає",
      "$y = a(x − m)² + n$: вершина в точці (m; n)",
      "$f(x) > 0$ там, де парабола вище від осі x",
    ],
    examples: [
      "вершина і нулі за графіком",
      "графік $y = x² − 2x − 1$, знаки a і D",
      "$f(x) ≤ 0$ за графіком, формула за графіком",
      "$f(x) > 3$ за графіком, формула при a, що дорівнює 2 або 0,5",
    ],
    tasks: {
      1: [vertexFromGraph, zerosFromGraph, monotoneFromGraph],
      2: [() => chooseParabola([1, -1]), signsOfCoefficients, rangeFromGraph],
      3: [
        inequalityFromGraph,
        () => chooseParabola([1, -1, 2, -2, 0.5]),
        () => writeParabola([1, -1], 3, [-4, -3, -2, -1, 1, 2, 3]),
      ],
      4: [() => writeParabola([2, -2, 0.5, -0.5], 2, [-3, -2, -1, 1, 2, 3]), compareWithLine],
    },
  },
  ineq: {
    label: "Квадратні нерівності",
    title: "Квадратні нерівності",
    rules: [
      "Знайди корені квадратного тричлена",
      "Зобрази схематично параболу: вітки вгору чи вниз",
      "Для знаків > і ≥ бери проміжки, де парабола вище від осі x",
      "Якщо D < 0, вираз має той самий знак, що й a, для всіх x",
      "Строга нерівність — круглі дужки, нестрога — квадратні",
    ],
    examples: [
      "$x² < 25$, $(x − 2)(x + 3) ≥ 0$",
      "$x² − 5x + 6 > 0$, $x² + 4x ≤ 0$",
      "$2x² − 5x + 2 < 0$, $x² − 6x + 9 > 0$",
      "$y = √(x² − x − 6)$, системи, параметр m",
    ],
    tasks: {
      1: [squareInequality, productInequality],
      2: [reducedInequality, reducedInequality, inequalityWithoutConstant],
      3: [inequalityWithFraction, negativeInequality, inequalityOfSquare, inequalityWithoutRoots, inequalityWithTwoSides],
      4: [domainOfRoot, countIntegers, systemWithQuadratic, parameterOfRoots],
    },
  },
  int: {
    label: "Метод інтервалів",
    title: "Метод інтервалів",
    rules: [
      "Знайди нулі чисельника і знаменника",
      "Познач їх на прямій. Нулі знаменника завжди порожні точки",
      "Визнач знак виразу на кожному проміжку",
      "Через множник у непарному степені знак змінюється, у парному — ні",
      "Не забудь про окрему точку: {a}",
    ],
    examples: [
      "$(x − 1)(x + 4) < 0$",
      "$(x − 1)(x + 2)(x − 5) > 0$, $(x − 3)/(x + 1) ≤ 0$",
      "$((x − 1)(x + 2))/(x − 4) ≥ 0$",
      "$(x − 2)²(x + 1) ≤ 0$, $(x − 1)/(x + 3) ≥ 2$",
    ],
    tasks: {
      1: [signOnInterval, productOf(2), productOf(2)],
      2: [productOf(3), productWithReversed, fractionOf(1, 1)],
      3: [fractionOf(2, 1), fractionOf(1, 2), fractionWithReversed, productOf(4)],
      4: [productWithSquare, fractionWithSquare, cubicInequality, fractionWithTrinomial, fractionComparedWithNumber],
    },
  },
};

export default sectionTrainer(
  {
    storageKey: "kvadratychna-v1",
    grade: 9,
    subject: "алгебра",
    title: "Квадратична функція і нерівності",
    intro:
      "Відповідь записуй так: (−∞;\u00a02) ∪ [5;\u00a0+∞), окрему точку — {3}. " +
      "З клавіатури: ∞ — клавіша I, ∪ — U, квадрат — ^2, дріб — /.",
    defaultMode: "par",
  },
  {
    keypad: {
      columns: 6,
      keys: symbolKeys("789()∞456[]∪123{}−0,;<>+²/≤≥", { erase: 2, enter: 6 }),
      keyboard: { ...INTERVAL_KEYBOARD, u: "∪", г: "∪" },
    },
    maxLength: 44,
    edit: editInterval,
  },
  sections,
);
