/**
 * Home page copy (English). Kiswahili lives in landing-content-sw.ts and is downloaded only
 * when someone switches language, like the app's own dictionary.
 *
 * Everything here describes what the code actually does. The sample questions, excerpts and
 * relevance scores in `samples` are illustrations and are labelled as such on the page.
 * Plans in `next` are plans, not features. Do not add statistics, partners or testimonials
 * that cannot be backed up.
 */
import type { TutorEvidence } from "@/lib/types";

export interface Sample { question: string; answer: string; grounded: boolean; evidence: TutorEvidence }

const ev = (material_title: string, page_number: number, excerpt: string, similarity: number, cited = false) =>
  ({ material_title, page_number, excerpt, similarity, above_threshold: similarity >= 0.45, cited });
const evidence = (verdict: TutorEvidence["verdict"], rows: ReturnType<typeof ev>[]): TutorEvidence =>
  ({ verdict, threshold: 0.45, retrieved: rows.map((r, i) => ({ rank: i + 1, ...r })) });

export const LANDING_EN = {
  nav: { why: "Why", how: "How it works", evidence: "Evidence", inside: "Under the hood", who: "Who it's for" },
  hero: {
    by: "By BLECA SMARTLABS · English & Kiswahili",
    title: "Learn tech skills with an AI tutor you can check.",
    body: "BLECA AI builds a learning path from your goals and level. Its tutor answers only from your courses' approved materials, shows the page each answer came from, and says plainly when the materials don't cover your question.",
    points: ["Personal roadmap", "Answers with sources", "Works on your phone, even offline"],
  },
  demo: {
    label: "Try it: how the tutor decides",
    pick: "Pick a question",
    sampleNote: "Sample course, excerpts and scores, to show how it works. The real tutor uses your own courses.",
    fromMaterials: "From course materials",
    general: "General guidance",
  },
  samples: [
    {
      question: "What is a list?", grounded: true,
      answer: "A list keeps several values in order, inside square brackets: fruits = [\"mango\", \"banana\"]. The first item is fruits[0].",
      evidence: evidence("grounded", [
        ev("Python handbook", 12, "A list keeps several values in order: fruits = [\"mango\", \"banana\"].", 0.84, true),
        ev("Python handbook", 13, "Items in a list are numbered from 0, so fruits[0] is the first item.", 0.71),
        ev("Python handbook", 4, "A variable is a name that refers to a value.", 0.39),
      ]),
    },
    {
      question: "Is Python faster than C?", grounded: false,
      answer: "The course materials mention Python's speed but don't compare it with C. General guidance: C programs usually run faster; Python is usually quicker to write.",
      evidence: evidence("not_supported", [
        ev("Python handbook", 2, "Python is popular because programs are short and quick to write.", 0.52),
        ev("Python handbook", 31, "Loops over very large lists can be slow; later chapters show faster tools.", 0.47),
        ev("Web basics", 1, "Tags mark up text so the browser knows what each part is.", 0.12),
      ]),
    },
    {
      question: "What is blockchain?", grounded: false,
      answer: "Your course materials don't cover blockchain. General guidance: a blockchain is a shared record that many computers keep in sync, so no single one can quietly change it.",
      evidence: evidence("below_threshold", [
        ev("Databases with SQL notes", 2, "A database stores data in tables made of rows and columns.", 0.31),
        ev("Python handbook", 4, "A variable is a name that refers to a value.", 0.22),
        ev("Web basics", 1, "Tags mark up text so the browser knows what each part is.", 0.17),
      ]),
    },
  ] as Sample[],
  why: {
    title: "Why learners get stuck",
    body: "Learning to code on your own is hard enough. These are the gaps BLECA AI was built to close.",
    items: [
      { title: "Chatbots sound sure, even when they are wrong.", body: "A beginner can't tell a correct answer from an invented one. A confident mistake costs hours, and trust." },
      { title: "One course order for everyone.", body: "Beginners get lost in the middle, while people who already know the basics repeat them." },
      { title: "Teachers never see the questions their material can't answer.", body: "When a learner gets stuck at home, the gap in the course stays hidden from the people who could fix it." },
      { title: "Most material assumes English and a steady connection.", body: "Learners who think in Kiswahili, or study on a phone with patchy data, are left behind." },
    ],
  },
  loop: {
    title: "Every answer comes with its evidence.",
    body: "The tutor works like a careful teaching assistant with the course book open. It looks things up first, and it tells you when the book doesn't say.",
    steps: [
      { title: "You ask in your own words", body: "In English or Kiswahili, about any course you're enrolled in." },
      { title: "It searches approved materials only", body: "Course PDFs that staff have approved, from your own courses. Nothing else." },
      { title: "Each excerpt is scored for relevance", body: "Only excerpts above a set line are given to the AI. The rest are shown to you, but not used." },
      { title: "The answer cites its sources, or says it can't", body: "Grounded answers name the material and page. Anything else is labelled general guidance." },
      { title: "Course staff see what wasn't covered", body: "Questions the materials couldn't answer, and answers rated unhelpful, go to a review list, so the course improves." },
    ],
    closing: "The next learner who asks finds the new material.",
  },
  inside: {
    title: "Under the hood",
    body: "A web app, an API and a database, with AI where it earns its place. Each piece is replaceable and tested.",
    tiers: [
      { name: "Web app", items: ["Next.js, installable on phones", "English and Kiswahili on every page", "Recently opened pages work offline", "Light and dark themes, accessibility-checked"] },
      { name: "API", items: ["FastAPI, checks sign-in and role on every request", "Four AI agents: profile, roadmap, tutor, grading", "Agents propose; the system validates and saves", "Hourly AI limit per person"] },
      { name: "Data and AI", items: ["PostgreSQL for learning records", "Private storage for course PDFs", "Google Gemini for text and embeddings", "Every AI request logged with its timing and token use"] },
    ],
    safeguardsTitle: "Safeguards",
    safeguards: [
      "The tutor can't claim an answer is from the materials without a valid citation.",
      "Roadmaps can only contain real, published courses, in prerequisite order.",
      "Learner text and course files are treated as data, never as instructions to the AI.",
      "AI grades are capped at each question's points; people review what the AI can't mark.",
      "Every change runs backend, database and browser tests, with accessibility and speed checks.",
    ],
  },
  next: {
    title: "What's next",
    body: "Shipped today, and what we plan to build next.",
    nowLabel: "Today",
    now: ["Personal roadmaps from a profile and placement test", "Grounded tutor with citations and an evidence trail", "AI-assisted grading with human review", "Mentoring, verifiable certificates, course analytics"],
    nextLabel: "Planned",
    later: ["Grouping uncovered questions by topic, so staff see the biggest gaps first", "Reading scanned PDFs (text recognition)", "Suggesting mentors from goals and expertise with AI", "Matching learners with projects and internships"],
  },
  team: { title: "The team", body: "BLECA AI is designed and built by BLECA SMARTLABS." },
  footer: { madeBy: "BLECA AI is a product of BLECA SMARTLABS.", explore: "Explore" },
};

export type LandingCopy = typeof LANDING_EN;
