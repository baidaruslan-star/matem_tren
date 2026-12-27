// Запускає справжню міграцію в Postgres (PGlite) і перевіряє, хто що бачить і може змінити.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, expect, it } from "vitest";
import { root } from "../scripts/content.mjs";

const db = new PGlite();
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [ANNA, BORYS, OWNER, IVAN, OLHA, NEW] = [1, 2, 3, 4, 5, 6].map(uuid) as [string, string, string, string, string, string];

type Row = Record<string, any>;

/** Виконує запит так, як це робить Supabase: з роллю та користувачем із токена. */
async function as(user: string | null, sql: string, params: unknown[] = []): Promise<Row[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [user ?? ""]);
    await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
    return (await tx.query<Row>(sql, params)).rows;
  });
}
const admin = async (sql: string, params: unknown[] = []) => (await db.query<Row>(sql, params)).rows;

const join_ = (user: string, code: string, move = false) =>
  as(user, "select join_group($1, 'Ім’я', 'Прізвище', $2)", [code, move]);
const submit = (user: string, id = crypto.randomUUID(), points: unknown = [1, 0, 1], testId = "8/tema") =>
  as(user, "select submit_attempt($1, $2, 'Тема', 8, $3, 60, now())", [id, testId, points]);
async function createGroup(teacher: string, className: string) {
  await as(teacher, "insert into groups (school, class_name) values ('Школа', $1)", [className]);
  return (await admin("select * from groups where class_name = $1", [className]))[0]!;
}
const count = async (user: string, table: string) => (await as(user, `select * from ${table}`)).length;

let groupA: Row;
let groupB: Row;

beforeAll(async () => {
  // Те, що в Supabase існує до міграції, разом із його щедрими типовими правами.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `);
  await db.exec(readFileSync(join(root, "supabase/migrations/0001_auth.sql"), "utf8"));
});

beforeEach(async () => {
  await db.exec("truncate auth.users cascade");
  for (const id of [ANNA, BORYS, OWNER, IVAN, OLHA, NEW]) {
    await admin("insert into auth.users values ($1, $2)", [id, `${id.at(-1)}@example.com`]);
  }
  for (const id of [ANNA, BORYS, OWNER]) await as(id, "select register_teacher(' Ім’я ', 'Вчитель')");
  await admin("update profiles set is_owner = true where id = $1", [OWNER]);
  groupA = await createGroup(ANNA, "8-А");
  groupB = await createGroup(BORYS, "8-Б");
  await join_(IVAN, groupA.join_code);
  await join_(OLHA, groupB.join_code);
  await submit(IVAN);
  await submit(OLHA);
});

it("вчителі бачать лише свої групи, учнів і спроби", async () => {
  for (const [teacher, group, student] of [[ANNA, groupA, IVAN], [BORYS, groupB, OLHA]] as const) {
    expect((await as(teacher, "select id from groups")).map((r) => r.id)).toEqual([group.id]);
    expect((await as(teacher, "select id from profiles")).map((r) => r.id).sort()).toEqual([teacher, student].sort());
    expect((await as(teacher, "select student_id from attempts")).map((r) => r.student_id)).toEqual([student]);
  }
  expect(await as(ANNA, "select * from group_list($1)", [BORYS])).toEqual([]);
  expect(await as(ANNA, "select * from group_list($1)", [ANNA])).toMatchObject([{ students: 1, attempts: 1 }]);
});

it("вчитель не може змінити чужу групу чи учня", async () => {
  await as(ANNA, "update groups set class_name = 'зламано' where id = $1", [groupB.id]);
  expect((await admin("select class_name from groups where id = $1", [groupB.id]))[0]!.class_name).toBe("8-Б");
  await expect(as(ANNA, "select rotate_join_code($1)", [groupB.id])).rejects.toThrow("forbidden");
  await expect(as(ANNA, "select remove_student($1)", [OLHA])).rejects.toThrow("forbidden");
  await expect(as(ANNA, "select rename_student($1, 'а', 'б')", [OLHA])).rejects.toThrow("forbidden");
  await expect(as(ANNA, "update groups set teacher_id = $1", [BORYS])).rejects.toThrow("permission denied");
  await expect(as(ANNA, "insert into groups (teacher_id, school, class_name) values ($1, 'x', 'y')", [BORYS]))
    .rejects.toThrow("permission denied");
});

