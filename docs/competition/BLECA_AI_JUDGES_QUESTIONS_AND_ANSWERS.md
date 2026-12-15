# BLECA AI: judges' questions and answers

Likely questions from judges, with short, honest answers. Every number here comes from the
repository or from measurements saved in `docs/competition/evidence/` (2026-12-07; page
JavaScript sizes re-measured 2026-12-15 after the Next.js 16 upgrade).

How to use these answers:

- Answer in two to five sentences, then stop. If the honest answer is "we don't know yet",
  say so, then say how you will find out.
- Never add users, pilots, partners, numbers or results that are not in this file. Fill in
  `[TEAM: ...]` placeholders before the event, or leave that point out.
- The demo uses synthetic data and pre-written AI replies. Never describe it as live AI.

## Contents

1. Problem and users (Q1 to Q6)
2. Innovation (Q7 to Q11)
3. AI quality and hallucination (Q12 to Q22)
4. Data, privacy and ethics (Q23 to Q28)
5. Security (Q29 to Q34)
6. Technical architecture and scalability (Q35 to Q41)
7. Performance (Q42 to Q45)
8. Kiswahili and accessibility (Q46 to Q50)
9. Business model and sustainability (Q51 to Q57)
10. Impact and SDGs (Q58 to Q61)
11. Team and execution (Q62 to Q66)
12. Competition and demo (Q67 to Q71)

---

## 1. Problem and users

**Q1. What problem are you solving, in one sentence?**

Beginners learning tech skills with AI help can't tell a confident wrong answer from a right
one. BLECA AI's tutor answers only from a course's approved materials, shows the evidence, and
says plainly when the materials don't cover a question. Those uncovered questions go back to
instructors so the course improves.

**Q2. Who exactly is your user?**

Learners teaching themselves tech skills, mostly on a phone, with a first focus on Tanzania and
East Africa in English and Kiswahili. The second user is course staff: instructors, mentors and
admins who run a training programme. Both are served by the same platform, with different
roles.

**Q3. How do you know these users have this problem?**

The problem comes from our design work and from how general chatbots behave, not yet from
measured user research. We have not run a pilot, and we have no interview or survey data in
this submission. [TEAM: add any interviews, surveys or conversations you have actually held,
with numbers and dates.] Testing the problem with real learners is part of our next step.

**Q4. Why not just use ChatGPT or another general chatbot?**

A general chatbot answers from everything it has seen, with the same confident tone whether it
is right or wrong. BLECA AI's tutor is limited to the approved materials of the learner's own
courses, cites the material and page, and labels anything else as general guidance. It also
sits inside a full course: roadmap, lessons, quizzes, mentors and certificates, with staff
seeing where the materials fall short.

**Q5. Why Tanzania and East Africa?**

