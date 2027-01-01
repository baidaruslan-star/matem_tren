import type { AttemptRow, Student } from "../lib/grades";
import type { Named } from "../lib/people";
import { gradeOf } from "../lib/scoring";
import { call, client, unwrap } from "./supabase";

export interface Group {
  id: string;
  teacher_id: string;
  school: string;
  class_name: string;
  join_code: string;
  join_open: boolean;
  archived: boolean;
}

export type GroupSummary = Omit<Group, "teacher_id"> & { students: number; attempts: number; last_attempt: string | null };

export interface Teacher extends Named {
  id: string;
  email: string | null;
  is_owner: boolean;
  blocked: boolean;
  created_at: string;
  groups: number;
  students: number;
  attempts: number;
  last_attempt: string | null;
}

const ATTEMPT = "id, student_id, group_id, test_id, topic, grade, points, score, duration_s, finished_at";
const STUDENT = "id, first_name, last_name, group_id";
const PAGE = 1000; // більше рядків за раз Supabase не віддає

interface Pageable<T> {
  range(from: number, to: number): PromiseLike<{ data: T[] | null; error: any }>;
}

/** Читає всі рядки частинами. Запит має бути впорядкований за унікальним полем. */
export async function readAll<T>(query: () => Pageable<T>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const page = (await unwrap(query().range(rows.length, rows.length + PAGE - 1))) ?? [];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

/** Повна адреса сторінки сайту, щоб надіслати її іншим */
export const siteLink = (href: string) => new URL(href, window.location.origin + window.location.pathname).href;

export const joinLink = (code: string) => siteLink(`#/join/${code}`);

export const listGroups = (teacherId: string) => call<GroupSummary[]>("group_list", { p_teacher: teacherId });

export const createGroup = (group: Pick<Group, "school" | "class_name">) =>
  unwrap(client().from("groups").insert(group));

export const updateGroup = (id: string, change: Partial<Pick<Group, "school" | "class_name" | "join_open" | "archived">>) =>
  unwrap(client().from("groups").update(change).eq("id", id));

export interface GroupData {
  group: Group;
  /** Учні групи й ті, хто здавав у ній тести, але вже перейшов або вилучений */
  students: Student[];
  /** Від найновіших */
  attempts: AttemptRow[];
}

/** База зберігає суму балів, а кабінет показує 12-бальну оцінку: у тесті НМТ вони різні. */
const graded = (attempts: AttemptRow[]) => attempts.map((a) => ({ ...a, score: gradeOf(a.points) }));

const newestFirst = (a: AttemptRow, b: AttemptRow) => b.finished_at.localeCompare(a.finished_at);

export async function loadGroup(id: string): Promise<GroupData | null> {
  const db = client();
  const group = (await unwrap(db.from("groups").select("*").eq("id", id).maybeSingle())) as Group | null;
  if (!group) return null;
  const [members, attempts] = await Promise.all([
    readAll<Student>(() => db.from("profiles").select(STUDENT).eq("group_id", id).order("id")),
    readAll<AttemptRow>(() => db.from("attempts").select(ATTEMPT).eq("group_id", id).order("id")),
  ]);
  const known = new Set(members.map((s) => s.id));
  const former = [...new Set(attempts.map((a) => a.student_id))].filter((s) => !known.has(s));
  const chunks = Array.from({ length: Math.ceil(former.length / 100) }, (_, i) => former.slice(i * 100, i * 100 + 100));
  const others = await Promise.all(
    chunks.map((ids) => readAll<Student>(() => db.from("profiles").select(STUDENT).in("id", ids).order("id"))),
  );
  return { group, students: [...members, ...others.flat()], attempts: graded(attempts).sort(newestFirst) };
}

export const myAttempts = async (userId: string) =>
  graded(await readAll<AttemptRow>(() => client().from("attempts").select(ATTEMPT).eq("student_id", userId).order("id")))
    .sort(newestFirst);

export const listTeachers = () => call<Teacher[]>("owner_teachers");

/** Усі дані сайту для резервної копії. Власникові RLS віддає все. */
export async function loadEverything() {
  const db = client();
  const [teachers, groups, students, attempts] = await Promise.all([
    listTeachers(),
    readAll<Group>(() => db.from("groups").select("*").order("id")),
    readAll<Student>(() => db.from("profiles").select(STUDENT).eq("role", "student").order("id")),
    readAll<AttemptRow>(() => db.from("attempts").select(ATTEMPT).order("id")),
  ]);
  return { teachers, groups, students, attempts: attempts.sort(newestFirst) };
}
