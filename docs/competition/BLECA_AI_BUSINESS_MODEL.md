# BLECA AI: business model hypotheses

Date: 2026-12-07. Organisation: BLECA SMARTLABS.

**Read this first.** Everything in this document is a hypothesis to test. BLECA AI has no paying
customers, no pilots, no partners and no revenue today, and no prices have been charged. Numbers in
the unit-economics section are illustrative placeholders to show how the model works, not
forecasts. Items marked `[TEAM: confirm]` or `[TEAM: supply]` need information only the team has.

## 1. What is being sold

A learning platform for practical tech skills that an organisation or an individual can use in
English or Kiswahili, on a phone, with:

- a personal roadmap from a short profile and placement assessment;
- lessons, quizzes, mentoring and verifiable certificates;
- an AI tutor that answers only from the organisation's approved course materials, shows the
  evidence for every answer, and sends uncovered questions back to course staff;
- staff tools: course editor, review queue, course analytics, human grading.

The product is built (see `BLECA_AI_PRD.md` for what is Shipped and what is Planned). What has not
been tested is whether anyone will pay for it, who, how much, and through which channel.

## 2. Context (external statistics)

Only figures from the World Bank's World Development Indicators are used here, retrieved through the
World Bank API on 2026-12-07. They describe the setting; they are not evidence of demand for BLECA AI.

| Indicator | Value | Source (accessed 2026-12-07) |
| --- | --- | --- |
| Individuals using the Internet, Tanzania, 2024 | 31.2% of population | World Bank WDI `IT.NET.USER.ZS` (data from ITU): https://data.worldbank.org/indicator/IT.NET.USER.ZS?locations=TZ (queried via https://api.worldbank.org/v2/country/TZA/indicator/IT.NET.USER.ZS?format=json) |
| Individuals using the Internet, Sub-Saharan Africa, 2025 | 35.7% of population | World Bank WDI `IT.NET.USER.ZS`: https://data.worldbank.org/indicator/IT.NET.USER.ZS?locations=ZG (queried via https://api.worldbank.org/v2/country/SSF/indicator/IT.NET.USER.ZS?format=json) |
| Mobile cellular subscriptions, Tanzania, 2024 | 126.6 per 100 people | World Bank WDI `IT.CEL.SETS.P2` (data from ITU): https://data.worldbank.org/indicator/IT.CEL.SETS.P2?locations=TZ (queried via https://api.worldbank.org/v2/country/TZA/indicator/IT.CEL.SETS.P2?format=json) |
| Population aged 0 to 14, Tanzania, 2025 | 42.3% of population | World Bank WDI `SP.POP.0014.TO.ZS`: https://data.worldbank.org/indicator/SP.POP.0014.TO.ZS?locations=TZ (queried via https://api.worldbank.org/v2/country/TZA/indicator/SP.POP.0014.TO.ZS?format=json) |

How we read these, cautiously: most people in Tanzania are not yet online, while mobile
subscriptions exceed one per person (subscriptions count SIM cards, not people or smartphones). A
large young population will reach working age over the coming years. This supports two design
choices already made (phone-first, light pages that work offline once visited) and one
hypothesis (that institutions reaching learners in person will be an important channel, because
many learners are not yet online on their own). It does not tell us how many people want to learn
tech skills, can pay, or would use BLECA AI.

## 3. Customer segments

| Segment | Who | Their likely job to be done (hypothesis) | Who pays (hypothesis) |
| --- | --- | --- | --- |
| S1. Individual learners | Young people and career changers learning coding, web or data basics, mostly on phones | Learn a job-relevant skill in an order that fits them, get unstuck without a teacher present, prove completion | The learner, a family member, or nobody (free tier) |
| S2. Training centres and bootcamps | Private providers running short tech courses | Support learners between classes, see where the course loses people, issue verifiable certificates | The centre, per seat or per cohort |
| S3. Universities and TVET colleges | Departments teaching programming and ICT | Supplement large classes; give every student a tutor tied to the department's own materials | The institution, by licence; possibly a donor-funded programme |
| S4. NGOs, foundations and employers | Organisations funding digital-skills or upskilling programmes | Run a cohort with evidence of progress and completion; reach learners outside cities | The sponsor, per sponsored learner or per cohort |

Which segment comes first is the most important open question. The current product is
single-tenant (one organisation per deployment), which suits S2 to S4 if each gets its own
deployment, and suits S1 if BLECA SMARTLABS runs one public deployment with its own courses.

