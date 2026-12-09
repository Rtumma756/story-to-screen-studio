/* Approval gates — Gate 1 (character stills) and Gate 2 (scene stills).
   W4 3-step wizard: one gate per step, then a summary. Each gate's Approve
   button verifies completeness and names what is still missing; a shot with
   no linked still blocks Gate 2 and is named, never failed later. Rendering
   stays locked — Gate 3 arrives in Weeks 4-6. */
"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AppShell from "@/app/components/AppShell";
import { getSession, readProjects } from "@/lib/store";
import type { ProjectSummary } from "@/lib/seed";
import { mmss, stillUrl } from "@/lib/seed";
import { CHARACTER_BIBLE, LIBRARY_STILLS, LOCATIONS, stillById } from "@/lib/libraries";
import {
  addBibleCharacter, addCharacter, addUpload, approveGate, ensureDemoData,
  gateStatus, linkMatchingStills, linkShotStill, loadProjectData,
  lockCharacterLook, saveProjectData, updateCharacter,
  type ProjectCharacter, type ProjectData,
} from "@/lib/writing";

export default function GatesPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id);
  const [project, setProject] = useState<ProjectSummary | null>(null);
  const [data, setData] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [step, setStep] = useState(1);
  const [drafts, setDrafts] = useState<Record<string, Partial<ProjectCharacter>>>({});
  const [newName, setNewName] = useState("");
  const [newLook, setNewLook] = useState("");
  const [bibleKey, setBibleKey] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!getSession()) {
      router.replace("/signin");
      return;
    }
    // Deep link from the shell nav (?step=1 Characters, ?step=2 Scene
    // Library, ?step=3 Summary). The shell uses a plain <a> for these
    // links so this mount effect runs on every step change.
    try {
      const s = new URLSearchParams(window.location.search).get("step");
      if (s === "1" || s === "2" || s === "3") setStep(Number(s));
    } catch { /* malformed query — stay on step 1 */ }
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
      flash("Character added from the Character Bible.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That character could not be added.");
    }
  }

  function onStillUpload(file: File | undefined) {
    if (!data || !file) return;
    if (!file.type.startsWith("image/")) {
      setError("That is not an image — upload a still image (PNG or JPG).");
      return;
    }
    if (file.size > 2_000_000) {
      setError("That file is too large for a demo upload — keep it under 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        addUpload(data, file.name, "still", String(reader.result || ""));
        persist(data);
        flash(`Uploaded “${file.name}” — pick it from any shot's still list.`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "That still could not be uploaded.");
      }
    };
    reader.onerror = () => setError("That file could not be read. Try again.");
    reader.readAsDataURL(file);
  }

  function doLink(shotId: string, stillId: string) {
    if (!data || !stillId) return;
    try {
      linkShotStill(data, shotId, stillId);
      persist(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That shot could not be linked.");
    }
  }

  function doAutoLink() {
    if (!data) return;
    const n = linkMatchingStills(data);
    persist(data);
    flash(n > 0 ? `${n} shot(s) linked to matching stills.` : "Every shot that could be matched already has a still.");
  }

  function doApprove(gate: 1 | 2) {
    if (!data) return;
    try {
      approveGate(data, gate);
      persist(data);
      flash(`Gate ${gate} approved.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : `Gate ${gate} could not be approved.`);
    }
  }

  if (loading) {
    return <AppShell projectId={id}><div className="card"><p>Opening the gates…</p></div></AppShell>;
  }
  if (!project) return null;

  const sp = data?.screenplay ?? null;
  const status = data ? gateStatus(data) : null;
  const shots = sp?.shots ?? [];
  const shotsByScene = new Map<number, typeof shots>();
  shots.forEach((s) => {
    const list = shotsByScene.get(s.scene) ?? [];
    list.push(s);
    shotsByScene.set(s.scene, list);
  });
  const stillOptions = [
    ...LIBRARY_STILLS.map((s) => ({ id: s.id, label: `${s.caption} (Scene ${s.scene} — ${s.location})`, url: stillUrl(s.file) as string | null })),
    ...(data?.uploads ?? []).filter((u) => u.kind === "still").map((u) => ({ id: u.id, label: `${u.name} (your upload)`, url: u.data_url as string | null })),
  ];
  const stillUrlFor = (stillId: string | null | undefined): string | null => {
    if (!stillId) return null;
    const opt = stillOptions.find((o) => o.id === stillId);
    return opt?.url ?? null;
  };

  return (
    <AppShell projectId={id}>
      <h1 style={{ marginBottom: 4 }}>Approval gates</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>{project.title}</p>
      <div className="steps" aria-hidden="true">
        <div className={`step${step >= 1 ? " done" : ""}`} />
        <div className={`step${step >= 2 ? " done" : ""}`} />
        <div className={`step${step >= 3 ? " done" : ""}`} />
      </div>
      <p className="stepname">
        Step <b>{step} of 3</b> —{" "}
        {step === 1 ? "Gate 1 — Character stills" : step === 2 ? "Gate 2 — Scene stills" : "Summary — is it ready to render?"}
      </p>

      {!sp ? (
        <div className="empty">
          <h2>No screenplay yet</h2>
          <p>The gates need scenes and shots to check. Write the screenplay first.</p>
          <Link className="btn" href={`/movies/${id}/write`}>Write the screenplay</Link>
        </div>
      ) : status && !status.allScenesAccepted ? (
        <p className="notice">
          <b>Finish the scene review first.</b>
          Gates cannot be approved until every scene is accepted.{" "}
          <Link href={`/movies/${id}/review`}>Go to the review</Link>
        </p>
      ) : null}

      {notice ? <p className="notice" role="status"><b>Done.</b> {notice}</p> : null}
      {error ? <p className="error" role="alert">{error}</p> : null}

      {sp && step === 1 && status && (
        <>
          <div className="card">
            <div className="row between">
              <h2 style={{ margin: 0 }}>Gate 1 — Character stills</h2>
              <span className="pill">{status.gate1.approved ? "Approved" : status.gate1.complete ? "Ready to approve" : "Waiting"}</span>
            </div>
            <p>Each character gets one locked look — stored once, reused in every shot. Edit any field, then lock the look. Editing a locked character unlocks it again.</p>
            <p style={{ fontSize: 14 }}>{status.gate1.message}</p>
          </div>

          {data?.characters.map((char) => {
            const draft = drafts[char.key] ?? {};
            const look = draft.look ?? char.look;
            // B-QA5-3: Lock must stay disabled until the look is SAVED —
            // lockCharacterLook reads the saved look, so enabling on a
            // typed-but-unsaved draft promised an action it could not do.
            const hasUnsavedLook = draft.look !== undefined && draft.look !== char.look;
            const costume = draft.costume ?? char.costume;
            const personality = draft.personality ?? char.personality;
            const voiceStyle = draft.voice_style ?? char.voice_style;
            return (
              <div className="card" key={char.key}>
                <div className="row between">
                  <h3 style={{ margin: 0 }}>{char.name}</h3>
                  <span className="pill">{char.locked ? "Look locked" : "Not locked"}</span>
                </div>
                <p style={{ fontSize: 14 }}>{char.role}</p>
                <div className="field">
                  <label htmlFor={`look-${char.key}`}>Look</label>
                  <textarea id={`look-${char.key}`} rows={2} value={look} onChange={(e) => setDrafts((d) => ({ ...d, [char.key]: { ...d[char.key], look: e.target.value } }))} />
                </div>
                <div className="field">
                  <label htmlFor={`costume-${char.key}`}>Costume</label>
                  <input id={`costume-${char.key}`} value={costume} onChange={(e) => setDrafts((d) => ({ ...d, [char.key]: { ...d[char.key], costume: e.target.value } }))} />
                </div>
                <div className="field">
                  <label htmlFor={`pers-${char.key}`}>Personality</label>
                  <input id={`pers-${char.key}`} value={personality} onChange={(e) => setDrafts((d) => ({ ...d, [char.key]: { ...d[char.key], personality: e.target.value } }))} />
                </div>
                <div className="field">
                  <label htmlFor={`voice-${char.key}`}>Voice style</label>
                  <input id={`voice-${char.key}`} value={voiceStyle} onChange={(e) => setDrafts((d) => ({ ...d, [char.key]: { ...d[char.key], voice_style: e.target.value } }))} />
                </div>
                <div className="btnrow">
                  <button className="btn secondary" onClick={() => saveCharacter(char.key)}>Save</button>
                  <button className="btn" disabled={char.locked || !char.look.trim() || hasUnsavedLook} title={hasUnsavedLook ? "Save the look first, then lock it." : undefined} onClick={() => doLock(char.key)}>
                    {char.locked ? "Locked" : "Lock this look"}
                  </button>
                </div>
              </div>
            );
          })}

          <div className="card">
            <h3 style={{ margin: "0 0 8px" }}>Add a character</h3>
            <div className="field">
              <label htmlFor="new-name">Name</label>
              <input id="new-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. The Ferryman" />
            </div>
            <div className="field">
              <label htmlFor="new-look">Look</label>
              <input id="new-look" value={newLook} onChange={(e) => setNewLook(e.target.value)} placeholder="How do they look?" />
            </div>
            <button className="btn secondary" onClick={doAddCharacter}>Add character</button>
            <div className="field" style={{ marginTop: 16 }}>
              <label htmlFor="bible">Or pick from the Character Bible</label>
              <select id="bible" value={bibleKey} onChange={(e) => setBibleKey(e.target.value)}>
                <option value="">Choose a character…</option>
                {CHARACTER_BIBLE.filter((b) => !(data?.characters ?? []).some((c) => c.key === b.key)).map((b) => (
                  <option key={b.key} value={b.key}>{b.name} — {b.role}</option>
                ))}
              </select>
            </div>
            <button className="btn secondary" disabled={!bibleKey} onClick={doAddBible}>Add from the Bible</button>
          </div>

          <button className="btn" disabled={!status.gate1.complete} onClick={() => doApprove(1)}>
            {status.gate1.approved ? "Gate 1 approved" : "Approve Gate 1 — character stills"}
          </button>
          {!status.gate1.complete ? <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 14 }}>{status.gate1.message}</p> : null}
        </>
      )}

      {sp && step === 2 && status && (
        <>
          <div className="card">
            <div className="row between">
              <h2 style={{ margin: 0 }}>Gate 2 — Scene stills</h2>
              <span className="pill">{status.gate2.approved ? "Approved" : status.gate2.complete ? "Ready to approve" : "Waiting"}</span>
            </div>
            <p>Every storyboard shot links to a scene still. A shot with no linked still blocks the gate — the missing shots are named below, not found later at render time.</p>
            <p style={{ fontSize: 14 }}>{status.gate2.message}</p>
            <div className="btnrow">
              <button className="btn secondary" onClick={doAutoLink}>Link matching stills</button>
            </div>
            <p style={{ fontSize: 13, color: "var(--muted)" }}>Matches each shot to a still from its scene's location (battlefield, forest, palace, ashram, night sky). You can change any link after.</p>
          </div>

          <div className="card">
            <h3 style={{ margin: "0 0 8px" }}>Upload your own still</h3>
            <p style={{ fontSize: 14 }}>PNG or JPG, under 2 MB. It stays on this device in demo mode.</p>
            <input type="file" accept="image/png,image/jpeg" onChange={(e) => onStillUpload(e.target.files?.[0])} aria-label="Upload a scene still" />
          </div>

          {(sp.scenes ?? []).map((scene) => (
            <details className="scene" key={scene.order} open={scene.order === 1}>
              <summary>
                Scene {scene.order} — {scene.title} · {mmss(scene.duration_s)}
                <span className="pill" style={{ marginLeft: "auto" }}>
                  {(shotsByScene.get(scene.order) ?? []).filter((s) => s.scene_still_id).length} / {(shotsByScene.get(scene.order) ?? []).length} linked
                </span>
              </summary>
              <p style={{ color: "var(--muted)", fontSize: 14 }}>
                Location: {scene.location || "—"} · Library stills for this location:{" "}
                {LOCATIONS.find((l) => l.key === scene.location)?.name ?? "—"}
              </p>
              {(shotsByScene.get(scene.order) ?? []).map((shot) => {
                const url = stillUrlFor(shot.scene_still_id);
                const linked = stillById(shot.scene_still_id ?? "");
                return (
                  <div className="line" key={shot.shot}>
                    <div className="row" style={{ alignItems: "flex-start" }}>
                      {url ? <img src={url} alt={linked?.caption ?? "Linked still"} style={{ width: 72, aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 8 }} /> : null}
                      <div className="grow">
                        <div className="who">{shot.shot} · {shot.duration_s}s · {shot.type}</div>
                        <div style={{ fontSize: 14 }}>{shot.text || shot.note || "—"}</div>
                        <div style={{ fontSize: 13, color: "var(--muted)" }}>
                          {shot.scene_still_id ? `Linked: ${linked?.caption ?? "your upload"}` : "No still yet — pick one below."}
                        </div>
                      </div>
                    </div>
                    <div className="field" style={{ marginTop: 8, marginBottom: 0 }}>
                      <label htmlFor={`still-${shot.shot}`}>Scene still for {shot.shot}</label>
                      <select id={`still-${shot.shot}`} value={shot.scene_still_id ?? ""} onChange={(e) => doLink(shot.shot, e.target.value)}>
                        <option value="">No still yet…</option>
                        {stillOptions.map((o) => (
                          <option key={o.id} value={o.id}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </details>
          ))}

          <button className="btn" disabled={!status.gate2.complete} onClick={() => doApprove(2)}>
            {status.gate2.approved ? "Gate 2 approved" : "Approve Gate 2 — scene stills"}
          </button>
          {!status.gate2.complete ? <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 14 }}>{status.gate2.message}</p> : null}
        </>
      )}

      {sp && step === 3 && status && (
        <>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Gates summary</h2>
            <div className="kv">
              <div><div className="k">Scenes accepted</div><div className="v">{status.allScenesAccepted ? "All" : "Not yet"}</div></div>
              <div><div className="k">Gate 1 — Characters</div><div className="v">{status.gate1.approved ? "Approved" : "Not approved"}</div></div>
              <div><div className="k">Gate 2 — Scene stills</div><div className="v">{status.gate2.approved ? "Approved" : "Not approved"}</div></div>
              <div><div className="k">Gate 3 — Voices &amp; music</div><div className="v">Weeks 4–6</div></div>
            </div>
            <p>{status.gate1.message}</p>
            <p>{status.gate2.message}</p>
            <p>{status.gate3.message}</p>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Render this movie</h2>
            <p>{status.renderReason}</p>
            <button className="btn" disabled>Render — locked until all three gates pass</button>
            <p style={{ fontSize: 13, color: "var(--muted)" }}>
              There is no render pipeline yet — rendering is not possible before acceptance, by design. Gate 3 (voices and music) arrives in Weeks 4–6.
            </p>
          </div>
        </>
      )}

      <div className="btnrow">
        {step > 1 ? <button className="btn secondary" onClick={() => setStep((s) => s - 1)}>Back</button> : null}
        {step < 3 ? <button className="btn" onClick={() => setStep((s) => s + 1)}>Next</button> : null}
        {step === 3 ? <Link className="btn" href={`/movies/${id}`}>Back to movie</Link> : null}
      </div>
      {step < 3 ? (
        <p style={{ textAlign: "center", marginTop: 12 }}>
          <Link href={`/movies/${id}`}>Cancel — back to the movie</Link>
        </p>
      ) : null}
    </AppShell>
  );
}
