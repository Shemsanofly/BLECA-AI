"use client";
import React, { useEffect, useId } from "react";
import Link from "next/link";
import { AlertIcon, ArrowLeftIcon, CheckIcon, InfoIcon } from "./icons";

type Variant = "primary" | "outline" | "ghost" | "danger" | "destructive" | "inverse";
type Size = "lg" | "md" | "sm";

const btnBase =
  "group/btn relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold tracking-[-0.005em] transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-50";
const btnSize: Record<Size, string> = {
  lg: "min-h-[50px] px-6 text-[15px]",
  md: "min-h-[44px] px-4 py-2 text-sm",
  sm: "min-h-[36px] px-3 py-1.5 text-[13px]",
};
const btnVariant: Record<Variant, string> = {
  primary: "bg-brand-700 text-white shadow-card shadow-inset-top hover:bg-brand-800 active:bg-brand-900",
  outline: "border border-slate-300 bg-white text-slate-800 shadow-card hover:border-slate-400 hover:bg-slate-50",
  ghost: "text-slate-700 hover:bg-slate-900/5 hover:text-slate-900",
  danger: "border border-red-200 bg-white text-red-700 hover:border-red-300 hover:bg-red-50",
  destructive: "bg-red-600 text-white shadow-card hover:bg-red-700 active:bg-red-800",
  inverse: "bg-white text-ink shadow-card hover:bg-sun-50",
};

export const buttonClass = (variant: Variant = "primary", size: Size = "md", className = "") =>
  `${btnBase} ${btnSize[size]} ${btnVariant[variant]} ${className}`;

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean };

export function Button({ variant = "primary", size = "md", loading = false, className = "", children, disabled, ...p }: BtnProps) {
  return (
    <button {...p} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass(variant, size, className)}>
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

/** A link styled as a button. Use instead of nesting <Button> inside <Link>. */
export function ButtonLink({ href, variant = "primary", size = "md", className = "", children }:
  { href: string; variant?: Variant; size?: Size; className?: string; children: React.ReactNode }) {
  return <Link href={href} className={buttonClass(variant, size, className)}>{children}</Link>;
}

export const Spinner = ({ className = "h-5 w-5" }: { className?: string }) => (
  <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
    <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-xl border border-slate-200 bg-white p-4 shadow-card sm:p-5 ${className}`}>{children}</div>
);

/** A titled group inside a page: small heading, optional action on the right. */
export function Section({ title, action, children, className = "", id }: { title: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section className={className} aria-labelledby={id}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 id={id} className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const field =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 shadow-card transition-[border-color,box-shadow] duration-150 placeholder:text-slate-500/80 hover:border-slate-400 focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-600/15 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus:ring-red-500/15 sm:text-[15px]";
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${field} ${p.className || ""}`} />;
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea(p, ref) { return <textarea ref={ref} {...p} className={`${field} ${p.className || ""}`} />; });
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`${field} ${p.className || ""}`} />;
export const Label = ({ children }: { children: React.ReactNode }) => <span className="mb-1.5 block text-sm font-medium text-slate-800">{children}</span>;

/**
 * Label + control + optional hint. The label is tied to the control by id and the hint
 * by aria-describedby, so screen readers announce "label, value, hint" cleanly even when
 * the control contains its own buttons (e.g. show/hide password).
 */
type FieldControl = React.ReactElement<{ id?: string; "aria-describedby"?: string }>;

export function Field({ label, hint, children, className = "" }: { label: React.ReactNode; hint?: React.ReactNode; children: FieldControl; className?: string }) {
  const autoId = useId();
  const id: string = children.props.id ?? autoId;
  const hintId = `${id}-hint`;
  const describedBy = [children.props["aria-describedby"], hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-800">{label}</label>
      {React.cloneElement(children, { id, "aria-describedby": describedBy })}
      {hint && <p id={hintId} className="mt-1.5 text-xs leading-relaxed text-slate-500">{hint}</p>}
    </div>
  );
}

