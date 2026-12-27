import { createClient, type PostgrestError, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;

/** null, поки в app/.env не вказано проєкт: каталог і тренажери працюють і без нього. */
export const supabase: SupabaseClient | null =
  // pkce: код повертається в ?code=, а не в #, де живуть адреси сторінок сайту.
  url && key ? createClient(url, key, { auth: { flowType: "pkce" } }) : null;

const MESSAGES: Record<string, string> = {
  not_signed_in: "Увійди ще раз.",
  bad_code: "Посилання або код не діє. Попроси у вчителя нове.",
  is_teacher: "Ти зареєстрований як вчитель, тому не можеш приєднатися до групи.",
  is_student: "Ти вже зареєстрований як учень.",
  other_group: "Ти вже в іншій групі.",
  has_groups: "Щоб видалити акаунт вчителя з групами, звернися до власника сайту.",
  forbidden: "Немає доступу до цієї дії.",
};

export class ApiError extends Error {
  constructor(readonly code: string) {
    super(MESSAGES[code] ?? "Не вдалося зв’язатися із сервером. Перевір інтернет і спробуй ще раз.");
  }
}

export const errorText = (error: unknown) => (error instanceof ApiError ? error : new ApiError("")).message;

interface Response<T> {
  data: T;
  error: PostgrestError | null;
}

export async function unwrap<T>(request: PromiseLike<Response<T>>): Promise<T> {
  const { data, error } = await request;
  if (error) throw new ApiError(error.message);
  return data;
}

export function client(): SupabaseClient {
  if (!supabase) throw new ApiError("");
  return supabase;
}

/** Викликає функцію бази з supabase/migrations. */
export async function call<T = void>(name: string, args?: Record<string, unknown>): Promise<T> {
  return (await unwrap(client().rpc(name, args))) as T;
}
