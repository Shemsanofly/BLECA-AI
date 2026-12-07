/**
 * Offline demo mode (`npm run demo`). The app runs against e2e/mock-server.mjs, which
 * stands in for Supabase Auth and the BLECA API with sample data and pre-written AI
 * replies, so a presentation never depends on a network, a database or an AI service.
 *
 * NEXT_PUBLIC_DEMO_MODE is fixed at build time: in normal builds DEMO is false and the
 * demo-only code below is removed from the bundle.
 */
export const DEMO = process.env.NEXT_PUBLIC_DEMO_MODE === "1";

/** Sample accounts on the mock server (not real people or credentials). */
export const DEMO_PASSWORD = "password123";
export const DEMO_ACCOUNTS = [
  { email: "learner@example.org", role: "learner" },
  { email: "mentor@example.org", role: "mentor" },
  { email: "admin@example.org", role: "admin" },
] as const;

/** Tutor questions with scripted replies on the mock server: one answered from the
 * course materials, one the materials do not cover, and the default. */
export const DEMO_TUTOR_QUESTIONS = ["What is a list?", "What is blockchain?", "What is a variable?"];
