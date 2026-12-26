import { ERASE, OK, POWER } from "./input";
import type { PadKey, TextAnswer } from "./types";

/** Клавіші з математичними знаками для відповідей-виразів. */

const FACES: Record<string, Omit<PadKey, "key">> = {
  "√": { label: "√{□}", name: "корінь" },
  "/": { label: "{□/□}", name: "дріб" },
  "²": { label: "□^2", name: "квадрат" },
  "³": { label: "□^3", name: "куб" },
  "·": { name: "помножити" },
  ";": { name: "крапка з комою" },
  "∞": { name: "нескінченність" },
  "∪": { name: "об'єднання" },
  "<": { name: "менше" },
  ">": { name: "більше" },
  "≤": { name: "менше або дорівнює" },
  "≥": { name: "більше або дорівнює" },
  "[": { name: "квадратна дужка ліва" },
  "]": { name: "квадратна дужка права" },
  "{": { name: "фігурна дужка ліва" },
  "}": { name: "фігурна дужка права" },
};

/** Клавіші зі знаками рядка symbols */
export const signKeys = (symbols: string): PadKey[] => [...symbols].map((key) => ({ key, ...FACES[key] }));
/** Клавіші в ряд, а за ними «Стерти» й «ОК» заданої ширини */
export const symbolKeys = (symbols: string, { erase = 1, enter }: { erase?: number; enter: number }): PadKey[] => [
  ...signKeys(symbols),
  { key: ERASE, span: erase },
  { key: OK, span: enter },
];

/** Для відповідей, у яких степенів не буває */
export const withoutPowers =
  (edit: NonNullable<TextAnswer["edit"]> = () => null): NonNullable<TextAnswer["edit"]> =>
  (text, key) =>
    key === POWER ? text : edit(text, key);