type Tone = "error" | "success" | "info" | "warning";
const alertTone: Record<Tone, string> = {
  error: "border-red-200 bg-red-50 text-red-800 [--alert-icon:theme(colors.red.600)]",
  success: "border-brand-200 bg-brand-50 text-brand-900 [--alert-icon:theme(colors.brand.700)]",
  info: "border-sky-200 bg-sky-50 text-sky-900 [--alert-icon:theme(colors.sky.700)]",
  warning: "border-sun-200 bg-sun-50 text-sun-800 [--alert-icon:theme(colors.sun.600)]",
};
export function Alert({ tone = "info", children, className = "" }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  const Icon = tone === "success" ? CheckIcon : tone === "info" ? InfoIcon : AlertIcon;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-relaxed ${alertTone[tone]} ${className}`}>
      <Icon size={18} className="mt-0.5 shrink-0 text-[var(--alert-icon)]" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
export const ErrorText = ({ msg }: { msg: string }) => (msg ? <Alert tone="error">{msg}</Alert> : null);

/** Floating, auto-dismissing confirmation. Visible regardless of scroll position. */
export function Toast({ msg, onDone, tone = "success", duration = 4000 }: { msg: string; onDone: () => void; tone?: Tone; duration?: number }) {
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(onDone, duration);
    return () => clearTimeout(id);
  }, [msg, onDone, duration]);
  if (!msg) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-6 lg:pl-64">
      <div className="pointer-events-auto w-full max-w-sm animate-scale-in rounded-lg shadow-pop"><Alert tone={tone} className="bg-white">{msg}</Alert></div>
    </div>
  );
}

type BadgeTone = "slate" | "green" | "amber" | "blue" | "red" | "sun";
const badgeTone: Record<BadgeTone, [string, string]> = {
  slate: ["bg-slate-100 text-slate-700 ring-slate-200", "bg-slate-400"],
  green: ["bg-brand-50 text-brand-800 ring-brand-200", "bg-brand-500"],
  amber: ["bg-sun-50 text-sun-800 ring-sun-200", "bg-sun-500"],
  sun: ["bg-sun-100 text-sun-800 ring-sun-300", "bg-sun-500"],
  blue: ["bg-sky-50 text-sky-800 ring-sky-200", "bg-sky-500"],
  red: ["bg-red-50 text-red-800 ring-red-200", "bg-red-500"],
};
/** Status label. A small dot keeps colour from being the only signal next to the word. */
export const Badge = ({ children, tone = "slate", className = "", dot = true }: { children: React.ReactNode; tone?: BadgeTone; className?: string; dot?: boolean }) => {
  const [c, d] = badgeTone[tone];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${c} ${className}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${d}`} aria-hidden="true" />}
      {children}
    </span>
  );
};

export function ProgressBar({ value, max = 100, label, className = "" }: { value: number; max?: number; label: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-slate-200/70 ${className}`} role="progressbar"
      aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <div className={`h-full rounded-full transition-[width] duration-700 ease-out ${pct >= 100 ? "bg-sun-500" : "bg-brand-600"}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export const Skeleton = ({ className = "" }: { className?: string }) => <div className={`skeleton rounded-lg ${className}`} />;

export function PageSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-9 w-64 max-w-full" />
      <div className="grid gap-4 pt-2 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
    </div>
  );
}

export function PageHeader({ title, subtitle, action, eyebrow }: { title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode; eyebrow?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-1">
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-[28px] font-medium leading-[1.1] text-slate-900 text-balance sm:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-slate-600 text-pretty">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap gap-2">{action}</div>}
    </div>
  );
}

/** A single figure with its label, for summary rows on dashboards. */
export function Stat({ label, value, hint, icon, className = "" }: { label: React.ReactNode; value: React.ReactNode; hint?: React.ReactNode; icon?: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-3 shadow-card sm:p-4 ${className}`}>
      <div className="flex items-start justify-between gap-2 text-slate-500">
        <p className="text-xs font-medium leading-snug sm:text-[13px]">{label}</p>
        {icon && <span className="hidden shrink-0 sm:block">{icon}</span>}
      </div>
      <p className="mt-2 font-display text-[26px] font-medium tabular-nums leading-none text-slate-900 sm:text-3xl">{value}</p>
      {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/** Initials in a circle, coloured consistently from the name. Drawn as SVG so it is purely
 *  decorative: the link or button around it carries the accessible name. */
export function Avatar({ name, size = 36, className = "" }: { name?: string | null; size?: number; className?: string }) {
  const clean = (name || "").trim();
  const initials = clean ? clean.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() : "?";
  const tones = [["#d8ede3", "#114a39"], ["#feedbf", "#6b3f0b"], ["#e0f2fe", "#075985"], ["#ffe4e6", "#9f1239"], ["#ede9fe", "#5b21b6"]];
  let h = 0; for (const ch of clean) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [bg, fg] = tones[h % tones.length];
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false" className={`shrink-0 ${className}`}>
      <circle cx="20" cy="20" r="20" fill={bg} />
      <text x="20" y="20" dy="0.35em" textAnchor="middle" fill={fg} fontSize="15" fontWeight="600" fontFamily="var(--font-sans), system-ui, sans-serif">{initials}</text>
    </svg>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: React.ReactNode; body?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center">
      {icon && (
        <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-lift ring-1 ring-slate-200">
          <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-sun-400 ring-2 ring-white" aria-hidden="true" />
          {icon}
        </div>
      )}
      <p className="font-display text-lg font-medium text-slate-900">{title}</p>
      {body && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-600 text-pretty">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Circular progress with the percentage in the middle. */
export function ProgressRing({ value, max = 100, size = 88, stroke = 7, label, tone = "light" }:
  { value: number; max?: number; size?: number; stroke?: number; label: string; tone?: "light" | "dark" }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={tone === "dark" ? "stroke-white/15" : "stroke-slate-200"} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c}
          className={`transition-[stroke-dashoffset] duration-1000 ease-out ${tone === "dark" ? "stroke-sun-400" : pct >= 100 ? "stroke-sun-500" : "stroke-brand-600"}`} />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center font-display text-xl font-medium tabular-nums ${tone === "dark" ? "text-white" : "text-slate-900"}`} aria-hidden="true">
        {Math.round(pct)}<span className="text-xs">%</span>
      </span>
    </div>
  );
}

/** "Back to …" link shown above a page title. */
export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group -ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm font-medium text-slate-600 transition-colors hover:text-brand-700">
      <ArrowLeftIcon size={16} className="transition-transform group-hover:-translate-x-0.5" />{children}
    </Link>
  );
}
