/* Demo-mode data layer (Weeks 1-2, extended Weeks 2-4).
   In local dev (no env vars set) the web app runs on local data:
   - sign-in is a local demo session (localStorage)
   - projects live in localStorage, seeded with the demo project on first run
   - the demo screenplay/stills/audio come from /demo/*.json + /demo/stills|audio
   - per-project writing/gates data lives in lib/writing.ts (same key family)
   When NEXT_PUBLIC_SUPABASE_URL is set, lib/supabase.ts takes over
   (Supabase Auth + REST); when unset, this demo mode keeps working untouched.
   (A Supabase project now exists — ref vsagjeusteqjjdovhlji, migration
   applied, seed pending — but local dev has no env vars, so it stays demo.)
   Nothing here is presented as a live backend. */
"use client";

import type { ProjectSummary, SeedScreenplay } from "./seed";
import { clearSupabaseSession, getSupabaseSession, isSupabaseConfigured } from "./supabase";

const SESSION_KEY = "s2s.session.v1";
const PROJECTS_KEY = "s2s.projects.v1";
const DEMO_ID = "demo-four-gitas";

export interface Session {
  email: string;
  name: string;
}

export function getSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
  // Supabase mode: the Supabase Auth session counts as a session, so pages
  // that check getSession() keep working after a real sign-in.
  if (isSupabaseConfigured()) {
    const supa = getSupabaseSession();
    if (supa) {
      const email = supa.user.email ?? "creator";
      return { email, name: email.split("@")[0] || "Creator" };
    }
  }
  return null;
}

export function signInDemo(email: string): Session {
  const session: Session = { email, name: email.split("@")[0] || "Creator" };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function signOut(): void {
  window.localStorage.removeItem(SESSION_KEY);
  clearSupabaseSession();
}

async function loadDemoScreenplay(): Promise<SeedScreenplay> {
  const res = await fetch("/demo/screenplay.json");
  if (!res.ok) throw new Error("Demo screenplay could not be loaded.");
  return (await res.json()) as SeedScreenplay;
}

export async function ensureSeeded(): Promise<ProjectSummary[]> {
  const existing = readProjects();
  if (existing.length > 0) return existing;
  const sp = await loadDemoScreenplay();
  const demo: ProjectSummary = {
    id: DEMO_ID,
    title: sp.title,
    mode: sp.mode,
    genre: sp.genre,
    tone: sp.tone,
    runtime_target_s: sp.runtime_target_s,
    audience: sp.audience,
    status: "drafting",
    tier: "free",
    scene_count: sp.scenes.length,
    shot_count: sp.shots.length,
    word_count: sp.screenplay_word_count,
    created_at: new Date().toISOString(),
  };
  writeProjects([demo]);
  return [demo];
}

export function readProjects(): ProjectSummary[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    return raw ? (JSON.parse(raw) as ProjectSummary[]) : [];
  } catch {
    return [];
  }
}

export function writeProjects(projects: ProjectSummary[]): void {
  window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
}

export function addProject(p: ProjectSummary): ProjectSummary[] {
  const all = [p, ...readProjects()];
  writeProjects(all);
  return all;
}

export async function loadDemoDetail(): Promise<SeedScreenplay> {
  return loadDemoScreenplay();
}

export async function loadJson<T>(name: string): Promise<T> {
  const res = await fetch(`/demo/${name}`);
  if (!res.ok) throw new Error(`Could not load ${name}.`);
  return (await res.json()) as T;
}
