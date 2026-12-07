# BLECA AI: presentation content (18 slides)

Slide-by-slide content for the competition deck. Each slide uses the same structure, so it can
be converted to PowerPoint by a script:

- `## Slide N: Title`
- `**Bullets**` followed by a list
- `**Visual**:` one line
- `**Speaker notes**:` one paragraph

Rules for whoever builds the deck:

- Screenshots are in `docs/competition/screenshots/` at three sizes (`desktop-`, `tablet-`,
  `phone-`). All data in them is synthetic. Put a small caption "Synthetic sample data" on any
  slide that shows one.
- Keep the visual identity of the product: paper `#f6f4ef`, ink `#13201a`, brand green
  `#155a44`, marigold `#f5a524`; Fraunces for headings, Instrument Sans for text.
- Fill in or delete every `[TEAM: ...]` placeholder. Never replace one with a guess.
- Performance numbers come only from `docs/competition/evidence/`. Do not round them up.

## Slide 1: BLECA AI: an AI tutor you can check

**Bullets**

- Learn tech skills with a tutor that shows its sources
- English and Kiswahili, on a phone
- A product of BLECA SMARTLABS
- [TEAM: competition name, team name, date]

**Visual**: `desktop-01-landing.png` cropped to the hero headline and the "Try it: how the tutor decides" panel; BLECA AI logo top left.

**Speaker notes**: BLECA AI is a learning platform for tech skills, built by BLECA SMARTLABS. Its tutor answers only from approved course materials and shows how each answer was checked. Today we'll show you the problem, the product working, and what we still need to prove.

## Slide 2: Beginners can't spot a confident mistake

**Bullets**

- Chatbots sound sure, even when they are wrong
- Experts notice; beginners can't tell
- A confident mistake costs hours, and trust
- Teachers never see the questions their material can't answer

**Visual**: Two speech bubbles side by side with identical confident tone, one correct and one invented, with the caption "Which one is right?" (illustration, no real product).

**Speaker notes**: When an AI tool gets something wrong, an expert catches it. A beginner has no way to tell a correct answer from an invented one. Meanwhile, when learners get stuck at home, the gap in the course stays hidden from the instructors who could fix it.

## Slide 3: Who is affected

**Bullets**

- Learners teaching themselves tech skills, mostly on a phone
- First focus: Tanzania and East Africa, English and Kiswahili
- Instructors and mentors who can't see where learners get stuck
- Training programmes that need to show learners are progressing

**Visual**: `phone-03-dashboard.png` next to `desktop-06-admin-tutor-answers.png`, labelled "Learner" and "Course staff".

**Speaker notes**: Our first audience is learners in Tanzania and East Africa who study on a phone, often with patchy data, and who may think in Kiswahili. The second is the people who teach them. We have not yet run a pilot, so we describe these groups from our design work, not from usage data. [TEAM: add any interviews or surveys you have actually run, with numbers]

## Slide 4: The insight: check, don't trust

**Bullets**

- Beginners don't need a tutor that knows everything
- They need answers they can check
- A good teaching assistant has the course book open
- "The book doesn't cover that" is useful information

**Visual**: Simple illustration of an open course book with a highlighted page number, and a sticky note reading "Not covered yet".

**Speaker notes**: Our insight is that trust should come from evidence, not tone. A good teaching assistant looks things up first and admits when the book doesn't say. And every question the book can't answer tells the instructor exactly where the course needs work.

## Slide 5: BLECA AI: the solution

**Bullets**

- Personal roadmap from a profile and placement test
- Lessons, quizzes, mentoring, verifiable certificates
- AI tutor grounded in approved course materials
- Every answer shows its evidence, or says it can't
- English and Kiswahili on every page; works on phones

**Visual**: `desktop-04-tutor-evidence.png` (answer citing Python handbook p. 12 with the evidence panel open).

**Speaker notes**: BLECA AI is a full learning platform, not only a chatbot. The tutor is the centre: it answers from the approved materials of the learner's own courses, cites the page, and labels anything else as general guidance. It runs in English and Kiswahili and can be installed on a phone.

## Slide 6: How it works, in five steps

**Bullets**

- 1. Profile: goals, interests and level
- 2. Placement test: about ten questions
- 3. Roadmap: real published courses, in prerequisite order
- 4. Learn: lessons, quizzes, the tutor, a mentor
- 5. Certificate: anyone can verify it online

**Visual**: `desktop-05-roadmap.png`, with a five-step strip across the top of the slide.

