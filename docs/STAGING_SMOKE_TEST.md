# Staging smoke test

Automated tests cover the code against a real PostgreSQL (CI) and the frontend against
a mock of Supabase and the API. They cannot reach your real Supabase project, Storage
bucket, Gemini key, email delivery, or hosting. Run this checklist on a staging
deployment after every release that touches those, and before a pilot. It takes about
30 minutes.

Use a staging Supabase project and database, never production data. Record the date,
release (git commit), who ran it, and any failures.

## 0. Before you start

- [ ] Staging backend, frontend and database are deployed from the release commit.
- [ ] Backend logs show `python -m app.migrate` finished with "Database is up to date."
      or "Applied N migration(s)." on start-up.
- [ ] `GET <backend>/health` returns `{"status": "ok"}`.
- [ ] `GET <backend>/health/ready` returns 200 with `"pending_migrations": []`.
      (503 means the database is unreachable or migrations did not run.)
- [ ] You have four test accounts or can create them: learner, instructor, mentor, admin.

## 1. Accounts and sign-in (Supabase Auth)

- [ ] Sign up as a new learner; the confirmation email arrives and its link works.
- [ ] Log in. Open `/courses` while signed out: you are sent to log in, then returned to `/courses`.
- [ ] "Forgot password?" sends an email; its link opens "Choose a new password", saving
      works, and you land on the dashboard. Try the link on a second device too (works
      only if the token-hash email template from DEPLOY.md is set).
- [ ] Switch to Kiswahili; reload; the language stays.
- [ ] Sign out; the dashboard is no longer reachable.

## 2. Admin and roles

- [ ] As admin, search for the new learner by email on the Admin page (they appear
      after their first sign-in). Add the Instructor role, then remove it.
- [ ] Give the mentor account the Mentor role.

## 3. Course authoring and AI material (Storage + Gemini)

- [ ] As instructor, create a draft course with two modules and Markdown lessons
      (heading, list, code block). Preview shows the formatting.
- [ ] Reorder modules and lessons; delete one lesson; leaving with unsaved edits warns you.
- [ ] Add a course quiz with a pass mark.
- [ ] Upload a small PDF (under 15 MB). It appears as "Waiting for approval".
- [ ] Click "Approve and index". It reports success (this calls Gemini embeddings).
- [ ] As admin, publish the course.

## 4. Learner journey

- [ ] As the learner: complete the profile, take the placement assessment, generate a
      roadmap (Gemini), enrol in the new course.
- [ ] Lessons render Markdown; "Mark complete" updates progress.
- [ ] Ask the AI Tutor a question the PDF answers: the reply is labelled "From course
      materials" and lists the PDF with a page number and excerpt.
- [ ] Ask a question the PDF does not cover: labelled "General guidance", no sources.
- [ ] Reload the tutor page: the conversation is restored; delete it from History.
- [ ] Pass the quiz and finish all lessons: the course shows "Course completed" and
      "View certificate". The certificate prints (or saves as PDF) on one page.
- [ ] Open the certificate's verification link in a private window: "This certificate is genuine."

## 5. Review, results and notifications

- [ ] If a placement attempt has a written answer that needs review, it appears under
      Admin > Reviews. Grade it with a comment.
- [ ] The learner gets a notification (bell icon) and, if SMTP is configured, an email.
      "My results" shows the new score and the reviewer's comment.
- [ ] As admin, assign the mentor to the learner under Admin > Mentoring. The learner and
      the mentor are both notified.
- [ ] As mentor, add a session; the learner sees it on the dashboard and is notified.
- [ ] As admin, revoke the certificate; its verification page now says "revoked". Reinstate it.

## 6. Privacy, security and monitoring

- [ ] `/privacy` shows the notice in English and Kiswahili, with your contact address.
- [ ] On the Account page, "Download my data" saves a JSON file containing the learner's
      profile, progress, results and Tutor questions (and no correct answers).
- [ ] Create a throwaway learner, delete it from its Account page: you land on the start
      page with a confirmation, the account can no longer log in, and in Supabase Auth
      the user is gone.
- [ ] Open the browser console on a few pages: no "Content Security Policy" errors.
- [ ] If `SENTRY_DSN` is set: run `throw new Error("staging test")` from the browser
      console inside `setTimeout`, and check the error appears in Sentry/GlitchTip without
      any name or email address.

## 7. Phone and slow connection

- [ ] On an Android phone: open the site, "Add to Home screen", launch it.
- [ ] Visit a few pages, turn on airplane mode, reopen one: it loads, and an offline
      banner shows. A page never visited shows "You're offline".
- [ ] In Chrome DevTools, throttle to "Slow 4G" and check the dashboard and a lesson
      load in a reasonable time.

## 8. Afterwards

- [ ] Check backend logs for errors during the run.
- [ ] Check `ai_agent_runs` for failed or blocked AI calls.
- [ ] Delete or anonymise the test accounts if the staging database is shared.
