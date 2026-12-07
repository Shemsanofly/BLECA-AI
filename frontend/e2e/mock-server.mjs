// Stand-in for Supabase Auth and the BLECA API, used by the Playwright tests.
// One in-memory dataset; POST /__reset restores it between tests.
import http from "node:http";

const PORT = Number(process.env.MOCK_PORT || 54321);
const PASSWORD = "password123";

const USERS = {
  "learner@example.org": { id: "11111111-1111-4111-8111-111111111111", token: "learner-token", name: "Amina Juma", roles: ["learner"] },
  "admin@example.org": { id: "22222222-2222-4222-8222-222222222222", token: "admin-token", name: "Admin User", roles: ["admin"] },
  "mentor@example.org": { id: "44444444-4444-4444-8444-444444444444", token: "mentor-token", name: "Neema Mentor", roles: ["mentor"] },
};
const byToken = (token) => Object.entries(USERS).find(([, u]) => u.token === token || `${u.token}-refresh` === token);

let db;
function reset() {
  // People who signed up during a test are forgotten.
  for (const [email, u] of Object.entries(USERS)) if (u.fresh) delete USERS[email];
  db = {
    // The first-run state of whoever signs up: no profile, placement or roadmap yet.
    fresh: { profile: null, placement: false, roadmap: false, enrolled: new Set() },
    courses: [
      { id: "c1", title: "Python for Beginners", description: "Programming fundamentals with Python.", level: "beginner", status: "published" },
      { id: "c2", title: "Web Development Basics", description: "Build your first website.", level: "beginner", status: "published" },
    ],
    enrolled: new Set(["c1"]),
    modules: { c1: [
      { id: "m1", title: "Getting started", position: 1, lessons: [
        { id: "l1", title: "What is Python?", content: "Python is a **programming language**.", position: 1 },
        { id: "l2", title: "Variables", content: "A variable stores a value:\n\n```python\nage = 21\n```", position: 2 }] },
      { id: "m2", title: "Core concepts", position: 2, lessons: [{ id: "l3", title: "Loops", content: "Loops repeat work.", position: 1 }] },
    ], c2: [{ id: "m9", title: "HTML", position: 1, lessons: [{ id: "l9", title: "Tags", content: "Tags mark up text.", position: 1 }] }] },
    completed: new Set(["l1"]),
    bestScore: null,
    conversations: [],
    people: [
      { id: USERS["learner@example.org"].id, full_name: "Amina Juma", email: "learner@example.org", roles: ["learner"] },
      { id: USERS["admin@example.org"].id, full_name: "Admin User", email: "admin@example.org", roles: ["admin"] },
      { id: "33333333-3333-4333-8333-333333333333", full_name: "Baraka Mushi", email: "baraka@example.org", roles: ["learner"] },
      { id: USERS["mentor@example.org"].id, full_name: "Neema Mentor", email: "mentor@example.org", roles: ["mentor"] },
    ],
    reviews: [{
      id: "55555555-5555-4555-8555-555555555555", learner_name: "Amina Juma", assessment_title: "Placement assessment",
      assessment_type: "placement", score: 25, submitted_at: "2026-12-01T09:00:00Z", reviewed_at: null, needs_review: true,
      questions: [
        { id: "q1", type: "mcq", prompt: "What does HTML stand for?", points: 1, skill: "Web", answer: "a", reference_answer: null, grade: { points: 1, max: 1, source: "auto", comment: null } },
        { id: "q2", type: "short", prompt: "Explain what a loop does.", points: 3, skill: "Python", answer: "It repeats code many times.", reference_answer: "Runs a block of code repeatedly", grade: { points: 0, max: 3, source: "pending", comment: null } },
      ],
    }],
    mentorProfile: { user_id: USERS["mentor@example.org"].id, bio: "I build websites.", expertise: ["web", "javascript"], capacity: 3, is_active: true },
    mentorships: [],
    sessions: [],
    notifications: [],
    deletedUsers: new Set(),
    clientErrors: [],
    emailPrefs: {},
    results: [{ id: "55555555-5555-4555-8555-555555555555", assessment_title: "Placement assessment", assessment_type: "placement", course_id: null, course_title: null,
      score: 25, pass_mark: null, passed: null, submitted_at: "2026-12-01T09:00:00Z", needs_review: true, reviewed_at: null,
      written: [{ prompt: "Explain what a loop does.", answer: "It repeats code many times.", max: 3, points: null, source: "pending", comment: null }] }],
    certificates: [{ code: "BLECA-ABCD-EFGH-JKLM-NPQR", status: "issued", issued_at: "2026-11-20T10:00:00Z", course_id: "c2", course_title: "Web Development Basics", learner_name: "Amina Juma" }],
    adminQuiz: null,
    adminCourse: {
      id: "ac1", title: "Data Basics", description: "Draft course", level: "beginner", language: "en", status: "draft", created_by: null,
      modules: [
        { id: "am1", title: "Spreadsheets", position: 1, lessons: [
          { id: "al1", title: "Cells and rows", content: "A cell holds one value.", position: 1, completed_at: null },
          { id: "al2", title: "Formulas", content: "Formulas start with =.", position: 2, completed_at: null }] },
        { id: "am2", title: "Charts", position: 2, lessons: [] },
      ],
      learning_materials: [],
    },
  };
}
reset();

