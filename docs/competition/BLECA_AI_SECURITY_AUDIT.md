# BLECA AI: security audit (public summary)

Date: 2026-12-07. Code reviewed: branch `claude/sweet-mccarthy-zaqhiz`. The repository is
public, so this summary describes fixed findings in plain terms and open items only by
category, with planned mitigations. It contains no exploit steps, payloads or code locations
for open items.

A separate internal report holds full detail for every finding. It is not published.
[TEAM: say who holds the internal report and how a reviewer or judge can request access.]

## 1. Scope and method

**In scope:** the FastAPI backend (`backend/`), the SQL migrations and functions (`sql/`), the
Next.js web app (`frontend/`), deployment configuration (`render.yaml`, GitHub Actions
workflows) and the AI agents.

**Out of scope:** the hosted Supabase, Render, Vercel and Google services themselves; a live
deployment (no penetration test of a running production system was done); denial-of-service
testing.

**Method:**

| Activity | Detail |
|---|---|
| Code review | Read-only review of authentication, authorisation on every route group, data access, file upload, AI prompts and output handling, error handling, headers and configuration |
| Checklists | OWASP Top 10 (2021), OWASP API Security Top 10 (2023), and the OWASP Top 10 for LLM applications for the AI agents |
| Dependency scans | `npm audit` on production dependencies: 0 vulnerabilities. `pip-audit` on `backend/requirements.txt`: no known vulnerabilities. Both also run in CI. |
| Secrets | Search of the git history for committed secrets: none found |
| Verification | Each fix was given an automated test; the full backend and end-to-end suites were re-run |

Severity uses a simple scale: Critical, High, Medium, Low, Informational, judged on impact and
how easy the issue is to reach for a signed-in or anonymous user.

## 2. Summary

- **No Critical or High findings.**
- Two **Medium** findings, both **fixed** with tests.
- Four **Low** findings and one **Informational** finding **fixed** (two of the Low ones
  partly, with the remainder tracked as open items).
- Gaps in the finding numbers are open items; they are listed by category in section 5.
- Remaining **open items** are low or informational hardening work, listed by category
  in section 5.

| ID | Title | Severity | OWASP reference | Status |
|---|---|---|---|---|
| F1 | Written-answer review not limited to the instructor's own courses | Medium | API1 Broken Object Level Authorization | Fixed |
| F2 | Deleted account re-created by a still-valid access token | Medium | A07 Identification and Authentication Failures | Fixed |
| I1 | Access token without a subject caused a server error | Informational | A05 Security Misconfiguration | Fixed |
| F3 | Rate-limit key could be chosen by the caller | Low | API4 Unrestricted Resource Consumption | Fixed |
| F4 | No upper bound on AI reply length | Low | API4 / LLM10 Unbounded Consumption | Partly fixed |
| F5 | Grader could be talked into quoting the reference answer | Low | LLM01 Prompt Injection | Fixed |
| F8 | Request bodies read in full before any size check | Low | API4 Unrestricted Resource Consumption | Partly fixed |

## 3. Fixed findings

**F1. Written-answer review not limited to the instructor's own courses (Medium).**
Any instructor could list, open and grade written-answer attempts from any course, including
courses they did not teach. Review is now limited to courses the instructor created or is
assigned to, placement tests are reviewable by admins only, and anything else returns 404.
Tests: `test_instructors_review_only_attempts_on_their_own_courses`,
`test_review_routes_apply_the_reviewer_scope`.

**F2. Deleted account re-created by a still-valid access token (Medium).**
An access token stays valid for up to an hour, and the first request with it after account
deletion quietly re-created the profile and learner role. The API now checks the deletion record
and refuses such tokens with 401. Migration 013 adds an index so the check stays fast.
Test: `test_a_deleted_account_is_not_recreated_by_a_token_that_is_still_valid`.

**I1. Access token without a subject caused a server error (Informational).**
A validly signed token with no user ID produced a 500 error. It now returns 401.
Test: `test_a_token_without_a_subject_is_unauthorized_not_a_server_error`.

