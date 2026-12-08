/* Supabase data layer (Weeks 2-4) — implements the promise in lib/store.ts.
   When NEXT_PUBLIC_SUPABASE_URL (and NEXT_PUBLIC_SUPABASE_ANON_KEY) are set,
   this module takes over: sign-in goes through Supabase Auth and projects
   read/write through the Supabase REST API (PostgREST) with row-level
   security, so a user only ever sees their own projects. When unset, the
   demo localStorage mode in lib/store.ts keeps working untouched.

   No @supabase/supabase-js dependency: plain fetch against the Auth and
   REST endpoints, so nothing new is installed. This path cannot be
   live-tested until the Supabase project exists (docs/SUPABASE-SETUP.md)
   — it is code-complete and type-checked, not yet proven against a live DB.
   (QA #14 also applies: library rows with NULL project_id have no RLS path
   yet, so libraries stay client-side constants — see lib/libraries.ts.)
*/
"use client";

import type { ProjectSummary } from "./seed";

const SESSION_KEY = "s2s.supabase-session.v1";

export function supabaseUrl(): string {
  return (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
}

export function supabaseAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
}

export function isSupabaseConfigured(): boolean {
  return supabaseUrl() !== "" && supabaseAnonKey() !== "";
}

export function backendMode(): "supabase" | "demo" {
  return isSupabaseConfigured() ? "supabase" : "demo";
}

export interface SupabaseSession {
  access_token: string;
  refresh_token?: string;
  user: { id: string; email?: string };
}

export function getSupabaseSession(): SupabaseSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SupabaseSession) : null;
  } catch {
    return null;
  }
}

function saveSession(session: SupabaseSession): void {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSupabaseSession(): void {
  window.localStorage.removeItem(SESSION_KEY);
}

async function authRequest(path: string, body: Record<string, unknown>): Promise<SupabaseSession> {
  const res = await fetch(`${supabaseUrl()}/auth/v1${path}`, {
    method: "POST",
    headers: {
      apikey: supabaseAnonKey(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(
      (detail as { msg?: string }).msg ||
        (res.status === 400
          ? "That email or password did not work. Check them and try again."
          : "Sign-in is not available right now. Check your connection and try again."),
    );
  }
  const session = (await res.json()) as SupabaseSession;
  if (!session.access_token) {
    // Email confirmation is on: the account exists but there is no
    // session until the email is confirmed. Say so plainly.
    throw new Error("Account created — check your email to confirm it, then sign in.");
  }
  saveSession(session);
  return session;
}

export async function signInWithPassword(email: string, password: string): Promise<SupabaseSession> {
  return authRequest("/token?grant_type=password", { email, password });
}

export async function signUpWithPassword(email: string, password: string): Promise<SupabaseSession> {
  return authRequest("/signup", { email, password });
}

async function rest(
  table: string,
  opts: { method?: string; body?: unknown; token: string; query?: string },
): Promise<unknown> {
  const res = await fetch(`${supabaseUrl()}/rest/v1/${table}${opts.query ?? ""}`, {
    method: opts.method ?? "GET",
    headers: {
      apikey: supabaseAnonKey(),
      Authorization: `Bearer ${opts.token}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    throw new Error("The Studio could not reach its database. Check your connection and try again.");
  }
  return res.json();
}

interface ProjectRow {
  id: string;
  owner: string;
  title: string;
  mode: "A" | "B";
  genre: string | null;
  tone: string | null;
  runtime_target_s: number | null;
  audience: string | null;
  status: ProjectSummary["status"];
  tier: string | null;
  created_at: string;
}

function rowToSummary(row: ProjectRow): ProjectSummary {
  return {
    id: row.id,
    title: row.title,
    mode: row.mode,
    genre: row.genre ?? "",
    tone: row.tone ?? "",
    runtime_target_s: row.runtime_target_s ?? 300,
    audience: row.audience ?? "",
    status: row.status,
    tier: row.tier ?? "free",
    scene_count: 0,
    shot_count: 0,
    created_at: row.created_at,
  };
}

export async function listProjectsRemote(session: SupabaseSession): Promise<ProjectSummary[]> {
  const rows = (await rest("projects", {
    token: session.access_token,
    query: "?select=*&order=created_at.desc",
  })) as ProjectRow[];
  return rows.map(rowToSummary);
}

export async function createProjectRemote(
  session: SupabaseSession,
  data: { title: string; mode: "A" | "B"; genre: string; tone: string; runtime_target_s: number; audience: string },
): Promise<ProjectSummary> {
  const rows = (await rest("projects", {
    method: "POST",
    token: session.access_token,
    body: { ...data, owner: session.user.id, status: "drafting", tier: "free", cost_cap_usd: 0 },
  })) as ProjectRow[];
  if (!rows[0]) throw new Error("The movie could not be created. Try again.");
  return rowToSummary(rows[0]);
}