function notify(userId, kind, params, link) {
  db.notifications.unshift({ id: `n${db.notifications.length + 1}`, user_id: userId, kind, params, link, read_at: null, created_at: new Date().toISOString() });
}

const sources = [{ chunk_id: "k1", material_id: "f1", material_title: "Python handbook", course_id: "c1", course_title: "Python for Beginners", page_number: 4, excerpt: "A variable is a name that refers to a value." }];

// Tutor scenarios, chosen by words in the question. Each carries the evidence trail the real
// tutor builds from retrieval: excerpts found in the learner's courses, their relevance, the
// threshold (0.45, the backend default), which were cited and the verdict.
const ev = (title, page, excerpt, similarity, cited) =>
  ({ material_title: title, page_number: page, excerpt, similarity, above_threshold: similarity >= 0.45, cited });
const evidence = (verdict, rows) => ({ verdict, threshold: 0.45, retrieved: rows.map((r, i) => ({ rank: i + 1, ...r })) });
const TUTOR_SCENARIOS = [
  { match: /blockchain|bitcoin/i, grounded: false, sources: [],
    pieces: ["Your course materials don't cover blockchain yet. ", "**General guidance:** a blockchain is a shared record ", "that many computers keep in sync, so no single one can quietly change it."],
    exercise: null, follow_ups: ["Which of my courses covers data storage?", "What is a database?"],
    evidence: evidence("below_threshold", [
      ev("Databases with SQL notes", 2, "A database stores data in tables made of rows and columns.", 0.31, false),
      ev("Python handbook", 4, "A variable is a name that refers to a value.", 0.22, false),
      ev("Web basics", 1, "Tags mark up text so the browser knows what each part is.", 0.17, false)]) },
  { match: /append|add an item/i, grounded: true,
    sources: [{ chunk_id: "k3", material_id: "f1", material_title: "Python handbook", course_id: "c1", course_title: "Python for Beginners", page_number: 14, excerpt: "append() adds an item to the end of a list: fruits.append(\"orange\")." }],
    pieces: ["Use `append()` to add an item to the end of a list: ", "`fruits.append(\"orange\")`. ", "The list grows by one."],
    exercise: "Start with an empty list and append three numbers to it.", follow_ups: ["What is a list?", "What is a variable?"],
    evidence: evidence("grounded", [
      ev("Python handbook", 14, "append() adds an item to the end of a list: fruits.append(\"orange\").", 0.86, true),
      ev("Python handbook", 12, "A list keeps several values in order: fruits = [\"mango\", \"banana\"].", 0.63, false),
      ev("Web basics", 3, "Lists in a web page are made with ul and li tags.", 0.41, false)]) },
  { match: /\bloops?\b/i, grounded: true,
    sources: [{ chunk_id: "k4", material_id: "f1", material_title: "Python handbook", course_id: "c1", course_title: "Python for Beginners", page_number: 18, excerpt: "A for loop repeats code once for each item: for fruit in fruits: print(fruit)." }],
    pieces: ["A **for loop** runs the same code once for each item: ", "`for fruit in fruits: print(fruit)` ", "prints every fruit in turn."],
    exercise: "Loop over a list of three names and print a greeting for each.", follow_ups: ["What is a list?", "How do I add an item to a list?"],
    evidence: evidence("grounded", [
      ev("Python handbook", 18, "A for loop repeats code once for each item: for fruit in fruits: print(fruit).", 0.82, true),
      ev("Python handbook", 19, "A while loop repeats until its condition is false.", 0.66, false),
      ev("Python handbook", 12, "A list keeps several values in order: fruits = [\"mango\", \"banana\"].", 0.44, false)]) },
  { match: /database|data storage|\bsql\b/i, grounded: true,
    sources: [{ chunk_id: "k5", material_id: "f2", material_title: "Databases with SQL notes", course_id: "c2", course_title: "Data Basics", page_number: 2, excerpt: "A database stores data in tables made of rows and columns." }],
    pieces: ["A **database** keeps data in tables of rows and columns, ", "so it can be searched and updated safely. ", "Your *Data Basics* course covers this."],
    exercise: "Sketch a table for a class register: which columns would it need?", follow_ups: ["What is a list?", "What is blockchain?"],
    evidence: evidence("grounded", [
      ev("Databases with SQL notes", 2, "A database stores data in tables made of rows and columns.", 0.88, true),
      ev("Databases with SQL notes", 3, "Each row is one record; each column is one kind of fact about it.", 0.69, false),
      ev("Python handbook", 12, "A list keeps several values in order: fruits = [\"mango\", \"banana\"].", 0.33, false)]) },
  { match: /\blists?\b/i, grounded: true,
    sources: [{ chunk_id: "k2", material_id: "f1", material_title: "Python handbook", course_id: "c1", course_title: "Python for Beginners", page_number: 12, excerpt: "A list keeps several values in order: fruits = [\"mango\", \"banana\"]." }],
    pieces: ["A **list** keeps several values in order, ", "inside square brackets: ", "`fruits = [\"mango\", \"banana\"]`. The first item is `fruits[0]`."],
    exercise: "Make a list of three cities and print the second one.", follow_ups: ["How do I add an item to a list?", "What is a loop over a list?"],
    evidence: evidence("grounded", [
      ev("Python handbook", 12, "A list keeps several values in order: fruits = [\"mango\", \"banana\"].", 0.84, true),
      ev("Python handbook", 13, "Items in a list are numbered from 0, so fruits[0] is the first item.", 0.71, false),
      ev("Python handbook", 4, "A variable is a name that refers to a value.", 0.39, false)]) },
];
const VARIABLE_SCENARIO = { grounded: true, sources,
  pieces: ["A **variable** ", "names a value, ", "like `age = 21`."],
  exercise: "Create a variable called `city`.", follow_ups: ["How do I change a variable?", "What is a constant?"],
  evidence: evidence("grounded", [
    ev("Python handbook", 4, "A variable is a name that refers to a value.", 0.81, true),
    ev("Python handbook", 5, "Variable names can contain letters, digits and underscores, but cannot start with a digit.", 0.58, false),
    ev("Web basics", 1, "Tags mark up text so the browser knows what each part is.", 0.28, false)]) };
