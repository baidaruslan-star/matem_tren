export type Route =
  | { page: "home" }
  | { page: "test" | "trainer" | "join" | "group" | "owner-teacher"; id: string }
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
  for (const [pattern, page] of WITH_ID) {
    const id = pattern.exec(path)?.[1];
    if (id) return { page, id };
  }
  return { page: "home" };
}
