# BLECA design system

The look is meant to feel like a well-made study notebook: warm paper, deep forest-green ink and a
marigold accent, rather than a generic SaaS template. BLECA's signature motif is the **route**: a
learning path climbing towards a sun. It appears in the logo, the course covers, the hero and
empty states.

## Tokens (`frontend/tailwind.config.ts`, values in `frontend/app/globals.css`)

| Token | Use |
| --- | --- |
| `paper` `#f6f4ef` | Page background |
| `ink` `#13201a` | Dark panels (focus panel, tutor spotlight, code blocks) |
| `brand-*` (forest green, main `brand-700` `#155a44`) | Actions, links, active navigation, progress |
| `sun-*` (marigold) | Achievements, highlights, "needs attention". Never body text |
| `slate-*` | Re-tuned to warm neutrals, so every existing `slate-*` class follows the theme. `slate-500` and darker meet WCAG AA as text |
| `night` `#13201a` | Fixed dark (never changes with the theme): text on marigold, modal backdrops, code blocks |
| `shadow-card` / `shadow-lift` / `shadow-pop` | Resting cards / hovered cards / floating layers (menus, dialogs, toasts) |

## Light and dark themes

Every colour token is a CSS variable with a light and a dark value, so the same classes work in
both themes and new pages get dark mode for free. In the dark theme, `white` is the card surface,
`paper` the page and `ink` the strongest text; the other scales are mirrored (`red-50` stays a soft
tint, `red-700` stays readable text) and the marigold accent stays bright. Text steps (500 and up)
keep at least 4.5:1 contrast on dark cards.

- People pick Light, Dark or "Match this device" on the Account page, or flip it with the sun/moon
  button beside the language switch. The choice is kept on the device (`lib/theme.tsx`); a small
  script in `<head>` applies it before the first paint, so a dark page never flashes light.
- Add `light-scope` to an element that should look the same in both themes: dark spotlight panels
  (`bg-ink text-white`), course covers and certificates. Inside it, every class uses light values.
- Avoid hard-coded hex colours in components; if one is needed, check it in both themes.
- Printing always uses the light palette.

## Type

- **Fraunces** (`font-display`) for page titles, big numbers and editorial headings.
- **Instrument Sans** (`font-sans`) for everything else.
- Both are self-hosted in `frontend/app/fonts/` (Latin subset, Open Font License), so builds and first
  paint do not depend on a font service.

## Components (`frontend/components/ui.tsx` unless noted)

- `Button` / `ButtonLink`: `primary`, `outline`, `ghost`, `danger` (outlined), `destructive` (solid red,
  for confirming deletions), `inverse` (on dark panels); sizes `sm`, `md`, `lg`.
- `PageHeader` (optional `eyebrow`), `Section`, `Card`, `Stat`, `ProgressBar`, `ProgressRing`,
  `Badge` (status dot so colour is never the only signal), `Avatar`, `EmptyState`, `Skeleton`
  (shimmer), `Alert`, `Toast`, `BackLink`.
- `useConfirm()` (`components/confirm.tsx`): an accessible modal dialog that replaces
  `window.confirm()`. Pass `destructive: true` for irreversible actions.
- `PasswordInput showStrength` (`components/password-input.tsx`): show/hide toggle and a strength meter.
- `CourseCover` (`components/course-cover.tsx`): a generated cover per course, stable for a given title.
- `Reveal` (`components/reveal.tsx`): fade-up on scroll for marketing sections only.
- `EvidenceView` (`components/evidence-view.tsx`): the tutor's evidence trail. A one-line verdict,
  then one row per retrieved excerpt: rank, material and page, relevance as a number and a bar, and
  a text label (Cited / Not cited / Below the line). The bar is `brand-600` above the threshold and
  `slate-300` below it, with a `sun-500` marker at the threshold, so colour is never the only signal.
  The tutor loads it on demand under a "How this answer was checked" disclosure (`aria-expanded`).
- `EvidenceExplainer` (`components/evidence-explainer.tsx`): the home page's sample version, a tab
  list (arrow keys move between tabs) over three sample questions, labelled as sample data.
- `DemoBanner` (`components/demo-banner.tsx`): shown only in offline demo builds
  (`NEXT_PUBLIC_DEMO_MODE=1`). A marigold bar on every page saying that data and AI replies are
  sample ones, with "Reset demo". It sets `--demo-banner` to its height, and fixed or sticky
  elements offset themselves by `var(--demo-banner, 0px)`.
- `LearningRoute` (`components/learning-route.tsx`): the logo's route drawn large, for dark
  panels. Stops are listed top to bottom with the certificate (a marigold sun) at the top; the
  line is marigold up to the stop marked "here". Each stop's state is also given in text ("You are
  here", or a screen-reader note for done and locked), so the dots are never the only signal. Used
  in the sign-up and log-in brand panel (`decorative`) and in the learner dashboard's top panel
  (`compact`, with links).

## Layout

- Signed-in app: sidebar navigation on wide screens (grouped by Learn / Progress / Mentoring /
  Manage, by role), a top bar with notifications, and bottom tabs plus an account sheet on phones
  and tablets.
- Sign-in screens: form on the left, a quiet brand panel on wide screens.
- Home page copy lives in `frontend/lib/landing-content.ts` (English) and `landing-content-sw.ts`
  (Kiswahili, loaded on demand) to keep the page within its 135 kB JavaScript budget. The team
  section renders only from `frontend/lib/team.ts`; add real people there, never placeholders.

## Motion and accessibility

- Motion is short (150–700 ms), eased, and switched off under `prefers-reduced-motion`.
- Focus rings are always visible for keyboard users; touch targets are at least 36 px (44 px for
  primary actions).
- The Playwright suite runs axe (WCAG 2.1 A/AA) on every page, on desktop and phone sizes, in
  both the light and dark themes.
