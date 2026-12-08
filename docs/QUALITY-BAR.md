# Story-to-Screen Studio — Quality Bar

Standing rules for this product, from day one. A fix or update never ships
unless the regression suite below is green, and no fix compromises the basics.

## Standing rules (apply to every screen and phase)

1. **Always free** — free tiers only, no paid keys, no spending, no paywall.
   If a model or feature is paid-only, skip it and use a free alternative or a
   graceful fallback.
2. **Best-layouts template library** — every screen must match the best pattern
   in `~/workspace/design-templates/TEMPLATES.md`. A screen that doesn't match
   its pattern is a defect. (Login P2, Home P3, chips P4, cards P5, detail P6,
   3-step wizard W4.)
3. **Simple 3-step UI** — one question per screen, big cards, a single Next
   button, short crisp screens, visuals explain instead of paragraphs.
4. **Mobile-fit 390px, no overflow** — no truncated labels, no clipped pills,
   no horizontal scroll. Touch targets ≥ 44px.
5. **Independent QA + live-browser UAT before any handover** — every button,
   form, link and workflow tested end to end; a green suite alone is never the
   proof. The user's phone test remains the final check.
6. **No Stripe, GPU workers, premium video models, voice cloning, or
   generative music** — all post-MVP, each needs separate approval.
7. **One source of truth** — every figure derives from the same underlying
   data; sample figures are never presented as live. Demo mode is labelled
   as demo everywhere it appears.
8. **Plain-words errors** — every error names the actual problem and the next
   step, never a code. Valid work is preserved when another field fails.

## Proven-good basics (regression gate — Weeks 1–2)

| # | Check | How it is verified |
|---|-------|--------------------|
| 1 | Health route returns ok + seed state | `tests/test_api_http.py::test_health` |
| 2 | Auth is required on protected routes | `tests/test_api_http.py::test_auth_required` |
| 3 | Projects list / create / get round-trip | `tests/test_api_http.py::test_list_create_get_project` |
| 4 | Create validates title / mode / status | `tests/test_api_http.py`, `tests/test_store.py` |
| 5 | Projects are isolated per owner | `tests/test_store.py::test_projects_are_isolated_by_owner` |
| 6 | Demo seed loads: 667 words, 7 scenes, 64 shots | `tests/test_seed.py`, `tests/test_store.py` |
| 7 | Seed faithfulness: Part 1 shots approved, S5–S7 planned | `tests/test_seed.py` |
| 8 | Kokoro cast present EN + HI, 3 voice options, measured timings | `tests/test_seed.py` |
| 9 | Music licences closed (Pixabay/Mixkit, verified) | `tests/test_seed.py` |
| 10 | Mock Router: 5 kinds, $0 cost, hero route names the deferred path | `tests/test_router.py` |
| 11 | Web build compiles, all 7 routes render, demo assets serve | `npm run build` + local smoke check (see QA report) |
| 12 | 390px fit, no overflow | Live-browser UAT (phone test owed by the user) |

## Proven-good basics (regression gate — Weeks 2–4, added Dec 8, 2026)

| # | Check | How it is verified |
|---|-------|--------------------|
| 13 | Mode A mock generation: 300 s → 7 scenes, 60 shots, contiguous timeline totalling the target, deterministic | `tests/test_writing.py` (Python) + compiled-TS node assertions (same inputs, same counts) |
| 14 | Mode B import preserves scenes/order/words, adds genre notes only | `tests/test_writing.py::test_import_preserves_structure_and_adds_genre_notes` |
| 15 | Scene review: accept/edit/regenerate; edit never auto-accepts; regenerate never discards accepted work | `tests/test_writing.py::test_scene_review_accept_edit_regenerate` |
| 16 | Gate 1: locked looks required; editing unlocks; approval refused until review complete | `tests/test_gates.py` |
| 17 | Gate 2: every shot links to a still; missing shots named (demo: 31 S5–S7 shots); approval refused until linked | `tests/test_gates.py::test_demo_seed_gate_state`, `test_gate_approve_requires_review_then_completeness` |
| 18 | Render stays locked until all three gates pass; Gate 3 refused (Weeks 4–6) | `tests/test_gates.py`, `gate_status().render_blocked` |
| 19 | Libraries: 5 characters, 5 locations, 11 stills | `tests/test_gates.py::test_library_defaults` |
| 20 | Web build compiles, 10 routes render (incl. write/review/gates), local smoke 200s | `npm run build` + local smoke check (see `docs/WEEKS-2-4-NOTES.md`) |
| 21 | 390px fit, no overflow on the new pages | Live-browser UAT (phone test owed by the user) |

## Regression suite

```sh
PYTHONPATH=$HOME/.local/lib/python3.12/site-packages:apps/api python3 -m pytest apps/api/tests -q
# 38 passed, 1 skipped (test_api_http.py — needs fastapi installed; runs in CI)
```

Note (Dec 8, 2026): this VM shell has no PyPI access, so `fastapi` could not
be installed here and the HTTP-level tests skip. The API's business logic
(store, router, seed) is stdlib-only and fully covered; the FastAPI layer is
thin and syntax-checked. The HTTP suite must run green in CI (or any machine
with the API deps) before the API is called fully verified.
