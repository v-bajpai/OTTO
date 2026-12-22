import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { OttoLogo } from "../components/OttoLogo";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import { useAuth } from "../helpers/AuthProvider";
import { nextPage } from "../helpers/nextPage";
import s from "./intro.module.css";

export default function Login({ mode }: { mode: "login" | "signup" }) {
  const { user, login, signup, exploreAsGuest } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = nextPage(params.get("next"));
  const query = params.get("next") ? `?next=${next}` : "";
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const joining = mode === "signup";
  useEffect(() => {
    document.title = (joining ? "Sign up" : "Log in") + " · OTTO";
    setError("");
  }, [joining]);
  if (user) return <Navigate to={next} replace />;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email")),
      password = String(form.get("password"));
    setBusy(true);
    setError("");
    try {
      if (joining)
        await signup({ name: String(form.get("name")), email, password }, next);
      else await login({ email, password }, next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not log in.");
      setBusy(false);
    }
  }
  return (
    <div className={s.frame}>
      <div className={s.door}>
        <aside>
          <Link to="/">
            <OttoLogo inverse />
          </Link>
          <p>Catch the overdraft before it happens.</p>
        </aside>
        <main>
          <h1>{joining ? "Create your account" : "Welcome back"}</h1>
          <form onSubmit={submit}>
            {joining && (
              <label>
                Name
                <Input
                  name="name"
                  autoComplete="given-name"
                  maxLength={60}
                  required
                />
              </label>
            )}
            <label>
              Email
              <Input
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <label>
              Password
              <Input
                name="password"
                type="password"
                autoComplete={joining ? "new-password" : "current-password"}
                minLength={joining ? 8 : undefined}
                maxLength={128}
                aria-describedby={joining ? "password-help" : undefined}
                required
              />
            </label>
            {joining && (
              <p id="password-help">
                At least 8 characters. Pick one you don’t use anywhere else, and
                never your bank password. There’s no password reset yet.
              </p>
            )}
            {error && (
              <p className={s.error} role="alert">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy ? "One moment…" : joining ? "Create account" : "Log in"}
            </Button>
          </form>
          <p>
            {joining ? "Already have an account?" : "New to OTTO?"}{" "}
            <Link to={(joining ? "/login" : "/signup") + query}>
              {joining ? "Log in" : "Create an account"}
            </Link>
          </p>
          <p>
            Just looking?{" "}
            <button
              className={s.textButton}
              onClick={() => {
                exploreAsGuest();
                navigate(next);
              }}
            >
              Explore the demo
            </button>
          </p>
        </main>
      </div>
    </div>
  );
}
