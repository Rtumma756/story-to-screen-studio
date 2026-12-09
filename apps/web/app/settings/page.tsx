"use client";

/* P9 settings pattern (TEMPLATES.md): grouped sections, provider list with
   plain-words status. No keys are stored in Weeks 1-2 — mock providers only.
   BUG-1 fix (Phase 2 QA): this page had no session redirect, so signed-out
   it rendered a blank AppShell (the Phase 2 sliver fix renders a blank
   shell when signed out, assuming the page redirects — which was false
   here). It now redirects to /signin like every other AppShell page. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { getSession } from "@/lib/store";
import { isSupabaseConfigured } from "@/lib/supabase";

const PROVIDERS = [
  { kind: "Image", name: "mock-image", note: "Mock stills — a real image provider is wired in Weeks 8–10 (free tier, mock fallback)." },
  { kind: "Video", name: "mock-video", note: "Mock clips — premium video models are a post-MVP decision with their own approval." },
  { kind: "Voice", name: "mock-voice", note: "Mock narration — Kokoro local TTS ($0) is wired as the first real provider in Weeks 4–6." },
  { kind: "Music", name: "mock-music", note: "Licensed library first — generative music is post-MVP." },
  { kind: "Writing (LLM)", name: "mock-llm", note: "Mock screenplay writing is live (Weeks 2–4): canned content, $0, no real AI yet. A real LLM is wired later (free tier, mock fallback)." },
];

export default function SettingsPage() {
  const router = useRouter();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!getSession()) router.replace("/signin");
  }, [router]);

  return (
    <AppShell>
      <h1 style={{ marginBottom: 4 }}>Settings</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>Providers, account, and the demo.</p>

      <h2>Model providers</h2>
      {PROVIDERS.map((p) => (
        <div className="card" key={p.kind}>
          <div className="row between">
            <h3 style={{ margin: 0 }}>{p.kind}</h3>
            <span className="pill">Mock — $0</span>
          </div>
          <p style={{ margin: "8px 0 0" }}>{p.name}</p>
          <p>{p.note}</p>
        </div>
      ))}

      <h2>Account</h2>
      <div className="card">
        {isSupabaseConfigured() ? (
          <>
            <p>Supabase is connected — sign-in runs through Supabase Auth.</p>
            <p>Projects list from the database; writing and gates data still lives on this device in this phase (full remote persistence needs the API live).</p>
          </>
        ) : (
          <>
            <p>Demo sign-in — your session stays on this device only.</p>
            <p>Real sign-in (Supabase Auth) arrives once the Supabase project is connected — set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.</p>
          </>
        )}
        <button className="btn secondary" onClick={() => setSaved(true)}>
          {saved ? "Nothing to save yet — demo mode" : "Save settings"}
        </button>
      </div>

      <div className="notice">
        <b>Always free.</b>
        No provider keys are stored in Weeks 1–2, and no paid service is wired.
        Keys land in Settings only when a free-tier provider is connected.
      </div>
    </AppShell>
  );
}
