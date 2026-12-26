import { useEffect, useState } from "react";

/** Завантажує один раз: щоб перейти до іншого id, компонент створюють заново (key). */
export function useLoaded<T>(load: () => Promise<T | null>): T | "loading" | "missing" | "failed" {
  const [state, setState] = useState<T | "loading" | "missing" | "failed">("loading");
  const [start] = useState(() => load);
  useEffect(() => {
    let current = true;
    start().then(
      (loaded) => current && setState(loaded ?? "missing"),
      () => current && setState("failed"),
    );
    return () => {
      current = false;
    };
  }, [start]);
  return state;
}
