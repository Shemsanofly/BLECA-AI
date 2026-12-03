"use client";
import React, { useEffect, useId } from "react";
import Link from "next/link";
import { AlertIcon, CheckIcon, InfoIcon } from "./icons";

type Variant = "primary" | "outline" | "ghost" | "danger";
type Size = "md" | "sm";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition duration-150 active:scale-[0.98] disabled:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const btnSize: Record<Size, string> = { md: "min-h-[44px] px-4 py-2.5 text-sm", sm: "min-h-[36px] px-3 py-1.5 text-xs" };
const btnVariant: Record<Variant, string> = {
  primary: "bg-brand-700 text-white shadow-sm hover:bg-brand-800 active:bg-brand-900",
  outline: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
  ghost: "text-slate-700 hover:bg-slate-100",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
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
  <div className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>{children}</div>
);

const field =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-500";
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${field} ${p.className || ""}`} />;
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea(p, ref) { return <textarea ref={ref} {...p} className={`${field} ${p.className || ""}`} />; });
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`${field} ${p.className || ""}`} />;
export const Label = ({ children }: { children: React.ReactNode }) => <span className="mb-1 block text-sm font-medium text-slate-700">{children}</span>;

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
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      {React.cloneElement(children, { id, "aria-describedby": describedBy })}
      {hint && <p id={hintId} className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

type Tone = "error" | "success" | "info" | "warning";
const alertTone: Record<Tone, string> = {
  error: "border-red-200 bg-red-50 text-red-800",
  success: "border-brand-200 bg-brand-50 text-brand-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
};
export function Alert({ tone = "info", children, className = "" }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  const Icon = tone === "success" ? CheckIcon : tone === "info" ? InfoIcon : AlertIcon;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${alertTone[tone]} ${className}`}>
      <Icon size={18} className="mt-0.5 shrink-0" />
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
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-6">
      <div className="pointer-events-auto w-full max-w-sm animate-fade-in shadow-lg"><Alert tone={tone}>{msg}</Alert></div>
    </div>
  );
}

type BadgeTone = "slate" | "green" | "amber" | "blue" | "red";
export const Badge = ({ children, tone = "slate", className = "" }: { children: React.ReactNode; tone?: BadgeTone; className?: string }) => {
  const c = {
    slate: "bg-slate-100 text-slate-700", green: "bg-brand-100 text-brand-800", amber: "bg-amber-100 text-amber-800",
    blue: "bg-sky-100 text-sky-800", red: "bg-red-100 text-red-800",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${c} ${className}`}>{children}</span>;
};

export function ProgressBar({ value, max = 100, label, className = "" }: { value: number; max?: number; label: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-slate-100 ${className}`} role="progressbar"
      aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-600 transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

export const Skeleton = ({ className = "" }: { className?: string }) => <div className={`animate-pulse rounded-xl bg-slate-200/70 ${className}`} />;

export function PageSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="h-7 w-48" />
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: React.ReactNode; title: React.ReactNode; body?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">{icon}</div>}
      <p className="font-semibold text-slate-900">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-slate-600">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
