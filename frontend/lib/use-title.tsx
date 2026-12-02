/**
 * Give each page a descriptive browser title (WCAG 2.4.2), e.g. "Courses · BLECA AI".
 * React 19 moves a rendered <title> into the document head, and swaps it as pages change.
 */
export function PageTitle({ title }: { title?: string | null }) {
  return <title>{title ? `${title} · BLECA AI` : "BLECA AI"}</title>;
}
