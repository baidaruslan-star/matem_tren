import { formatClock, formatDateTime } from "../lib/format";

// Скрипти Google Apps Script учителя, окремий для кожного класу.
const ENDPOINTS: Partial<Record<number, string>> = {
  5: "https://script.google.com/macros/s/AKfycbx6f4OeZGc1y8gxKh-NfdDc2hWHRelgrimVEFuEmGLk1owHLgwwyWiJGlo2mI8iWPVY/exec",
  6: "https://script.google.com/macros/s/AKfycbzgZwS0eVpRkhIxnx-aijAni8AkP98MB38CIQft51qPuerBWEnYtDRNxk7oRMf4nw-XdA/exec",
  7: "https://script.google.com/macros/s/AKfycbxvlV2OlgM3s1QaxF4MBqXIl025Z_uPBs4QUumT9KGFg92ES-yxnvY1oKLrAujy2ApLBg/exec",
  8: "https://script.google.com/macros/s/AKfycbxlvfjnjFAO1gKnCQvTUWg0TgUj56teMCl4Ow_i2H2DhjIKUFTy2a20t4mwvJAayFjf/exec",
  9: "https://script.google.com/macros/s/AKfycbxrkRGQrCYg4m6svSgLsaw-57mRgAv7IsaMj63u2ETmmqR4HUg3pcXhv2TNxgN-IJXf/exec",
  11: "https://script.google.com/macros/s/AKfycbyupg1yZKe_Nkiy4xy15LlQ9TqDQj3aiAwSXL40feoyxuIfvh-1tctbIFClcOPj0dU-/exec",
};

export interface Student {
  surname: string;
  name: string;
  cls: string;
}

export interface Attempt {
  student: Student;
  topic: string;
  attempt: number;
  start: Date;
  end: Date;
  maxSeconds: number;
  points: number[];
}

/** Формат, який очікує скрипт учителя. Не змінювати без зміни самого скрипта. */
export function buildPayload({ student, topic, attempt, start, end, maxSeconds, points }: Attempt) {
  const seconds = Math.min(maxSeconds, Math.round((end.getTime() - start.getTime()) / 1000));
  const score = points.reduce((a, b) => a + b, 0);
  return {
    start: formatDateTime(start),
    end: formatDateTime(end),
    duration: formatClock(seconds),
    surname: student.surname.trim(),
    name: student.name.trim(),
    cls: student.cls.trim(),
    topic,
    attempt,
    score,
    grade: score,
    tasks: points,
  };
}

export type SubmitStatus = "sent" | "failed" | "no-endpoint" | "dev";

export async function submitResult(grade: number, attempt: Attempt): Promise<SubmitStatus> {
  // Під час розробки не засмічуємо таблицю вчителя.
  if (import.meta.env.DEV) return "dev";
  const url = ENDPOINTS[grade];
  if (!url) return "no-endpoint";
  try {
    // no-cors: відповідь скрипта прочитати не можна, "sent" означає лише, що запит пішов.
    await fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(buildPayload(attempt)),
    });
    return "sent";
  } catch {
    return "failed";
  }
}