## 4. Value propositions by segment

| Segment | Value proposition (to test) | Product feature that delivers it | Status |
| --- | --- | --- | --- |
| S1 | "A tutor you can check, in your language, on your phone" | Evidence trail, Kiswahili, PWA offline pages | Shipped |
| S1 | "Start where you are, not page one" | Placement assessment and AI roadmap | Shipped |
| S1 | "A certificate an employer can verify" | Public verify page | Shipped |
| S2, S3 | "Your materials, your tutor": answers come only from what your staff approved | Grounded retrieval, approval step, citations | Shipped |
| S2, S3 | "See what your course does not cover" | Tutor review queue, course analytics | Shipped |
| S2, S3 | "Less marking of routine answers" | AI grading of short answers with human fallback | Shipped |
| S3, S4 | "Reports for funders without exposing individuals" | Aggregate analytics (no names) | Shipped (exportable funder reports: Planned) |
| S2 to S4 | "Your own space, admins and budget" | Multi-tenancy | Planned |

## 5. Channels (hypotheses)

| Channel | Segment | Why it might work | First test |
| --- | --- | --- | --- |
| Direct partnerships with training centres and colleges | S2, S3 | Institutions already gather learners and own course material | One no-cost pilot cohort [TEAM: supply candidate institutions] |
| Programmes funded by NGOs, foundations or employers | S4 | Sponsors pay for outcomes and reporting | Proposal to one programme [TEAM: supply] |
| Public web app with free courses | S1 | Low cost to acquire learners if content is useful; certificates are shareable | Publish 1 to 2 free courses; track sign-ups to completion |
| Competitions, hackathons, university clubs | S1, S3 | Visibility with the target age group | [TEAM: list events] |
| Mobile-first sharing (certificate links, messaging apps) | S1 | Certificates have a public verify link | Measure verify-page visits per certificate |

## 6. Revenue options (to test, none in use)

| Option | How it would work | Fits | Risks |
| --- | --- | --- | --- |
| R1. Freemium for individuals | Free roadmap, lessons and a monthly tutor allowance; paid tier for more tutor use, extra courses or certificates | S1 | Low willingness or ability to pay; payments need mobile money integration (not built) |
| R2. Institutional licence per active seat | Institution pays per learner active in a term; includes their own courses, staff tools and tutor | S2, S3 | Procurement cycles; needs per-institution deployment or multi-tenancy |
| R3. Sponsored cohorts | Sponsor pays a fixed fee per cohort or per enrolled learner; learners use it free | S4 | Grant-dependent; reporting obligations |
| R4. Setup and content services | Fee to convert an institution's material into courses, quizzes and approved PDFs | S2 to S4 | Labour-intensive; does not scale on its own |
| R5. Certificate verification for employers | Paid bulk or API verification | Later | Small until certificates are widely held |

No price has been set. [TEAM: supply any price discussions held, or leave as untested.]

## 7. Cost drivers

| Driver | What drives it | What we know | What is unknown |
| --- | --- | --- | --- |
| AI usage (Google Gemini) | Tutor questions (embedding plus generation), roadmap and profile runs, AI grading, PDF indexing (embeddings) | Text model default `gemini-2.5-flash`, embeddings `gemini-embedding-001`; per-user hourly limit 60 runs; output cap 8,192 tokens per reply (thinking tokens count); every run's tokens are logged in `ai_agent_runs` | Real tokens per answer, answers per learner per month, cost per learner. **Not measured** (no key in the test environment). Current prices: [TEAM: confirm from Google's pricing page, https://aistudio.google.com/docs/pricing, for the tier used] |
| Hosting | API on Render, frontend on Vercel, Supabase (auth and PDF storage), PostgreSQL | Load test: one API worker on a 4-vCPU machine served 131 to 177 requests a second on a read-only mix after the data-layer fix (no AI endpoints) | Actual plans and monthly bills [TEAM: supply hosting costs actually paid] |
| Support | Learner and staff questions, account issues | Self-service password reset, data export and deletion already reduce some support | Volume per learner |
| Content | Writing and maintaining courses, quizzes, approved PDFs; licensing third-party material | Staff editor and review queue exist | Who writes content and at what cost [TEAM: supply] |
| Language review | Native Kiswahili review of interface and AI replies | Not done yet | Reviewer cost |
| Compliance | Privacy review, data-protection obligations | Privacy notice, export and deletion built | Legal review cost [TEAM: confirm] |

