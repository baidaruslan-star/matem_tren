export type Route =
  | { page: "home" }
  | { page: "test" | "trainer" | "join" | "owner-teacher"; id: string }
  /** student — сторінка учня цієї групи */
  | { page: "group"; id: string; student?: string }
  | { page: "welcome" | "me" | "teacher" | "owner" | "privacy" };

const SIMPLE = ["welcome", "me", "teacher", "owner", "privacy"] as const;
const WITH_ID = [
  [/^test\/(.+)$/, "test"],
  [/^trainer\/(.+)$/, "trainer"],
  [/^join\/([^/]+)$/, "join"],
  [/^teacher\/group\/([^/]+)$/, "group"],
  [/^owner\/teacher\/([^/]+)$/, "owner-teacher"],
] as const;

/** "#/test/8/kvadratni-koreni" → сторінка. Невідома адреса веде на головну. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#\//, "");
  const simple = SIMPLE.find((page) => page === path);
  if (simple) return { page: simple };
  const student = /^teacher\/group\/([^/]+)\/student\/([^/]+)$/.exec(path);
  if (student) return { page: "group", id: student[1]!, student: student[2]! };
  for (const [pattern, page] of WITH_ID) {
    const id = pattern.exec(path)?.[1];
    if (id) return { page, id };
  }
  return { page: "home" };
}
