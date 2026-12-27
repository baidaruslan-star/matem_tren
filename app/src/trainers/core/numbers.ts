/** Найбільший спільний дільник; знаки не враховуємо. */
export function gcd(a: number, b: number): number {
  [a, b] = [Math.abs(a), Math.abs(b)];
  while (b) [a, b] = [b, a % b];
  return a;
}
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

/** Прості множники за зростанням: 12 → [2, 2, 3]. */
export function primeFactors(n: number): number[] {
  const factors: number[] = [];
  for (let p = 2; p * p <= n; p++) {
    while (n % p === 0) {
      factors.push(p);
      n /= p;
    }
  }
  return n > 1 ? [...factors, n] : factors;
}
export const product = (factors: number[]) => factors.reduce((a, b) => a * b, 1);
export const joinProduct = (factors: (number | string)[]) => factors.join(" · ");

/** 10000 → "10 000"; числа до 9999 не розділяємо. */
export const groupDigits = (n: number | string) => {
  const text = String(n);
  return text.length > 4 ? text.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") : text;
};

export type Relation = "<" | "=" | ">";
export const relation = (a: number, b: number): Relation => (a < b ? "<" : a > b ? ">" : "=");
