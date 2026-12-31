import { expect, it } from "vitest";
import { figureIds, parseFormula, type FormulaNode } from "../src/lib/formula";

const text = (value: string): FormulaNode => ({ type: "text", value });
const power = (value: string): FormulaNode => ({ type: "power", body: [text(value)] });
const index = (value: string): FormulaNode => ({ type: "index", body: [text(value)] });

it("степені та індекси", () => {
  expect(parseFormula("x^2 + y^−3")).toEqual([text("x"), power("2"), text(" + y"), power("−3")]);
  expect(parseFormula("a_n")).toEqual([text("a"), index("n")]);
  expect(parseFormula("a^{2x + 1}5")).toEqual([text("a"), power("2x + 1"), text("5")]);
  expect(parseFormula("6^{log_{1/6} 3}")).toEqual([
    text("6"), { type: "power", body: [text("log"), index("1/6"), text(" 3")] },
  ]);
});
it("дроби й корені вкладаються", () => {
  expect(parseFormula("{5/~10~}")).toEqual([
    { type: "fraction", top: [text("5")], bottom: [{ type: "root", body: [text("10")] }] },
  ]);
  expect(parseFormula("~2{14/25}~")).toEqual([
    { type: "root", body: [text("2"), { type: "fraction", top: [text("14")], bottom: [text("25")] }] },
  ]);
});
it("великі дужки не плутаються з проміжками", () => {
  expect(parseFormula("[[a]]^2 [1; 5]")).toEqual([
    { type: "bracket", value: "(" }, text("a"), { type: "bracket", value: ")" }, power("2"), text(" [1; 5]"),
  ]);
});
it("система, інтеграл, виділення, малюнок", () => {
  expect(parseFormula("⟦x > 1,|y^2⟧")).toEqual([
    { type: "system", rows: [[text("x > 1,")], [text("y"), power("2")]] },
  ]);
  expect(parseFormula("∫_{0}^{π/3}")).toEqual([{ type: "integral", from: [text("0")], to: [text("π/3")] }]);
  expect(parseFormula("**не** `a b`")).toEqual([
    { type: "emphasis", body: [text("не")] }, text(" "), { type: "nowrap", body: [text("a b")] },
  ]);
  expect(parseFormula("Рис.![9/a-1]")).toEqual([text("Рис."), { type: "figure", id: "9/a-1" }]);
  expect(figureIds("![9/a-1] ![9/a-2]")).toEqual(["9/a-1", "9/a-2"]);
});
it("вектори", () => {
  expect(parseFormula("|→{AB}| → {a}")).toEqual([text("|"), { type: "vector", body: [text("AB")] }, text("| → {a}")]);
});
it("незакрита розмітка лишається текстом", () => {
  for (const s of ["~5", "{1/2", "{a}", "{1; 2} і 5/6}", "a^b", "км/год", "|x|", "3 * 4", "f(x)!", "∫ dx", "⟦a|b", "x^{2"])
    expect(parseFormula(s)).toEqual([text(s)]);
});
