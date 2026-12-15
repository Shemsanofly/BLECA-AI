# BLECA AI: final readiness checklist

Date: 2026-12-07. Branch: `claude/sweet-mccarthy-zaqhiz`.

- `[x]` = done and verified on 2026-12-07 (by running it, or by checking the file named).
- `[ ]` = still to do. Items marked **[TEAM]** need information or decisions only the team has.

No credentials appear in this file. Environment variables are named, never given values. The demo
accounts' password is shown in the demo only; do not put it in slides or documents.

## 1. Product and code (verified)

- [x] Evidence trail shipped: backend verdict and storage (migration `sql/012_tutor_evidence.sql`),
      UI in `frontend/components/evidence-view.tsx`, English and Kiswahili.
- [x] Evidence trail tested: unit, tutor stream, history round-trip, PostgreSQL integration, and a
      Playwright test that opens it.
- [x] Offline demo mode shipped (`frontend/scripts/demo.mjs`, `frontend/e2e/mock-server.mjs`,
      `frontend/components/demo-banner.tsx`); demo UI excluded from real builds by
      `NEXT_PUBLIC_DEMO_MODE`.
- [x] Offline demo starts from an existing demo build and serves the home page, login page and
      banner text; the mock's reset endpoint answers (checked 2026-12-07 on a different port).
- [x] Landing page rebuilt (problem, how it works, evidence loop with labelled samples, under the
      hood, facts, Today vs Planned, CTA, footer naming BLECA SMARTLABS).
- [x] Backend: 414 tests pass, including PostgreSQL integration tests (re-run 2026-12-15).
- [x] Frontend: 81 Playwright runs pass (re-run 2026-12-15; desktop and mobile, 6 Lighthouse
      budgets); axe in light and dark themes; CSP violation check on every test; lint and
      typecheck clean; bundle budgets met (landing 166.0 of 168 kB, tutor 197.6 of 200 kB, on
      Next.js 16).
- [x] Security fixes F1, F2, F3, F5, F8 (partial) and the missing-subject token, each with tests.
- [x] Dependency scans clean: npm audit (production) 0, pip-audit none known; no secrets in git
      history.
- [x] Performance fix measured (before and after, same database); raw output in
      `docs/competition/evidence/`.
- [x] Screenshots captured at desktop, tablet and phone sizes with synthetic data
      (`docs/competition/screenshots/`, with a README stating the data is synthetic).
- [ ] No automated test runs the demo build itself (the e2e suite uses the same mock server but a
      normal build). Do the manual rehearsal in section 2 instead.
- [ ] Branch merged and deployed. **[TEAM: decide when to merge; this checklist does not merge or
      deploy anything.]**

## 2. Demo laptop

### The day before (needs internet once)

- [ ] Laptop has Node.js 20 installed (the version CI uses in `.github/workflows/ci.yml`).
      **[TEAM: confirm laptop]**
- [ ] Clone the repository and check out `claude/sweet-mccarthy-zaqhiz` (or the merged branch).
- [ ] `cd frontend && npm ci` completes.
- [ ] `npm run demo` completes its first build (about a minute) and prints the local address.
- [ ] Open `http://localhost:3000`; the marigold banner is visible on every page.
- [ ] Sign in with one click as the sample learner, mentor and admin.
- [ ] Tutor: "What is a list?" gives a grounded answer citing the sample Python handbook p. 12;
      open "How this answer was checked".
- [ ] Tutor: "What is blockchain?" gives general guidance with excerpts below the line.
- [ ] Rate an answer not helpful; sign in as admin; find it in the tutor-answer review queue.
- [ ] Switch to Kiswahili and to dark theme; both work.
- [ ] Press "Reset demo"; the sample data returns to its starting state.

### Offline rehearsal

- [ ] Turn off Wi-Fi and unplug the network. Stop and restart `npm run demo`. Repeat the whole
      walkthrough. (Fonts are self-hosted and the mock server runs locally, so nothing should need
      the network.)
- [ ] Rehearse the walkthrough in `BLECA_AI_LIVE_DEMO_SCRIPT.md` against a timer, twice.
- [ ] If port 3000 is taken, use `DEMO_PORT=4000 npm run demo`. Do not change `MOCK_PORT` without
      `npm run demo -- --rebuild`, because the mock address is fixed at build time.

### Ten minutes before

- [ ] Laptop on mains power; sleep and screen lock off; notifications off.
- [ ] Browser zoom set so the evidence trail is readable from the back of the room; one clean
      browser profile with no other tabs.
- [ ] `npm run demo` running; "Reset demo" pressed once.
- [ ] Say aloud that the demo uses sample data and pre-written AI replies (the banner says so too).

### Backups

- [ ] Screenshots from `docs/competition/screenshots/` copied to the laptop and to a USB stick.
- [ ] Slides open offline (PDF export) as well as in the presentation tool. **[TEAM]**
- [ ] A second laptop, or a phone hotspot plus the live deployment, as a fallback. **[TEAM]**
- [ ] Short screen recording of the full demo walkthrough, in case both laptops fail. **[TEAM]**

## 3. Live deployment (only if the live site will be shown)

The live site uses Render (API), Vercel (frontend), Supabase (sign-in and PDF storage) and
PostgreSQL. See `DEPLOY.md` and `docs/STAGING_SMOKE_TEST.md`.

### Backend environment (names only)

- [ ] `DATABASE_URL` set.
- [ ] `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` set.
- [ ] `GEMINI_API_KEY` set; `GEMINI_MODEL` (default `gemini-2.5-flash`) and `GEMINI_EMBED_MODEL`
      (default `gemini-embedding-001`) confirmed against Google's current model names.
