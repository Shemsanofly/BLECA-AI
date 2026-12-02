import React from "react";

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "outline" | "ghost" };

export function Button({ variant = "primary", className = "", ...p }: BtnProps) {
  const base = "inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px]";
  const v = {
    primary: "bg-brand-600 text-white hover:bg-brand-700",
    outline: "border border-slate-300 bg-white hover:bg-slate-50",
    ghost: "hover:bg-slate-100",
  }[variant];
  return <button {...p} className={`${base} ${v} ${className}`} />;
}

export const Card = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>{children}</div>
);

const field = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";
export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${field} ${p.className || ""}`} />;
export const Textarea = (p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={`${field} ${p.className || ""}`} />;
export const Select = (p: React.SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`${field} ${p.className || ""}`} />;
export const Label = ({ children }: { children: React.ReactNode }) => <label className="mb-1 block text-sm font-medium text-slate-700">{children}</label>;
export const ErrorText = ({ msg }: { msg: string }) => (msg ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{msg}</p> : null);
export const Badge = ({ children, tone = "slate" }: { children: React.ReactNode; tone?: "slate" | "green" | "amber" }) => {
  const c = { slate: "bg-slate-100 text-slate-700", green: "bg-brand-100 text-brand-700", amber: "bg-amber-100 text-amber-800" }[tone];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${c}`}>{children}</span>;
};
