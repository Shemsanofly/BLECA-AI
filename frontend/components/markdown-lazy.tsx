"use client";
import { useEffect, useState } from "react";
import type { Markdown as MarkdownType } from "./markdown";

type Props = React.ComponentProps<typeof MarkdownType>;
let loaded: typeof MarkdownType | null = null;

/**
 * Markdown that downloads its parser only when something is rendered, keeping it out of
 * each page's initial JavaScript. Until the parser arrives (or if it fails to load on a
 * bad connection) the text is shown as plain text with its line breaks.
 */
export function Markdown(props: Props) {
  const [Component, setComponent] = useState<typeof MarkdownType | null>(() => loaded);
  useEffect(() => {
    if (Component) return;
    let alive = true;
    import("./markdown").then((m) => { loaded = m.Markdown; if (alive) setComponent(() => m.Markdown); }).catch(() => {});
    return () => { alive = false; };
  }, [Component]);
  if (Component) return <Component {...props} />;
  return (
    <div className={`md ${props.variant === "chat" ? "md-chat" : ""} ${props.className || ""}`}>
      <p className="whitespace-pre-wrap">{props.children}</p>
    </div>
  );
}
