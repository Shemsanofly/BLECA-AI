/** A generated cover for a course, so the catalogue has visual variety without stock images.
 *  The palette and route shape come from the title, so a course always looks the same. */
const PALETTES = [
  { bg: "bg-brand-700", fg: "text-white", line: "text-brand-300", dot: "#f5a524" },
  { bg: "bg-sun-200", fg: "text-sun-800", line: "text-sun-500", dot: "#155a44" },
  { bg: "bg-ink", fg: "text-white", line: "text-brand-500", dot: "#fbc25a" },
  { bg: "bg-brand-100", fg: "text-brand-900", line: "text-brand-400", dot: "#e08b0b" },
  { bg: "bg-[#e9e3f5]", fg: "text-violet-900", line: "text-violet-400", dot: "#155a44" },
  { bg: "bg-[#dcebf2]", fg: "text-sky-900", line: "text-sky-500", dot: "#e08b0b" },
];
const ROUTES = [
  "M-10 90C40 90 50 50 100 50s60 30 100 30 40-55 70-75",
  "M-10 70C30 30 80 95 130 60S220 20 270 40",
  "M-10 95C60 80 70 30 120 35s50 45 90 40 40-50 70-70",
];

function hash(s: string) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }

export function CourseCover({ title, className = "", size = "md" }: { title: string; className?: string; size?: "sm" | "md" }) {
  const h = hash(title);
  const p = PALETTES[h % PALETTES.length];
  const route = ROUTES[(h >> 3) % ROUTES.length];
  const letter = title.trim().charAt(0).toUpperCase() || "B";
  return (
    <div aria-hidden="true" className={`light-scope relative overflow-hidden ${p.bg} dark:brightness-90 ${className}`}>
      <svg viewBox="0 0 260 110" preserveAspectRatio="none" className={`absolute inset-0 h-full w-full ${p.line}`}>
        <path d={route} fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="1 9" strokeLinecap="round" />
      </svg>
      <span className={`absolute font-display font-medium leading-none ${p.fg} ${size === "sm" ? "bottom-1.5 left-2.5 text-2xl" : "bottom-3 left-4 text-5xl"}`}>{letter}</span>
      <span className="absolute rounded-full" style={{ background: p.dot, width: size === "sm" ? 8 : 14, height: size === "sm" ? 8 : 14, right: size === "sm" ? 8 : 18, top: size === "sm" ? 8 : 16 }} />
    </div>
  );
}
