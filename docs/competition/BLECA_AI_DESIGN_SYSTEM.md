# BLECA AI: design system

Date: 2026-12-07. This describes the design system as it exists in the code. Every hex value
below was converted from the CSS variables in `frontend/app/globals.css` (which store colours as
`r g b` triples) or read from the source file named. The shorter team guide is `docs/DESIGN.md`.

## 1. Idea

The interface is meant to feel like a well-made study notebook: warm paper, deep forest-green ink
and a marigold accent. The recurring motif is the **route**, a learning path climbing towards a sun.
It appears in the logo, the generated course covers, the hero and empty states. The design should
make learning records and AI evidence easy to read on a phone, in English or Kiswahili, in light or
dark.

## 2. Where tokens live

| What | File |
| --- | --- |
| Colour variables, light and dark sets | `frontend/app/globals.css` (`:root, .light-scope` and `.dark, .dark-scope`) |
| Tailwind names for the variables, font stacks, shadows, keyframes | `frontend/tailwind.config.ts` |
| Fonts (self-hosted) | `frontend/app/fonts/`, loaded in `frontend/app/layout.tsx` |
| Components | `frontend/components/ui.tsx` and the files named in section 6 |

Each Tailwind colour is `rgb(var(--name) / <alpha-value>)`, so opacity modifiers such as
`bg-white/70` work and every class switches theme when `.dark` is set on `<html>`.

## 3. Colour

### 3.1 Surfaces and text

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `white` | `#ffffff` | `#1e1d1a` | Card surface |
| `paper` | `#f6f4ef` | `#151412` | Page background |
| `ink` | `#13201a` | `#f2efe9` | Dark panels in light theme; strongest text in dark theme |
| `night` | `#13201a` | `#13201a` (fixed) | Never changes: text on marigold, modal backdrops, code blocks |

### 3.2 Brand (forest green)

`brand-700` is the main action colour (buttons, links, active navigation, progress).

| Step | Light | Dark |
| --- | --- | --- |
| 50 | `#eff7f3` | `#15201a` |
| 100 | `#d8ede3` | `#162d24` |
| 200 | `#b2dbc8` | `#163a2e` |
| 300 | `#80c0a5` | `#174f3c` |
| 400 | `#4fa282` | `#1b6c51` |
| 500 | `#2b8565` | `#2b8565` |
| 600 | `#1b6c51` | `#4fa282` |
| 700 | `#155a44` | `#80c0a5` |
| 800 | `#114a39` | `#b2dbc8` |
| 900 | `#0e3d2f` | `#d8ede3` |
| 950 | `#07241b` | `#eff7f3` |

### 3.3 Sun (marigold accent)

Used for achievements, highlights and "needs attention", and for the threshold marker in the
evidence trail. Never used for body text. `sun-400` and `sun-500` stay bright in both themes.

| Step | Light | Dark |
| --- | --- | --- |
| 50 | `#fff8e6` | `#241c12` |
| 100 | `#feedbf` | `#362612` |
| 200 | `#fdd98a` | `#503310` |
| 300 | `#fbc25a` | `#7b490c` |
| 400 | `#f5a524` | `#f5a524` |
| 500 | `#e08b0b` | `#e08b0b` |
| 600 | `#b86d06` | `#f5a524` |
| 700 | `#8f5309` | `#fbc25a` |
| 800 | `#6b3f0b` | `#fdd98a` |
| 900 | `#4f2f0a` | `#feedbf` |
| 950 | `#2e1b05` | `#fff8e6` |

### 3.4 Slate (warm neutrals)

Tailwind's `slate` scale is re-tuned to warm paper greys, so every `slate-*` class follows the theme.
`slate-500` and darker meet WCAG AA as text on white and on paper.

| Step | Light | Dark |
| --- | --- | --- |
| 50 | `#f9f8f5` | `#262420` |
| 100 | `#f2f0eb` | `#2d2b27` |
| 200 | `#e5e2da` | `#3a3732` |
| 300 | `#d3cfc5` | `#4d4943` |
| 400 | `#a9a397` | `#716b61` |
| 500 | `#736d61` | `#a39d91` |
| 600 | `#575249` | `#bdb7ab` |
| 700 | `#433f38` | `#d3cec4` |
| 800 | `#2a2723` | `#e5e1d9` |
| 900 | `#1b1a17` | `#f2efe9` |
| 950 | `#0f0e0c` | `#faf9f6` |

### 3.5 Status scales

