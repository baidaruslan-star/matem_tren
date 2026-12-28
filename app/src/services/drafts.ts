import type { Draft } from "../lib/draft";
import { readJson, removeKey, writeJson } from "./storage";

// Окремо для кожного учня: у комп'ютерному класі за одним браузером працюють різні діти.
const key = (userId: string, testId: string) => `draft:${userId}:${testId}`;

export const readDraft = (userId: string, testId: string): unknown => readJson(key(userId, testId));
export const saveDraft = (userId: string, testId: string, draft: Draft) => writeJson(key(userId, testId), draft);
const takenKey = (userId: string, testId: string) => `taken:${userId}:${testId}`;

/** Скільки разів тест здано в цьому браузері. */
export function readTaken(userId: string, testId: string): number {
  const count = readJson(takenKey(userId, testId));
  return Number.isSafeInteger(count) && (count as number) > 0 ? (count as number) : 0;
}
export const saveTaken = (userId: string, testId: string, count: number) => writeJson(takenKey(userId, testId), count);

export const removeDraft = (userId: string, testId: string) => removeKey(key(userId, testId));
