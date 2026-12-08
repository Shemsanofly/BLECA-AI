import Link from "next/link";
import { CheckIcon } from "./icons";

/** One stop on the route. "sun" is a certificate earned, "sun-dim" one still ahead. */
export type RouteStop = {
  key: string;
  title: React.ReactNode;
  body?: React.ReactNode;
  state: "sun" | "sun-dim" | "done" | "here" | "todo" | "locked";
  href?: string;
  /** Read out after the title, for states the dot alone shows (done, locked). */
  srNote?: string;
  /** A small tag after the title, such as "You are here". */
  tag?: React.ReactNode;
};

// Horizontal position of each dot inside the gutter, top to bottom, so the line winds like the logo's.
const X = [40, 16, 36, 14, 30, 18];
const GUTTER = 64;

/** A smooth line through the dots, from the bottom edge up. y is in percent of the route's height. */
function routePath(xs: number[]) {
  const n = xs.length;
  const pts = xs.map((x, i) => [x, ((i + 0.5) / n) * 100] as const).reverse();
  let prev: readonly [number, number] = [pts[0][0] - 8, 100];
  let d = `M${prev[0]} ${prev[1]}`;
  for (const p of pts) {
    const ym = (prev[1] + p[1]) / 2;
    d += ` C${prev[0]} ${ym} ${p[0]} ${ym} ${p[0]} ${p[1]}`;
    prev = p;
  }
  return d;
}

/**
 * The BLECA learning route: a line climbing through the steps towards the marigold sun (a
 * certificate), as in the logo. Drawn for dark panels. Stops are listed top to bottom; the line
 * is brighter up to the stop marked "here", so it shows how far the learner has come.
 * Give the container a height with `className`; the stops share it equally.
 */
export function LearningRoute({ stops, className = "", decorative = false, showBodies = "wide", compact = false }:
  { stops: RouteStop[]; className?: string; decorative?: boolean; showBodies?: "wide" | "never"; compact?: boolean }) {
  const n = stops.length;
  const xs = X.slice(0, n);
  const d = routePath(xs);
  const here = stops.findIndex((s) => s.state === "here");
  // Travelled: everything below the "here" stop, or the whole line once nothing is left to do.
  const travelledFrom = here >= 0 ? ((here + 0.5) / n) * 100 : stops.every((s) => s.state === "done" || s.state === "sun") ? 0 : 100;
  const clipId = `route-travelled-${n}-${here}`;
  return (
    <ol className={`relative grid ${className}`} style={{ gridTemplateRows: `repeat(${n}, minmax(0, 1fr))` }} aria-hidden={decorative || undefined}>
      <svg className="animate-reveal-up pointer-events-none absolute inset-y-0 left-0 h-full" width={GUTTER} viewBox={`0 0 ${GUTTER} 100`} preserveAspectRatio="none" aria-hidden="true">
        <defs><clipPath id={clipId}><rect x="-10" y={travelledFrom} width={GUTTER + 20} height={100 - travelledFrom + 1} /></clipPath></defs>
        <path d={d} fill="none" stroke="currentColor" className="text-white/25" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path d={d} fill="none" stroke="currentColor" className="text-sun-300" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" clipPath={`url(#${clipId})`} />
      </svg>
      {stops.map((s, i) => {
        const title = (
          <>
            {s.title}
            {s.srNote && <span className="sr-only"> ({s.srNote})</span>}
          </>
        );
        const titleClass = `${compact ? "text-[14px]" : "text-[15px]"} font-medium leading-snug ${s.state === "sun" ? "text-sun-300" : s.state === "locked" ? "text-white/45" : s.state === "done" ? "text-white/70" : "text-white"}`;
        return (
          <li key={s.key} className="relative flex min-h-0 items-center" style={{ paddingLeft: GUTTER + 12 }}>
            <Dot state={s.state} x={xs[i]} delay={0.15 + (n - 1 - i) * 0.08} />
            <div className="min-w-0">
              <p className={titleClass}>
                {s.href && !decorative
                  ? <Link href={s.href} className="rounded underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun-300 focus-visible:ring-offset-2 focus-visible:ring-offset-ink">{title}</Link>
                  : title}
                {s.tag && !compact && <span className="ml-2 whitespace-nowrap rounded-full bg-white/10 px-2 py-0.5 text-[12px] font-medium text-white/85">{s.tag}</span>}
              </p>
              {s.tag && compact && <p className="mt-0.5 text-[12px] font-medium text-sun-300">{s.tag}</p>}
              {s.body && showBodies === "wide" && <p className="mt-0.5 hidden text-[13px] leading-snug text-white/55 min-[1200px]:line-clamp-1 [@media(max-height:560px)]:!hidden">{s.body}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Dot({ state, x, delay }: { state: RouteStop["state"]; x: number; delay: number }) {
  const base = "animate-pop absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full";
  const style = { left: x, animationDelay: `${delay}s` };
  switch (state) {
    case "sun": return <span style={style} className={`${base} h-6 w-6 bg-sun-400 shadow-[0_0_0_6px_rgba(245,165,36,0.18),0_0_32px_rgba(245,165,36,0.55)]`} />;
    case "sun-dim": return <span style={style} className={`${base} h-6 w-6 border-2 border-dashed border-sun-400/70 bg-ink`} />;
    case "done": return <span style={style} className={`${base} h-[18px] w-[18px] bg-sun-300 text-ink`}><CheckIcon size={11} strokeWidth={3} /></span>;
    case "here": return <span style={style} className={`${base} h-4 w-4 border-[3px] border-ink bg-white shadow-[0_0_0_3px_rgba(255,255,255,0.9),0_0_0_9px_rgba(255,255,255,0.12)]`} />;
    case "todo": return <span style={style} className={`${base} h-3 w-3 border-2 border-white/70 bg-ink`} />;
    default: return <span style={style} className={`${base} h-3 w-3 border border-white/30 bg-ink`} />;
  }
}
