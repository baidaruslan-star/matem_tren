import { expect, it } from "vitest";
import { parseFormula } from "../src/lib/formula";

const text = (value: string) => ({ type: "text", value });

it("степінь", () => {
  expect(parseFormula("x^2 + y^−3")).toEqual([
    text("x"), { type: "power", value: "2" }, text(" + y"), { type: "power", value: "−3" },
  ]);
});
it("дріб із коренями в чисельнику та знаменнику", () => {
  expect(parseFormula("{5/~10~}")).toEqual([
    { type: "fraction", top: [text("5")], bottom: [{ type: "root", body: [text("10")] }] },
  ]);
});
it("дріб під коренем", () => {
  expect(parseFormula("~2{14/25}~")).toEqual([
    { type: "root", body: [text("2"), { type: "fraction", top: [text("14")], bottom: [text("25")] }] },
  ]);
});
it("незакрита розмітка лишається текстом", () => {
  for (const s of ["~5", "{1/2", "{a}", "a^b", "км/год"]) expect(parseFormula(s)).toEqual([text(s)]);
});
