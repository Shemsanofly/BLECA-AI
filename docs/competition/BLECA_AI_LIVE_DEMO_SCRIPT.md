# BLECA AI: live demo script

A timed, click-by-click script for showing BLECA AI to judges, using the **offline demo mode**.

- Full version: about **4 minutes**.
- Short version: about **2 minutes** (see the end of this file).

The offline demo runs the real web app on one laptop against a stand-in server
(`frontend/e2e/mock-server.mjs`). It uses synthetic sample data and **pre-written AI replies**.
Nothing is sent to Supabase, Google Gemini or a real database. Every page shows a banner saying
so. Real (non-demo) builds contain none of the demo features.

## The disclosure line (say this aloud, every time)

> "Before I start: this is our offline demo mode. The people and courses are sample data, and
> the AI replies are pre-written, so the demo doesn't depend on the internet here. The banner
> at the top of every page says so. The real system uses Google Gemini and the course's own
> materials."

Say it at the start. If a judge joins late, say it again.

---

## Setup checklist

### The day before

- [ ] The laptop has **Node.js 20** (the version CI uses) and npm.
- [ ] From the repository root, build and start the demo once:

  ```bash
  cd frontend && npm ci && npm run demo
  ```

  The first run builds the app (about a minute). Later runs start straight away. If the code
  has changed since the last build, use `npm run demo -- --rebuild`.
- [ ] Ports **3000** (app) and **54321** (stand-in server) are free. If 3000 is taken, start
  with `DEMO_PORT=4000 npm run demo` and use that port in every link below.
- [ ] Rehearse the full script twice, with a timer.
- [ ] Rehearse once with Wi-Fi turned off. The demo only talks to your own laptop; confirm that
  on this laptop before relying on it.

### Ten minutes before

- [ ] Start the demo: `cd frontend && npm run demo`. Wait for the line
  `BLECA AI offline demo: http://localhost:3000`.
- [ ] Open **http://localhost:3000** in a clean browser window (no other tabs, no extensions
  showing, notifications off). Zoom to 125% so the room can read it.
- [ ] Check the banner at the top reads: **"Offline demo: sample data and pre-written AI replies.
  Nothing is sent to real services."**
- [ ] If you are signed in from a rehearsal, click **Sign out** (bottom of the sidebar).
- [ ] Click **Reset demo** in the banner. This restores the sample data and clears earlier tutor
  chats. It does not sign you out.
- [ ] Make sure the page is in **English** and the **light** theme.
- [ ] Open a second tab at **http://localhost:3000/verify** for the certificate step.
- [ ] Open the backup screenshots from `docs/competition/screenshots/` in an image viewer,
  minimised, ready to switch to:
  `desktop-01-landing.png`, `desktop-02-landing-explainer-below-line.png`,
  `desktop-03-dashboard.png`, `desktop-05-roadmap.png`, `desktop-04-tutor-evidence.png`,
  `desktop-06-admin-tutor-answers.png`.

You never need to type a password. The login page has one-click buttons for the sample
accounts.

### Things to avoid during the demo

- **Stay on the scripted questions.** Pre-written replies exist for questions about lists,
  adding items to a list, loops, variables, databases and blockchain (or bitcoin), chosen by
  words in the question. The follow-up suggestions under those answers lead to other scripted
  replies, so they are safe to click. Any other question gets a plain reply saying the demo has
  only a few pre-written answers.
- **Don't type a question containing "outage"**. The stand-in server uses that word to
  simulate an AI failure (used by the automated tests).

---

## Full version (about 4 minutes)

Times are cumulative. Stage directions are in **bold**; what to say is in quotes.

### 0:00 to 0:15: Disclosure

**On screen:** landing page, banner visible.

**Say the disclosure line** (above).

### 0:15 to 0:45: Landing page explainer

**Point at** the panel on the right, "Try it: how the tutor decides". **Click** each sample
question in turn.

1. **Click "What is a list?"**
   "Here's how the tutor decides. For 'What is a list?', the search finds the Python handbook,
   page 12, with relevance 0.84. That's above the line at 0.45, so the tutor may use it, and
   the answer cites it."
2. **Click "Is Python faster than C?"**
   "Here the search found excerpts above the line, but they don't support the answer. So it's
   labelled general guidance."