it("учень бачить лише себе, а групу дізнається через my_profile", async () => {
  await join_(NEW, groupA.join_code); // однокласник
  await submit(NEW);
  expect((await as(IVAN, "select id from profiles")).map((r) => r.id)).toEqual([IVAN]);
  expect(await count(IVAN, "attempts")).toBe(1);
  expect(await count(IVAN, "groups")).toBe(0);
  const [row] = await as(IVAN, "select my_profile() as p");
  expect(row!.p).toMatchObject({ role: "student", group: { class_name: "8-А", teacher: "Вчитель Ім’я" } });
});

it("ніхто не може підвищити собі права чи підробити чужий результат", async () => {
  for (const user of [IVAN, ANNA]) {
    for (const change of ["is_owner = true", "role = 'teacher'", "blocked = false", `group_id = '${groupB.id}'`]) {
      await expect(as(user, `update profiles set ${change}`)).rejects.toThrow("permission denied");
    }
    await expect(as(user, "insert into attempts select * from attempts")).rejects.toThrow("permission denied");
    await expect(as(user, "update attempts set score = 12")).rejects.toThrow("permission denied");
    await expect(as(user, "delete from attempts")).rejects.toThrow("permission denied");
    await expect(as(user, "delete from groups")).rejects.toThrow("permission denied");
    await expect(as(user, "select * from owner_teachers()")).rejects.toThrow("forbidden");
    await expect(as(user, "select set_blocked($1, true)", [BORYS])).rejects.toThrow("forbidden");
  }
  await expect(as(IVAN, "select register_teacher('а', 'б')")).rejects.toThrow("is_student");
  await expect(as(IVAN, "insert into groups (school, class_name) values ('x', 'y')")).rejects.toThrow("row-level security");
});

it("гість бачить лише назву групи за кодом", async () => {
  for (const table of ["profiles", "groups", "attempts"]) {
    await expect(as(null, `select * from ${table}`)).rejects.toThrow("permission denied");
  }
  await expect(as(null, "select my_profile()")).rejects.toThrow("permission denied");
  await expect(as(null, "select owner_teachers()")).rejects.toThrow("permission denied");
  expect(await as(null, "select * from group_preview($1)", [` ${groupA.join_code.toUpperCase()} `]))
    .toEqual([{ id: groupA.id, school: "Школа", class_name: "8-А", teacher: "Вчитель Ім’я" }]);
  expect(await as(null, "select * from group_preview('нема')")).toEqual([]);
});

it("закрите, архівне, оновлене посилання та посилання заблокованого вчителя не діють", async () => {
  const works = async () => (await as(null, "select * from group_preview($1)", [groupA.join_code])).length === 1;
  expect(await works()).toBe(true);
  for (const column of ["join_open", "archived"]) {
    await as(ANNA, `update groups set ${column} = not ${column}`);
    expect(await works()).toBe(false);
    await expect(join_(NEW, groupA.join_code)).rejects.toThrow("bad_code");
    await as(ANNA, `update groups set ${column} = not ${column}`);
  }
  await as(OWNER, "select set_blocked($1, true)", [ANNA]);
  expect(await works()).toBe(false);
  await as(OWNER, "select set_blocked($1, false)", [ANNA]);
  await as(ANNA, "select rotate_join_code($1)", [groupA.id]);
  expect(await works()).toBe(false);
});

it("заблокований вчитель нічого не бачить і не створює", async () => {
  await as(OWNER, "select set_blocked($1, true)", [ANNA]);
  expect(await count(ANNA, "groups")).toBe(0);
  expect(await count(ANNA, "attempts")).toBe(0);
  expect(await count(ANNA, "profiles")).toBe(1);
  await expect(as(ANNA, "insert into groups (school, class_name) values ('x', 'y')")).rejects.toThrow("row-level security");
  await expect(as(ANNA, "select delete_my_account()")).rejects.toThrow();
  await expect(as(OWNER, "select set_blocked($1, true)", [OWNER])).rejects.toThrow("forbidden");
});

