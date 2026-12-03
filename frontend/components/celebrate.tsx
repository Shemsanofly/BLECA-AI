"use client";
import { useEffect, useMemo, useState } from "react";

/** True when the person has asked their device for less motion. */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/** Animates a number from 0 up to `target` (ease-out). Jumps straight there with reduced motion. */
export function useCountUp(target: number, durationMs = 900) {
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(reduced ? target : 0);
  useEffect(() => {
    if (reduced) { setValue(target); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      setValue(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, reduced]);
  return value;
}

const COLORS = ["#10b981", "#047857", "#34d399", "#f59e0b", "#3b82f6", "#ec4899"];

/**
 * A short burst of confetti over the page. Decorative only: hidden from screen readers,
 * never blocks clicks, and skipped entirely when reduced motion is requested.
 * Change `burstKey` to fire again.
 */
export function Confetti({ burstKey = 0, pieces = 70 }: { burstKey?: number; pieces?: number }) {
  const reduced = usePrefersReducedMotion();
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), 3200);
    return () => clearTimeout(timer);
  }, [burstKey]);
  const bits = useMemo(() => Array.from({ length: pieces }, (_, i) => ({
    left: Math.random() * 100,
    dx: `${(Math.random() - 0.5) * 30}vw`,
    spin: `${(Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540)}deg`,
    delay: `${Math.random() * 0.35}s`,
    duration: `${1.6 + Math.random() * 1.2}s`,
    color: COLORS[i % COLORS.length],
    w: 6 + Math.random() * 6,
    round: Math.random() < 0.3,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [burstKey, pieces]);
  if (reduced || !visible) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {bits.map((b, i) => (
        <span key={i} className="absolute top-0 block animate-confetti-fall"
          style={{
            left: `${b.left}%`, width: b.w, height: b.round ? b.w : b.w * 0.45, background: b.color,
            borderRadius: b.round ? "9999px" : "2px",
            ["--dx" as string]: b.dx, ["--spin" as string]: b.spin, ["--delay" as string]: b.delay, ["--duration" as string]: b.duration,
          } as React.CSSProperties} />
      ))}
    </div>
  );
}