`red`, `amber`, `sky` and `violet` use Tailwind's standard light values (for example `red-700`
`#b91c1c`, `amber-700` `#b45309`, `sky-700` `#0369a1`, `violet-700` `#6d28d9`). In dark mode each
scale is mirrored (50 with 950, 100 with 900, and so on) and the lightest tints are blended towards
the card surface, so `bg-red-50 text-red-700` stays a soft tint with readable text in both themes
(dark `red-50` is `#2d1614`, dark `red-700` is `#fca5a5`). They are used for errors, warnings,
informational badges and two course-cover palettes, never as large decorative fills.

### 3.6 Checked contrast pairs

Computed with the WCAG 2.1 relative-luminance formula from the hex values above.

| Pair | Ratio |
| --- | --- |
| White text on `brand-700` (primary button, "Cited" label), light | 8.15:1 |
| Dark-theme "Cited" label: card colour `#1e1d1a` on dark `brand-700` `#80c0a5` | 8.03:1 |
| `night` on `sun-400` (demo banner) | 8.24:1 |
| `slate-500` on white, light | 5.14:1 |
| `slate-500` on paper, light | 4.67:1 |
| `slate-500` on card, dark | 6.25:1 |
| `slate-900` on paper, light | 15.83:1 |
| `ink` on paper, dark | 16.04:1 |

### 3.7 Fixed colours outside the variable system

A few values are hard-coded on purpose, inside `.light-scope` or for brand marks:

| Where | Values |
| --- | --- |
| Logo mark (`components/icons.tsx`) | `#155a44` tile, white route, `#f5a524` sun |
| Browser theme colour (`app/layout.tsx`) | `#155a44` light, `#151412` dark |
| Course covers (`components/course-cover.tsx`) | Six palettes from brand, sun, ink, plus `#e9e3f5` and `#dcebf2` tints; route dot `#155a44`, `#f5a524`, `#fbc25a` or `#e08b0b` |
| Code blocks in Markdown | `night` background, `#f2f0eb` text, both themes |

## 4. Typography

| Role | Family | Tailwind | Weights loaded | Notes |
| --- | --- | --- | --- | --- |
| Display: page titles, big numbers, editorial headings, logo word | Fraunces (variable, optical size 9 to 144) | `font-display` | 300 to 700 | `letter-spacing: -0.02em`, optical sizing on |
| Text: everything else | Instrument Sans (variable) | `font-sans` | 400 to 700 | Body uses stylistic sets `ss01`, `cv11` |
| Code | System monospace (`ui-monospace`, SF Mono, Menlo, Consolas) | `font-mono` | system | |

- Both fonts are self-hosted from `frontend/app/fonts/` (Latin subset, which covers English and
  Kiswahili; SIL Open Font License 1.1) with `display: swap`, so neither the build nor first paint
  depends on a font service. This also keeps the offline demo working without internet.
- Fallbacks: Georgia, Cambria, Times New Roman for display; system UI fonts for text.
- Lesson and tutor Markdown (`.md`) is 15.5 px with 1.7 line height; tutor chat (`.md-chat`) 15 px.
- Eyebrow labels (`.eyebrow`): 11 px, semibold, uppercase, `0.14em` tracking, `slate-500`.

## 5. Space, shape and depth

| Aspect | Rule |
| --- | --- |
| Spacing | Tailwind's default 4 px scale; no custom spacing tokens |
| Radius | Tailwind defaults: `rounded-md` 6 px (small labels, back links), `rounded-lg` 8 px (buttons, inputs, alerts, toasts), `rounded-xl` 12 px (cards, evidence panel), `rounded-2xl` 16 px (dialogs, explainer panel), `rounded-full` (badges, progress bars, relevance bars). Logo tile `rx="9"` on a 32 px mark |
| Shadows | `shadow-card` (resting cards), `shadow-lift` (hovered cards), `shadow-pop` (menus, dialogs, toasts, the landing explainer), `shadow-inset-top` (subtle highlight on primary buttons). All use warm `rgba(27, 26, 23, ...)` |
| Texture | `.bg-grain`: a 22 px dot grid at 7% ink, behind heroes and sign-in screens only |
| Touch targets | Buttons: `sm` 36 px, `md` 44 px, `lg` 50 px minimum height |

## 6. Components

From `frontend/components/ui.tsx` unless noted.

