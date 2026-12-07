# BLECA AI: competition pitches

Five scripted pitches for BLECA AI, a product of BLECA SMARTLABS: 30 seconds, 1 minute,
3 minutes, 5 minutes and 10 minutes.

## How to use this file

- Each script is written to be spoken. Word counts assume about 130 words a minute. They count
  only the spoken text, not the stage notes or the `[TEAM: ...]` placeholders.
- Lines that start with **On screen** are stage notes. Do not read them aloud.
- Fill in every `[TEAM: ...]` placeholder before presenting. If you have nothing true to put
  there, delete the sentence. Never replace a placeholder with a guess.
- Screenshots are in `docs/competition/screenshots/`. All data in them is synthetic.
- The live demo runs in offline demo mode (`cd frontend && npm run demo`). Its AI replies are
  pre-written. Say so whenever you show it. See `BLECA_AI_LIVE_DEMO_SCRIPT.md`.

## The core story in one breath

Beginners can't tell a confident wrong answer from a right one. BLECA AI's tutor answers only
from a course's approved materials, shows its evidence, and says plainly when the materials
don't cover a question. Those uncovered questions go back to instructors, so the material
improves. It works in English and Kiswahili, on a phone.

## Facts you may say (all verified in the repository)

| Claim | Source |
|---|---|
| Working MVP: learner roadmaps, lessons, quizzes, grounded AI tutor, mentoring, verifiable certificates, staff tools | README.md |
| English and Kiswahili on every page (Kiswahili not yet reviewed by a native speaker) | frontend/lib/i18n-sw.ts |
| The tutor only uses excerpts with relevance 0.45 or higher, from approved materials in the learner's enrolled courses | backend tutor agent |
| An answer is labelled "From course materials" only if it cites an excerpt the system actually supplied; otherwise "General guidance" | backend tutor agent |
| 412 backend tests and 78 browser test runs pass; accessibility checks in light and dark themes | CI |
| No Critical or High security findings in the 2026-12-07 review; two Medium findings fixed | security review |
| After the data-layer fix, one API worker on a 4-core test machine served 176.6 requests a second at one concurrent user (95th percentile 13 ms), up from 62.5 | docs/competition/evidence/loadtest/ |
| Lighthouse performance score 1.0 on the home page, 0.99 on the AI tutor page (local production build) | docs/competition/evidence/lighthouse_2026-12-07.txt |

## Things you must not say

- No users, pilots, partners, schools, revenue or learning results exist yet. Do not suggest
  otherwise.
- AI answer accuracy, hallucination rate, AI latency and AI cost have **not** been measured.
- The demo's AI replies are pre-written. The people in it (for example "Amina Juma") are synthetic.

---

## 1. The 30-second pitch

**Target:** about 65 words. **Spoken words:** 65.

