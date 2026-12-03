"use client";
import { useEffect, useRef } from "react";

/**
 * Fades its content up once it scrolls into view. Content is visible without JavaScript
 * and for people who prefer reduced motion (see .reveal in globals.css).
 */
export function Reveal({ children, delay = 0, className = "", as: Tag = "div" }:
  { children: React.ReactNode; delay?: number; className?: string; as?: "div" | "li" | "section" }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return; // already on screen: don't hide it
    el.classList.add("reveal");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { el.classList.add("is-visible"); io.disconnect(); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as any} className={className} style={{ "--reveal-delay": `${delay}ms` } as React.CSSProperties}>{children}</Tag>
  );
}
