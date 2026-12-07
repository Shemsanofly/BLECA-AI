# Plan: competition readiness

Spec: `docs/superpowers/specs/2026-12-07-competition-readiness-design.md`.

1. **Evidence verdict (TDD).** Test `grounding_verdict` and `build_evidence` in
   `backend/tests/test_pure.py` first, then implement in `backend/app/services/pure.py`.
2. **Tutor agent.** Keep all retrieved rows in `_context`; pass rows + threshold to `_output`;
   attach `TutorEvidence` to `TutorOutput`. Add schema classes in `app/schemas/agents.py`.
3. **Persistence.** `sql/012_tutor_evidence.sql` (`add column if not exists evidence jsonb`),
   migration-runner check, `save_turn` writes it, `get_conversation` returns it. Tests in
   `test_tutor_history.py`.
4. **UI.** `components/evidence-trail.tsx`, loaded lazily from the tutor page so the tutor's
   first-load JS stays within 170 kB. Types in `lib/types.ts`, strings in both dictionaries.
5. **Mock server.** Evidence on replies; scripted scenarios by keyword (default reply unchanged
   so existing tests keep passing). New e2e test in `e2e/learner.spec.ts`.
6. **Demo mode.** `scripts/demo.mjs`, `npm run demo`, `components/demo-banner.tsx`, demo
   accounts on the login page, `/__reset` from the banner.
7. **Landing.** `lib/landing-content.ts` (+ `landing-content-sw.ts`), new sections in
   `app/page.tsx`, `components/evidence-explainer.tsx` (lazy), `lib/team.ts`.
8. **Security fixes** from the audit, each with a test.
9. **Verify**: pytest, lint, typecheck, build, bundle check, Playwright, screenshots at
   1440 / 834 / 390 px in light and dark.
10. **Docs**: `docs/competition/` (15 files) + exported deck, pitch and PRD.

Commit after each numbered group.
