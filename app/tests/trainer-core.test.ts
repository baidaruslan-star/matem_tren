import { describe, expect, it } from "vitest";
import { add, differsByComma, divide, fromScaled, multiply, normalize, padPlaces, parseDecimal, powerOfTen, shift, subtract } from "../src/trainers/core/decimals";
import { compareMixed, fractionsToMarkup, plainMixed } from "../src/trainers/core/fractions";
import { emptyInput, ERASE, fromKeyboard, NEXT, OK, press, PREVIOUS, type Input } from "../src/trainers/core/input";
import { emptyProgress, parseProgress, recordAnswer } from "../src/trainers/core/progress";
import type { DecimalAnswer, FractionAnswer } from "../src/trainers/core/types";

describe("прогрес", () => {
  const modes = ["cmp", "all"];
  it("читає запис старого тренажера", () => {
    const old = {
      level: 3, mode: "all", best: 7,
      lv: { 1: { ok: 5, bad: 1 }, 2: { ok: 0, bad: 0 }, 3: { ok: 2, bad: 2 }, 4: { ok: 0, bad: 0 } },
      hist: [{ y: true, t: "2 3/5 ? 13/5" }],
    };
    expect(parseProgress(JSON.stringify(old), modes, "cmp")).toEqual(old);
  });
  it("пошкоджений запис не ламає сторінку", () => {
    for (const json of [null, "", "{", "null", "5", "[]"]) {
      expect(parseProgress(json, modes, "cmp")).toEqual(emptyProgress("cmp"));
    }
    const partly = parseProgress('{"level":9,"mode":"x","best":"3","lv":{"2":{"ok":4}},"hist":[null,{"t":1},{"y":1,"t":"a"}]}', modes, "cmp");
    expect(partly).toMatchObject({ level: 1, mode: "cmp", best: 0, hist: [{ y: true, t: "a" }] });
    expect(partly.lv[2]).toEqual({ ok: 4, bad: 0 });
  });
  it("підказка не змінює статистику, історія має 6 записів", () => {
    let p = recordAnswer(emptyProgress("cmp"), true, false, 1, "a");
    expect(p).toMatchObject({ best: 1, lv: { 1: { ok: 1, bad: 0 } } });
    p = recordAnswer(p, true, true, 1, "b");
    expect(p.lv[1]).toEqual({ ok: 1, bad: 0 });
    for (let i = 0; i < 9; i++) p = recordAnswer(p, false, false, 0, String(i));
    expect(p.hist).toHaveLength(6);
    expect(p.hist[0]).toEqual({ y: false, t: "8" });
    expect(p.best).toBe(1);
  });
});

describe("введення дробу", () => {
  const answer: FractionAnswer = { type: "fraction", fields: ["w", "n", "d"], maxDigits: 2, check: () => ({ result: "right" }) };
  const type = (...keys: string[]) =>
    keys.reduce<Input>((input, key) => press(answer, input, key)?.input ?? input, emptyInput(answer));

  it("цифри, перехід і стирання", () => {
    expect(type("2", NEXT, "3", NEXT, "5")).toEqual({ type: "fraction", active: "d", values: { w: "2", n: "3", d: "5" } });
    expect(type("1", "2", "3")).toMatchObject({ values: { w: "12" } });
    expect(type("1", "2", NEXT, ERASE)).toMatchObject({ active: "w", values: { w: "1" } });
    expect(type(PREVIOUS, ERASE)).toEqual(emptyInput(answer));
  });
  it("зайві клавіші нічого не роблять, ОК перевіряє", () => {
    expect(press(answer, emptyInput(answer), "<")).toBeNull();
    expect(press(answer, emptyInput(answer), OK)?.submit).toBe(true);
  });
  it("фізична клавіатура", () => {
    const key = (k: string, shiftKey = false) => fromKeyboard({ key: k, shiftKey });
    expect([key("7"), key("/"), key("Tab"), key("Tab", true), key("Enter"), key("a")]).toEqual(["7", NEXT, NEXT, PREVIOUS, OK, null]);
  });
});

it("дроби", () => {
  expect(fractionsToMarkup("2 3/5 = 13/5, 4 = ?/7, 5 < 6")).toBe("2{3/5} = {13/5}, 4 = {?/7}, 5 < 6");
  expect([{ w: 2, n: 0, d: 5 }, { w: 0, n: 7, d: 4 }, { w: 1, n: 2, d: 3 }].map(plainMixed)).toEqual(["2", "7/4", "1 2/3"]);
  expect(compareMixed({ w: 2, n: 1, d: 3 }, { w: 0, n: 14, d: 6 })).toBe(0);
});

describe("десяткові числа", () => {
  it("точні обчислення", () => {
    expect([add("0,1", "0,2"), subtract("1", "0,9"), subtract("2", "3,5"), multiply("0,25", "4"), multiply("1,2", "0,03")])
      .toEqual(["0,3", "0,1", "−1,5", "1", "0,036"]);
    expect([divide("7", "4"), divide("1,44", "0,12"), divide("1", "3")]).toEqual(["1,75", "12", null]);
  });
  it("кома і нулі", () => {
    expect([shift("0,7", 2), shift("4,5", -3), powerOfTen(3), powerOfTen(-3)]).toEqual(["70", "0,0045", "1000", "0,001"]);
    expect([normalize("014,70"), padPlaces("3", 2), fromScaled(5, 3)]).toEqual(["14,7", "3,00", "0,005"]);
  });
  it("запис учня", () => {
    expect(["2.50", "3,", "-0,5", "", "1,2,3"].map(parseDecimal)).toEqual(["2,5", null, "−0,5", null, null]);
  });
  it("помилка лише в комі", () => {
    expect([differsByComma("0,45", "45", 2), differsByComma("45", "45", 2), differsByComma("0", "45", 2), differsByComma("0,045", "45", 2)])
      .toEqual([true, false, false, false]);
  });
});

it("введення десяткового дробу", () => {
  const answer: DecimalAnswer = { type: "decimal", prefix: "=", suffix: "", placeholder: "", minus: false, check: () => ({ result: "right" }) };
  const type = (a: DecimalAnswer, keys: string) =>
    [...keys].reduce<Input>((input, key) => press(a, input, key)?.input ?? input, emptyInput(a));
  expect(type(answer, ",5,2")).toEqual({ type: "decimal", text: "0,52" });
  expect(type(answer, "12⌫C7−")).toEqual({ type: "decimal", text: "7" });
  expect(type({ ...answer, minus: true }, "−,5−")).toEqual({ type: "decimal", text: "−0,5" });
});
