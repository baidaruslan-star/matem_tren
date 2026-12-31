/**
 * Розмітка в текстах завдань:
 *   {а/б}          дріб
 *   x^2, x^n, x^{2x + 1}   степінь
 *   a_1, a_n, log_{1/2}    індекс
 *   ~a~, √{a}      корінь
 *   [[ … ]]        великі круглі дужки
 *   ⟦р1|р2⟧        система з фігурною дужкою
 *   →{AB}, →{a}    вектор (стрілка над буквами)
 *   ∫_{0}^{2}      інтеграл із межами
 *   `…`            не переносити на новий рядок
 *   **…**          виділення
 *   $x$            змінна курсивом
 *   [?]            порожня клітинка для відповіді
 *   [*]            зірочка замість цифри
 *   ⟨…⟩            закреслений (скорочений) множник
 *   ‸, □           курсор і порожнє місце у відповіді учня
 *   ![11/plot-1]   малюнок content/figures/11/plot-1.svg
 */
export type FormulaNode =
  | { type: "text"; value: string }
  | { type: "fraction"; top: FormulaNode[]; bottom: FormulaNode[] }
  | { type: "system"; rows: [FormulaNode[], FormulaNode[]] }
  | { type: "integral"; from: FormulaNode[]; to: FormulaNode[] }
  | { type: "root" | "vector" | "power" | "index" | "variable" | "nowrap" | "emphasis" | "cancelled"; body: FormulaNode[] }
  | { type: "bracket"; value: "(" | ")" }
  | { type: "blank" | "star" | "caret" | "hole" }
  | { type: "figure"; id: string };

const FIGURE = /!\[([\w/-]+)\]/;

/** Ідентифікатори всіх малюнків у тексті. */
export const figureIds = (source: string): string[] =>
  [...source.matchAll(new RegExp(FIGURE, "g"))].map((m) => m[1]!);

export function parseFormula(source: string): FormulaNode[] {
  let pos = 0;

  const take = (token: string): boolean => {
    if (!source.startsWith(token, pos)) return false;
    pos += token.length;
    return true;
  };

  // Читає вкладений вміст до stop; null, якщо його не закрито.
  const until = (stop: string): FormulaNode[] | null => {
    const nodes = read(stop);
    return take(stop) ? nodes : null;
  };

  const group = (open: string, close: string) => (take(open) ? until(close) : null);

  function construct(): FormulaNode | null {
    const rest = source.slice(pos);
    const match = (re: RegExp) => {
      const m = re.exec(rest);
      if (m) pos += m[0].length;
      return m;
    };
    switch (source[pos]) {
      case "{": {
        pos++;
        const top = until("/");
        const bottom = top && until("}");
        return top && bottom ? { type: "fraction", top, bottom } : null;
      }
      case "⟦": {
        pos++;
        const first = until("|");
        const second = first && until("⟧");
        return first && second ? { type: "system", rows: [first, second] } : null;
      }
      case "∫": {
        pos++;
        const from = group("_{", "}");
        const to = from && group("^{", "}");
        return from && to ? { type: "integral", from, to } : null;
      }
      case "^":
      case "_": {
        const type = source[pos] === "^" ? "power" : "index";
        if (rest[1] === "{") {
          pos += 2;
          const body = until("}");
          return body && { type, body };
        }
        const short = match(type === "power" ? /^\^(n|[−-]?\d+)/ : /^_(n|\d+)/);
        return short && { type, body: [{ type: "text", value: short[1]! }] };
      }
      case "~": {
        const body = group("~", "~");
        return body && { type: "root", body };
      }
      case "√": {
        const body = group("√{", "}");
        return body && { type: "root", body };
      }
      case "→": {
        const body = group("→{", "}");
        return body && { type: "vector", body };
      }
      case "‸":
        pos++;
        return { type: "caret" };
      case "□":
        pos++;
        return { type: "hole" };
      case "$": {
        const body = group("$", "$");
        return body && { type: "variable", body };
      }
      case "`": {
        const body = group("`", "`");
        return body && { type: "nowrap", body };
      }
      case "*": {
        const body = group("**", "**");
        return body && { type: "emphasis", body };
      }
      case "⟨": {
        const body = group("⟨", "⟩");
        return body && { type: "cancelled", body };
      }
      case "[":
        if (take("[*]")) return { type: "star" };
        if (take("[?]")) return { type: "blank" };
        return take("[[") ? { type: "bracket", value: "(" } : null;
      case "]":
        return take("]]") ? { type: "bracket", value: ")" } : null;
      case "!": {
        const figure = match(new RegExp(`^${FIGURE.source}`));
        return figure && { type: "figure", id: figure[1]! };
      }
      default:
        return null;
    }
  }

  function read(stop: string): FormulaNode[] {
    const nodes: FormulaNode[] = [];
    while (pos < source.length && !(stop && source.startsWith(stop, pos))) {
      if (stop === "/" && source[pos] === "}") break; // {1; 2} не є дробом
      const start = pos;
      const node = construct();
      if (node) {
        nodes.push(node);
        continue;
      }
      // Не розмітка або її не закрито: показуємо символ як є.
      pos = start + 1;
      const last = nodes.at(-1);
      if (last?.type === "text") last.value += source[start]!;
      else nodes.push({ type: "text", value: source[start]! });
    }
    return nodes;
  }

  return read("");
}
