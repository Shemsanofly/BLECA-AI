"use client";
import { useEffect, useState } from "react";
import type { Markdown as MarkdownType } from "./markdown";

type Props = React.ComponentProps<typeof MarkdownType>;
let loaded: typeof MarkdownType | null = null;
let loading: Promise<typeof MarkdownType> | null = null;
const load = () => {
  loading ??= import("./markdown").then((m) => (loaded = m.Markdown)).catch((e) => { loading = null; throw e; });
  return loading;
};
// Pages that show Markdown start downloading the parser as soon as they load, alongside
// their data, so text rarely has to be re-laid out (which would shift the page) once it arrives.
if (typeof window !== "undefined") load().catch(() => {});

/**
 * Markdown whose parser is kept out of each page's initial JavaScript. Until the parser
 * arrives (or if it fails to load on a bad connection) the text is shown as plain text
 * with its line breaks.
 */
export function Markdown(props: Props) {
  const [Component, setComponent] = useState<typeof MarkdownType | null>(() => loaded);
  useEffect(() => {
    if (Component) return;
    let alive = true;
    load().then((m) => { if (alive) setComponent(() => m); }).catch(() => {});
    return () => { alive = false; };
  }, [Component]);
  if (Component) return <Component {...props} />;
  return (
    <div className={`md ${props.variant === "chat" ? "md-chat" : ""} ${props.className || ""}`}>
      <p className="whitespace-pre-wrap">{props.children}</p>
    </div>
  );
}