| Component | Variants and notes |
| --- | --- |
| `Button`, `ButtonLink` | `primary` (brand-700), `outline`, `ghost`, `danger` (outlined), `destructive` (solid red, confirming deletions), `inverse` (on dark panels); sizes `sm`, `md`, `lg`; visible focus ring `brand-600` |
| `Badge` | Tones `slate`, `green`, `amber`, `sun`, `blue`, `red`; always a small dot plus a word, so colour is never the only signal |
| `Alert`, `Toast` | Tones success, info, warning, error; error uses `role="alert"`, others `role="status"`; each has an icon |
| `Card`, `Stat`, `Section`, `PageHeader` (optional eyebrow) | Card: `rounded-xl`, `border-slate-200`, `bg-white`, `shadow-card` |
| `ProgressBar`, `ProgressRing` | `brand-600` in progress, `sun-500` when complete; `role="progressbar"` |
| `EmptyState`, `Skeleton` | Empty state carries the sun dot of the route motif; skeleton shimmer |
| `Avatar` | Initials on one of five fixed tints |
| `useConfirm()` (`components/confirm.tsx`) | Accessible modal dialog replacing `window.confirm()`; `destructive: true` for irreversible actions |
| `PasswordInput` (`components/password-input.tsx`) | Show and hide toggle; optional strength meter with text labels |
| `CourseCover` (`components/course-cover.tsx`) | Generated cover per course, stable for a title; no stock images |
| `Reveal` (`components/reveal.tsx`) | Fade-up on scroll, marketing sections only; off under reduced motion |
| `EvidenceView` (`components/evidence-view.tsx`) | The evidence trail; section 7 |
| `EvidenceExplainer` (`components/evidence-explainer.tsx`) | Landing-page panel: sample questions as tabs (arrow keys move between them), answer, label, and the same `EvidenceView` |
| `DemoBanner` (`components/demo-banner.tsx`) | Offline demo only; section 8 |

Layout: signed-in pages have a sidebar on wide screens (grouped Learn, Progress, Mentoring, Manage,
by role), a top bar with notifications, and bottom tabs plus an account sheet on phones and
tablets. Sign-in screens have the form on the left and a quiet brand panel on wide screens.

## 7. Evidence-trail visual language

The evidence trail is the product's signature, so it has its own fixed rules.

### 7.1 Answer label

Every tutor answer carries a `Badge`:

| Label (English) | Label (Kiswahili) | Badge tone | Meaning |
| --- | --- | --- | --- |
| From course materials | Kutoka kwenye nyenzo za kozi | `green` (brand) | Verdict `grounded`: cites an excerpt that passed the line |
| General guidance | Mwongozo wa jumla | `amber` (sun) | Any other verdict |

### 7.2 Disclosure

"How this answer was checked" ("Jinsi jibu hili lilivyothibitishwa") sits under the answer, collapsed by default, as a button with
`aria-expanded` and `aria-controls`. The panel (`rounded-xl`, `border-slate-200`,
`bg-slate-50/60`) and its strings load only when opened, to protect the tutor page's JavaScript
budget.

### 7.3 Inside the panel

```mermaid
flowchart TB
    V["Verdict sentence with icon: tick in brand-100 circle if grounded, alert in amber-100 circle otherwise"]
    H["Heading: What the search found"]
    R["One row per excerpt: rank, material title and page, Relevance 0.00, status label"]
    B["Relevance bar: fill to the score, marker at the threshold"]
    X["Excerpt, two lines"]
    L["Legend: what relevance means and what the marker is"]
    V --> H --> R --> B --> X --> L
```

| Element | Rule |
| --- | --- |
| Verdict sentence | Plain language, names counts ("2 of 3 excerpts were relevant enough to use, and the answer cites 1"); text `brand-900` if grounded, `amber-900` otherwise |
| Relevance number | "Relevance 0.84", 2 decimals, tabular figures, `slate-600` |
| Status label | **Cited** (solid `brand-700`, white text); **Not cited** (passed the line, not used: `slate-100` fill, `slate-700` text); **Below the line** (not given to the model: no fill, `slate-500` text). Kiswahili: Imenukuliwa, Haikunukuliwa, Chini ya mstari |
| Relevance bar | 8 px track `slate-100`, `rounded-full`; fill width = relevance x 100%; fill `brand-600` if above the line, `slate-300` if below |
| Threshold marker | 3 px vertical tick in `sun-500` (`#e08b0b`), taller than the bar, placed at the threshold (0.45) |
| Excerpt | `slate-600`, clamped to two lines |
| Legend | Info icon; explains that relevance runs from 0 to 1 and the marker is the relevance needed before the tutor may use an excerpt |

**Colour is never the only signal.** The bar is `aria-hidden`; the same information is in the
number and the text label. A learner who cannot tell green from grey still reads "Relevance 0.39"
and "Below the line".

**No fake precision, no fake data.** Scores are rounded to 2 decimals. On the landing page the
explainer's questions, excerpts and scores are labelled "Sample course, excerpts and scores, to
show how it works".

## 8. Demo banner

Present on every page only in demo builds (`NEXT_PUBLIC_DEMO_MODE=1`); real builds contain none
of it.