// Anything else: say plainly that this offline demo only has a few pre-written answers.
const UNSCRIPTED_SCENARIO = { grounded: false, sources: [],
  pieces: ["This offline demo has pre-written answers for a few questions only. ", "Try \"What is a list?\", \"What is a variable?\" ", "or \"What is blockchain?\"."],
  exercise: null, follow_ups: ["What is a list?", "What is a variable?"],
  evidence: evidence("below_threshold", [
    ev("Python handbook", 4, "A variable is a name that refers to a value.", 0.24, false),
    ev("Web basics", 1, "Tags mark up text so the browser knows what each part is.", 0.19, false)]) };
const scenarioFor = (question = "") =>
  TUTOR_SCENARIOS.find((sc) => sc.match.test(question))
  || (/variab|constant|outage/i.test(question) ? VARIABLE_SCENARIO : UNSCRIPTED_SCENARIO);

function session(email) {
  const u = USERS[email];
  return {
    access_token: u.token, refresh_token: `${u.token}-refresh`, token_type: "bearer", expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600, user: authUser(email),
  };
}
const authUser = (email) => ({ id: USERS[email].id, aud: "authenticated", role: "authenticated", email,
  app_metadata: { provider: "email" }, user_metadata: { full_name: USERS[email].name }, created_at: "2026-01-01T00:00:00Z" });

