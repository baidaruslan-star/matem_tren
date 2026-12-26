/**
 * Розмітка формул у завданнях:
 *   {а/б} — дріб, a^3 — степінь, ~a~ — корінь, [ ] — великі дужки.
 */
export type FormulaNode =
  | { type: "text"; value: string }
  | { type: "fraction"; top: FormulaNode[]; bottom: FormulaNode[] }
  | { type: "root"; body: FormulaNode[] }
  | { type: "power"; value: string }
  | { type: "bracket"; value: "(" | ")" };

export function parseFormula(source: string): FormulaNode[] {
  let pos = 0;

  // Читає до символу stop; повертає null, якщо його немає.
  function until(stop: string): FormulaNode[] | null {
    const nodes = read(stop);
    if (source[pos] !== stop) return null;
    pos++;
    return nodes;
  }

  // Якщо конструкція не закрита, відступаємо й показуємо символ як звичайний текст.
  function attempt<T>(parse: () => T | null): T | null {
    const start = pos;
    pos++;
    const result = parse();
    if (result === null) pos = start;
    return result;
  }

  function read(stop: string): FormulaNode[] {
    const nodes: FormulaNode[] = [];
    const addText = (value: string) => {
      const last = nodes.at(-1);
      if (last?.type === "text") last.value += value;
      else nodes.push({ type: "text", value });
    };

    while (pos < source.length && source[pos] !== stop) {
      const ch = source[pos]!;
      if (ch === "{") {
        const fraction = attempt(() => {
          const top = until("/");
          const bottom = top && until("}");
          return top && bottom ? { type: "fraction" as const, top, bottom } : null;
        });
        if (fraction) {
          nodes.push(fraction);
          continue;
        }
      } else if (ch === "~") {
        const body = attempt(() => until("~"));
        if (body) {
          nodes.push({ type: "root", body });
          continue;
        }
      } else if (ch === "^") {
        const power = /^\^([−-]?\d+)/.exec(source.slice(pos));
        if (power) {
          nodes.push({ type: "power", value: power[1]! });
          pos += power[0].length;
          continue;
        }
      } else if (ch === "[" || ch === "]") {
        nodes.push({ type: "bracket", value: ch === "[" ? "(" : ")" });
        pos++;
        continue;
      }
      addText(ch);
      pos++;
    }
    return nodes;
  }

  return read("");
}
