import { describe, expect, it } from "vitest";
import { parseFormula } from "../src/lib/formula";
import { loadTrainer, trainerIds } from "../src/services/trainers";
import { LEVELS } from "../src/trainers/core/types";
import { checkToImproper, checkToMixed } from "../src/trainers/5/zvychaini-droby";

// Спільні вимоги до кожного тренажера: багато випадкових завдань на кожному рівні й типі.
describe.each(trainerIds)("%s", async (id) => {
  const trainer = (await loadTrainer(id))!;
  const cases = trainer.modes.flatMap((m) => LEVELS.map((level) => ({ mode: m.id, level })));

  it.each(cases)("$mode, рівень $level", ({ mode, level }) => {
    for (let i = 0; i < 300; i++) {
      const task = trainer.generate(level, mode);
      const texts = [task.question, task.lead, task.hint, task.explanation, task.solution, trainer.recordToMarkup(task.record)];
      for (const text of texts) {
        expect(text).toBeTruthy();
        expect(text).not.toMatch(/undefined|NaN|Infinity|null/);
        expect(JSON.stringify(parseFormula(text).filter((n) => n.type === "text"))).not.toMatch(/[{}]\w|\d\/\d/);
      }
      if (task.answer.type === "choice") {
        const { options, check } = task.answer;
        expect(options.filter((o) => check(o.key).result === "right")).toHaveLength(1);
      }
    }
  });
});

describe("Звичайні дроби: перевірка", () => {
  const v = (w: string, n: string, d: string) => ({ w, n, d });
  it("виділення цілої частини", () => {
    const e = { w: 2, n: 3, d: 5 };
    expect(checkToMixed(e, v("2", "3", "5")).result).toBe("right");
    expect(checkToMixed(e, v("", "13", "5"))).toMatchObject({ result: "retry", focus: "w" });
    expect(checkToMixed(e, v("2", "", "5"))).toMatchObject({ result: "retry", focus: "n" });
    expect(checkToMixed(e, v("1", "8", "5")).result).toBe("retry");
    expect(checkToMixed(e, v("2", "6", "10")).result).toBe("retry");
    expect(checkToMixed(e, v("2", "3", "0")).result).toBe("retry");
    expect(checkToMixed(e, v("3", "3", "5")).result).toBe("wrong");
    expect(checkToMixed({ w: 4, n: 0, d: 5 }, v("4", "", "")).result).toBe("right");
    expect(checkToMixed({ w: 4, n: 0, d: 5 }, v("5", "0", "5")).result).toBe("wrong");
  });
  it("неправильний дріб і типові помилки", () => {
    const e = { w: 0, n: 13, d: 5 };
    const s = { w: 2, n: 3, d: 5 };
    expect(checkToImproper(e, s, v("", "13", "5")).result).toBe("right");
    expect(checkToImproper(e, s, v("", "26", "10")).result).toBe("retry");
    expect(checkToImproper(e, s, v("", "5", "5"))).toMatchObject({ message: expect.stringContaining("помножити") });
    expect(checkToImproper(e, s, v("", "10", "5"))).toMatchObject({ message: expect.stringContaining("Не забудь додати") });
  });
});