it("перехід до іншого вчителя: лише з підтвердженням, старі результати лишаються в попереднього", async () => {
  await expect(join_(IVAN, groupB.join_code)).rejects.toThrow("other_group");
  await join_(IVAN, groupB.join_code, true);
  await submit(IVAN);
  expect(await count(ANNA, "attempts")).toBe(1);
  expect(await as(BORYS, "select * from attempts where student_id = $1", [IVAN])).toHaveLength(1);
  // Ім'я колишнього учня видно, але змінити його попередній вчитель уже не може.
  expect(await as(ANNA, "select * from profiles where id = $1", [IVAN])).toHaveLength(1);
  await expect(as(ANNA, "select rename_student($1, 'а', 'б')", [IVAN])).rejects.toThrow("forbidden");
});

it("вчитель виправляє ім'я та вилучає учня, результати лишаються", async () => {
  await as(ANNA, "select rename_student($1, ' Іван ', 'Франко')", [IVAN]);
  expect(await as(ANNA, "select first_name from profiles where id = $1", [IVAN])).toEqual([{ first_name: "Іван" }]);
  await as(ANNA, "select remove_student($1)", [IVAN]);
  await expect(submit(IVAN)).rejects.toThrow("no_group");
  expect(await count(ANNA, "attempts")).toBe(1);
});

it("надсилання: суму рахує база, повтор не дублює, неправильні дані відхиляються", async () => {
  const id = crypto.randomUUID();
  await submit(IVAN, id, [1, 1, 0, 1]);
  await submit(IVAN, id, [1, 1, 1, 1]);
  expect(await as(IVAN, "select score, group_id from attempts where id = $1", [id])).toEqual([{ score: 3, group_id: groupA.id }]);
  for (const points of [[12], [-1], [], [1, null], null, Array(51).fill(1)]) {
    await expect(submit(IVAN, crypto.randomUUID(), points), String(points)).rejects.toThrow("bad_attempt");
  }
  await expect(submit(IVAN, crypto.randomUUID(), [1], "<b>")).rejects.toThrow("bad_attempt");
  await expect(submit(ANNA)).rejects.toThrow("no_group");
  await expect(submit(NEW)).rejects.toThrow("no_group");
});

it("обмеження кількості спроб за добу", async () => {
  await admin(`insert into attempts select gen_random_uuid(), student_id, group_id, test_id, topic, grade, points, score,
    duration_s, finished_at, now() from attempts, generate_series(1, 199) where student_id = $1`, [IVAN]);
  await expect(submit(IVAN)).rejects.toThrow("too_many");
});

it("помилково зареєстрований вчителем учень може приєднатися, справжній вчитель ні", async () => {
  await as(NEW, "select register_teacher('а', 'б')");
  await join_(NEW, groupA.join_code);
  expect(await admin("select role, email from profiles where id = $1", [NEW])).toEqual([{ role: "student", email: null }]);
  await expect(join_(BORYS, groupA.join_code)).rejects.toThrow("is_teacher");
  await expect(join_(OWNER, groupA.join_code)).rejects.toThrow("is_teacher");
});

it("власник бачить усе й може керувати", async () => {
  expect(await count(OWNER, "groups")).toBe(2);
  expect(await count(OWNER, "profiles")).toBe(5);
  expect(await count(OWNER, "attempts")).toBe(2);
  const teachers = await as(OWNER, "select * from owner_teachers()");
  expect(teachers.find((t) => t.id === ANNA)).toMatchObject({ email: "1@example.com", groups: 1, students: 1, attempts: 1 });
  await as(OWNER, "select remove_student($1)", [IVAN]);
});

it("видалення акаунта", async () => {
  await as(IVAN, "select delete_my_account()");
  expect(await admin("select * from profiles where id = $1", [IVAN])).toEqual([]);
  expect(await admin("select * from attempts where student_id = $1", [IVAN])).toEqual([]);
  await expect(as(ANNA, "select delete_my_account()")).rejects.toThrow("has_groups");
});