**Speaker notes**: A learner fills in a profile and takes a short placement test. An AI agent proposes a roadmap, and the system only accepts real, published courses in the right order. The learner works through lessons and quizzes, and a finished course earns a certificate with a code anyone can check.

## Slide 7: Signature innovation: the evidence trail

**Bullets**

- Under every answer: "How this answer was checked"
- Every excerpt found, with relevance from 0 to 1
- A marked line at 0.45: below it, the tutor may not use it
- "Cited", "Not cited", "Below the line" in words, not only colour
- Stored with each answer, in English and Kiswahili

**Visual**: `desktop-04-tutor-evidence.png` zoomed on the evidence panel (relevance 0.84 Cited, 0.71 Not cited, 0.39 Below the line); inset `desktop-02-landing-explainer-below-line.png`.

**Speaker notes**: The evidence trail shows the learner exactly how the tutor reached its answer: what the search found, how relevant each excerpt was, and which ones the answer cites. Each answer gets one of four verdicts: grounded, no materials, below the line, or not supported. The scores in these screenshots are synthetic sample data.

## Slide 8: Live demo

**Bullets**

- Offline demo mode: sample data, pre-written AI replies
- "What is a list?": cites Python handbook, page 12
- "What is blockchain?": not covered, labelled general guidance
- Rate an answer "Not helpful"; staff see the review list
- Kiswahili, dark theme, certificate check

**Visual**: Live browser at http://localhost:3000 in offline demo mode. Backup: `desktop-04-tutor-evidence.png`, `desktop-02-landing-explainer-below-line.png`, `desktop-06-admin-tutor-answers.png`.

**Speaker notes**: Before starting, say clearly that this is the offline demo: synthetic data and pre-written AI replies, so it doesn't depend on the venue's internet, and the banner on every page says so. Follow `BLECA_AI_LIVE_DEMO_SCRIPT.md`. If anything fails, switch to the backup screenshots and keep talking.

## Slide 9: The loop back to instructors

**Bullets**

- Uncovered questions and "Not helpful" ratings go to a review list
- Learners are not named
- Instructors see their own courses; admins see all
- Staff add material; the next learner gets a sourced answer

**Visual**: `desktop-06-admin-tutor-answers.png`, with a circular diagram: learner asks → not covered → review list → staff add material → next learner gets a sourced answer.

**Speaker notes**: Most AI tutors throw away the signal that a course has a gap. BLECA AI keeps it and sends it to course staff, without naming learners. The figures on this screenshot (42 answers, 75% helpful) are synthetic sample data, not real usage.

## Slide 10: AI with safeguards built in

**Bullets**

- Agents propose; the system checks and saves
- No valid citation means "General guidance", never "From course materials"
- Roadmaps: only real published courses, in prerequisite order
- AI grades capped at each question's points; people review the rest
- Learner text and course files treated as data, not instructions

**Visual**: Diagram: route (sign-in and role check) → orchestrator → agent → Gemini → validated proposal → service checks rules → database. Mark the check points in marigold.

**Speaker notes**: Four agents handle profiles, roadmaps, tutoring and grading, using Google Gemini. The AI never writes to the database directly; it returns a structured proposal that the service checks against business rules. Each person has an hourly AI limit, and every AI request is logged with its timing and token use.

## Slide 11: Architecture

**Bullets**

- Web app: Next.js 15, React 19, installable on phones, offline pages
- API: FastAPI (Python 3.12) on PostgreSQL, migrations on every deploy
- Sign-in and private PDF storage: Supabase
- AI: Gemini 2.5 Flash for text, Gemini embeddings for search
- Hosting: Vercel (web), Render (API); CI on GitHub Actions

**Visual**: Three-tier diagram: "Web app" / "API" / "Data and AI", with Supabase Auth and Storage at the side and Gemini on the right.

**Speaker notes**: Each piece is standard and replaceable. Every request checks who is signed in and what their role allows. Today it runs one organisation per deployment; serving many institutions from one deployment would need tenant separation, which we have planned but not built.

## Slide 12: Security and privacy

**Bullets**

- Latest review: no Critical or High findings
- Fixed with tests: 2 Medium, several Low
- Ownership and enrolment checks; private file storage
- Learners can download their data or delete their account
- Staff review and analytics show no learner names

**Visual**: Checklist graphic with two columns: "Fixed" and "Known, on our list" (category level only).

