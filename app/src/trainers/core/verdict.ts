import type { Field, Verdict } from "./types";

export const right: Verdict = { result: "right" };
export const wrong = (message: string): Verdict => ({ result: "wrong", message });
export const retry = (message: string, focus?: Field): Verdict => ({ result: "retry", message, focus });

/** Помилка з порадою подивитися розв'язок. */
export const wrongSeeSolution = (reason = "Не зовсім") => wrong(`${reason}. Подивись розв’язок і натисни Enter / ОК`);