**F3. Rate-limit key could be chosen by the caller (Low).**
Rate limits on public endpoints were keyed on the left-most `X-Forwarded-For` entry, which the
caller controls, so a caller could avoid the limit by changing it. Limits now key on the entry
added by the trusted proxy (`TRUSTED_PROXY_HOPS`, default 1 for Render).
Tests: `test_client_ip_trusts_only_entries_added_by_our_proxies`,
`test_a_caller_cannot_dodge_a_rate_limit_by_changing_x_forwarded_for`.

**F4. No upper bound on AI reply length (Low, partly fixed).**
Model calls had no output limit, so one request could produce a very long, costly reply. Every
model call now has an output-token cap (`AI_MAX_OUTPUT_TOKENS`, default 8192). An
organisation-wide spend cap is still open (section 5).

**F5. Grader could be talked into quoting the reference answer (Low).**
A learner's written answer could contain instructions asking the AI grader to repeat the
reference answer in its feedback, which would reveal it for later attempts. Feedback and
comments that repeat a reference answer are now withheld and replaced with a neutral message;
the score is unchanged.
Tests: `test_feedback_that_quotes_the_model_answer_is_withheld`, `test_ordinary_feedback_is_kept`,
`test_repeats_reference_catches_quoted_model_answers_only`.

**F8. Request bodies read in full before any size check (Low, partly fixed).**
The framework reads a whole request body before a route runs, so a very large body used memory
or disk before any route-level check. A middleware now refuses bodies over 2 MiB (the PDF limit
plus a small envelope on the material upload route) before they are parsed, counts bodies sent
without a declared length, and answers 413. Further resource limits are tracked as open items.
Tests: `test_oversized_request_bodies_are_refused_before_the_route_runs`,
`test_material_uploads_get_room_for_a_full_size_pdf`.

## 4. Existing strengths

These controls were already in place before the audit and were confirmed by review and tests.

- **Authentication.** Supabase access tokens are verified on the server (HS256 for legacy
  projects, or ES256/RS256 through the published key set), with the expected audience. The
  browser never holds database, storage or AI credentials.
- **Authorisation.** Roles (admin, instructor, mentor, learner) are checked on every route.
  Learner routes check ownership of conversations, attempts, results and certificates.
  Instructors are scoped to their own courses for analytics and tutor-answer review.
- **AI access control.** The tutor only searches approved materials in courses the learner is
  enrolled in. Another learner's conversation returns 404.
- **AI output handling.** Every model reply is parsed into a schema and checked against business
  rules: real course IDs, known skills, grade limits. Objective questions are graded in code.
  Learner text and course material are wrapped in tags and declared as data. A per-user hourly
  limit, a timeout and an output cap apply to every AI call, and every run is logged.
- **Data access.** All SQL uses bound parameters; table names are validated.
- **Uploads.** Course PDFs are checked for type and size and stored in a private bucket.
- **Browser protections.** Content-Security-Policy with `frame-ancestors 'none'`,
  `object-src 'none'` and a limited `connect-src`; `X-Frame-Options: DENY`;
  `X-Content-Type-Options: nosniff`; strict referrer policy. Every end-to-end test fails if the
  policy blocks anything, and a test checks the headers are sent.
- **Safe redirects.** The sign-in page ignores a return address that points to another site.
- **Abuse limits.** Certificate lookups, browser error reports and data exports are
  rate-limited.
- **Privacy.** Data export, account deletion (with the last admin protected), analytics that
  show only totals and percentages, and browser error reports scrubbed of emails, tokens and
  query strings. Exports do not include correct answers to assessments.
- **Supply chain.** Dependency audits for Python and JavaScript run in CI; lockfile for the web
  app.

## 5. Open items (category level)

These are known and planned. They are described at category level on purpose.

