"use client";

/* P2 login pattern (TEMPLATES.md): logo, two fields, one heavy CTA, nothing
   else competing. Demo sign-in by default; when NEXT_PUBLIC_SUPABASE_URL is
   set, lib/supabase.ts takes over (Supabase Auth) — see docs/SUPABASE-SETUP.md. */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signInDemo } from "@/lib/store";
import { isSupabaseConfigured, signInWithPassword, signUpWithPassword } from "@/lib/supabase";

const SUPABASE_MODE = isSupabaseConfigured();

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Supabase mode only: the form can also create an account. Demo mode
  // has no accounts at all, so there is nothing to create.
  const [signingUp, setSigningUp] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password needs at least 6 characters.");
      return;
    }
    setBusy(true);
    if (SUPABASE_MODE) {
      // Real sign-in (or sign-up): Supabase Auth. The session is stored
      // on this device.
      try {
        if (signingUp) {
          await signUpWithPassword(email.trim(), password);
        } else {
          await signInWithPassword(email.trim(), password);
        }
        router.push("/movies");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Sign-in did not work. Try again.");
        setBusy(false);
      }
      return;
    }
    signInDemo(email.trim());
    router.push("/movies");
  }

  return (
    <main className="page" style={{ maxWidth: 480 }}>
      <div style={{ textAlign: "center", padding: "32px 0 8px" }}>
        <img src="/icon.svg" alt="Story-to-Screen Studio" width={64} height={64} style={{ margin: "0 auto 12px" }} />
        <h1 style={{ margin: "0 0 4px", fontSize: 24 }}>Story-to-Screen Studio</h1>
        <p style={{ color: "var(--muted)", margin: 0 }}>Sign in to make your movie.</p>
      </div>

      <form onSubmit={submit} className="card" style={{ marginTop: 24 }}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error ? <p className="error" role="alert">{error}</p> : null}
        </div>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? "Signing in…" : signingUp ? "Create account" : "Sign in"}
        </button>
      </form>

      {SUPABASE_MODE ? (
        <p style={{ textAlign: "center" }}>
          {signingUp ? (
            <>
              Already have an account?{" "}
              <button className="linkbtn" type="button" onClick={() => { setSigningUp(false); setError(""); }}>
                Sign in
              </button>
            </>
          ) : (
            <>
              New here?{" "}
              <button className="linkbtn" type="button" onClick={() => { setSigningUp(true); setError(""); }}>
                Create an account
              </button>
            </>
          )}
        </p>
      ) : null}

      <div className="notice">
        {SUPABASE_MODE ? (
          <>
            <b>Studio sign-in.</b>
            Your account is checked against the Studio's database.
            {signingUp ? " Creating an account signs you straight in — unless email confirmation is on, in which case check your email first." : ""}
          </>
        ) : (
          <>
            <b>Demo sign-in (Weeks 1–2).</b>
            Any email works — your session stays on this device only. Real sign-in
            arrives with Supabase Auth once the project is created; nothing you type
            here leaves this device. There is no password to reset and no account
            to create yet — just sign in above with any email.
          </>
        )}
      </div>
      {!SUPABASE_MODE ? (
        <p style={{ textAlign: "center" }}>
          New here? No account needed — demo sign-in works with any email.
        </p>
      ) : null}
    </main>
  );
}
