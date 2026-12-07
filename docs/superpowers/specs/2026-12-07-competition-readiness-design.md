# Competition readiness: evidence trail, offline demo, landing story

Date: 2026-12-07. Status: approved for implementation (scope chosen to be additive; no
existing feature is removed and the only schema change is one nullable column).

## Why

BLECA AI is already a working product: four Gemini agents (profiling, roadmap, grounded
tutor, written-answer grading), schema-validated outputs, per-user AI limits, every AI
run logged, 366 backend tests, Playwright + axe + Lighthouse in CI. A competition judge
would still mark it down for three reasons:

1. **The innovation is invisible.** The tutor's defining behaviour (it answers only from
   approved course materials, cites them, and says so when it cannot) is described in a
   bullet list but never shown. The retrieval evidence behind each answer — which
   excerpts were found, how relevant they were, why an answer was or was not grounded —
   exists inside the request and is thrown away.
2. **It cannot be demonstrated without three cloud services.** Supabase Auth, PostgreSQL
   and a Gemini key are needed before a judge sees a single screen. One flaky venue
   network and the demo is over.
3. **The landing page does not tell the story.** It never states the problem, never
   names BLECA SMARTLABS, and never shows how the system works or where it is going.

## Brainstorm: wow-factor candidates

| # | Idea | Relevance to problem | Feasible & reliable live | Verdict |
|---|------|----------------------|--------------------------|---------|
| 1 | **Evidence trail** under every tutor answer: retrieved excerpts, relevance score vs the grounding threshold, which were cited, plain-language verdict | Direct: trust in AI answers | Yes; uses data already computed | **Build** |
| 2 | **Offline demo mode**: whole app runs on a laptop with scripted, clearly-labelled sample data and one-click demo accounts | Removes demo risk | Yes; e2e mock server already emulates Auth + API | **Build** |
| 3 | **Interactive "how the tutor decides" explainer** on the landing page: pick a question, watch excerpts score against the threshold | Makes #1 understandable in 20 s | Yes; client-only, labelled illustrative | **Build** |
| 4 | Material-gap radar: cluster ungrounded questions per course with embeddings | Strong (closes the loop for instructors) | Medium; needs clustering + volume to look meaningful | Later; the existing "no course sources" review queue already delivers the loop — communicate it |
| 5 | Live Kiswahili/English side-by-side answer | Relevant | Needs Gemini live; costs double | No; language switch already shows it |
| 6 | Mentor-matching agent | Planned in AI guide | Large; rule-based suggestions already exist | Roadmap item |
| 7 | Animated 3D/hero visuals | None | Yes | Rejected: decoration, not innovation |

## Design

### 1. Evidence trail (backend)

- `TutorEvidence` = `{verdict, threshold, retrieved: [{rank, similarity, material_title,
  page_number, excerpt, above_threshold, cited}]}`.
- `verdict` is computed by a pure function `grounding_verdict(retrieved_count,
  above_threshold_count, grounded)`:
  - `grounded` — the model cited at least one excerpt that passed the threshold;
  - `no_materials` — nothing indexed in the learner's courses;
  - `below_threshold` — excerpts exist but none was relevant enough to be shown to the model;
  - `not_supported` — relevant excerpts were given, but the model did not use them to support the answer.
- Similarity is rounded to 2 decimals. Retrieval is already scoped to the learner's own
  enrolled courses, so the trail never reveals another course's material.
- Stored in a new nullable `tutor_messages.evidence jsonb` column (migration 012, safe to
  re-run, recognised by the migration runner) and returned with conversation history.
  Older messages simply have no trail.

### 2. Evidence trail (UI)

A disclosure under each tutor answer, "How this answer was checked", collapsed by default
(keeps the chat calm, keyboard-accessible, `aria-expanded`). Inside: one sentence verdict,
then each excerpt as a row with a relevance bar, a tick mark at the threshold, and a
"cited" badge. Colour is never the only signal (text labels + numbers). English and Kiswahili.

### 3. Offline demo mode

- `npm run demo` builds the app with `NEXT_PUBLIC_DEMO_MODE=1` and runs it against the
  existing mock server. Nothing is sent to Supabase, Gemini or any real database.
- A thin, persistent banner on every page: "Offline demo · sample data · AI replies are
  pre-written", with a "Reset demo" button.
- The login page offers one-click sign-in as the sample learner, mentor or admin.
- The mock tutor gets scripted scenarios (grounded, and not covered by materials) with
  evidence, so the evidence trail can be shown offline. Real-mode builds contain none of this
  (guarded by the build-time flag).

### 4. Landing page

New narrative order: Hero (sharper headline about checkable AI tutoring) → Problem →
How it works → The evidence loop (interactive explainer + loop from learner question to
instructor material fix) → Who it's for → Under the hood (real architecture + safeguards)
→ Facts → What's next (roadmap from the AI guide, labelled as plans) → Team (rendered only
from `lib/team.ts`; empty by default, so nothing is invented) → CTA → footer naming BLECA
SMARTLABS. Landing copy lives in `lib/landing-content.ts` (English) with Kiswahili loaded on
demand, following the `privacy-content.ts` pattern, to stay inside the 135 kB budget.

## Non-goals

No new infrastructure, no change to auth, no rebuilt pages, no fabricated metrics, testimonials,
partners or team members.

## Acceptance

- Backend: unit tests for `grounding_verdict` and evidence building; existing 366 tests pass.
- Frontend: lint, typecheck, build, bundle budgets, Playwright desktop + mobile, axe in both themes.
- An e2e test opens the evidence trail; a demo-mode smoke check signs in with one click.
