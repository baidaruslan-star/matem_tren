import { useState, type FormEvent, type ReactNode } from "react";
import { isInAppBrowser, type Named } from "../lib/people";
import { useAuth, type Profile } from "../services/auth";
import { call, errorText } from "../services/supabase";

/** Виконує дію, блокує кнопку на цей час і показує помилку. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const LINK = "M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7";
const CHECK = "M5 12.5l4.5 4.5L19 7";

/** Без children — кнопка-значок; тоді label пояснює, що вона копіює */
export function CopyButton({ text, label, children }: { text: string; label?: string; children?: ReactNode }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      setTimeout(() => setState("idle"), 2000);
    } catch {
      setState("failed");
    }
  }
  return (
    <>
      <button
        className={children ? "btn ghost sm" : `copy-icon${state === "copied" ? " done" : ""}`}
        type="button"
        aria-label={state === "copied" ? "Скопійовано" : label}
        title={children ? undefined : "Скопіювати посилання"}
        onClick={() => void copy()}
      >
        {children ? (state === "copied" ? "Скопійовано" : children) : <Icon d={state === "copied" ? CHECK : LINK} />}
      </button>
      {state === "failed" && <span className="hint">Скопіюй сам: {text}</span>}
    </>
  );
}

export function SignIn({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const { busy, error, run } = useAction();
  if (auth.status === "off") return <p role="alert">Вхід ще не налаштовано.</p>;
  return (
    <div className="panel stack">
      {children}
      {isInAppBrowser(navigator.userAgent) && (
        <div className="warn">
          <p>Тут вхід через Google не спрацює. Відкрий цю сторінку в Chrome або Safari.</p>
          <CopyButton text={window.location.href}>Скопіювати адресу</CopyButton>
        </div>
      )}
      <div>
        <button className="btn" type="button" disabled={busy} onClick={() => void run(auth.signIn)}>Увійти через Google</button>
      </div>
      <p className="hint">Входячи, ти погоджуєшся з тим, <a href="#/privacy">які дані ми зберігаємо</a>.</p>
      <p className="err" role="alert">{error}</p>
    </div>
  );
}

interface NameFormProps {
  initial: Named;
  submit: string;
  onSubmit: (name: Named) => Promise<unknown>;
  children?: ReactNode;
}

export function NameForm({ initial, submit, onSubmit, children }: NameFormProps) {
  const [name, setName] = useState<Named>({ first_name: initial.first_name, last_name: initial.last_name });
  const { busy, error, run } = useAction();
  const incomplete = !name.first_name.trim() || !name.last_name.trim();
  const field = (key: keyof Named) => ({
    type: "text",
    maxLength: 60,
    required: true,
    value: name[key],
    onChange: (e: { target: { value: string } }) => setName({ ...name, [key]: e.target.value }),
  });
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void run(() => onSubmit(name));
      }}
    >
      {children}
      <div className="fields two">
        <label className="f">Прізвище<input {...field("last_name")} autoComplete="family-name" /></label>
        <label className="f">Ім’я<input {...field("first_name")} autoComplete="given-name" /></label>
      </div>
      <button className="btn" type="submit" disabled={busy || incomplete}>{submit}</button>
      <p className="err" role="alert">{error}</p>
    </form>
  );
}

/** Код або все посилання від вчителя → сторінка приєднання. */
export function JoinByCode() {
  const [value, setValue] = useState("");
  const code = value.trim().split("/").at(-1) ?? "";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (code) window.location.hash = `#/join/${encodeURIComponent(code)}`;
      }}
    >
      <p>Відкрий посилання, яке надіслав вчитель, або встав його чи код групи сюди.</p>
      <div className="inline">
        <input type="text" aria-label="Посилання або код групи" value={value} onChange={(e) => setValue(e.target.value)} />
        <button className="btn sm" type="submit" disabled={!code}>Далі</button>
      </div>
    </form>
  );
}

export function Welcome({ name }: { name: Named }) {
  const [role, setRole] = useState<"student" | "teacher" | null>(null);
  const { reload } = useAuth();
  return (
    <div className="panel stack">
      <h2 className="part">Хто ти?</h2>
      <div className="row">
        <button className="chip" type="button" aria-pressed={role === "student"} onClick={() => setRole("student")}>Я учень</button>
        <button className="chip" type="button" aria-pressed={role === "teacher"} onClick={() => setRole("teacher")}>Я вчитель</button>
      </div>
      {role === "student" && <JoinByCode />}
      {role === "teacher" && (
        <NameForm
          initial={name}
          submit="Створити кабінет вчителя"
          onSubmit={async ({ first_name, last_name }) => {
            await call("register_teacher", { p_first_name: first_name, p_last_name: last_name });
            await reload();
            window.location.hash = "#/teacher";
          }}
        >
          <p>Ці прізвище та ім’я побачать учні, коли приєднуватимуться до групи.</p>
        </NameForm>
      )}
    </div>
  );
}

interface GateProps {
  /** Навіщо входити: показуємо гостю */
  reason: string;
  children: (profile: Profile) => ReactNode;
}

/** Пропускає далі лише того, хто увійшов і завершив реєстрацію. */
export function Gate({ reason, children }: GateProps) {
  const auth = useAuth();
  const { busy, run } = useAction();
  switch (auth.status) {
    case "loading":
      return <p role="status">Завантажую акаунт…</p>;
    case "off":
    case "guest":
      return <SignIn><p>{reason}</p></SignIn>;
    case "failed":
      return (
        <div className="panel stack">
          <p role="alert">Не вдалося завантажити акаунт. Перевір інтернет.</p>
          <div><button className="btn" type="button" disabled={busy} onClick={() => void run(auth.reload)}>Спробувати ще раз</button></div>
        </div>
      );
    case "new":
      return <Welcome name={auth.name} />;
    case "ready":
      return children(auth.profile);
  }
}
