# Screenshots

Captured on 2026-12-07 from a local production build of the frontend running against
`frontend/e2e/mock-server.mjs`. **All data shown is synthetic test data** (names such as
"Amina Juma", course titles, counts and ratings). Tutor answers and evidence scores
come from the mock server's pre-written scenarios, not from a live AI model.

Sizes: desktop 1440x900 (2x), tablet 834x1112 (2x), phone 390x844 (3x).

| File | Shows |
|---|---|
| `*-01-landing.png` | Home page hero with the "how the tutor decides" explainer |
| `*-02-landing-explainer-below-line.png` | Explainer on a question the materials don't cover |
| `*-03-dashboard.png` | Learner dashboard |
| `*-04-tutor-evidence.png` | Tutor answer with sources and the open evidence trail |
| `*-05-roadmap.png` | Learner roadmap |
| `desktop-06-admin-tutor-answers.png` | Staff view of unhelpful and uncovered answers |

Regenerate: from `frontend/`, build with the e2e environment (see `playwright.config.ts`),
start `node e2e/mock-server.mjs` and `npx next start -p 3100`, then run
`node ../scripts/capture-screenshots.cjs` (needs Playwright).