3. **Click "What is blockchain?"**
   "And here nothing in the course comes close. Every excerpt is below the line. So the tutor
   says the materials don't cover it."

"The note under the panel says these are sample excerpts and scores, to show how it works."

### 0:45 to 1:00: One-click learner sign-in

**Click "Log in"** (top right). Under **"Sign in with a sample account"**, **click "Learner"**.

"I'll sign in as Amina, a sample learner. These one-click buttons exist only in the demo."

### 1:00 to 1:15: Dashboard

**On screen:** "Welcome, Amina".

"Amina's dashboard puts the next thing to do first: Python for Beginners, one of three lessons
done, with Continue. On the right is her learning journey, drawn as a route: profile, skills
assessment and AI roadmap are done, she is enrolled in courses, and the certificate waits at
the top."

### 1:15 to 1:30: Roadmap

**Click "Roadmap"** in the sidebar.

"Her roadmap puts Python first, then web development. In the real system an AI agent proposes
this from her profile and placement test, and the system only accepts real, published courses
in prerequisite order. Here it's pre-made sample data."

### 1:30 to 2:15: Tutor, a grounded answer

**Click "AI Tutor"** in the sidebar. **Click the suggested question "What is a list?"** (or type
it and press Enter).

**Wait** for the answer to finish writing.

"The answer comes back with a source: Python handbook, page 12, in the course Python for
Beginners. It's labelled 'From course materials', and there's a short practice exercise."

**Click "How this answer was checked"** to open it.

"This is the evidence trail. The search found three excerpts. Two were relevant enough to use,
above the marker at 0.45. The answer cites one, page 12, relevance 0.84. The third, at 0.39, is
below the line, so the tutor wasn't allowed to use it. The labels are words, not just colours."

### 2:15 to 2:45: Tutor, a question the materials don't cover

**Type "What is blockchain?"** in the question box and press Enter. (The suggested questions only appear in an empty chat.)

"Now a question the course doesn't cover. The tutor says that first: 'Your course materials
don't cover blockchain yet.' Then it gives general guidance, with a clear label."

**Open "How this answer was checked".**

"The evidence shows why. The closest excerpt, from the databases notes, scored 0.31. Nothing
reached the line. For a beginner, that's the honest answer: they know this part isn't from
their course, so they can treat it with care."

### 2:45 to 3:00: Rate an answer not helpful

**Click the thumbs-down** ("Not helpful") under the blockchain answer. In the box "What was
wrong with this answer? (optional)", **type** "I need this for my project" and **click Send**.

"Amina can rate any answer and say what was wrong. She sees 'Thanks for your feedback.'"

### 3:00 to 3:35: Admin closes the loop

**Click "Sign out"** (bottom of the sidebar). On the login page, **click "Administrator"**.
**Click "Tutor answers"** in the sidebar, under Manage.

"Now I'm a course administrator. This is the review list: answers learners rated not helpful,
and questions the materials didn't cover. At the top is the blockchain answer Amina just rated,
with her note, 'I need this for my project'. Her name isn't shown."

**Click the filter "No course sources".**

"Every question the materials didn't cover is listed here too, blockchain first. The staff member
adds material on it, and the next learner who asks gets an answer with a source. The entries
below today's are sample data, and the numbers at the top are sample figures plus today's
answers."

### 3:35 to 3:50: Kiswahili and dark theme (optional, skip if behind time)

**Click "Kiswahili"** at the bottom of the sidebar. **Then click the theme button** (sun icon)
next to it.

"Every page is also in Kiswahili, including the demo banner. Our Kiswahili text hasn't yet been
reviewed by a native speaker; that's on our list. And there's a dark theme. Both themes pass
automated accessibility checks."

**Click "English"** to switch back. Leave the theme as it is, or switch it back.

### 3:50 to 4:00: Certificate verification and close

