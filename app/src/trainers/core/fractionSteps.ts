import { fractionsToMarkup, numerator, plainMixed, type Mixed } from "./fractions";
import { gcd, joinProduct, lcm, product } from "./numbers";
import { frac, fromImproper, fromQuotient, improperMarkup, isMixed, markup, mixed, reciprocalMarkup } from "./rational";
import { note, type SolutionLine } from "./solution";

/** Покрокові розв'язки дій із дробами. */

export const MINUS = "−";
export type AddSign = "+" | typeof MINUS;
export type MultiplySign = "·" | ":";

/** Типова помилка: неправильна відповідь top/bottom і пояснення. */
export interface Trap {
  top: number;
  bottom: number;
  message: string;
}
export const trap = (top: number, bottom: number, message: string): Trap => ({ top, bottom, message });
export const trapFor = (x: Mixed, message: string) => trap(numerator(x), x.d, message);
/** Лишає помилки з додатними відповідями, відмінними від правильної. */
export const realTraps = (traps: Trap[], answer: Mixed) =>
  traps.filter((t) => t.top > 0 && t.bottom > 0 && t.top * answer.d !== numerator(answer) * t.bottom);

export interface Steps {
  /** Ланцюжок "a + b = … = результат" */
  chain: string;
  notes: string[];
  result: Mixed;
}
export const noteLines = (notes: string[]): SolutionLine[] => notes.map((t) => note(fractionsToMarkup(t)));

/* ---------- додавання і віднімання ---------- */

/** Мішане число з цілою частиною, яка може дорівнювати нулю: 0 цілих не пишемо. */
export const borrowed = (w: number, n: number, d: number) => `${w ? `${w} ` : ""}${n}/${d}`;

interface SameDenominatorSteps {
  chain: string;
  why: string;
  /** Нескорочений результат */
  result: Mixed;
}

/** Дія з числами, у яких однакові знаменники. */
export function addSameDenominator(a: Mixed, sign: AddSign, b: Mixed, improper = "Неправильний дріб перетворюємо на мішане число"): SameDenominatorSteps {
  const { d } = a;
  const result = fromImproper(sign === "+" ? numerator(a) + numerator(b) : numerator(a) - numerator(b), d);
  const start = `${markup(a)} ${sign} ${markup(b)}`;

  if (!a.w && !b.w && a.n && b.n) {
    const top = sign === "+" ? a.n + b.n : a.n - b.n;
    const why = `Чисельники ${sign === "+" ? "додаємо" : "віднімаємо"}, знаменник лишається той самий`;
    const chain = `${start} = ${frac(`${a.n} ${sign} ${b.n}`, d)} = ${frac(top, d)}`;
    return top >= d ? { chain: `${chain} = ${markup(result)}`, why: `${why}. ${improper}`, result } : { chain, why, result };
  }
  return sign === "+" ? sumSteps(start, a, b, result) : differenceSteps(start, a, b, result);
}

function sumSteps(start: string, a: Mixed, b: Mixed, result: Mixed): SameDenominatorSteps {
  const { d } = a;
  const w = a.w + b.w;
  const n = a.n + b.n;
  const twoWholes = a.w > 0 && b.w > 0;
  const twoFractions = a.n > 0 && b.n > 0;
  const steps = [start];
  if (twoWholes || twoFractions || !a.w) {
    steps.push(`${twoWholes ? `(${a.w} + ${b.w})` : w} + ${twoFractions ? `(${frac(a.n, d)} + ${frac(b.n, d)})` : frac(n, d)}`);
  }
  if (!twoFractions || n < d) steps.push(`${w}${n ? frac(n, d) : ""}`);
  else if (n === d) steps.push(`${w} + ${frac(n, d)}`, `${w} + 1`, `${w + 1}`);
  else steps.push(`${w} + ${frac(n, d)}`, `${w} + 1${frac(n - d, d)}`, `${w + 1}${frac(n - d, d)}`);
  const why =
    n >= d
      ? "Додаємо окремо цілі й дробові частини. Дробова частина вийшла неправильним дробом — виділяємо з неї цілу частину"
      : "Додаємо окремо цілі частини і окремо дробові частини";
  return { chain: steps.join(" = "), why, result };
}