| Category | Current state | Planned mitigation |
|---|---|---|
| Rate limiting and AI spend | Rate limits are held per server process, not shared across processes or instances. There is a per-user AI limit but no organisation-wide AI spend cap. | Shared rate-limit store (Redis or PostgreSQL) before running more than one process or instance; daily organisation-wide AI budget with alerts. |
| Content approval | Course-material approval does not yet require a second person. | Two-person approval for materials that feed the AI tutor, with the approver recorded separately from the uploader. |
| Assessment integrity | Course quizzes can be retaken without limit. | Retake limits or a waiting period, and question pools. |
| Personal data minimisation | Some notifications and audit details show names to other users where an identifier or role would do. | Review each notification and audit field and show the minimum needed. |
| Role changes | A role change can take up to a minute to apply everywhere. | Shorter cache or cache invalidation shared across processes. |
| Hardening (informational) | Public API documentation page in production; `'unsafe-inline'` in the script policy (needed by the framework's inline bootstrap scripts without nonces); Python dependencies use minimum versions rather than pinned versions; CI token permissions not narrowed; no retention period set for AI run logs; CORS allows credentials; token validation does not yet check the issuer. | Turn off or protect the API docs page in production; evaluate nonce-based scripts; pin Python dependencies with hashes; set least-privilege CI permissions; set and enforce a log retention period; review the CORS credential setting; add an issuer check. |

[TEAM: set target dates for each open item.]

## 6. Security tests

Automated tests that cover security controls. Backend tests are in `backend/tests/`; end-to-end
tests are in `frontend/e2e/`. All run in CI.

### 6.1 Authentication and accounts

| Control | Test (file) |
|---|---|
| First sign-in creates the profile and learner role once | `test_verified_claims_idempotently_create_local_profile_and_learner_role` (test_security.py) |
| Deleted account cannot come back with an old token (F2) | `test_a_deleted_account_is_not_recreated_by_a_token_that_is_still_valid` (test_security.py) |
| Token without a subject gets 401, not 500 (I1) | `test_a_token_without_a_subject_is_unauthorized_not_a_server_error` (test_security.py) |
| Account deletion needs a confirmation word | `test_account_deletion_needs_the_confirmation_word` (test_account.py) |
| Deletion removes personal data, keeps shared records, handles every reference | `test_deleting_an_account_removes_personal_data_and_keeps_shared_records`, `test_every_reference_to_a_profile_is_handled_by_account_deletion` (integration/test_postgres.py) |
| The last admin cannot delete their account | `test_the_last_admin_cannot_delete_their_account` (integration/test_postgres.py) |
| Signed-out visitors are sent to log in; sign-out protects the app | `auth.spec.ts` |
| A return address pointing at another site is ignored | `a ?next= pointing at another site is ignored` (auth.spec.ts) |
| A deleted account can no longer sign in | `a learner deletes their account and can no longer sign in` (account.spec.ts) |
| Admins cannot remove their own admin role | `admins cannot remove their own admin role` (admin.spec.ts) |

### 6.2 Authorisation and data ownership

| Control | Test (file) |
|---|---|
| Instructors review only their own courses' attempts (F1) | `test_instructors_review_only_attempts_on_their_own_courses`, `test_review_routes_apply_the_reviewer_scope` (test_programs.py) |
| Invalid grades and unsubmitted attempts are rejected | `test_review_rejects_invalid_grades`, `test_unsubmitted_or_unknown_attempts_are_not_reviewable` (test_programs.py) |
| Results show scores and feedback but not correct answers | `test_results_show_scores_and_feedback_but_not_answers` (test_programs.py) |
| Exports contain the person's data but not correct answers | `test_export_contains_the_persons_data_but_not_correct_answers` (integration/test_postgres.py) |
| Tutor history: learners list, read and delete only their own conversations | `test_history_round_trip_lists_reads_and_deletes_only_own_conversations` (test_tutor_history.py) |
| Only the learner who received an answer can rate it | `test_follow_ups_are_saved_and_answers_can_be_rated_only_by_their_learner` (test_tutor_history.py) |
| Tutor retrieval limited to enrolled courses | `test_tutor_scope_*` (test_pure.py) |
| Access errors are returned before any streamed text | `test_access_errors_are_plain_http_errors_before_streaming` (test_tutor_stream.py) |
| Course analytics only for course staff | `test_course_analytics_count_progress_and_quiz_results_for_course_staff_only` (integration/test_postgres.py) |
| Admin search escapes wildcard characters | `test_sign_in_stores_email_and_admin_search_escapes_wildcards` (integration/test_postgres.py) |

### 6.3 AI safeguards

| Control | Test (file) |
|---|---|
| Grader feedback that quotes a reference answer is withheld (F5) | `test_feedback_that_quotes_the_model_answer_is_withheld`, `test_ordinary_feedback_is_kept` (test_assessment_agent.py); `test_repeats_reference_catches_quoted_model_answers_only` (test_pure.py) |
| A "grounded" claim without a valid citation is not trusted | `test_grounded_claim_without_valid_citations_is_not_trusted` (test_tutor_stream.py) |
| Internal marker never leaks into a streamed answer | `test_marker_never_leaks_wherever_the_stream_is_cut` (test_tutor_stream.py) |
| Unreadable model metadata falls back to "not grounded, no citations" | `test_parse_meta_tolerates_fences_and_falls_back_safely` (test_tutor_stream.py) |
| Run record is closed even if the learner disconnects | `test_disconnecting_mid_answer_still_closes_the_run_record` (test_tutor_stream.py) |
| Parallel requests cannot exceed the hourly AI limit | `test_concurrent_requests_cannot_exceed_the_hourly_limit` (integration/test_ingestion_and_rate_limit.py) |
| AI-awarded points clamped to each question's maximum | `test_feedback_that_quotes_the_model_answer_is_withheld` asserts the clamp as well (test_assessment_agent.py) |
| Objective questions graded in code, not by the model | `test_grading_and_levels` (test_pure.py) |

### 6.4 Resource limits and transport

| Control | Test (file) |
|---|---|
| Rate limiter counts within its window | `test_rate_limiter_allows_up_to_the_limit_within_the_window` (test_account.py) |
| Rate limits key on the trusted proxy's entry (F3) | `test_client_ip_trusts_only_entries_added_by_our_proxies`, `test_a_caller_cannot_dodge_a_rate_limit_by_changing_x_forwarded_for` (test_account.py) |
| Certificate lookups, exports and error reports are rate-limited | `test_certificate_lookups_are_rate_limited`, `test_export_downloads_a_file_and_is_rate_limited`, `test_client_errors_are_scrubbed_reported_and_rate_limited` (test_account.py) |
| Oversized bodies refused before the route runs (F8) | `test_oversized_request_bodies_are_refused_before_the_route_runs`, `test_material_uploads_get_room_for_a_full_size_pdf` (test_account.py) |
| API responses carry security headers and a request ID | `test_api_responses_carry_security_headers_and_a_request_id` (test_account.py) |
| Error reports are scrubbed of emails, tokens and query strings | `test_scrub_removes_emails_tokens_and_query_strings` (test_account.py) |
| SQL uses bound parameters; transactions roll back together | `test_database_helpers_use_bound_params_and_mapping_rows`, `test_table_queries_share_a_transaction_and_roll_back_together` (test_database.py) |
| Pages are served with security headers including CSP | `pages are served with security headers` (account.spec.ts) |
| The CSP never blocks anything the app needs | Check run after every end-to-end test (`frontend/e2e/helpers.ts`) |

### 6.5 Supply chain (CI)

| Control | Where |
|---|---|
| Known vulnerabilities in Python dependencies | `pip-audit` step in `.github/workflows/ci.yml` |
| High or critical vulnerabilities in production JavaScript dependencies | `npm audit --omit=dev --audit-level=high` in the same workflow |
| Migrations apply to a fresh database and re-run cleanly | Backend job in the same workflow |

## 7. Reporting a vulnerability

[TEAM: supply a security contact address for BLECA SMARTLABS, or a link to a private reporting
channel. Until then, do not ask reporters to open public issues for security problems.]
