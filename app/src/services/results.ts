import { ApiError, call, supabase } from "./supabase";

export interface Attempt {
  /** Створює браузер, щоб повторне надсилання не записало спробу двічі */
  id: string;
  testId: string;
  topic: string;
  grade: number;
  points: number[];
  seconds: number;
  finishedAt: string;
}

export type SubmitStatus = "sent" | "failed" | "rejected";

// Ненадіслані спроби чекають у браузері окремо для кожного учня.
const pendingKey = (userId: string) => `pending-attempts:${userId}`;
const MAX_PENDING = 20;

export function readPending(userId: string): Attempt[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(pendingKey(userId)) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function writePending(userId: string, attempts: Attempt[]) {
  try {
    if (attempts.length) localStorage.setItem(pendingKey(userId), JSON.stringify(attempts.slice(-MAX_PENDING)));
    else localStorage.removeItem(pendingKey(userId));
  } catch {
    // сховище недоступне
  }
}

async function send(userId: string, attempt: Attempt): Promise<SubmitStatus> {
  try {
    // В іншій вкладці міг увійти хтось інший: чужу спробу під його ім'ям не надсилаємо.
    const session = await supabase?.auth.getSession();
    if (session?.data.session?.user.id !== userId) return "failed";
    await call("submit_attempt", {
      p_id: attempt.id, p_test_id: attempt.testId, p_topic: attempt.topic, p_grade: attempt.grade,
      p_points: attempt.points, p_duration_s: attempt.seconds, p_finished_at: attempt.finishedAt,
    });
    return "sent";
  } catch (error) {
    return error instanceof ApiError && ["bad_attempt", "no_group", "too_many"].includes(error.code) ? "rejected" : "failed";
  }
}

/** Спершу зберігає спробу в браузері: вона не зникне, навіть якщо закрити вкладку без інтернету. */
export async function submitResult(userId: string, attempt: Attempt): Promise<SubmitStatus> {
  writePending(userId, [...readPending(userId).filter((a) => a.id !== attempt.id), attempt]);
  const status = await send(userId, attempt);
  if (status !== "failed") writePending(userId, readPending(userId).filter((a) => a.id !== attempt.id));
  return status;
}

/** Донадсилає те, що не дійшло раніше. */
export async function flushPending(userId: string): Promise<void> {
  for (const attempt of readPending(userId)) {
    if ((await submitResult(userId, attempt)) === "failed") return;
  }
}