> **On screen:** title slide, or `desktop-01-landing.png` (hero: "Learn tech skills with an AI
> tutor you can check.").

Beginners learning to code can't tell a confident wrong answer from a right one.

BLECA AI, from BLECA SMARTLABS, fixes that. Its tutor answers only from a course's approved
materials, shows the page it used, and says plainly when the materials don't cover a question.

Those questions go back to instructors, so the course gets better.

It works in English and Kiswahili, on a phone.

[TEAM: state the ask: pilot partners / funding / mentorship]

---

## 2. The 1-minute pitch

**Target:** about 130 words. **Spoken words:** 127.

> **On screen:** `desktop-01-landing.png`.

Picture a learner studying Python on a phone, with no teacher nearby. She asks a chatbot a
question. It answers with total confidence. It might be wrong, and she has no way to tell.

> **On screen:** `desktop-04-tutor-evidence.png` (answer with source and the open evidence trail).

BLECA AI is a learning platform for tech skills, built by BLECA SMARTLABS. It gives each
learner a roadmap from their goals and level. Its tutor answers only from course materials that
staff have approved. Every answer shows the material and page it came from, and how it was
checked. When the materials don't cover a question, it says so.

> **On screen:** `desktop-06-admin-tutor-answers.png`.

Those questions go to the instructors' review list, so they can add material.

It works in English and Kiswahili. Today it is a working, tested product. We have not run a
pilot yet.

[TEAM: add pilot/partner facts if any exist]

[TEAM: state the ask: pilot partners / funding / mentorship]

---

## 3. The 3-minute pitch

**Target:** about 390 words. **Spoken words:** 385.

> **On screen:** title slide.

**The problem (0:00 to 0:45)**

Learning to code on your own is hard. Learning it from a chatbot adds a new problem. Chatbots
sound sure, even when they are wrong. An expert notices. A beginner can't. A confident mistake
costs hours, and it costs trust. Imagine spending an evening on a bug, only to find the
explanation you trusted was invented.

> **On screen:** "Why learners get stuck" (four problems) from the landing page.

There are three more gaps. Most courses use one order for everyone. Teachers never see the
questions their material can't answer, so the gaps stay hidden. And most material assumes
English and a steady connection, which leaves out many learners who think in Kiswahili or
study on a phone with patchy data.

**What we built (0:45 to 1:45)**

> **On screen:** `desktop-04-tutor-evidence.png`.

BLECA AI is a learning platform for tech skills, from BLECA SMARTLABS. A learner fills in a
profile and takes a short placement test. BLECA AI builds a roadmap from real, published
courses, in the right order.

The centre of it is the tutor. When a learner asks a question, the tutor searches only the
approved materials in the courses they're enrolled in. Each excerpt gets a relevance score.
Only excerpts above a set line reach the AI. The answer must cite them. If it doesn't, it is
labelled general guidance, never "from course materials".

Under every answer there's a panel called "How this answer was checked". It shows what the
search found, how relevant each excerpt was, and which ones were cited. So a beginner doesn't
have to trust the tutor. They can check it, and read the page for themselves.

**The loop (1:45 to 2:15)**

> **On screen:** `desktop-06-admin-tutor-answers.png`.

When the materials don't cover a question, or a learner marks an answer not helpful, it goes to
a review list for course staff. Learners aren't named. Staff add material, and the next learner
who asks gets a sourced answer.

**Where we are (2:15 to 2:45)**

It works in English and Kiswahili, on a phone, with recently visited pages available offline.
Learners also get quizzes, mentors, and certificates that anyone can verify online. It's a
working MVP with 412 backend tests and 78 browser test runs. A security review found no
critical or high issues. We have not yet measured the tutor's accuracy, and we have not run a
pilot. Measuring both is our next step.

[TEAM: add pilot/partner facts if any exist]

**The ask (2:45 to 3:00)**

> **On screen:** ask slide.

We are looking for partners to put this in front of real learners, so we can measure what it
actually does for them. Thank you.

[TEAM: state the ask: pilot partners / funding / mentorship]

---

## 4. The 5-minute pitch

**Target:** about 650 words. **Spoken words:** 646.

> **On screen:** title slide.

**Opening (0:00 to 0:30)**

Here's a question for the room. If an AI tutor tells a beginner something wrong, in a calm,
confident voice, how would the beginner know? Usually, they wouldn't. That's the problem
BLECA AI is built around.

**The problem (0:30 to 1:15)**

> **On screen:** landing page section "Why learners get stuck".

We see four gaps for people learning tech skills on their own. First, chatbots sound sure even
when they're wrong, and a beginner can't check them. Second, courses use one order for
everyone, so beginners get lost and others repeat what they know. Third, when a learner gets
stuck at home, the teacher never hears about it, so the gap in the course stays hidden. Fourth,
most material assumes English and a steady connection.

Our first audience is learners in Tanzania and East Africa who study on a phone, along with
the instructors and mentors who teach them. So the whole product is in English and Kiswahili,
works on a small screen, and keeps recently visited pages available offline.

**The solution (1:15 to 2:30)**

> **On screen:** "How it works" (five steps), then `desktop-05-roadmap.png`.

BLECA AI is a learning platform for tech skills, in English and Kiswahili. A learner fills in a
profile and takes a placement test of about ten questions. An AI agent proposes a roadmap. The
system only accepts real, published courses, in prerequisite order. The learner reads lessons,
takes quizzes, can be assigned a mentor, and earns a certificate that anyone can verify
online.

> **On screen:** `desktop-04-tutor-evidence.png`.

The tutor is the part we're proudest of. It searches only approved course materials, from the
learner's own courses. Each excerpt gets a relevance score from zero to one. Only excerpts at
0.45 or above go to the AI, and the AI must cite them. The server accepts a citation only if it
points to an excerpt it actually supplied. No valid citation means the answer is labelled
general guidance.

The learner can open "How this answer was checked" and see every excerpt, its score, where
the line is, and which ones were cited. The labels are words, not just colours, and the panel
works with a keyboard. A beginner doesn't have to take the tutor's word
for anything.

**The loop (2:30 to 3:00)**

> **On screen:** `desktop-06-admin-tutor-answers.png`.

Questions the materials couldn't answer, and answers rated not helpful, go to a review list
for course staff. Learners aren't named. Staff add material, and the course gets better with
every gap a learner finds.

**How it's built (3:00 to 3:45)**

> **On screen:** architecture diagram.

The web app is Next.js, installable on a phone. The API is FastAPI on PostgreSQL. AI is Google
Gemini. Four agents handle profiles, roadmaps, tutoring and grading. The rule is simple: agents
propose, and the system checks and saves. Learner text and course files are treated as data,
never as instructions. AI grades are capped at each question's points, and people review what
the AI can't mark.

Every change runs 412 backend tests and 78 browser test runs, including accessibility checks.
Our latest security review found no critical or high issues, and we fixed the two medium
ones, with tests.
In our load test, one fix to how we read data took one API worker from 62 to 176 requests a
second. Those numbers come from one test machine with synthetic data.

**Honest status (3:45 to 4:10)**

This is a working MVP. We have not run a pilot, and we have no learner results yet. We have
not measured the tutor's accuracy with real questions. Our plan is a test set of real course
questions, then a pilot with one training partner.

[TEAM: add pilot/partner facts if any exist]

**Business and impact (4:10 to 4:40)**

> **On screen:** business model slide.

Our working hypothesis is that institutions pay and learners learn free: training providers,
colleges and skills programmes, paying per learner. That is a hypothesis we'll test in a pilot,
not a result. On impact, we aim at quality education and decent work, and the platform already
records what we'd measure, such as lesson completion, quiz pass rates and how often tutor
answers are grounded.

**Ask and close (4:40 to 5:00)**

> **On screen:** ask slide.

[TEAM: state the ask: pilot partners / funding / mentorship]

If you run a training programme and want to try this with your learners, please talk to us.

A tutor that shows its work, and admits what it doesn't know. Thank you.

---

## 5. The 10-minute pitch (with live demo)

**Target:** about 1,300 words. **Spoken words:** 1,291 (the demo section includes pauses for clicks).

This version includes a live demo in offline demo mode. Start the demo before you go on stage
(see `BLECA_AI_LIVE_DEMO_SCRIPT.md`, "Setup checklist"). Have the learner already signed in on
the dashboard, in a second browser tab, and the landing page in the first tab.

> **On screen:** title slide: "BLECA AI: an AI tutor you can check".

**1. Opening (0:00 to 0:45)**

Good morning. I'd like to start with a small experiment. Think of the last time an AI tool
gave you a wrong answer. You probably caught it, because you already knew the subject.

Now imagine you're a beginner. You're learning Python on your phone, on a bus, with no teacher
nearby. You ask a chatbot a question. It answers in a calm, confident voice. Is it right? You
have no way to know.

That is the problem BLECA AI is built around.

**2. The problem (0:45 to 2:00)**

> **On screen:** problem slide (four gaps).

We see four gaps for people learning tech skills on their own.

One. Chatbots sound sure, even when they're wrong. A beginner can't tell a correct answer from
an invented one. A confident mistake costs hours, and it costs trust in learning itself.

Two. Courses use one order for everyone. Beginners get lost in the middle. People who already
know the basics repeat them.

Three. Teachers never see the questions their material can't answer. When a learner gets stuck
at home, that gap in the course stays hidden from the people who could fix it.

Four. Most material assumes English and a steady connection. Learners who think in Kiswahili,
or study on a phone with patchy data, are left behind.

> **On screen:** "Who is affected" slide.

Our first audience is learners in Tanzania and East Africa who study on a phone. The second
is the people who teach them: instructors, mentors and training programmes.

**3. The insight (2:00 to 2:30)**

> **On screen:** insight slide.

Our insight is simple. A beginner doesn't need a tutor that knows everything. They need a
tutor whose answers they can check. A good teaching assistant has the course book open, looks
things up first, and says "the book doesn't cover that" when it doesn't.

And when the book doesn't cover something, that's useful information. It tells the teacher
exactly where the course needs work. Most AI tutors throw that signal away. We keep it and
send it back to the people who can fix the course.

**4. The solution (2:30 to 3:15)**

> **On screen:** solution slide, then "How it works" (five steps).

BLECA AI is a learning platform for tech skills, from BLECA SMARTLABS, in English and
Kiswahili. A learner fills in a profile and takes a short placement test. An AI agent proposes
a roadmap, and the system only accepts real, published courses in prerequisite order. The
learner works through lessons and quizzes, can be assigned a mentor, and earns a certificate anyone
can verify. And at every step, they can ask the tutor.

Let me show you.

**5. Live demo (3:15 to 6:45)**

> **Timing:** allow about 3 minutes 30 seconds, including clicks.

> **On screen:** browser, landing page, offline demo banner visible.

Before I start, one thing to be clear about. This is our offline demo mode. The data is
synthetic and the AI replies are pre-written, so the demo doesn't depend on the venue's
internet. The banner at the top says so on every page.

> **Action:** in the explainer, click "What is a list?", then "What is blockchain?".

This is our home page. On the right, you can see how the tutor decides. For "What is a list?",
the search finds a page in the Python handbook with high relevance, and the answer cites it.
For "What is blockchain?", nothing in the course comes close. Every excerpt is below the line,
so the tutor says the materials don't cover it.

> **Action:** switch to the signed-in tab, or click Log in, then the "Learner" sample account.
> Show the dashboard.

Now I'm signed in as Amina, a sample learner. Her dashboard shows her course, her progress,
and the next step on her journey.

> **Action:** click Roadmap.

This is her roadmap: Python first, then web development, in order.

> **Action:** click AI Tutor. Click the suggested question "What is a list?".

Now the tutor. I'll ask "What is a list?". The answer comes back with a source: Python
handbook, page 12. It's labelled "From course materials". Underneath, I open "How this answer
was checked". The search found three excerpts. Two were above the line. The answer cites one.
The third was below the line, so the tutor wasn't allowed to use it.

> **Action:** type "What is blockchain?" in the question box and press Enter.

Now "What is blockchain?". The course doesn't cover blockchain. So the answer says that first,
then gives general guidance, with a clear label. The evidence panel shows why: nothing close
enough. That's the honest answer, and it's the one a beginner needs.

> **Action:** click the thumbs-down on that answer, type "I wanted more detail", Send.

Amina can rate an answer not helpful, and say why.

> **Action:** sign out, Log in, "Administrator". Click "Tutor answers".

Now I'm an administrator. This is the review list. It shows answers learners found unhelpful
and questions the course materials didn't cover. Learners aren't named. In this demo the list
shows Amina's rating at the top, with her note; the entries below it are sample data. A staff
member sees the gap, adds material, and the next learner gets a sourced answer.

> **Action:** click "Kiswahili" at the bottom of the sidebar. Then click the theme button
> (sun icon) once to show the dark theme. Switch back to English.

Every page is also in Kiswahili, including the banner and the evidence panel. One honest
note: our Kiswahili text has not yet been reviewed by a native speaker, and that review is on
our list. There's also a dark theme, and both themes pass automated accessibility checks.

> **Action:** open `http://localhost:3000/verify`, enter the sample code
> `BLECA-ABCD-EFGH-JKLM-NPQR`, click Verify.

Last, certificates. When a learner finishes a course, they get a certificate with a code.
Anyone, such as an employer, can check that code on a public page, with no account. This one
is a sample, and it's genuine.

**6. Safeguards (6:45 to 7:30)**

> **On screen:** "AI and safeguards" slide.

So how do we keep the AI honest? Four rules.

The tutor can't claim an answer is from the materials without a citation to an excerpt the
server actually supplied. Roadmaps can only contain real, published courses, in prerequisite
order. AI grades are capped at each question's points, with people reviewing what the AI can't
mark. Those three are checked in code after the AI replies, so a clever prompt can't talk its
way around them. And learner text and course files are wrapped and treated as data, never as
instructions, which reduces the risk of prompt injection.

> **On screen:** architecture slide.

Under the hood, it's a Next.js web app, a FastAPI service and PostgreSQL, with Google Gemini
for text and embeddings. Every AI request is logged with its timing and token use, and each
person has an hourly AI limit. Course files are kept in private storage, and every request
checks who is signed in and what their role allows. Learners can download all their data or
delete their account themselves.

**7. Quality and performance (7:30 to 8:15)**

> **On screen:** performance slide.

Every change runs 412 backend tests and 78 browser test runs, with accessibility checks in
light and dark themes. Our latest security review found no critical or high issues. We fixed
the two medium ones.

On performance, we measured before we optimised. One change to how we read data took one API
worker from 62 to 176 requests a second, on a single test machine with synthetic data. The
home page scores 1.0 on Lighthouse performance.

We also measured where we're slow. Tutor search today compares the question with every excerpt,
one by one. That's fine for a few thousand pages, and we know the next step when courses grow.

What we have not measured yet: the tutor's accuracy and its AI response time. That's next.

**8. Business model and impact (8:15 to 9:10)**

> **On screen:** business model slide, then impact slide.

Our business model is a hypothesis. We think training providers, colleges and skills
programmes would pay per learner, so that learners learn free. Sponsors, such as employers or
donors, could pay for learners who can't. We'll test both in a pilot.

[TEAM: add actual prices or pilot terms if any exist]

On impact, we aim at Sustainable Development Goal 4, quality education, and Goal 8, decent work.
We are not claiming impact yet. The platform already records what we'd measure: how often
answers are grounded, how often they're rated helpful, lesson completion, and quiz pass rates.
In a pilot we'd add a test before and after each course, to see what learners actually gained.

**9. Status and ask (9:10 to 10:00)**

> **On screen:** roadmap slide, then ask slide.

Here's where we stand. BLECA AI is a working, tested product. We have no pilot and no learner
results yet. We'd rather tell you that plainly than show you numbers we can't back up, which
is the same rule we built into the tutor.

[TEAM: add pilot/partner facts if any exist]

Next, we'll build a test set of real course questions to measure the tutor, and run a first
pilot. After that: grouping uncovered questions by topic so staff see the biggest gaps first,
reading scanned PDFs, and using AI to suggest mentors.

[TEAM: introduce the team in one sentence]

[TEAM: state the ask: pilot partners / funding / mentorship]

An AI tutor that shows its work, and admits what it doesn't know. Thank you.
