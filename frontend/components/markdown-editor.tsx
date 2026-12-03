"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { Markdown } from "./markdown-lazy";
import { Textarea } from "./ui";

type Props = Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & {
  value: string; onChange: (value: string) => void;
};

/** Lesson content editor with a Write/Preview toggle showing exactly what learners will see. */
export function MarkdownEditor({ value, onChange, disabled, ...p }: Props) {
  const { t } = useT();
  const [preview, setPreview] = useState(false);
  const tab = (active: boolean) =>
    `rounded-lg px-3 py-1 text-xs font-medium ${active ? "bg-white text-slate-900 shadow-card" : "text-slate-600 hover:text-slate-900"}`;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-100 p-1" role="group">
          <button type="button" className={tab(!preview)} aria-pressed={!preview} onClick={() => setPreview(false)}>{t("write")}</button>
          <button type="button" className={tab(preview)} aria-pressed={preview} onClick={() => setPreview(true)}>{t("preview")}</button>
        </div>
        {!disabled && <span className="text-[11px] text-slate-500">{t("markdownHint")}</span>}
      </div>
      {preview ? (
        <div className="min-h-[7rem] rounded-xl border border-slate-200 bg-white p-3">
          {value.trim() ? <Markdown>{value}</Markdown> : <p className="text-sm text-slate-500">{t("nothingToPreview")}</p>}
        </div>
      ) : (
        <Textarea {...p} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
