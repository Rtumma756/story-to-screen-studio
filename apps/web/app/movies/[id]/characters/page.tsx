/* Character Studio (Phase 3, directive §10, non-3D part) — the
   professional character creation and management workspace, built on
   the existing Character Bible (Gate 1) and its real flows: pick from
   the Bible, edit, add your own, lock a look. A locked look is the
   approved reference reused in every shot; editing one unlocks it
   until it is locked again. Scene appearances come from the
   screenplay's real dialogue lines. There are no 3D character models
   here — the interactive 3D character viewer is Phase 4 (built: Reel
   is viewable in real 3D; the Gita characters have no 3D models yet,
   so they stay honest 2D references) — and no animation references
   exist yet, so the page says so instead of inventing them. */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { InteractiveCharacterViewer, REEL_CHARACTER } from "@/app/components/viewer/InteractiveCharacterViewer";
import { getSession, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { CHARACTER_BIBLE } from "@/lib/libraries";
import {
  addBibleCharacter, addCharacter, characterAppearances, ensureDemoData,
  gateStatus, loadProjectData, lockCharacterLook, saveProjectData,
  updateCharacter, type ProjectCharacter, type ProjectData,
} from "@/lib/writing";

export default function CharactersPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [data, setData] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Partial<ProjectCharacter>>>({});
  const [newName, setNewName] = useState("");
  const [newLook, setNewLook] = useState("");
  const [bibleKey, setBibleKey] = useState("");

  useEffect(() => {
    if (!getSession()) {
      router.replace("/signin");
      return;
    }
    const found = readProjects().find((p) => p.id === id);
    if (!found) {
      router.replace("/movies");
      return;
    }
    setProject(found);
    if (id === "demo-four-gitas") {
      ensureDemoData()
        .then((d) => setData(d))
        .catch(() => setError("The demo movie could not be loaded. Check your connection and try again."))
        .finally(() => setLoading(false));
    } else {
      setData(loadProjectData(id));
      setLoading(false);
    }
  }, [id, router]);

  function persist(next: ProjectData) {
    saveProjectData(id, next);
    setData({ ...next });
  }
  function flash(msg: string) {
    setNotice(msg);
    setError("");
  }

  function saveCharacter(charKey: string) {
    if (!data) return;
    try {
      updateCharacter(data, charKey, drafts[charKey] ?? {});
      setDrafts((d) => {
        const next = { ...d };
        delete next[charKey];
        return next;
      });
      persist(data);
      flash("Saved. Editing a locked look unlocks it — lock it again when it looks right.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That character could not be saved.");
    }
  }

  function doLock(charKey: string) {
    if (!data) return;
    try {
      lockCharacterLook(data, charKey);
      persist(data);
      flash("Look locked — this is the reference used in every shot.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That look could not be locked.");
    }
  }

  function doAddCharacter() {
    if (!data) return;
    try {
      addCharacter(data, newName, newLook);
      setNewName("");
      setNewLook("");
      persist(data);
      flash("Character added — give them a look, then lock it.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That character could not be added.");
    }
  }

  function doAddBible() {
    if (!data || !bibleKey) return;
    try {
      addBibleCharacter(data, bibleKey);
      setBibleKey("");
      persist(data);
      flash("Added from the Character Bible — lock the look when it is right.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That character could not be added.");
    }
  }

  if (loading) {
    return <AppShell projectId={id}><div className="card"><p>Opening the character studio…</p></div></AppShell>;
  }
  if (!project) return null;

  const sp = data?.screenplay ?? null;
  const appearances = characterAppearances(sp);
  const gates = data ? gateStatus(data) : null;
  const chars = data?.characters ?? [];
  const locked = chars.filter((c) => c.locked).length;
  const missingBible = CHARACTER_BIBLE.filter((b) => !chars.some((c) => c.key === b.key));

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Character Studio</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>

      {error ? <p className="error" role="alert">{error}</p> : null}
      {notice ? <div className="notice" role="status">{notice}</div> : null}

      {!sp ? (
        <div className="empty">
          <h2>No screenplay yet</h2>
          <p>Characters arrive with the screenplay&apos;s cast — write one first.</p>
          <Link className="btn" href={`/movies/${id}/write`}>Write the screenplay</Link>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="row between">
              <h2 style={{ margin: 0 }}>{chars.length} characters · {locked} locked</h2>
              <span className="pill">{gates?.gate1.approved ? "Gate 1 approved" : gates?.gate1.complete ? "Gate 1 ready to approve" : "Gate 1 waiting"}</span>
            </div>
            <p>
              A locked look is the approved reference for that character — it is reused in every shot
              they appear in. Editing a locked character unlocks the look until you lock it again.
              Approval itself happens at Gate 1.
            </p>
            <div className="btnrow">
              <Link className="btn secondary" href={`/movies/${id}/gates?step=1`}>Approve at Gate 1</Link>
              <Link className="btn" href={`/movies/${id}/storyboard`}>See them in the Storyboard</Link>
            </div>
          </div>

          {/* Phase 4 — the interactive character viewer, on the real
              3D asset. Reel is the demonstrable character (his GLB
              carries the three clips); the Gita characters have no 3D
              models, so each of them renders the honest 2D reference
              state below instead of a faked viewer. */}
          <InteractiveCharacterViewer character={REEL_CHARACTER} />

          {chars.map((c) => (
            <InteractiveCharacterViewer
              key={`ref-${c.key}`}
              character={{
                key: c.key,
                name: c.name,
                role: c.role || "No role set",
                glbUrl: null,
                poster: "",
                description: c.look || "No appearance description yet.",
              }}
            />
          ))}

          {chars.map((c) => {
            const draft = drafts[c.key] ?? {};
            const app = appearances[c.key] ?? { scenes: [], lines: 0 };
            // B-QA5-3: same guard as the gates page — Lock stays disabled
            // until the look is saved (lockCharacterLook reads saved data).
            const hasUnsavedLook = draft.look !== undefined && draft.look !== c.look;
            const val = (f: keyof ProjectCharacter) =>
              (draft[f] as string | undefined) ?? (c[f] as string);
            const set = (f: keyof ProjectCharacter) => (e: { target: { value: string } }) =>
              setDrafts((d) => ({ ...d, [c.key]: { ...(d[c.key] ?? {}), [f]: e.target.value } }));
            return (
              <div className="card" key={c.key}>
                <div className="row between">
                  <h2 style={{ margin: 0 }}>{c.name}</h2>
                  <span className="pill">{c.locked ? "Look locked" : "Not locked"}</span>
                </div>
                <p>{c.role || "No role set"}</p>
                <p style={{ fontSize: 14 }}>
                  {app.lines > 0
                    ? `Appears in scene${app.scenes.length === 1 ? "" : "s"} ${app.scenes.join(", ")} — ${app.lines} line${app.lines === 1 ? "" : "s"}`
                    : "No dialogue lines in the screenplay yet"}
                  {c.locked_reference ? ` · Reference: ${c.locked_reference}` : ""}
                  {c.source ? ` · From: ${c.source}` : ""}
                </p>
                <div className="field">
                  <label htmlFor={`look-${c.key}`}>Physical appearance</label>
                  <textarea id={`look-${c.key}`} rows={3} value={val("look")} onChange={set("look")} />
                </div>
                <div className="field">
                  <label htmlFor={`costume-${c.key}`}>Clothing &amp; accessories</label>
                  <textarea id={`costume-${c.key}`} rows={2} value={val("costume")} onChange={set("costume")} />
                </div>
                <div className="field">
                  <label htmlFor={`personality-${c.key}`}>Personality</label>
                  <textarea id={`personality-${c.key}`} rows={2} value={val("personality")} onChange={set("personality")} />
                </div>
                <div className="field">
                  <label htmlFor={`voice-${c.key}`}>Voice profile</label>
                  <textarea id={`voice-${c.key}`} rows={2} value={val("voice_style")} onChange={set("voice_style")} />
                  <p className="hint">Hear the cast in Voice &amp; Music — the Kokoro narration is real audio.</p>
                </div>
                <div className="btnrow">
                  <button className="btn secondary" type="button" onClick={() => saveCharacter(c.key)}>Save changes</button>
                  {c.locked ? null : (
                    <button className="btn" type="button" disabled={!c.look.trim() || hasUnsavedLook} title={hasUnsavedLook ? "Save the look first, then lock it." : undefined} onClick={() => doLock(c.key)}>Lock this look</button>
                  )}
                </div>
                {c.locked ? (
                  <p style={{ fontSize: 13, color: "var(--muted)" }}>
                    Locked — this reference is what every shot of {c.name} must match. Edit above to unlock it.
                  </p>
                ) : null}
              </div>
            );
          })}

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Add a character</h2>
            <div className="field">
              <label htmlFor="new-name">Name</label>
              <input id="new-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Sage Narada" />
            </div>
            <div className="field">
              <label htmlFor="new-look">Physical appearance</label>
              <textarea id="new-look" rows={2} value={newLook} onChange={(e) => setNewLook(e.target.value)} placeholder="How they look" />
            </div>
            <button className="btn secondary" type="button" onClick={doAddCharacter}>Add character</button>
            {missingBible.length > 0 ? (
              <>
                <h3 style={{ margin: "20px 0 4px" }}>Or add from the Character Bible</h3>
                <div className="field">
                  <label htmlFor="bible-pick">Character Bible</label>
                  <select id="bible-pick" value={bibleKey} onChange={(e) => setBibleKey(e.target.value)}>
                    <option value="">Choose a character…</option>
                    {missingBible.map((b) => (
                      <option key={b.key} value={b.key}>{b.name} — {b.role}</option>
                    ))}
                  </select>
                </div>
                <button className="btn secondary" type="button" onClick={doAddBible} disabled={!bibleKey}>Add from Bible</button>
              </>
            ) : (
              <p style={{ fontSize: 14, marginTop: 16 }}>Every Character Bible entry is already in this film.</p>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Expressions &amp; animation references</h2>
            <p>
              No expression sheets or animation references exist yet — characters are described in words
              here (appearance, costume, personality, voice). Reel&apos;s animation clips play in the
              interactive viewer above; expression previews are not available for him (his face is a
              camera lens with no facial rig), and the Gita characters have no 3D models yet, so their
              expressions live in their written look descriptions.
            </p>
            <h2 style={{ marginTop: 16 }}>Version history</h2>
            <p>
              No version snapshots are recorded for characters yet. Editing a character overwrites the
              current description (and unlocks a locked look). Earlier looks are not kept.
            </p>
          </div>

          <div className="btnrow">
            <Link className="btn secondary" href={`/movies/${id}`}>Back to movie</Link>
            <Link className="btn" href={`/movies/${id}/library`}>Scene Library →</Link>
          </div>
        </>
      )}
    </AppShell>
  );
}
