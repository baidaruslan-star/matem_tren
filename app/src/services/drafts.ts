import type { Draft } from "../lib/draft";
import { readJson, removeKey, writeJson } from "./storage";

// Окремо для кожного учня: у комп'ютерному класі за одним браузером працюють різні діти.
const key = (userId: string, testId: string) => `draft:${userId}:${testId}`;

export const readDraft = (userId: string, testId: string): unknown => readJson(key(userId, testId));
export const saveDraft = (userId: string, testId: string, draft: Draft) => writeJson(key(userId, testId), draft);
export const removeDraft = (userId: string, testId: string) => removeKey(key(userId, testId));
