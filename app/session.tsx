import { useEffect, useState, type ReactNode } from "react";
import { api, loadData, message, SignedOut, type LiveData } from "./api";

type Mode = "Sign in" | "Create account" | "Forgot password" | "Reset password";

function resetToken(value: string) {
  try {
    return new URL(value).searchParams.get("token") || "";
  } catch {
    return value.trim();
  }
}

function SignIn({
  token,
  demo,
  signedIn,
}: {
  token: string;
  demo: () => void;
  signedIn: () => void;
}) {
  const [mode, setMode] = useState<Mode>(token ? "Reset password" : "Sign in");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const signup = mode === "Create account";
  const reset = mode === "Reset password";
  const forgot = mode === "Forgot password";
  function show(next: Mode, info = "") {
    setMode(next);
    setError("");
    setNotice(info);
  }
  async function submit(data: FormData) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    try {
      if (forgot) {
        const result = await api<{ message: string }>("auth/forgot-password", {
          email,
        });
        show("Reset password", result.message);
      } else if (reset) {
        const code = resetToken(String(data.get("token")));
        if (!code) throw new Error("Enter the reset link from your email.");
        await api("auth/reset-password", {
          token: code,
          new_password: password,
        });
        show("Sign in", "Password updated. Sign in with your new password.");
      } else {
        if (signup) {
          await api("auth/signup", {
            name: String(data.get("name")).trim() || null,
            email,
            password,
          });
          show("Sign in", "Account created. Sign in to continue.");
        } else {
          await api("auth/login", { email, password });
          signedIn();
        }
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="workspace system auth">
      <section className="panel">
        <div className="brand">
          <span />
          ExpenseFlow
        </div>
        <h1>{mode}</h1>
        {notice && <p role="status">{notice}</p>}
        <form
          key={mode}
          onSubmit={(event) => {
            event.preventDefault();
            void submit(new FormData(event.currentTarget));
          }}
        >
          {signup && (
            <label>
              Name (optional)
              <input name="name" autoComplete="name" maxLength={100} />
            </label>
          )}
          {reset ? (
            <label>
              Reset link or token
              <input
                name="token"
                type="password"
                autoComplete="off"
                defaultValue={token}
                required
              />
            </label>
          ) : (
            <label>
              Email
              <input
                name="email"
                type="email"
                maxLength={255}
                autoComplete="email"
                required
              />
            </label>
          )}
          {!forgot && (
            <label>
              {reset ? "New password" : "Password"}
              <input
                name="password"
                type="password"
                minLength={signup || reset ? 8 : 1}
                maxLength={128}
                autoComplete={
                  signup || reset ? "new-password" : "current-password"
                }
                placeholder={
                  signup || reset ? "At least 8 characters" : undefined
                }
                required
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Please wait…" : forgot ? "Send reset link" : mode}
          </button>
        </form>
        <div className="authLinks">
          {mode === "Sign in" ? (
            <>
              <button disabled={busy} onClick={() => show("Create account")}>
                Create account
              </button>
              <button disabled={busy} onClick={() => show("Forgot password")}>
                Forgot password?
              </button>
            </>
          ) : (
            <button disabled={busy} onClick={() => show("Sign in")}>
              Back to sign in
            </button>
          )}
          {forgot && (
            <button disabled={busy} onClick={() => show("Reset password")}>
              I have a reset link
            </button>
          )}
        </div>
        {mode === "Sign in" && (
          <button className="demoLink" disabled={busy} onClick={demo}>
            Explore local demo
          </button>
        )}
      </section>
    </div>
  );
}

export function Session({
  children,
}: {
  children: (
    data: LiveData | null,
    exit: () => void,
    reload: () => void,
  ) => ReactNode;
}) {
  const [token, setToken] = useState(
    () => new URLSearchParams(location.search).get("token") || "",
  );
  const [state, setState] = useState<"loading" | "login" | "demo" | LiveData>(
    token ? "login" : "loading",
  );
  const [error, setError] = useState("");
  function exit() {
    setToken("");
    setError("");
    setState("login");
  }
  useEffect(() => {
    if (token) history.replaceState(null, "", "/");
    window.addEventListener("expenseflow-expired", exit);
    return () => window.removeEventListener("expenseflow-expired", exit);
  }, [token]);
  useEffect(() => {
    if (state !== "loading") return;
    let active = true;
    loadData()
      .then((data) => {
        if (active) setState(data);
      })
      .catch((err) => {
        if (!active || err instanceof SignedOut) return;
        setError(message(err));
      });
    return () => {
      active = false;
    };
  }, [state]);
  if (state === "loading")
    return error ? (
      <div className="workspace system auth">
        <section className="panel">
          <p role="alert">{error}</p>
          <button className="primary" onClick={() => location.reload()}>
            Retry
          </button>
          <button onClick={exit}>Back to sign in</button>
        </section>
      </div>
    ) : (
      <div role="status" aria-label="Loading ExpenseFlow" className="loading" />
    );
  if (state === "login")
    return (
      <SignIn
        token={token}
        demo={() => setState("demo")}
        signedIn={() => setState("loading")}
      />
    );
  return children(state === "demo" ? null : state, exit, () =>
    setState("loading"),
  );
}