| Aspect | Rule |
| --- | --- |
| Text | "Offline demo: sample data and pre-written AI replies. Nothing is sent to real services." (Kiswahili: "Onyesho nje ya mtandao: data ya mfano na majibu ya AI yaliyoandikwa tayari. Hakuna kinachotumwa kwa huduma halisi.") |
| Action | "Reset demo" button restores the sample dataset and reloads |
| Look | Fixed to the top, full width, `sun-400` background, `night` text (8.24:1), 13 px medium; inside `.light-scope` so it looks the same in both themes |
| Semantics | `role="note"` |
| Layout | Publishes its height as `--demo-banner`; the page, sidebar and sticky headers sit below it, so it never covers content |

## 9. Motion

| Rule | Where |
| --- | --- |
| Short and eased: most transitions 150 to 250 ms; progress fills and scroll reveal 700 to 1,000 ms; easing `cubic-bezier(0.2, 0.7, 0.2, 1)` | `tailwind.config.ts`, `globals.css` |
| Motion supports meaning: panels fade in, dialogs scale in, progress fills; celebration confetti only at milestones (finishing a course or an assessment) | `components/celebrate.tsx` |
| Reduced motion respected: under `prefers-reduced-motion: reduce` every animation and transition is cut to 0.01 ms, scroll reveal content is shown at once, smooth scrolling is off, counters jump to their value, confetti does not run | `globals.css`, `components/reveal.tsx`, `components/celebrate.tsx` |
| No looping motion beyond loading indicators (dot bounce, skeleton shimmer). The `float` and `draw-line` keyframes exist in the Tailwind config but are not used by any page today | `tailwind.config.ts` |

## 10. Accessibility

| Practice | Status |
| --- | --- |
| axe (WCAG 2.1 A and AA) on every main page, desktop and phone sizes, **light and dark themes** | Runs in Playwright (`frontend/e2e/a11y.spec.ts`) in CI |
| Visible focus ring on links, buttons, summaries and other focusable elements (`ring-2 ring-brand-600 ring-offset-2`) | Shipped |
| Keyboard: evidence disclosure is a button with `aria-expanded`; explainer tabs use `role="tab"` with arrow-key movement; confirmation dialogs use a modal `<dialog>`, so focus stays inside | Shipped |
| Text colours at `slate-500` and darker meet 4.5:1 on both surfaces in both themes | Shipped (section 3.6) |
| Touch targets 36 px minimum, 44 px for primary actions | Shipped |
| Status badges, alerts and evidence labels always pair colour with an icon, dot or word | Shipped |
| Printing uses the light palette (certificates) | Shipped |
| Manual screen-reader and keyboard-only pass before a pilot | Not done [TEAM: schedule] |

## 11. Bilingual content rules

- Every user-facing string exists in English and Kiswahili. English is bundled; Kiswahili is
  downloaded only when someone switches, to keep first-load JavaScript low. Component-local copy
  (evidence trail, demo banner, landing content) follows the same pattern.
- The language switch is on every page and remembered on the device.
- Write short sentences in plain words; prefer verbs over nouns ("Answered from your course
  materials", not "Material-based answer").
- Labels must survive translation length: buttons use `whitespace-nowrap` but layouts must wrap at
  the row level; test both languages on a 390 px wide phone.
- Keep numbers, code and material titles untranslated; translate the words around them
  ("p. 12" becomes "uk. 12").
- Spelling follows the repository's British-leaning usage (enrol, labelled, organisation).
- The Kiswahili copy has **not** been reviewed by a native speaker yet. [TEAM: supply reviewer.]

## 12. What we avoid

| Avoid | Why | Current state |
| --- | --- | --- |
| Purple and blue gradients, neon accents | Generic AI-product look; competes with the evidence for attention | None. The few gradients are soft warm fades (for example `sun-50` to white on certificate cards, a fade behind the tutor input, the route line on the landing page) |
| Glassmorphism (frosted translucent cards as a style) | Lowers text contrast; costly on low-end phones | Not used as a card style. Blur is used functionally on sticky headers, bottom navigation and modal backdrops so text stays readable over scrolled content; one small translucent note sits on the sign-in brand panel |
| Decorative 3D, animated hero illustrations | No information; adds weight to a 135 kB budget | Rejected in the design spec (idea 7) |
| Stock photos of people | Implies users or endorsements we do not have | Generated course covers and the route motif instead |
| Colour as the only signal | Fails colour-blind users | Dots, icons, numbers and words everywhere |
| Hard-coded hex in components | Breaks dark mode | Limited to the cases in section 3.7 |
| Invented statistics, testimonials, logos | Not true | The team section renders only from `frontend/lib/team.ts`, which is empty |