Note on data use: Google's pricing page shows, per model and tier, whether content is "used to
improve our products"; for `gemini-embedding-001` it lists "Yes" for the free tier and "No" for
the paid tier (https://aistudio.google.com/docs/pricing, accessed 2026-12-07). Because learner
questions are sent to the model, a pilot with real learners should use a tier whose terms the team
has checked. [TEAM: confirm tier and terms.]

## 8. Unit-economics template

This is a template. Fill the inputs from pilot data. The example column uses **illustrative
placeholder values chosen only to show the arithmetic**; they are not measured, quoted or charged
prices, and must not be presented as forecasts.

### 8.1 Inputs

| Symbol | Input | Source once measured | Illustrative placeholder |
| --- | --- | --- | --- |
| `Q` | Tutor questions per active learner per month | `tutor_messages` | 40 |
| `Tin` | Average input tokens per tutor answer (prompt, excerpts, history) | `ai_agent_runs` | 3,000 |
| `Tout` | Average output tokens per tutor answer, including thinking | `ai_agent_runs` | 800 |
| `Pin` | Model price per input token | Google pricing page | `p_in` [TEAM: confirm] |
| `Pout` | Model price per output token | Google pricing page | `p_out` [TEAM: confirm] |
| `E` | Embedding cost per question | Google pricing page | `p_emb` [TEAM: confirm] |
| `O` | Other AI cost per learner per month (roadmap, grading, indexing share) | `ai_agent_runs` | `o` |
| `H` | Hosting cost per month | Invoices | `h` [TEAM: supply] |
| `N` | Active learners per month | Product data | 500 |
| `S` | Support and content cost per month | Team records | `s` [TEAM: supply] |
| `P` | Price per active seat per month (R2) or per sponsored learner (R3) | Market test | `p` (untested) |
| `F` | Payment and transaction fees as a share of price | Provider terms | `f` [TEAM: confirm] |
| `CAC` | Cost to acquire one paying institution or learner | Sales records | `c` |
| `L` | Average months a seat stays active | Product data | `l` |

### 8.2 Formulas

```text
AI cost per learner per month   A  = Q x (Tin x Pin + Tout x Pout + E) + O
Hosting cost per learner        Hl = H / N
Support and content per learner Sl = S / N
Cost to serve one learner       C  = A + Hl + Sl
Contribution per learner        M  = P x (1 - F) - C
Contribution margin             m  = M / P
Lifetime contribution           LTV = M x L
Payback (months)                PB = CAC / M
Break-even active learners      N* = (H + S) / (P x (1 - F) - A)     (fixed costs over per-learner margin)
```

Worked example with the placeholders above, for the AI token volume only:
`Q x Tin = 40 x 3,000 = 120,000` input tokens and `Q x Tout = 40 x 800 = 32,000` output tokens per
learner per month. Multiply by the confirmed prices to get `A`. The per-user hourly limit (60 runs)
caps the worst case per learner; a global spend cap is Planned.

### 8.3 What to measure first

1. Real `Tin`, `Tout` and `Q` from `ai_agent_runs` in a pilot (the logging already exists).
2. Whether answers stay useful if fewer excerpts or a shorter history are sent (lowers `Tin`).
3. Whether a cheaper model tier keeps grounding quality (measured with the golden set).

## 9. Go-to-market phases

| Phase | Goal | Activities | Exit test |
| --- | --- | --- | --- |
| 0. Competition (now) | Show the product and the evidence loop | Offline demo, documents, screenshots | [TEAM: competition outcome] |
| 1. Pilot readiness | A deployment that can carry real learners safely | Deploy migrations 012 to 014; native Kiswahili review; golden set with a live key; privacy review; real course PDFs | Checklist in `BLECA_AI_FINAL_READINESS_CHECKLIST.md` complete |
| 2. Free pilot with one institution | Learn whether the loop helps learners and staff | One cohort, one or two courses, agreed metrics (PRD section 9) | Learners use the tutor repeatedly; staff act on the review queue; AI cost per learner known |
| 3. Paid or sponsored cohort | Test willingness to pay | Offer R2 or R3 to the pilot institution or a sponsor | A signed agreement at a price that covers cost to serve |
| 4. Repeatable offer | Several institutions | Multi-tenancy or deployment per institution; onboarding playbook; content services | Contribution margin positive at the observed `A` |
| 5. Regional | East Africa, then wider | Additional languages only where reviewers exist | [TEAM: decide] |

## 10. Risks

| Risk | Effect | Mitigation (existing or planned) |
| --- | --- | --- |
| Low ability to pay among individual learners | R1 earns little | Lead with institutional and sponsored models (R2, R3) |
| AI cost per learner higher than any price | Negative margin | Measure first; per-user limits exist; global spend cap and cheaper tiers Planned |
| Dependence on one AI provider | Price or terms change | Agents call the model through one module (`backend/app/agents/llm.py`); swapping providers is contained but not tested |
| Connectivity and devices | Tutor needs a connection | Offline pages for visited content; light pages; tutor offline is not possible |
| Kiswahili quality | Learners lose trust | Native review before any Kiswahili pilot |
| Content supply | Tutor is only as good as approved material | Review queue shows gaps; content services (R4) |
| Wrong answers despite grounding | Harm to learners and reputation | Evidence trail, labels, ratings, staff review; golden set Planned |
| Data protection obligations | Legal exposure | Privacy notice, export, deletion built; legal review [TEAM: confirm applicable law and reviewer] |
| Single-tenant architecture | Each institution needs its own deployment | Multi-tenancy Planned |
| Small team capacity | Slow pilots and support | [TEAM: supply team size and roles] |
| Procurement cycles at universities and TVET | Slow revenue | Start with training centres or sponsored cohorts |

## 11. SDG alignment

This section explains how the product's design relates to each goal. It does **not** claim any
impact: no learner has used BLECA AI in a pilot yet.

| SDG | How BLECA AI relates (design intent) | What would show contribution |
| --- | --- | --- |
| SDG 4 Quality Education | Personal roadmaps; a tutor tied to approved course materials with checkable sources; feedback to teachers about gaps in materials | Completion rates, score gains between placement and course quiz, grounded-answer quality |
| SDG 8 Decent Work and Economic Growth | Practical tech skills and certificates an employer can verify without an account | Certificates verified by third parties; learners reporting work or study outcomes (with consent, follow-up survey) |
| SDG 9 Industry, Innovation and Infrastructure | Builds local capacity in digital skills; a responsible-AI design (grounding, evidence, human review) that can be inspected | Number of courses and institutions using the platform; open documentation of the method |
| SDG 10 Reduced Inequalities | Kiswahili interface and replies; phone-first; offline pages; light pages for limited data | Share of learners using Kiswahili; share on phones; completion gaps between groups (only with consent) |
| SDG 5 Gender Equality (only where justified) | Nothing in the product targets gender specifically today. It becomes relevant if a pilot partner runs programmes for women and girls in tech | Participation and completion by gender, collected only with consent and only if a partner programme asks for it. Gender is not collected now |

## 12. Impact-measurement plan

| Step | What | Tool | Status |
| --- | --- | --- | --- |
| 1 | Agree outcome metrics and targets with the pilot partner before launch | PRD section 9 | Planned |
| 2 | Baseline: placement scores and self-reported goals at sign-up | Existing profile and placement | Shipped (collection) |
| 3 | Engagement: lessons finished, tutor use, verdict mix | Course analytics, `tutor_messages.evidence` | Shipped (collection) |
| 4 | Learning: score change from placement to course quiz on matched skills | Assessment results | Shipped (collection); analysis Planned |
| 5 | Loop: days from uncovered question to new approved material; repeat questions that become grounded | Review queue, materials, evidence | Planned (analysis) |
| 6 | Quality: reviewer sample of grounded answers, Kiswahili reviewer ratings | `docs/AI_PILOT_CHECKLIST.md` | Planned |
| 7 | Outcomes after the course: work, study or project, by voluntary follow-up survey | Not built | Planned |
| 8 | Report only aggregates; no individual is named; consent recorded | Privacy notice | Planned [TEAM: confirm consent wording] |

Evaluation design: a single cohort without a comparison group cannot show that BLECA AI caused any
change. If a partner agrees, compare cohorts with and without the tutor, or before and after it is
introduced, and say so plainly in any report.

## 13. What the team must supply

- [TEAM: supply] BLECA SMARTLABS details: location, legal status, team size and roles.
- [TEAM: supply] Candidate pilot institutions or sponsors, only once they have agreed to be named.
- [TEAM: confirm] Gemini tier, current prices and data-use terms.
- [TEAM: supply] Hosting costs actually paid.
- [TEAM: confirm] Applicable data-protection law and who reviews the privacy notice.
- [TEAM: supply] Any funding received, and its conditions.