**Speaker notes**: Our 2026-12-07 review found no critical or high issues; we fixed two medium issues and several low ones, each with tests, and dependency scans showed no known vulnerabilities. Some items are still open, for example rate limits that aren't shared between servers and no overall AI spending cap, and we list them openly. Learner questions are sent to Google Gemini to produce answers, which learners should be told. [TEAM: state whether a legal review against Tanzania's data protection law has been done]

## Slide 13: Performance, measured

**Bullets**

- One API worker: 62.5 → 176.6 requests/s at 1 user (95th percentile 73 → 13 ms)
- At 10 users: 43.1 → 131.0 requests/s (95th percentile 1,009 → 185 ms)
- Learner profile page: 68.6 → 11.4 ms (median)
- Tutor search maths about 2x faster; next step: an approximate index
- Lighthouse: home 1.0, AI tutor page 0.99

**Visual**: Before/after bar chart of requests per second at 1, 10 and 50 concurrent users (62.5/176.6, 43.1/131.0, 43.4/131.6), with the test conditions in small print underneath.

**Speaker notes**: These are our own measurements on one 4-core test machine, with the API, database and load generator on the same box, synthetic data, and no AI calls. We found the profile page was running about 61 database queries per request and batched them. We have not measured AI answer speed or cost, or real phone networks, yet.

## Slide 14: Business model (hypotheses to test)

**Bullets**

- Hypothesis: institutions pay per learner; learners learn free
- Customers to test: training providers, colleges, skills programmes
- Sponsored places from employers or donors
- Costs to measure: AI use, hosting, support
- [TEAM: actual prices, costs or pilot terms, if any]

**Visual**: Simple flow: payer (institution or sponsor) → BLECA AI → learner (free), with "Hypothesis" stamped in marigold.

**Speaker notes**: We have no revenue and no signed customers, so this slide is a set of hypotheses, not results. The product already has what an institution would pay for: staff tools, course analytics and verifiable certificates. A pilot would test willingness to pay and the real AI cost per learner, which we have not measured yet.

## Slide 15: Impact and SDGs: what we will measure

**Bullets**

- SDG 4 (target 4.4): skills for work
- SDG 8 (target 8.6): youth in education or employment
- SDG 10: learning in Kiswahili, on a phone
- Already recorded: grounded answers, ratings, completion, quiz pass rate
- To add in a pilot: tests before and after each course

**Visual**: Three SDG tiles (4, 8, 10) next to a "What we'll measure" table; no impact numbers.

**Speaker notes**: We are not claiming impact yet, because we have no pilot. The platform already records what we'd measure, such as how often tutor answers are grounded, ratings, lesson completion and quiz pass rates, all as totals without names. In a pilot we would add tests before and after a course to measure what learners actually gained.

## Slide 16: Roadmap: shipped and planned

**Bullets**

- Shipped: roadmaps, lessons, quizzes, grounded tutor, evidence trail
- Shipped: AI grading with human review, mentoring, certificates, analytics
- Next: measure tutor accuracy with a set of real course questions
- Planned: group uncovered questions by topic; read scanned PDFs
- Planned: AI mentor suggestions; matching learners to projects

**Visual**: Two-column timeline: "Shipped" (green) and "Planned" (marigold outline).

**Speaker notes**: Everything in the left column runs today and is covered by tests. The planned items are plans, not features. The first priority is evidence: measuring the tutor on real course questions, and a pilot with real learners.

## Slide 17: The team

**Bullets**

- [TEAM: supply names]
- [TEAM: supply roles]
- [TEAM: supply relevant experience]
- BLECA SMARTLABS: [TEAM: one line about the organisation]

**Visual**: Team photos and names, only for real team members who have agreed to be shown. [TEAM: supply]

**Speaker notes**: [TEAM: supply. Introduce each person in one sentence: name, role, what they built or will do.] Do not add anyone who is not on the team.

## Slide 18: The ask

**Bullets**

- [TEAM: state the ask: pilot partners / funding / mentorship]
- What it unlocks: a pilot with real learners and measured results
- Working MVP, public repository, ready to try
- [TEAM: contact details]

**Visual**: `phone-04-tutor-evidence.png` on the right; on the left, the line "An AI tutor that shows its work, and admits what it doesn't know."

**Speaker notes**: BLECA AI is a working, tested product, and we have not run a pilot yet. What we need next is the chance to put it in front of real learners and measure the results honestly. [TEAM: say the ask in one sentence.] Thank you.