- [ ] Gemini tier and its data-use terms checked, since learner questions are sent to the model.
      **[TEAM]**
- [ ] `FRONTEND_ORIGINS` (CORS) lists exactly the production frontend address(es).
- [ ] `TRUSTED_PROXY_HOPS` matches the number of proxies that append to `X-Forwarded-For`
      (default 1, which suits Render). Wrong values weaken rate limits.
- [ ] Optional values reviewed: `AI_RATE_LIMIT_PER_HOUR` (default 60), `AI_TIMEOUT_SECONDS` (45),
      `AI_MAX_OUTPUT_TOKENS` (8192), `TUTOR_MIN_SIMILARITY` (0.45).
- [ ] Optional email: `APP_URL`, `SMTP_HOST`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`.
- [ ] Optional error reporting: `SENTRY_DSN`.

### Frontend environment (names only)

- [ ] `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL` set.
- [ ] `NEXT_PUBLIC_PRIVACY_CONTACT` set to a real address that someone reads. **[TEAM]**
- [ ] `NEXT_PUBLIC_DEMO_MODE` is **not** set in production.
- [ ] Redeployed after any change of API or Supabase address (the CSP is built from them at build
      time).

### Database and services

- [ ] Deploy runs `python -m app.migrate`; logs show migrations applied.
- [ ] Migrations `012_tutor_evidence.sql`, `013_deleted_account_lookup.sql` and
      `014_faster_cosine.sql` applied: `GET /health/ready` returns 200 with no pending migrations.
- [ ] Supabase Storage bucket `course-materials` exists and is private.
- [ ] At least one real course published, with an approved, indexed PDF (`ingest_status` ready).
- [ ] Staging smoke test (`docs/STAGING_SMOKE_TEST.md`) run on the release commit and recorded.
- [ ] Ask a covered and an uncovered question on the live site; the evidence trail shows the right
      verdict for each.
- [ ] Uptime checks: repository variables `BACKEND_URL` and `FRONTEND_URL` set for
      `.github/workflows/uptime.yml`.
- [ ] API worker count decided for the hosting plan's memory (currently one worker). **[TEAM]**

## 4. Content

- [ ] `frontend/lib/team.ts` filled with real team members, roles and focus, with each person's
      agreement. The team section stays hidden while the list is empty. **[TEAM]**
- [ ] Native Kiswahili speaker reviews all interface copy (`frontend/lib/i18n-sw.ts`,
      `frontend/lib/landing-content-sw.ts`, component copy such as the evidence trail and demo
      banner) and a sample of AI replies. **[TEAM: name and date]**
- [ ] Real course PDFs for the live site, with permission to use them. **[TEAM]**
- [ ] Golden set of about 20 questions with expected behaviour, run with a live key; latency and
      tokens recorded from `ai_agent_runs`. **[TEAM]**
- [ ] `docs/AI_PILOT_CHECKLIST.md` cases run with a live key. **[TEAM]**
- [ ] Every `[TEAM: ...]` placeholder in `docs/competition/` filled in or the sentence removed.

## 5. Presentation

- [ ] Choose the pitch length the competition allows (`BLECA_AI_COMPETITION_PITCH.md` has 30 s,
      1, 3, 5 and 10 minute versions). **[TEAM: supply time limit]**
- [ ] Time each section in rehearsal; record actual timings here: **[TEAM]**
- [ ] Rehearse Q&A with `BLECA_AI_JUDGES_QUESTIONS_AND_ANSWERS.md`, especially the "why not
      higher" points in `BLECA_AI_COMPETITION_SCORECARD.md` section 3.
- [ ] Decide who presents, who drives the demo, and who answers technical questions. **[TEAM]**
- [ ] Slides use only facts from `docs/competition/` and say "planned" for anything not built.
- [ ] Every slide or screenshot with sample data says so.

## 6. Security open items

Fixed items are in section 1. These remain open and should be described only at category level in
public materials (see `BLECA_AI_SECURITY_AUDIT.md`):

- [ ] Shared rate-limit store across instances and a global AI spend cap.
- [ ] Separate approver for course materials (staff can currently approve their own).
- [ ] Limit on quiz retakes.
- [ ] Hide other people's names in notifications and audit details where not needed.
- [ ] Shorter or invalidated role cache after a role change (currently up to 60 seconds).
- [ ] Informational hardening: public API docs page, CSP `unsafe-inline`, unpinned Python
      dependencies, CI token permissions, AI log retention policy, CORS credentials, JWT issuer
      check.
- [ ] Manual keyboard and screen-reader pass before a pilot.

## 7. Legal and privacy

- [ ] Privacy notice (`/privacy`, text in `frontend/lib/privacy-content.ts`) reviewed by whoever is
      responsible for data protection, against the law that applies. **[TEAM: confirm law and
      reviewer]**
- [ ] Decide the retention period for AI logs (`ai_agent_runs`) and tutor conversations. **[TEAM]**
- [ ] Consent wording for any pilot data collection and outcome follow-up. **[TEAM]**
- [ ] Licences for course materials and any third-party content. **[TEAM]**
- [ ] Permission from every person named on the team section or in slides. **[TEAM]**
- [ ] Competition rules checked for IP, open-source and data requirements (the repository is
      public). **[TEAM]**

## 8. Things only the team can supply

- [ ] Competition name, rules, judging criteria, dates and time limits; re-map the scorecard.
- [ ] Team members, roles and short bios.
- [ ] BLECA SMARTLABS contact details, location and legal status.
- [ ] Any pilot schools, users, partners or letters of support (only if real and agreed).
- [ ] Prices, if any have been set or tested.
- [ ] Hosting costs actually paid; funding received.
