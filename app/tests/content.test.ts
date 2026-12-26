import { existsSync, globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { testSchema } from "../src/lib/testSchema";

const root = fileURLToPath(new URL("../../", import.meta.url));
const files = globSync("content/tests/**/*.json", { cwd: root });

interface Legacy {
  TOPIC: string;
  MAX_SEC: number;
  TESTS: { q: string; o: string[]; a: number }[];
  MATCH: { q: string; rows: { e: string; a: number }[]; opts: string[] };
  OPEN: { q: string; a: string }[];
}

function readLegacy(path: string): Legacy {
  const html = readFileSync(root + path, "utf8");
  const data = html.slice(html.indexOf("const TOPIC"), html.indexOf("const L ="));
  return runInNewContext(`${data}; ({TOPIC, MAX_SEC, TESTS, MATCH, OPEN})`);
}

it("знайдено файли завдань", () => expect(files.length).toBeGreaterThan(0));

describe.each(files)("%s", (file) => {
  const raw: unknown = JSON.parse(readFileSync(root + file, "utf8"));

  it("відповідає схемі", () => {
    expect(testSchema.safeParse(raw).error?.issues ?? []).toEqual([]);
  });

  it("збігається зі старою сторінкою", () => {
    const test = testSchema.parse(raw);
    if (!test.legacyPath) return;
    expect(existsSync(root + test.legacyPath)).toBe(true);
    const old = readLegacy(test.legacyPath);
    expect(test.title).toBe(old.TOPIC);
    expect(test.minutes * 60).toBe(old.MAX_SEC);
    expect(test.tasks).toEqual([
      ...old.TESTS.map((t) => ({ type: "choice", question: t.q, options: [...t.o], answer: t.a })),
      {
        type: "matching",
        question: old.MATCH.q,
        rows: [...old.MATCH.rows.map((r) => ({ expression: r.e, answer: r.a }))],
        options: [...old.MATCH.opts],
      },
      ...old.OPEN.map((t) => ({ type: "open", question: t.q, answer: t.a })),
    ]);
  });
});
