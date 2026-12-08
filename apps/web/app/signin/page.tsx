"use client";

/* P2 login pattern (TEMPLATES.md): logo, two fields, one heavy CTA, nothing
   else competing. Demo sign-in for Weeks 1-2 — Supabase Auth connects once
   the project is created (see docs/SUPABASE-SETUP.md). */
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signInDemo } from "@/lib/store";

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function submit(e: React.FormEvent) {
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
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <p style={{ textAlign: "center", margin: "12px 0 0" }}>
          <a href="/signin">Forgot password?</a>
        </p>
      </form>

      <div className="notice">
        <b>Demo sign-in (Weeks 1–2).</b>
        Any email works — your session stays on this device only. Real sign-in
        arrives with Supabase Auth once the project is created; nothing you type
        here leaves this device.
      </div>
      <p style={{ textAlign: "center" }}>
        New here? <a href="/signin">Create an account</a> — same demo sign-in, no email sent.
      </p>
    </main>
  );
}