function differenceSteps(start: string, a: Mixed, b: Mixed, result: Mixed): SameDenominatorSteps {
  const { d } = a;
  const steps = [start];
  let top = a;
  let why = "Віднімаємо окремо цілі частини і окремо дробові частини";
  if (a.n < b.n) {
    // позичаємо 1 цілу
    top = mixed(a.w - 1, a.n + d, d);
    steps.push(`${markup(top)} ${MINUS} ${markup(b)}`);
    why = a.n
      ? `Дробова частина зменшуваного менша, тому беремо 1 цілу: ${plainMixed(a)} = ${borrowed(top.w, top.n, d)}`
      : `Записуємо ціле число як мішане: ${a.w} = ${borrowed(top.w, d, d)}`;
  }
  if (!top.w && !b.w) {
    steps.push(frac(`${top.n} ${MINUS} ${b.n}`, d), frac(top.n - b.n, d));
  } else {
    const wholes = b.w ? `(${top.w} ${MINUS} ${b.w})` : `${top.w}`;
    const fractions = b.n ? `(${frac(top.n, d)} ${MINUS} ${frac(b.n, d)})` : top.n ? frac(top.n, d) : "";
    steps.push(wholes + (fractions && ` + ${fractions}`), markup(result));
  }
  return { chain: steps.join(" = "), why, result };
}

/** «Спільний знаменник — НСК(4, 6) = 12. Додаткові множники: …» */
export function explainCommonDenominator(denominators: number[], common: number): string {
  const unique = [...new Set(denominators)].sort((a, b) => a - b);
  const rest = unique.filter((d) => d !== common);
  const start = unique.includes(common)
    ? `Спільний знаменник — ${common}, бо ${common} ділиться на ${rest.join(" і ")}`
    : `Спільний знаменник — НСК(${unique.join(", ")}) = ${common}`;
  return (
    `${start}. Додатков${rest.length > 1 ? "і множники" : "ий множник"}: ` +
    rest.map((d) => `${common} : ${d} = ${common / d}`).join(", ")
  );
}

/** Додавання або віднімання з будь-якими знаменниками, скорочення результату і типові помилки. */
export function addSteps(a: Mixed, sign: AddSign, b: Mixed): Steps & { traps: Trap[] } {
  const common = lcm(a.d, b.d);
  const [ka, kb] = [common / a.d, common / b.d];
  const a2 = mixed(a.w, a.n * ka, common);
  const b2 = mixed(b.w, b.n * kb, common);
  const { chain: tail, why, result: raw } = addSameDenominator(a2, sign, b2);
  const result = fromQuotient(numerator(raw), common);
  const g = raw.n ? gcd(raw.n, common) : 1;

  let chain = tail;
  if (markup(a) + markup(b) !== markup(a2) + markup(b2)) chain = `${markup(a)} ${sign} ${markup(b)} = ${tail}`;
  if (g > 1) chain += ` = ${markup(result)}`;

  const denominators = [a, b].filter((x) => x.n).map((x) => x.d);
  const notes = [why + (g > 1 ? `${raw.w ? ". Дробову частину" : ". Дріб"} скорочуємо на ${g}` : "")];
  if (new Set(denominators).size > 1) notes.unshift(explainCommonDenominator(denominators, common));

  const apply = (x: number, y: number) => (sign === "+" ? x + y : x - y);
  const traps: Trap[] = [];
  if (!a.w && !b.w) {
    const top = apply(a.n, b.n);
    const verb = sign === "+" ? "додають" : "віднімають";
    traps.push(
      trap(top, apply(a.d, b.d), `Знаменники не ${verb}! Спершу зведи дроби до спільного знаменника`),
      trap(top, common, "Не забудь помножити чисельники на додаткові множники"),
    );
    if (a.n && b.n) {
      traps.push(trap(apply(a.n * kb, b.n * ka), common, "Переплутано додаткові множники: для кожного дробу це НСК : його знаменник"));
    }
  } else {
    const correct = apply(numerator(a2), numerator(b2));
    if (sign === "+" && a2.n + b2.n >= common) {
      traps.push(trap(correct - common, common, "Не забудь додати до цілих ту 1 цілу, що виділили з дробової частини"));
    }
    if (sign === MINUS && a2.n < b2.n) {
      traps.push(trap(correct + common, common, "Позичили 1 цілу — тож цілу частину зменшуваного треба зменшити на 1"));
      if (a2.n) {
        traps.push(
          trap((a2.w - b2.w) * common + (b2.n - a2.n), common, "Від меншої дробової частини не можна відняти більшу, переставляти їх не можна. Позич 1 цілу"),
        );
      }
    }
    const tops = apply(a.n, b.n);
    if (tops >= 0) {
      traps.push(trap(apply(a.w, b.w) * common + tops, common, "Не забудь помножити чисельники на додаткові множники"));
    }
  }
  return { chain, notes, result, traps: realTraps(traps, result) };
}