function learnerCourse(id) {
  const course = db.courses.find((c) => c.id === id);
  const modules = (db.modules[id] || []).map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, completed_at: db.completed.has(l.id) ? "2026-12-01T00:00:00Z" : null })) }));
  const lessons = modules.flatMap((m) => m.lessons);
  const passed = db.bestScore !== null && db.bestScore >= 70;
  return { ...course, language: "en", modules, completed_at: null,
    enrollment_status: passed && lessons.every((l) => l.completed_at) ? "completed" : "active",
    assessment: id === "c1" ? { title: "Python basics quiz", pass_mark: 70, best_score: db.bestScore, passed } : null };
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return Object.fromEntries(new URLSearchParams(raw)); }
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", req.headers["access-control-request-headers"] || "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname;
  const send = (status, body) => {
    if (body === undefined) { res.writeHead(status); return res.end(); }
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const account = byToken(token);
  const body = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) ? await readBody(req) : {};

  if (path === "/__reset") { reset(); return send(200, { ok: true }); }
  if (path === "/__client-errors") return send(200, db.clientErrors);

  // ---- Supabase Auth ----
  if (path === "/auth/v1/token") {
    const grant = url.searchParams.get("grant_type");
    if (grant === "password") {
      if (!USERS[body.email] || body.password !== PASSWORD || db.deletedUsers.has(body.email))
        return send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      return send(200, session(body.email));
    }
    if (grant === "refresh_token") {
      const found = byToken(body.refresh_token);
      return found ? send(200, session(found[0])) : send(400, { code: 400, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" });
    }
  }
  if (path === "/auth/v1/signup") {
    if (USERS[body.email]) return send(422, { code: 422, error_code: "user_already_exists", msg: "User already registered" });
    USERS[body.email] = { id: "66666666-6666-4666-8666-666666666666", token: "new-token", name: body.data?.full_name || "", roles: ["learner"], fresh: true };
    return send(200, session(body.email)); // email confirmation is off, so the new account is signed in
  }
  if (path === "/auth/v1/user") {
    if (!account) return send(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
    return send(200, authUser(account[0]));
  }
  if (path === "/auth/v1/logout") return send(204);
  if (path === "/auth/v1/recover") return send(200, {});
  if (path === "/auth/v1/verify") return body.token_hash === "valid" ? send(200, session("learner@example.org")) : send(403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });

  // ---- API ----
  if (!path.startsWith("/api/v1/")) return send(404, { detail: "Not found" });
  if (path === "/api/v1/client-errors" && req.method === "POST") { db.clientErrors.push(body); return send(204); }
  const verify = path.match(/^\/api\/v1\/certificates\/verify\/([\w-]+)$/);
  if (verify) {
    const c = db.certificates.find((x) => x.code === verify[1].toUpperCase());
    return c ? send(200, c) : send(404, { detail: "No certificate has this code." });
  }
  if (!account) return send(401, { detail: "Missing bearer token" });
  const [email, user] = account;
  const isAdmin = user.roles.includes("admin");
  const p = path.slice("/api/v1".length);
  let m;
  const fresh = user.fresh ? db.fresh : null;
  const enrolled = fresh ? fresh.enrolled : db.enrolled;

  if (p === "/me" && req.method === "DELETE") {
    if (body.confirm !== "DELETE") return send(422, { detail: "Type DELETE to confirm." });
    db.deletedUsers.add(email);
    return send(204);
  }
  if (p === "/me/export") {
    res.writeHead(200, { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="bleca-my-data-2026-12-02.json"',
      "Access-Control-Expose-Headers": "Content-Disposition" });
    return res.end(JSON.stringify({ profile: { id: user.id, full_name: user.name, email }, roles: user.roles, enrollments: [...db.enrolled] }));
  }
  if (p === "/me") return send(200, { id: user.id, email, roles: user.roles, full_name: user.name, preferred_language: "en" });
  if (p === "/learner/profile" && req.method === "PUT") { if (fresh) fresh.profile = body; return send(200, body); }
  if (p === "/learner/profile" && fresh) {
    const courses = [...enrolled].map((id) => ({ id, title: db.courses.find((c) => c.id === id).title, status: "active", lesson_count: 1, completed_lessons: 0 }));
    return send(200, { profile: fresh.profile, assessment_done: fresh.placement, has_roadmap: fresh.roadmap, courses });
  }
  if (p === "/ai/profile-analysis") return send(200, { summary: "You are new to programming and keen on the web.", suggested_level: "beginner", recommended_track: "Web development", focus_skills: ["HTML", "Python"] });
  if (p === "/assessments/placement/start") return send(200, { attempt_id: "pl1", title: "Placement assessment", questions: [
    { id: "p1", type: "mcq", prompt: "What does HTML stand for?", points: 1, options: [{ id: "a", text: "HyperText Markup Language" }, { id: "b", text: "High Tech Modern Language" }] },
    { id: "p2", type: "short", prompt: "Explain what a loop does.", points: 3 }] });
  if (p === "/assessments/attempts/pl1/submit") {
    if (fresh) fresh.placement = true;
    return send(200, { score: 25, passed: null, course_completed: false, pass_mark: null, feedback: "A good start with the web.",
      skills: [{ skill: "Web", level: 3, percent: 100 }, { skill: "Python", level: 1, percent: 0 }], strengths: ["Web"], gaps: ["Python"], short_answers_pending: true });
  }
  if (p === "/ai/roadmap") { if (fresh) fresh.roadmap = true; return send(200, { ok: true }); }
  if (p === "/roadmap/current" && fresh && !fresh.roadmap) return send(200, { roadmap: null });
  if (p === "/learner/profile") {
    const courses = [...db.enrolled].map((id) => {
      const c = learnerCourse(id); const lessons = c.modules.flatMap((x) => x.lessons);
      return { id, title: c.title, status: c.enrollment_status, lesson_count: lessons.length, completed_lessons: lessons.filter((l) => l.completed_at).length };
    });
    return send(200, { profile: { interests: ["web"], goals: "Get a job" }, assessment_done: true, has_roadmap: true, courses });
  }
  if (p === "/courses" && req.method === "GET")
    return send(200, db.courses.filter((c) => c.status === "published").map((c) => ({ ...c, enrolled: enrolled.has(c.id) })));
  if ((m = p.match(/^\/courses\/(\w+)\/enroll$/))) { enrolled.add(m[1]); return send(200, { ok: true }); }
  if ((m = p.match(/^\/courses\/(\w+)\/lessons\/(\w+)\/complete$/))) { db.completed.add(m[2]); return send(200, { ok: true }); }
  if ((m = p.match(/^\/courses\/(\w+)$/))) return enrolled.has(m[1]) ? send(200, learnerCourse(m[1])) : send(403, { detail: "Enrol in this course first." });
  if (p === "/roadmap/current") return send(200, { roadmap: { id: "r1", version: 1, rationale: "Start with Python, then build websites.", roadmap_items: db.courses.map((c, i) => ({ position: i + 1, reason: "Builds your foundation.", status: "pending", courses: { id: c.id, title: c.title, level: c.level } })) } });
  if (p === "/assessments/courses/c1/start") return send(200, { attempt_id: "att1", title: "Python basics quiz", questions: [
    { id: "q1", type: "mcq", prompt: "Which line creates a variable?", points: 1, options: [{ id: "a", text: "age = 21" }, { id: "b", text: "int age;" }] }] });
  if (p === "/assessments/attempts/att1/submit") {
    const score = body.answers?.q1 === "a" ? 100 : 0;
    db.bestScore = Math.max(db.bestScore ?? 0, score);
    return send(200, { score, passed: score >= 70, course_completed: false, pass_mark: 70, skills: [], feedback: score ? "Well done." : "Review variables.", strengths: [], gaps: [], short_answers_pending: false });
  }
  const tutorReply = () => {
    let conv = db.conversations.find((c) => c.id === body.conversation_id);
    if (!conv) { conv = { id: `cv${db.conversations.length + 1}`, course_id: body.course_id, created_at: new Date().toISOString(), messages: [] }; db.conversations.unshift(conv); }
    const sc = scenarioFor(body.question);
    const follow_ups = sc.follow_ups;
    const reply = { answer: sc.pieces.join(""), grounded: sc.grounded, source_chunk_ids: sc.sources.map((x) => x.chunk_id), sources: sc.sources, practice_exercise: sc.exercise, follow_ups, evidence: sc.evidence, conversation_id: conv.id, message_id: `${conv.id}-${conv.messages.length + 1}` };
    conv.messages.push({ id: `${conv.id}-${conv.messages.length}`, role: "user", content: body.question, grounded: false, sources: [], practice_exercise: null, follow_ups: [], helpful: null, feedback_comment: null, evidence: null, created_at: new Date().toISOString() },
      { id: reply.message_id, role: "assistant", content: reply.answer, grounded: sc.grounded, sources: sc.sources, practice_exercise: reply.practice_exercise, follow_ups, helpful: null, feedback_comment: null, evidence: sc.evidence, created_at: new Date().toISOString() });
    return reply;
  };
  if (p === "/ai/tutor") return send(200, tutorReply());
  if (p === "/ai/tutor/stream") {
    // Write the answer in pieces, like the real server. A question mentioning "outage" fails part-way.
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    const event = (name, data) => res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
    // A question mentioning "slowly" keeps writing for a while, so it can be stopped.
    const pieces = [...scenarioFor(body.question).pieces, ...(/slowly/i.test(body.question || "") ? Array(40).fill(" More detail.") : [])];
    let closed = false;
    res.on("close", () => { closed = true; }); // the learner pressed Stop
    for (const text of pieces) {
      if (closed) return;
      event("delta", { text }); await new Promise((r) => setTimeout(r, 250));
    }
    if (closed) return;
    if (/outage/i.test(body.question || "")) event("error", { detail: "The AI service had a problem. Please try again." });
    else event("done", tutorReply());
    return res.end();
  }
  if (p === "/tutor/conversations") return send(200, db.conversations.map((c) => ({ id: c.id, course_id: c.course_id, course_title: null, title: c.messages[0]?.content || "", created_at: c.created_at, last_message_at: c.created_at })));
  if ((m = p.match(/^\/tutor\/messages\/([\w-]+)\/feedback$/))) {
    const msg = db.conversations.flatMap((c) => c.messages).find((x) => x.id === m[1] && x.role === "assistant");
    if (!msg) return send(404, { detail: "Answer not found." });
    msg.helpful = body.helpful;
    msg.feedback_comment = body.helpful === null ? null : (body.comment || "").trim() || null;
    return send(200, { helpful: msg.helpful, comment: msg.feedback_comment });
  }
  if (p === "/tutor/review") {
    const which = url.searchParams.get("filter") || "unhelpful";
    const items = [
      { id: "ta1", question: "What does a cell hold?", answer: "A cell holds a **value** or a formula.", grounded: true, helpful: false, comment: "Didn't explain formulas", course_id: "ac1", course_title: "Data Basics", created_at: "2026-12-02T10:00:00Z" },
      { id: "ta2", question: "How do pivot tables work?", answer: "The course materials don't cover pivot tables. In general, a pivot table summarises rows.", grounded: false, helpful: false, comment: null, course_id: "ac1", course_title: "Data Basics", created_at: "2026-12-01T09:00:00Z" },
      { id: "ta3", question: "What is a chart?", answer: "A chart shows data as a picture.", grounded: true, helpful: true, comment: null, course_id: null, course_title: null, created_at: "2026-11-30T08:00:00Z" },
    ];
    // Answers given in this session come first, so a rating made in a demo shows up here.
    const live = db.conversations.flatMap((c) => c.messages.flatMap((msg, i) => msg.role !== "assistant" ? [] : [{
      id: msg.id, question: c.messages[i - 1]?.content || "", answer: msg.content, grounded: msg.grounded,
      helpful: msg.helpful, comment: msg.feedback_comment, course_id: "c1", course_title: "Python for Beginners", created_at: msg.created_at }]))
      .reverse();
    const pick = (i) => (which === "unhelpful" ? i.helpful === false : which === "helpful" ? i.helpful === true : !i.grounded);
    const count = (f) => live.filter(f).length;
    const summary = { days: 30, answers: 42 + live.length, ungrounded: 6 + count((i) => !i.grounded),
      rated: 12 + count((i) => i.helpful !== null), helpful: 9 + count((i) => i.helpful === true), unhelpful: 3 + count((i) => i.helpful === false) };
    return send(200, { summary, items: [...live, ...items].filter(pick) });
  }
  if ((m = p.match(/^\/tutor\/conversations\/(\w+)$/))) {
    const conv = db.conversations.find((c) => c.id === m[1]);
    if (!conv) return send(404, { detail: "Conversation not found." });
    if (req.method === "DELETE") { db.conversations = db.conversations.filter((c) => c !== conv); return send(204); }
    return send(200, { id: conv.id, course_id: conv.course_id, course_title: null, messages: conv.messages });
  }

  // ---- Notifications and results ----
  if (p === "/notifications") {
    const mine = db.notifications.filter((n) => n.user_id === user.id);
    return send(200, { items: mine.slice(0, 30), unread: mine.filter((n) => !n.read_at).length,
      email_enabled: true, email_notifications: db.emailPrefs[user.id] ?? true });
  }
  if (p === "/notifications/read") {
    for (const n of db.notifications) if (n.user_id === user.id && (!body.ids || body.ids.includes(n.id))) n.read_at ??= new Date().toISOString();
    return send(204);
  }
  if (p === "/notifications/preferences") { db.emailPrefs[user.id] = body.email_notifications; return send(204); }
  if (p === "/learner/results") return send(200, db.results);

  // ---- Certificates (verify is public, handled above) ----
  if (p === "/learner/certificates") return send(200, db.certificates.filter((c) => c.status === "issued"));

  // ---- Mentoring ----
  const mentorUser = USERS["mentor@example.org"];
  const describe = (m) => ({ ...m, learner_name: "Amina Juma", mentor_name: mentorUser.name });
  if (p === "/learner/mentor") {
    const m = db.mentorships.find((x) => x.status === "active");
    return send(200, { mentor: m ? { assignment_id: m.id, started_at: m.started_at, mentor_id: mentorUser.id, full_name: mentorUser.name,
      email: "mentor@example.org", bio: db.mentorProfile.bio, expertise: db.mentorProfile.expertise,
      sessions: db.sessions.filter((x) => x.assignment_id === m.id) } : null });
  }
  if (p === "/mentor/profile") {
    if (!user.roles.includes("mentor")) return send(403, { detail: "Insufficient permissions" });
    if (req.method === "PUT") Object.assign(db.mentorProfile, body);
    return send(200, db.mentorProfile);
  }
  if (p === "/mentor/mentees") return send(200, db.mentorships.filter((m) => m.status === "active").map((m) => ({
    assignment_id: m.id, started_at: m.started_at, learner_id: m.learner_id, full_name: "Amina Juma", email: "learner@example.org",
    goals: "Get a web developer job", interests: ["web"], courses_active: 1, courses_completed: 1,
    sessions: db.sessions.filter((x) => x.assignment_id === m.id) })));
  if ((m = p.match(/^\/mentor\/assignments\/([\w-]+)\/sessions$/))) {
    const session = { id: `s${db.sessions.length + 1}`, assignment_id: m[1], scheduled_at: body.scheduled_at, notes: body.notes || null };
    db.sessions.unshift(session);
    notify(USERS["learner@example.org"].id, "session_scheduled", { mentor_name: USERS["mentor@example.org"].name, scheduled_at: body.scheduled_at }, "/dashboard");
    return send(201, session);
  }
  if ((m = p.match(/^\/mentoring\/assignments\/([\w-]+)\/end$/))) {
    const found = db.mentorships.find((x) => x.id === m[1]);
    if (found) found.status = "ended";
    return send(204);
  }

  // ---- Reviews (admins and instructors) ----
  if (p.startsWith("/reviews/") && !isAdmin) return send(403, { detail: "Insufficient permissions" });
  if (p === "/reviews/attempts") {
    const pending = url.searchParams.get("status") !== "reviewed";
    return send(200, db.reviews.filter((r) => r.needs_review === pending).map(({ questions, ...r }) => r));
  }
  if ((m = p.match(/^\/reviews\/attempts\/([\w-]+)$/))) {
    const r = db.reviews.find((x) => x.id === m[1]);
    if (!r) return send(404, { detail: "Attempt not found." });
    if (req.method === "POST") {
      for (const [qid, g] of Object.entries(body.grades)) {
        const q = r.questions.find((x) => x.id === qid);
        q.grade = { points: g.points, max: q.points, source: "staff", comment: g.comment };
      }
      const got = r.questions.reduce((a, q) => a + (q.grade?.points || 0), 0), max = r.questions.reduce((a, q) => a + q.points, 0);
      Object.assign(r, { score: Math.round(1000 * got / max) / 10, needs_review: false, reviewed_at: new Date().toISOString() });
      const res = db.results.find((x) => x.id === r.id);
      Object.assign(res, { score: r.score, needs_review: false, reviewed_at: r.reviewed_at,
        written: [{ ...res.written[0], points: body.grades.q2.points, source: "staff", comment: body.grades.q2.comment }] });
      notify(USERS["learner@example.org"].id, "review_completed", { assessment_title: r.assessment_title, score: Math.round(r.score) }, "/results");
    }
    return send(200, r);
  }

  // ---- Admin ----
  if (p.startsWith("/admin/") && !isAdmin) return send(403, { detail: "Insufficient permissions" });
  if (p === "/admin/mentoring/assignments") {
    if (req.method === "POST") {
      const created = { id: `ma${db.mentorships.length + 1}`, status: "active", started_at: new Date().toISOString(), learner_id: body.learner_id, mentor_id: body.mentor_id };
      db.mentorships.push(created);
      notify(USERS["learner@example.org"].id, "mentor_assigned", { mentor_name: USERS["mentor@example.org"].name }, "/dashboard");
      notify(USERS["mentor@example.org"].id, "mentee_assigned", { learner_name: "Amina Juma" }, "/mentor");
      return send(201, created);
    }
    return send(200, db.mentorships.filter((x) => x.status === "active").map(describe));
  }
  if ((m = p.match(/^\/admin\/mentoring\/learners\/([\w-]+)\/suggestions$/)))
    return send(200, [{ mentor_id: mentorUser.id, full_name: mentorUser.name, bio: db.mentorProfile.bio, expertise: db.mentorProfile.expertise,
      active_mentees: db.mentorships.filter((x) => x.status === "active").length, capacity: db.mentorProfile.capacity, match_score: 50 }]);
  if (p === "/admin/certificates") return send(200, db.certificates);
  if ((m = p.match(/^\/admin\/certificates\/([\w-]+)\/(revoke|reinstate)$/))) {
    const c = db.certificates.find((x) => x.code === m[1]);
    c.status = m[2] === "revoke" ? "revoked" : "issued";
    return send(200, c);
  }
  if (p === "/admin/users") {
    const q = (url.searchParams.get("q") || "").toLowerCase();
    return send(200, db.people.filter((u) => u.email.includes(q) || u.full_name.toLowerCase().includes(q)));
  }
  if (p === "/admin/roles") {
    const person = db.people.find((u) => u.id === body.user_id);
    if (!person) return send(404, { detail: "User not found." });
    if (!person.roles.includes(body.role)) person.roles.push(body.role);
    return send(201, person);
  }
  if ((m = p.match(/^\/admin\/users\/([\w-]+)\/roles\/(\w+)$/))) {
    const person = db.people.find((u) => u.id === m[1]);
    if (person.id === user.id && m[2] === "admin") return send(409, { detail: "You cannot remove your own admin role." });
    person.roles = person.roles.filter((r) => r !== m[2]);
    return send(200, person);
  }
  const ac = db.adminCourse;
  if (p === "/admin/courses") return send(200, [ac]);
  if (p === "/admin/courses/ac1") {
    if (req.method === "PATCH") Object.assign(ac, body);
    return send(200, ac);
  }
  if (p === "/admin/courses/ac1/analytics") {
    const week = (i) => { const d = new Date(Date.UTC(2026, 9, 12 + 7 * i)); return d.toISOString().slice(0, 10); };
    return send(200, {
      course_id: ac.id, title: ac.title, status: ac.status, enrolled: 24, started: 18, completed: 5,
      completion_rate: 20.8, average_progress: 46.2, lesson_count: 2,
      weekly: [2, 3, 1, 4, 6, 3, 5, 0].map((n, i) => ({ week_start: week(i), enrolled: n, completed: [0, 0, 0, 1, 1, 0, 2, 1][i] })),
      lessons: [
        { id: "al1", title: "Cells and rows", module_title: "Spreadsheets", completed: 18, percent: 75 },
        { id: "al2", title: "Formulas", module_title: "Spreadsheets", completed: 9, percent: 37.5 },
      ],
      quiz: { title: "Spreadsheet check", pass_mark: 70, attempts: 14, learners_attempted: 9, learners_passed: 5, pass_rate: 55.6, average_best_score: 68.4,
        questions: [
          { id: "q1", prompt: "Which symbol starts a formula?", position: 1, answered: 14, correct: 12, percent_correct: 85.7 },
          { id: "q2", prompt: "What does a cell hold?", position: 2, answered: 14, correct: 5, percent_correct: 35.7 },
        ] },
      generated_at: "2026-12-03T12:00:00Z",
    });
  }
  if (p === "/admin/courses/ac1/assessment") {
    if (req.method === "PUT") db.adminQuiz = body;
    return send(200, db.adminQuiz);
  }
  if (p === "/admin/courses/ac1/modules/order") {
    ac.modules = body.ids.map((id, i) => ({ ...ac.modules.find((x) => x.id === id), position: i + 1 }));
    return send(200, { ok: true });
  }
  if ((m = p.match(/^\/admin\/courses\/ac1\/modules\/(\w+)\/lessons\/order$/))) {
    const mod = ac.modules.find((x) => x.id === m[1]);
    mod.lessons = body.ids.map((id, i) => ({ ...mod.lessons.find((x) => x.id === id), position: i + 1 }));
    return send(200, { ok: true });
  }
  if ((m = p.match(/^\/admin\/courses\/ac1\/modules\/(\w+)\/lessons\/(\w+)$/))) {
    const mod = ac.modules.find((x) => x.id === m[1]);
    if (req.method === "DELETE") { mod.lessons = mod.lessons.filter((l) => l.id !== m[2]); return send(204); }
    Object.assign(mod.lessons.find((l) => l.id === m[2]), body);
    return send(200, { ok: true });
  }
  if ((m = p.match(/^\/admin\/courses\/ac1\/modules\/(\w+)$/))) {
    if (req.method === "DELETE") { ac.modules = ac.modules.filter((x) => x.id !== m[1]); return send(204); }
    Object.assign(ac.modules.find((x) => x.id === m[1]), body);
    return send(200, { ok: true });
  }
  if ((m = p.match(/^\/admin\/courses\/ac1\/(publish|archive|restore)$/))) {
    if (m[1] === "publish" && !db.adminQuiz?.questions?.length)
      return send(409, { detail: "A course needs a saved assessment with at least one question before publishing" });
    ac.status = { publish: "published", archive: "archived", restore: "draft" }[m[1]];
    return send(200, { id: ac.id, status: ac.status });
  }
  return send(404, { detail: `No mock for ${req.method} ${p}` });
});

server.listen(PORT, () => console.log(`mock server on ${PORT}`));
