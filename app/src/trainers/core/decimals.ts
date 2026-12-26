/**
 * Десяткові числа як рядки «3,45» або «−3,45»: обчислюємо точно,
 * без похибок на зразок 0,1 + 0,2 = 0,30000000000000004.
 */
import { plural } from "./plural";
import { randomInt } from "./random";

/** Кількість цифр після коми. */
export const places = (t: string) => (t.split(",")[1] ?? "").length;

/** Число без коми: "3,45" → 345. */
export const withoutComma = (t: string) => Number(t.replace(",", "").replace("−", "-"));

/** 345 і 2 знаки після коми → "3,45"; зайві нулі в кінці відкидає. */
export function fromScaled(value: number, decimals: number): string {
  const sign = value < 0 ? "−" : "";
  if (decimals <= 0) return sign + Math.abs(value) * 10 ** -decimals;
  const digits = String(Math.abs(value)).padStart(decimals + 1, "0");
  const fraction = digits.slice(-decimals).replace(/0+$/, "");
  return sign + digits.slice(0, -decimals) + (fraction && `,${fraction}`);
}

/** Дописує нулі: "3,4" → "3,400". */
export function padPlaces(t: string, decimals: number): string {
  const [whole, fraction = ""] = t.split(",") as [string, string?];
  return decimals ? `${whole},${fraction.padEnd(decimals, "0")}` : whole;
}

export const normalize = (t: string) => fromScaled(withoutComma(t), places(t));

const scaledPair = (a: string, b: string) => {
  const k = Math.max(places(a), places(b));
  return { k, x: withoutComma(padPlaces(a, k)), y: withoutComma(padPlaces(b, k)) };
};

export function add(a: string, b: string): string {
  const { k, x, y } = scaledPair(a, b);
  return fromScaled(x + y, k);
}

export function subtract(a: string, b: string): string {
  const { k, x, y } = scaledPair(a, b);
  return fromScaled(x - y, k);
}

export const compare = (a: string, b: string) => withoutComma(subtract(a, b));

export const multiply = (a: string, b: string) => fromScaled(withoutComma(a) * withoutComma(b), places(a) + places(b));

/** Частка або null, якщо вона нескінченна. */
export function divide(a: string, b: string): string | null {
  const divisor = withoutComma(b);
  for (let extra = 0; extra < 10; extra++) {
    const dividend = withoutComma(a) * 10 ** extra;
    if (dividend % divisor === 0) return fromScaled(dividend / divisor, places(a) - places(b) + extra);
  }
  return null;
}

/** Переносить кому: на m цифр праворуч, для від'ємного m — ліворуч. */
export const shift = (a: string, m: number) => fromScaled(withoutComma(a), places(a) - m);

/** 2 → "100", −2 → "0,01". */
export const powerOfTen = (m: number) => shift("1", m);

/** Чи відрізняються числа лише місцем коми (не більш як на max цифр). */
export function differsByComma(a: string, b: string, max: number): boolean {
  for (let m = 1; m <= max; m++) if (withoutComma(b) && (shift(b, m) === a || shift(b, -m) === a)) return true;
  return false;
}

/** Відповідь учня → число; null, якщо запис неправильний. */
export function parseDecimal(text: string): string | null {
  const t = text.replace(/\s/g, "").replace(".", ",").replace("-", "−");
  return /^−?\d+(,\d+)?$/.test(t) ? normalize(t) : null;
}

/** Випадкове число: ціла частина від min до max і рівно decimals цифр після коми, остання не нуль. */
export function randomDecimal(min: number, max: number, decimals: number): string {
  const whole = String(randomInt(min, max));
  if (!decimals) return whole;
  const digits = Array.from({ length: decimals }, (_, i) => randomInt(i === decimals - 1 ? 1 : 0, 9));
  return `${whole},${digits.join("")}`;
}

/** «1 цифру», «2 цифри», «5 цифр». */
export const digitsText = (n: number) => plural(n, ["цифру", "цифри", "цифр"]);
