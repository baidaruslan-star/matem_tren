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

/** Інші числа для повторної спроби: лише ті поля, що змінюються. Схему складених завдань перевіряє tests/content.test.ts. */
const variants = <T extends z.ZodRawShape>(fields: T) => z.array(z.strictObject(fields).partial()).min(1).max(3).optional();

const choiceFields = { question: text, options, answer: optionIndex };
const choice = z
  .strictObject({ type: z.literal("choice"), ...choiceFields, variants: variants(choiceFields) })
  .refine((t) => t.answer < t.options.length, "answer вказує на неіснуючий варіант");

const matchingFields = {
  question: text,
  rows: z.array(z.strictObject({ expression: text, answer: optionIndex })).min(1),
  options,
};
const matching = z
  .strictObject({ type: z.literal("matching"), ...matchingFields, variants: variants(matchingFields) })
  .refine((t) => t.rows.every((r) => r.answer < t.options.length), "answer вказує на неіснуючий варіант");

const number = z
  .string()
  .regex(/^-?\d+(\.\d+)?$/)
  .refine((a) => String(parseFloat(a)) === a, "запишіть число без зайвих нулів");

const openFields = {
  question: text,
  /** Число з крапкою "-0.5", дріб "7/3" або список коренів ["-2", "5"] */
  answer: z.union([
    number,
    z.string().regex(/^-?\d+\/\d+$/),
    z.array(number).min(2).refine((a) => new Set(a).size === a.length, "корені повторюються"),
  ]),
  /** Підказка в полі, наприклад "Наприклад: -2; 5" */
  placeholder: text.optional(),
};
const open = z.strictObject({
  type: z.literal("open"),
  ...openFields,
  /** Бали за завдання, якщо не 1: на НМТ відкриті завдання дають по 2 */
  points: z.literal(2).optional(),
  /**
   * Запис, якого прямо вимагає умова. Без нього зараховується будь-яке рівне число.
   * decimal: десятковий дріб; fraction: звичайний дріб або мішане число;
   * improper: дріб без цілої частини, можна нескорочений; irreducible: те саме, але нескоротний.
   */
  form: z.enum(["decimal", "fraction", "improper", "irreducible"]).optional(),
  variants: variants(openFields),
});

/** Іспити з окремою вкладкою на головній і сума тестових балів за них */
export const EXAM_POINTS = { "НМТ-2025": 32, "НМТ-2026": 32 } as const;
export type Exam = keyof typeof EXAM_POINTS;

export const testSchema = z
  .strictObject({
    /** Адреси старих сторінок: з них робиться перенаправлення */
    legacyPaths: z.array(text).optional(),
    grade: z.number().int().min(5).max(11),
    subject: z.enum(["Математика", "Алгебра", "Геометрія"]),
    /** Тест іспиту: стоїть у вкладці іспиту, а не класу */
    exam: z.enum(Object.keys(EXAM_POINTS) as [Exam, ...Exam[]]).optional(),
    /** Порядок у каталозі в межах класу; без нього тест стоїть у кінці */
    order: z.number().optional(),
    title: text,
    /** Повніша назва для картки в каталозі */
    cardTitle: text.optional(),
    /** Назва теми в таблиці вчителя, якщо відрізняється від title */
    topic: text.optional(),
    description: text.optional(),
    minutes: z.number().int().positive(),
    tasks: z.array(z.discriminatedUnion("type", [choice, matching, open])).min(1),
  })
  .refine(
    (t) => t.tasks.reduce((n, task) => n + (task.type === "matching" ? task.rows.length : task.type === "open" ? task.points ?? 1 : 1), 0)
      === (t.exam ? EXAM_POINTS[t.exam] : 12),
    "сума балів має дорівнювати 12, а в тесті іспиту — балам за іспит",
  );

export type MathTest = z.infer<typeof testSchema>;
export type Task = MathTest["tasks"][number];
export type ChoiceTask = Extract<Task, { type: "choice" }>;
export type MatchingTask = Extract<Task, { type: "matching" }>;
export type OpenTask = Extract<Task, { type: "open" }>;
