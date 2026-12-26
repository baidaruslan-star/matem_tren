import { trap } from "./fractionSteps";
import { fractionTask } from "./fractionTask";
import { groupDigits } from "./numbers";
import type { SolutionLine } from "./solution";
import type { Task } from "./types";

/** Щоб число не відривалося від слова після нього. */
export const keepTogether = (text: string) => text.replace(/(\d) (?=[а-яіїєґ])/gi, "$1\u00a0");

/** Початок умови для історії. */
export const shorten = (text: string, max = 60) => (text.length > max ? `${text.slice(0, max - 2)}…` : text);

interface StoryDraft {
  text: string;
  lead: string;
  hint: string;
  answer: number;
  unit: string;
  /** Типові помилки: число і пояснення */
  traps: [answer: number, message: string][];
  solution: SolutionLine[];
  /** Дати клавішу «−» */
  signed?: boolean;
}

/** Текстова задача, відповідь на яку — натуральне число. */
export const storyTask = ({ text, answer, unit, traps, ...draft }: StoryDraft): Task =>
  fractionTask({
    ...draft,
    prompt: "Розв’яжи задачу",
    question: keepTogether(text),
    layout: "story",
    prefix: "Відповідь:",
    suffix: unit,
    fields: ["w"],
    expected: { top: answer, bottom: 1 },
    traps: traps.filter(([value]) => value > 0).map(([value, message]) => trap(value, 1, message)),
    record: `${shorten(text)} **${groupDigits(answer)}${unit && ` ${unit}`}**`,
  });
