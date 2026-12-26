import { z } from "zod";

// Схема файлу завдань. У застосунку використовуються лише типи (без коду zod у збірці),
// а самі файли перевіряє tests/content.test.ts.
const text = z.string().trim().min(1);
const optionIndex = z.number().int().nonnegative();
const options = z
  .array(text)
  .min(2)
  .max(5)
  .refine((o) => new Set(o).size === o.length, "варіанти відповідей повторюються");

const choice = z
  .strictObject({ type: z.literal("choice"), question: text, options, answer: optionIndex })
  .refine((t) => t.answer < t.options.length, "answer вказує на неіснуючий варіант");

const matching = z
  .strictObject({
    type: z.literal("matching"),
    question: text,
    rows: z.array(z.strictObject({ expression: text, answer: optionIndex })).min(1),
    options,
  })
  .refine((t) => t.rows.every((r) => r.answer < t.options.length), "answer вказує на неіснуючий варіант");

const open = z.strictObject({
  type: z.literal("open"),
  question: text,
  /** Число з крапкою: "-0.5" */
  answer: z
    .string()
    .regex(/^-?\d+(\.\d+)?$/)
    .refine((a) => String(parseFloat(a)) === a, "запишіть число без зайвих нулів"),
});

export const testSchema = z
  .strictObject({
    /** Адреса старої сторінки, з якої перенесено тест */
    legacyPath: text.optional(),
    grade: z.number().int().min(5).max(11),
    subject: text,
    title: text,
    description: text,
    minutes: z.number().int().positive(),
    tasks: z.array(z.discriminatedUnion("type", [choice, matching, open])).min(1),
  })
  .refine(
    (t) => t.tasks.reduce((n, task) => n + (task.type === "matching" ? task.rows.length : 1), 0) === 12,
    "сума балів має дорівнювати 12",
  );

export type MathTest = z.infer<typeof testSchema>;
export type Task = MathTest["tasks"][number];
export type ChoiceTask = Extract<Task, { type: "choice" }>;
export type MatchingTask = Extract<Task, { type: "matching" }>;
export type OpenTask = Extract<Task, { type: "open" }>;