/* ---------- множення і ділення ---------- */

/** Добуток і частка кількох чисел: xs[0] signs[0] xs[1] signs[1] … */
export function multiplySteps(xs: Mixed[], signs: MultiplySign[]): Steps {
  const join = (write: (x: Mixed) => string) => xs.map((x, i) => (i ? ` ${signs[i - 1]} ` : "") + write(x)).join("");
  const isInverted = (i: number) => i > 0 && signs[i - 1] === ":";
  const steps = [join(markup)];
  const notes: string[] = [];
  if (xs.some(isMixed)) {
    steps.push(join(improperMarkup));
    notes.push("Мішані числа записуємо неправильними дробами");
  }
  if (signs.includes(":")) {
    steps.push(joinProduct(xs.map((x, i) => (isInverted(i) ? reciprocalMarkup(x) : improperMarkup(x)))));
    notes.push("Ділення замінюємо множенням на число, обернене до дільника");
  }

  const tops = xs.map((x, i) => (isInverted(i) ? x.d : numerator(x)));
  let bottoms = xs.map((x, i) => (isInverted(i) ? numerator(x) : x.d)).filter((v) => v !== 1);
  if (!bottoms.length) bottoms = [1];
  steps.push(frac(joinProduct(tops), joinProduct(bottoms)));

  const cancelled = cancel(tops, bottoms);
  const [top, bottom] = [product(tops), product(bottoms)];
  if (cancelled.length) steps.push(bottom === 1 ? joinProduct(tops) : frac(joinProduct(tops), joinProduct(bottoms)));
  if (bottom === 1) {
    if (steps.at(-1) !== `${top}`) steps.push(`${top}`);
  } else {
    if (tops.length > 1 || bottoms.length > 1) steps.push(frac(top, bottom));
    if (top > bottom) steps.push(markup(fromImproper(top, bottom)));
  }
  notes.push(
    "Чисельник множимо на чисельник, знаменник — на знаменник" +
      (cancelled.length ? `. Спершу скорочуємо: ${cancelled.join(", ")}` : "") +
      (bottom > 1 && top > bottom ? ". Неправильний дріб перетворюємо на мішане число" : ""),
  );
  return { chain: steps.join(" = "), notes, result: fromQuotient(top, bottom) };
}

/** Скорочує множники на місці; повертає записи «8 і 12 — на 4». */
function cancel(tops: number[], bottoms: number[]): string[] {
  const log: string[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    tops.forEach((_, i) =>
      bottoms.forEach((_, j) => {
        const g = gcd(tops[i]!, bottoms[j]!);
        if (g === 1) return;
        log.push(`${tops[i]} і ${bottoms[j]} — на ${g}`);
        tops[i]! /= g;
        bottoms[j]! /= g;
        changed = true;
      }),
    );
  }
  return log;
}