That is where BLECA SMARTLABS is focusing, and where Kiswahili and phone-first, patchy-data
learning matter most. The product is in English and Kiswahili on every page and is installable
on a phone. [TEAM: add the team's own connection to this market, if you want to mention it.]

**Q6. What if a learner's course has no materials uploaded?**

The tutor then says so: the answer is labelled general guidance, and the evidence panel
explains that the courses have no indexed materials yet. BLECA AI assumes an organisation
provides the courses and their materials. Learners can't upload course material themselves;
staff upload PDFs and approve them first.

---

## 2. Innovation

**Q7. Retrieval-augmented generation isn't new. What is actually new here?**

Agreed, retrieval itself isn't new. What we add is three things together. First, the server
enforces citations: it only accepts a citation of an excerpt it actually supplied, otherwise
the answer is labelled general guidance. Second, the learner sees the whole check, including
excerpts that were found but not used. Third, the questions the materials couldn't answer go
back to course staff, so the course gets better.

**Q8. What is the "evidence trail"?**

Under every tutor answer there is a panel, "How this answer was checked". It lists each excerpt
the search found, with its rank, material, page, relevance from 0 to 1, whether it passed the
0.45 line, and whether the answer cites it. It is saved with the answer, so it is still there
when the learner reopens the conversation. Answers saved before this feature have no trail.

**Q9. What verdicts can an answer get?**

There are four. "Grounded" means it cites an excerpt above the line, and "no materials" means
nothing is indexed in the learner's courses. "Below the line" means excerpts were found but none
was relevant enough, and "not supported" means relevant excerpts were given to the AI but the
answer didn't cite them. Only "grounded" answers are labelled "From course materials".

**Q10. Won't relevance scores confuse beginners?**

The panel opens with one plain sentence, for example "Answered from your course materials", and
the detail is behind a disclosure the learner can choose to open. Labels are words ("Cited",
"Not cited", "Below the line"), not only colours. We have not yet tested this with learners, so
we don't know how many open it or understand it. That is part of our pilot plan.

**Q11. Couldn't a large company copy this?**

Yes, the technique is not secret, and the code is in a public repository. Our aim is to be the
best fit for a specific group: phone-first learners in English and Kiswahili, and the
programmes that teach them, with the loop back to instructors built in. Whether that is enough
of an advantage is something a pilot will tell us.

---

## 3. AI quality and hallucination

**Q12. How accurate is the tutor?**

We don't know yet, and we won't guess. Accuracy, hallucination rate and answer speed have not
been measured, because the test environment has no AI key and we have no real course questions
from learners yet. Q13 describes the evaluation we plan to run before a pilot.

**Q13. How will you evaluate the AI?**

We will start with a "golden set" of about 20 questions, as our AI guide recommends, and grow
it for each course. Each question has an expected behaviour: the right material and page, or "not covered". We will measure how
often citations point to the right page, how often the tutor wrongly says "not covered", and
how often it answers from outside the materials. We will rerun the set after every prompt or
model change. In a pilot we add learner ratings, staff review of flagged answers, and AI timing
and token use from our logs.

**Q14. Can an answer labelled "From course materials" still be wrong?**

Yes. The server checks that the answer cites an excerpt it supplied, but it doesn't check that
the AI summarised that excerpt correctly. That is why the excerpt itself is shown under the
answer, so the learner can read the source, and why learners can rate an answer not helpful
and staff review those answers.

**Q15. Why is the relevance line at 0.45?**

It is the backend's default setting (`TUTOR_MIN_SIMILARITY`) and can be changed per deployment.
It has not yet been tuned on real learner questions. Tuning it is part of the evaluation in
Q13: too high and the tutor says "not covered" too often; too low and weak excerpts get used.

**Q16. What stops the AI from making up a citation?**

The AI must cite excerpts by their ID, and the backend accepts only IDs of excerpts it actually
gave the AI for that question. An invented or wrong ID is dropped. With no valid citation the
answer is labelled general guidance, never "From course materials".

**Q17. Why give general guidance at all, instead of refusing?**

A flat refusal leaves a beginner stuck. So the tutor first says the materials don't cover the
question, then gives clearly labelled general guidance, and the question goes to the staff
review list. If a partner would rather the tutor declined in that case, we would treat that as
a product decision to discuss; it is not a setting today.

**Q18. Which AI model do you use, and why?**

Google Gemini, through Google's `google-genai` library. The default text model is Gemini 2.5
Flash, and search uses `gemini-embedding-001` (768-number vectors). We chose the cheaper
"flash" tier for every agent in the MVP, to keep cost down, and would only upgrade where
quality demands it. [TEAM: add any other reasons for choosing Gemini.]

**Q19. How do you use AI for grading, and is that fair?**

Multiple-choice questions are graded in code, not by AI. Short and code answers are graded by
AI against the instructor's reference answer, and the points are capped at each question's
maximum. Answers the AI can't mark go to a person, and staff grade them. Feedback that would
repeat a reference answer is withheld, so learners can't trick the grader into revealing it.

**Q20. How do you protect against prompt injection?**

Learner text and course file text are wrapped in tags and declared as data, not instructions.
More importantly, the rules that matter are checked in code after the AI replies: citations must
match supplied excerpts, roadmaps may only contain real published course IDs, and grades are
capped. So even if an injection changed the AI's wording, it couldn't change those outcomes.

**Q21. What happens when the AI service is slow or down?**

Each AI request has a 45-second timeout, and a failure shows the learner a friendly message
asking them to try again, rather than a crash. Tutor answers stream in as they are written, and
the learner can stop an answer part-way. Lessons, multiple-choice quiz marking and
certificates don't depend on the AI.

**Q22. How good are the AI roadmaps?**

The roadmap agent can only propose real, published courses, and prerequisite order is enforced
in code, so a roadmap can't contain an invented course or a course before its prerequisite.
Whether the order and choice actually suit learners has not been measured with real learners
yet.

---

## 4. Data, privacy and ethics

**Q23. What data do you collect about learners?**

Their profile (goals, interests, level), placement and quiz results, lesson progress, tutor
conversations and ratings, mentoring records and certificates. Learners agree to their learning
data being processed when they create their profile. There is a privacy notice in the app.

**Q24. Do learners' questions go to Google?**

Yes. To produce an answer, the learner's question and the selected course excerpts are sent to
Google Gemini. Every AI request is also logged in our database with its input, output, timing
and token use, for debugging and cost control. We have not yet set a retention period for those
logs; that is an open item. [TEAM: state which Gemini plan and data terms apply.]

**Q25. Can a learner delete their data?**

Yes. Learners can download all their data and delete their account from their account page,
without contacting us. After deletion, a still-valid sign-in token for that account is refused;
we fixed a bug where it could re-create the profile.

**Q26. Who can see a learner's questions?**

The learner sees their own conversations. The staff review list and course analytics don't
name learners; analytics show only totals and percentages. Instructors see answers about their
own courses; admins also see questions across all courses. An open item is that some names can
appear in other users' notifications or audit details; we plan to remove them.

**Q27. Do you comply with Tanzania's data protection law?**

[TEAM: state whether a legal review has been done, and its outcome.] We have built the
technical basics (consent, privacy notice, data export, account deletion, private file storage),
but we do not claim legal compliance without a review.

**Q28. What are the ethical risks, and how do you handle them?**

The main risks are learners trusting a wrong answer, unfair AI grading, and over-reliance on
the tutor. We handle them by showing the evidence, labelling general guidance, capping AI
grades and sending what the AI can't mark to people, and keeping instructors and mentors in the
loop. None of these has been tested with real learners yet.

---

## 5. Security

**Q29. Has the platform been security tested?**

Yes, internally: an OWASP-style review of the code and configuration on 2026-12-07, plus
dependency scans. `npm audit` found 0 vulnerabilities in production dependencies, `pip-audit`
found none known, and no secrets were found in the git history. It was not an external
penetration test. [TEAM: add any external review if one happens.]

**Q30. What did the review find?**

No Critical or High findings. Two Medium findings were fixed with tests: instructors could open
written answers from courses they don't teach, and a deleted account's still-valid token could
re-create its profile. Several Low findings were also fixed, including how rate limits identify
a client behind a proxy, a cap on AI reply length, a limit on request size, and AI grading
feedback that could repeat a reference answer.

**Q31. What is still open?**

At category level: rate limits are kept per server process rather than shared, and there is no
overall AI spending cap; staff can approve their own uploaded materials; quizzes can be retaken
without limit; some names appear in other users' notifications or audit details; a role change
takes up to 60 seconds to apply. There are also several hardening items, such as tighter content
security policy and pinning Python dependency versions.

**Q32. How do sign-in and permissions work?**

Sign-in uses Supabase Auth. The API verifies each token on the server and checks the person's
role (admin, instructor, mentor or learner) on every route. Learner routes check that the data
belongs to the learner, and the tutor checks that the learner is enrolled in the course.

**Q33. How do you stop someone running up your AI bill?**

Each person has an hourly AI limit (60 requests by default, counting requests still running),
each AI reply has an output cap, and each request has a 45-second timeout. The gap is that these
limits are per server process, and there is no overall spending cap yet. Both are on our list
before running more than one server.

**Q34. Are file uploads safe?**

Only staff can upload, and only PDFs within a size limit. Files are kept in a private storage
bucket, not a public URL. Request bodies are capped before they are read. Materials must be
approved before the tutor uses them, although today staff can approve their own uploads.

---

## 6. Technical architecture and scalability

**Q35. Walk us through the architecture.**

A Next.js 16 web app (React 19, TypeScript), installable on a phone, hosted on Vercel. A FastAPI
service in Python 3.12 on Render, on PostgreSQL. Supabase handles sign-in and private PDF
storage. Google Gemini provides text and embeddings. Four AI agents (profile, roadmap, tutor,
grading) return structured proposals that the service checks before saving.

**Q36. How does the tutor search work, and will it scale?**

Course PDFs are split into excerpts, and each is stored with a 768-number embedding. A question
is embedded and compared with every approved excerpt in the learner's enrolled courses. Today
that comparison is exact and runs through every excerpt, so time grows with the number of
excerpts: about 1.4 seconds at 5,000 excerpts in our original benchmark. We made the comparison
about twice as fast; the next step is an approximate index (pgvector with HNSW) and filtering
by course before scoring.

**Q37. How many users can it support?**

We don't know for production yet. On a single 4-core test machine with synthetic data, one API
worker served 131 requests a second with 10 users at once, and four workers served 471.5. The
production setup today runs one worker. Our recommendations are two or more workers, connection
pooling, and a shared rate-limit store when running more than one server.

**Q38. Can several institutions use one deployment?**

Not yet. Today each deployment serves one organisation, with instructors limited to their own
courses. Serving many institutions would need an organisation ID on courses, enrolments and
materials, per-organisation admins, search limited to each organisation, and per-organisation
AI budgets. That is planned, not built.

**Q39. How do you change the database safely?**

Fourteen numbered SQL migrations are applied by our own runner on every deploy. It takes a lock
so two servers can't run it at once, and it is safe to run twice. CI applies all migrations to a
fresh database twice on every change, and a health endpoint reports any pending migrations.

**Q40. How do you know it works?**

412 backend tests pass, including PostgreSQL integration tests. 78 Playwright browser test runs
pass on desktop and mobile, with accessibility checks in light and dark themes and a check for
security-policy violations on every test. CI also runs lint, type checks, dependency audits,
Lighthouse checks and page-size budgets.

**Q41. What does it cost to host?**

[TEAM: supply actual monthly hosting costs, if any have been paid.] The services are Vercel,
Render, Supabase and Google Gemini. We have not measured the AI cost per learner yet; every AI
request logs its token use, so a pilot will give us that number.

---

## 7. Performance

**Q42. How fast is it?**

On our test machine, after fixing how the API reads data, one worker went from 62.5 to 176.6
requests a second with one user (95th percentile 73 ms to 13 ms), and from 43.1 to 131.0 with
10 users (95th percentile 1,009 ms to 185 ms). The home page scores 1.0 on Lighthouse
performance and the AI tutor page 0.99. These are local measurements with synthetic data and no
AI calls.

**Q43. What did you change to get that improvement?**

We measured first. The learner profile request was running about 61 database queries, because
nested data was read one row at a time and table relationships were looked up on every call.
We batched the nested reads and cached the relationships. That request's median time fell from
68.6 ms to 11.4 ms.

**Q44. How long does a tutor answer take?**

We haven't measured it, because our test environment has no AI key. The answer streams in as it
is written, so learners see text before it finishes, and there is a 45-second timeout. Measuring
AI speed and cost is part of the evaluation in Q13.

**Q45. Will it work on a cheap phone with slow data?**

We designed for it but have not tested on real devices or real 3G networks. The home page's
JavaScript is 166.0 kB against a 168 kB budget, and the tutor page 197.6 kB against 200 kB,
enforced in CI. Recently visited pages open without a connection. Testing on real phones and
networks is part of the pilot.

---

## 8. Kiswahili and accessibility

**Q46. How good is the Kiswahili?**

Every page has Kiswahili text, including the evidence panel and the demo banner. It has not yet
been reviewed by a native speaker, so there will be mistakes. A native-speaker review is on our
list before any pilot. [TEAM: update if a review has happened.]

**Q47. Can the tutor answer in Kiswahili?**

Yes. The tutor is told to reply in the learner's preferred language, English or Kiswahili. If a
learner asks in Kiswahili about English materials, the search has to match across languages;
we have not measured how well that works. That will be part of our test set.

**Q48. Are there courses in Kiswahili?**

Each course has a language, English or Kiswahili, so staff can publish courses in either. The
content itself comes from the institutions that use BLECA AI. Scanned PDFs (images of pages)
can't be read yet; text recognition is planned.

**Q49. Is it accessible?**

Every browser test runs automated accessibility checks (axe) in light and dark themes. The
evidence panel works with a keyboard and never uses colour as the only signal. There is a light
and dark theme, or the app can follow the device. [TEAM: add results of any manual
screen-reader testing, if done; we do not claim it.]

**Q50. Does it work offline?**

Partly. It installs on a phone, and recently visited pages open without a connection. Asking
the tutor, submitting quizzes and anything that saves data still needs a connection.

---

## 9. Business model and sustainability

**Q51. How will you make money?**

We have no revenue yet, so this is a hypothesis. We think institutions (training providers,
colleges and skills programmes) would pay per learner, so learners use it free. Employers or
donors could sponsor places for learners who can't pay. A pilot would test whether anyone pays
and how much. [TEAM: add actual prices or terms, if any.]

**Q52. Why would an institution pay?**

Because the product already includes what a programme needs: a course editor, publishing
checks, a review list of weak tutor answers, course analytics, AI grading with human review,
mentoring and verifiable certificates. That is our hypothesis; we have not tested willingness
to pay.

**Q53. What does it cost to serve one learner?**

We don't know yet. The main costs are AI requests, hosting and support. Every AI request logs
its token use, and each learner has an hourly AI limit, so a pilot will give us a measured cost
per learner.

**Q54. Who are your competitors?**

General AI chatbots, tools that answer from your own documents, and learning platforms. Our
difference is the combination: a tutor limited to a course's own materials with visible
evidence, the loop back to instructors, a roadmap, mentors and verifiable certificates, in
English and Kiswahili on a phone. Don't claim we are the only AI that cites its sources:
NotebookLM and others do.

If asked for names:

- **ChatGPT and Google Gemini** (study and guided-learning modes): free or cheap, already on
  learners' phones, good in Kiswahili. They answer from the whole internet, not from a course,
  and no teacher sees what the learner asked. This is the biggest real threat; Q4 covers it.
- **Google NotebookLM**: answers only from documents you upload, with citations. The closest
  match to our evidence trail, but a personal tool, not a course: no placement, roadmap,
  quizzes, mentors or certificates, and no view for staff.
- **Khanmigo (Khan Academy)**: an AI tutor inside Khan Academy's own lessons, mostly school
  level. A training provider can't run its own courses through it.
- **Coursera, Udemy, edX**: large global catalogues and recognised certificates, built for a
  global audience and priced for global markets.
- **ALX Africa, Moringa School**: strong African tech-training brands with cohorts and job
  links. People-run programmes rather than AI-grounded self-study.
- **Shule Direct**: trusted Tanzanian e-learning, focused on secondary-school content rather
  than adult tech skills.
- **Moodle, Google Classroom**: what training centres already use to host courses. No grounded
  tutor and no loop from learners' questions back to staff. BLECA AI could sit alongside them.
- **Twiga**: a WhatsApp teaching assistant for teachers in Tanzania. See Q55.

[TEAM: these descriptions are from general knowledge as of December 2026. Check each against
the product's current website before naming it to judges.]

**Q55. How do you compare with a WhatsApp assistant like Twiga?**

Twiga helps teachers in Tanzania on WhatsApp: it answers subject questions, finds content in
their textbooks and creates exercises. It serves teachers and school textbooks; we serve
learners building tech skills and the training providers who run their courses, so we are
closer to complements than rivals. WhatsApp's reach is a real advantage: nothing to install,
little data, already familiar. But a chat thread can't hold a whole course: progress, a
roadmap, quizzes, mentors, verifiable certificates, and staff tools such as the list of
questions the material couldn't answer. A WhatsApp channel for the tutor is a possible next
step, but it does not exist today; don't present it as a feature.

[TEAM: this description comes from Twiga's own greeting message. Check its current features
before naming it.]

**Q56. Is it open source?**

The repository is public on GitHub. It does not yet have a licence file, so it is not formally
open source. [TEAM: decide and state the licence.]

**Q57. How will you keep going after the competition?**

[TEAM: state your plan and any funding or partners you actually have.] Our next steps are
technical (measure the tutor, native Kiswahili review, scaling work) and a first pilot to test
both impact and willingness to pay.

---

## 10. Impact and SDGs

**Q58. What impact have you had so far?**

None measured yet. We have a working, tested product but no pilot, no real users and no
learning-outcome data. [TEAM: add pilot/partner facts if any exist.] We'd rather say that than
show numbers we can't back up.

**Q59. Which SDGs does this address?**

Mainly SDG 4, quality education, and in particular target 4.4: more young people and adults
with skills for work. Also SDG 8, decent work, target 8.6 on young people not in education,
employment or training, and SDG 10, reduced inequalities, through learning in Kiswahili on a
phone. These are aims, not achieved results.

**Q60. How will you measure impact?**

The platform already records, as totals without names: how often tutor answers are grounded,
helpful and not-helpful ratings, weekly enrolments and completions, the share of learners who
finish each lesson, quiz pass rates and certificates issued. In a pilot we would add a test
before and after each course, a comparison group if the partner agrees, and follow-up on
employment or further study. [TEAM: name a partner who could help with evaluation, if any.]

**Q61. Could BLECA AI cause harm?**

It could, if learners trusted a wrong answer, if AI grading were unfair, or if data were
misused. Our design response is to show evidence, label general guidance, keep people in the
loop for grading, avoid naming learners in staff reports, and let learners export or delete
their data. We will watch for harm in a pilot through ratings, staff review and learner
feedback.

---

## 11. Team and execution

**Q62. Who is on the team?**

[TEAM: supply names, roles and relevant experience.] BLECA AI is a product of BLECA SMARTLABS.
[TEAM: one line about the organisation.]

**Q63. How was it built? Did you use AI tools?**

[TEAM: answer in your own words, including who reviewed the code and made the product
decisions.] For the record, the public git history shows that most commits were written with an
AI coding assistant and are marked as co-authored. Every change runs the same automated tests
and CI checks.

**Q64. What did you build most recently?**

[TEAM: confirm which work falls within the competition period.] The most recent work added the
evidence trail, the offline demo mode, a rebuilt home page, the data-layer speed-up and several
security fixes, each with tests. The commit history on the branch `claude/sweet-mccarthy-zaqhiz`
shows each change.

**Q65. What will you do in the next six months?**

[TEAM: add dates and owners.] In order: measure the tutor with a real question set; get the
Kiswahili reviewed by native speakers; close the open security items, especially shared rate
limits and an AI spending cap; move search to an approximate index; and run a first pilot.
Planned features after that are grouping uncovered questions by topic, reading scanned PDFs,
and AI mentor suggestions.

**Q66. What is your biggest risk?**

That we haven't yet tested the product with real learners, so we don't know if it changes
learning outcomes or if institutions will pay. A second risk is content: the tutor is only as
good as the materials partners upload. The third is AI cost at scale, which we haven't
measured. A pilot addresses all three.

---

## 12. Competition and demo

**Q67. Was the demo using live AI?**

No. It was our offline demo mode: synthetic data and pre-written AI replies, so it doesn't
depend on the venue's internet. A banner on every page says so. The real system uses Google
Gemini and the course's own approved materials; the same web app code renders both.

**Q68. What would happen if I typed my own question in the demo?**

The demo has three pre-written replies, chosen by words in the question: one about lists, one
about blockchain, and a default about variables. Any other question gets the variables answer.
[TEAM: offer a live staging demo only if one exists and has been tested.]

**Q69. Can we try it ourselves?**

Yes. The repository is public. From the `frontend` folder, run `npm ci` and `npm run demo`,
then open http://localhost:3000 and use the one-click sample accounts on the login page. It
needs Node.js 20, and once installed it runs without any cloud services. [TEAM: add a hosted demo link, if any.]

**Q70. Where is the evidence for your numbers?**

Load-test output is in `docs/competition/evidence/loadtest/`, Lighthouse results in
`docs/competition/evidence/lighthouse_2026-12-07.txt`, page JavaScript sizes in
`docs/competition/evidence/frontend_next16_2026-12-15.txt`, and screenshots in
`docs/competition/screenshots/`. The test counts come from the CI runs. The test conditions
(one 4-core machine, synthetic data, no AI calls) are written alongside the numbers.

**Q71. Were the screenshots real users?**

No. All screenshots use synthetic test data, including names such as "Amina Juma", the courses,
and the counts and ratings on the staff page. The tutor answers and scores in them are
pre-written scenarios, not output from a live AI model.