**Switch to the second tab** (http://localhost:3000/verify). **Type** the sample code
`BLECA-ABCD-EFGH-JKLM-NPQR` and **click Verify**.

"Last: certificates. Anyone, such as an employer, can check a BLECA certificate code on this
public page, without an account. This sample one shows as genuine."

**Close:** "So that's BLECA AI: a tutor that shows its evidence, says plainly when it doesn't
know, and sends those gaps back to the people who can fix the course. Thank you."

### Optional extra, if a judge asks about control

**As the learner, type** "Explain variables slowly" and press Enter, then **press Esc** (or click
"Stop answer") while it is writing.

"A learner can stop an answer part-way. A stopped answer isn't saved."

---

## Short version (about 2 minutes)

Use this when the slot is short. Have the landing page open and nobody signed in.

| Time | Do | Say |
|---|---|---|
| 0:00 to 0:10 | Point at the banner. | "This is our offline demo: sample data and pre-written AI replies, so it doesn't depend on the internet here." |
| 0:10 to 0:25 | Click **Log in**, then **Learner**. | "I'm signed in as Amina, a sample learner." |
| 0:25 to 0:55 | Click **AI Tutor**, then **"What is a list?"**. Open **"How this answer was checked"**. | "The answer cites the Python handbook, page 12. The evidence trail shows every excerpt the search found, its relevance, the line at 0.45, and which one was cited." |
| 0:55 to 1:25 | Type **"What is blockchain?"**, Enter. Open the evidence. | "The course doesn't cover blockchain, and the tutor says so, then labels its reply general guidance. Nothing reached the line. That's the honest answer a beginner needs." |
| 1:25 to 1:35 | Click the thumbs-down, **Send**. | "Amina can mark it not helpful." |
| 1:35 to 1:55 | **Sign out**, **Administrator**, **Tutor answers**. | "Staff see uncovered and unhelpful answers here, without learner names, so they can add material. Amina's rating is at the top; the rest is sample data." |
| 1:55 to 2:00 | Look at the judges. | "A tutor that shows its work, and admits what it doesn't know." |

---

## Fallback plan

Decide in advance: if a step fails twice, **stop trying and switch to the screenshots**.
Keep talking while you switch; the story matters more than the clicks.

| If this happens | Do this | Say this |
|---|---|---|
| `npm run demo` fails to start, or the page won't load | Show the screenshots in order: `desktop-01-landing.png`, `desktop-02-landing-explainer-below-line.png`, `desktop-03-dashboard.png`, `desktop-05-roadmap.png`, `desktop-04-tutor-evidence.png`, `desktop-06-admin-tutor-answers.png`. | "The demo laptop isn't cooperating, so I'll walk you through screenshots of the same screens. They use the same sample data." |
| Port 3000 is in use | Stop the demo (Ctrl+C) and run `DEMO_PORT=4000 npm run demo`, then open http://localhost:4000. | "One moment, I'm restarting it on another port." |
| Sign-in fails or a page shows an error | Click **Reset demo** in the banner, then try once more. If it fails again, use the screenshots. | "Let me reset the sample data." |
| The tutor answer doesn't appear | Wait five seconds, then click **Reset demo**, sign in as Learner, and ask again. If it fails again, show `desktop-04-tutor-evidence.png`. | "Here's the same answer, captured earlier, with the evidence open." |
| A judge asks you to type their own question | Explain, don't improvise. | "In the offline demo there are three pre-written replies, so any other question gets the sample answer about variables. The real tutor answers from the course's approved materials using Google Gemini. [TEAM: offer a live staging demo here only if one exists and has been tested]" |
| The laptop dies | Use the phone or tablet screenshots (`phone-*.png`, `tablet-*.png`) from a second device, or the printed slides. | "Let me show you on the phone, which is where most of our learners would use it." |
| You run out of time | Skip the Kiswahili and certificate steps. Go straight to the close. | Close line only. |

---

## What is simulated (say it if asked, and never claim otherwise)

- **AI replies:** pre-written. The demo does not call Google Gemini. Relevance scores and
  excerpts are sample values.
- **People:** synthetic sample accounts ("Amina Juma", "Admin User", "Neema Mentor"). Not real
  users.
- **Courses and materials:** sample courses ("Python for Beginners", "Web Development Basics",
  "Data Basics") and sample excerpts from a "Python handbook".
- **Review list and its numbers** (42 answers, 75% rated helpful, and so on): sample data. Answers
  given and rated during the demo are added on top, and the numbers include them.
- **Roadmap:** pre-made sample data, not generated during the demo.
- **Certificate:** a sample certificate with a sample code.
- **What is real:** the web app itself, its pages, the evidence trail display, the
  Kiswahili text, the themes, and the sign-in flow, built from the same code as the real
  product (with demo-only parts switched on at build time).
