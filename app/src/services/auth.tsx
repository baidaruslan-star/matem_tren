import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Named } from "../lib/people";
import { splitName } from "../lib/people";
import { flushPending } from "./results";
import { call, supabase } from "./supabase";

export interface Profile extends Named {
  id: string;
  role: "student" | "teacher";
  is_owner: boolean;
  blocked: boolean;
  group: { id: string; school: string; class_name: string; teacher: string } | null;
}

export type Auth =
  | { status: "off" | "loading" | "guest" | "failed" }
  /** Увійшов через Google, але ще не обрав, хто він */
  | { status: "new"; name: Named }
  | { status: "ready"; profile: Profile };

interface AuthActions {
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Перечитати профіль після його зміни */
  reload: () => Promise<void>;
}

const AuthContext = createContext<(Auth & AuthActions) | null>(null);

export function useAuth() {
  const auth = use(AuthContext);
  if (!auth) throw new Error("useAuth поза AuthProvider");
  return auth;
}

const RETURN_KEY = "after-login";

/** Після входу Google повертає на головну; ведемо туди, звідки людина пішла. */
function restorePage() {
  try {
    const hash = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    if (hash) window.location.hash = hash;
  } catch {
    // сховище недоступне
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<{ id: string; name: string } | null>(null);
  const [auth, setAuth] = useState<Auth>({ status: supabase ? "loading" : "off" });
  const userId = user?.id;
  const googleName = user?.name ?? "";

  useEffect(() => {
    if (!supabase) return;
    // Запити до бази тут робити не можна: вони чекали б на завершення цього обробника.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") restorePage();
      if (!session) {
        setUser(null);
        setAuth({ status: "guest" });
        return;
      }
      const name = String(session.user.user_metadata.full_name ?? session.user.user_metadata.name ?? "");
      // Оновлення токена не має перезавантажувати профіль посеред тесту.
      setUser((old) => (old?.id === session.user.id ? old : { id: session.user.id, name }));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const load = useCallback(async (): Promise<Auth> => {
    try {
      const profile = await call<Profile | null>("my_profile");
      if (profile?.group) void flushPending(profile.id);
      return profile ? { status: "ready", profile } : { status: "new", name: splitName(googleName) };
    } catch {
      return { status: "failed" };
    }
  }, [googleName]);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    setAuth({ status: "loading" });
    void load().then((next) => current && setAuth(next));
    return () => {
      current = false;
    };
  }, [userId, load]);

  const value = useMemo(
    () => ({
      ...auth,
      async signIn() {
        const { hash, origin, pathname } = window.location;
        try {
          sessionStorage.setItem(RETURN_KEY, /^#\/\w/.test(hash) ? hash : "#/welcome");
        } catch {
          // сховище недоступне: після входу відкриється головна
        }
        const result = await supabase?.auth.signInWithOAuth({
          provider: "google",
          // select_account: у комп'ютерному класі браузер пам'ятає акаунт попереднього учня.
          options: { redirectTo: origin + pathname, queryParams: { prompt: "select_account" } },
        });
        if (result?.error) throw result.error;
      },
      async signOut() {
        // local: вихід у класі не розлогінює учня вдома.
        await supabase?.auth.signOut({ scope: "local" });
        window.location.hash = "#/";
      },
      reload: async () => setAuth(await load()),
    }),
    [auth, load],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
