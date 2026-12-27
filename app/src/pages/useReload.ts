import { useCallback, useEffect, useRef, useState } from "react";

/** Як useLoaded, але дані можна перечитати: до відповіді на екрані лишаються попередні. */
export function useReload<T>(load: () => Promise<T | null>) {
  const [state, setState] = useState<T | "loading" | "missing" | "failed">("loading");
  const [start] = useState(() => load);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    const next = await start().then((loaded) => loaded ?? ("missing" as const), () => "failed" as const);
    if (request === latest.current) setState(next);
  }, [start]);

  useEffect(() => {
    void reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  return [state, reload] as const;
}
