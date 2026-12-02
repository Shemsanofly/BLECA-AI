"use client";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";

const components: Components = {
  a: ({ node: _node, href, children, ...p }) => {
    const external = !!href && /^https?:\/\//i.test(href);
    return <a {...p} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{children}</a>;
  },
  // Lesson images can come from any host, which next/image can't serve without a domain allowlist.
  // eslint-disable-next-line @next/next/no-img-element
  img: ({ node: _node, alt, ...p }) => <img {...p} alt={alt || ""} loading="lazy" />,
  table: ({ node: _node, ...p }) => <div className="md-table"><table {...p} /></div>,
};

/**
 * Renders Markdown safely: raw HTML is never rendered and unsafe link protocols are
 * stripped by react-markdown. Single newlines become line breaks so lessons written
 * as plain text keep their layout.
 *
 * `chat` is for AI-generated text: images are dropped so a reply can't load remote
 * URLs (which could leak conversation content) without the learner clicking anything.
 */
export function Markdown({ children, variant = "lesson", className = "" }: { children: string; variant?: "lesson" | "chat"; className?: string }) {
  return (
    <div className={`md ${variant === "chat" ? "md-chat" : ""} ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} components={components}
        {...(variant === "chat" ? { disallowedElements: ["img"], unwrapDisallowed: true } : {})}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
