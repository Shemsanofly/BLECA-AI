"use client";
import { useId, useRef, useState } from "react";
import type { Sample } from "@/lib/landing-content";
import { Badge } from "@/components/ui";
import { SparklesIcon } from "@/components/icons";
import EvidenceView from "@/components/evidence-view";

/**
 * The home page's "how the tutor decides" panel: pick a sample question and see the answer,
 * its label and the same evidence panel learners see under real answers. Sample data only,
 * and labelled so.
 */
export function EvidenceExplainer({ samples, copy }: {
  samples: Sample[];
  copy: { label: string; pick: string; sampleNote: string; fromMaterials: string; general: string };
}) {
  const [i, setI] = useState(0);
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const s = samples[i];
  const choose = (n: number) => { const k = (n + samples.length) % samples.length; setI(k); tabs.current[k]?.focus(); };

  return (
    <section aria-label={copy.label} className="relative w-full rounded-2xl border border-slate-200 bg-white shadow-pop">
      <div className="border-b border-slate-200 px-4 pb-3 pt-4 sm:px-5">
        <p className="text-sm font-semibold text-slate-900">{copy.label}</p>
        <div role="tablist" aria-label={copy.pick} className="mt-3 flex flex-wrap gap-1.5"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") { e.preventDefault(); choose(i + 1); }
            if (e.key === "ArrowLeft") { e.preventDefault(); choose(i - 1); }
          }}>
          {samples.map((q, n) => (
            <button key={q.question} ref={(el) => { tabs.current[n] = el; }} type="button" role="tab"
              id={`${id}-tab-${n}`} aria-selected={n === i} aria-controls={`${id}-panel`} tabIndex={n === i ? 0 : -1}
              onClick={() => setI(n)}
              className={`min-h-[36px] rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                n === i ? "border-brand-700 bg-brand-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50"}`}>
              {q.question}
            </button>
          ))}
        </div>
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${i}`} className="space-y-4 px-4 py-4 sm:px-5">
        <div key={s.question} className="flex animate-fade-in gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700"><SparklesIcon size={14} /></span>
          <div className="min-w-0 space-y-2">
            <p className="text-sm leading-relaxed text-slate-800">{s.answer}</p>
            <Badge tone={s.grounded ? "green" : "amber"}>{s.grounded ? copy.fromMaterials : copy.general}</Badge>
          </div>
        </div>
        <div key={`ev-${s.question}`} className="animate-fade-in rounded-xl border border-slate-200 bg-slate-50/60 p-3">
          <EvidenceView evidence={s.evidence} />
        </div>
        <p className="text-xs leading-relaxed text-slate-500">{copy.sampleNote}</p>
      </div>
    </section>
  );
}
