"use client";
import { useT } from "@/lib/i18n";
import type { TutorEvidence } from "@/lib/types";
import { AlertIcon, CheckIcon, InfoIcon } from "@/components/icons";

/**
 * How a tutor answer was checked against course materials: every excerpt the search found,
 * how close it was to the question, the relevance it needed before the tutor could use it,
 * and which ones the answer cites. Used under tutor answers and, with sample data, on the
 * home page. Loaded on demand, so its strings live here rather than in the main dictionary.
 */
const COPY = {
  en: {
    grounded: "Answered from your course materials. {relevant} of {found} excerpts were relevant enough to use, and the answer cites {cited}.",
    below_threshold: "No excerpt in your courses was close enough to this question, so the tutor gave general guidance instead of an answer from your materials.",
    not_supported: "Relevant excerpts were found, but they did not support this answer, so it is marked as general guidance.",
    no_materials: "Your courses have no indexed materials yet, so the tutor could only give general guidance.",
    found: "What the search found",
    relevance: "Relevance {value}",
    cited: "Cited",
    notCited: "Not cited",
    tooFar: "Below the line",
    page: "p. {page}",
    legend: "Relevance runs from 0 to 1 and measures how close an excerpt's meaning is to your question. The marker at {threshold} is the relevance an excerpt needs before the tutor may use it.",
  },
  sw: {
    grounded: "Jibu limetoka kwenye nyenzo za kozi zako. Vipande {relevant} kati ya {found} vilikaribiana vya kutosha kutumika, na jibu linanukuu {cited}.",
    below_threshold: "Hakuna kipande katika kozi zako kilichokaribiana vya kutosha na swali hili, kwa hiyo mkufunzi ametoa mwongozo wa jumla badala ya jibu kutoka kwenye nyenzo zako.",
    not_supported: "Vipande vinavyohusiana vilipatikana, lakini havikuthibitisha jibu hili, kwa hiyo limewekwa kama mwongozo wa jumla.",
    no_materials: "Kozi zako bado hazina nyenzo zilizoorodheshwa, kwa hiyo mkufunzi ameweza kutoa mwongozo wa jumla tu.",
    found: "Utafutaji ulichopata",
    relevance: "Ukaribu {value}",
    cited: "Imenukuliwa",
    notCited: "Haikunukuliwa",
    tooFar: "Chini ya mstari",
    page: "uk. {page}",
    legend: "Ukaribu ni kati ya 0 na 1 na hupima jinsi maana ya kipande inavyokaribiana na swali lako. Alama iliyo {threshold} ni ukaribu ambao kipande kinahitaji kabla mkufunzi hajakitumia.",
  },
} as const;

const fill = (s: string, vars: Record<string, string | number>) =>
  Object.entries(vars).reduce((out, [k, v]) => out.replace(`{${k}}`, String(v)), s);

export default function EvidenceView({ evidence }: { evidence: TutorEvidence }) {
  const { lang } = useT();
  const c = COPY[lang];
  const rows = evidence.retrieved;
  const relevant = rows.filter((r) => r.above_threshold).length;
  const cited = rows.filter((r) => r.cited).length;
  const ok = evidence.verdict === "grounded";
  const pct = (v: number) => `${Math.min(100, Math.max(0, v * 100))}%`;
  const threshold = evidence.threshold.toFixed(2);

  return (
    <div className="space-y-3 text-sm" data-testid="evidence-trail">
      <p className={`flex gap-2 leading-relaxed ${ok ? "text-brand-900" : "text-amber-900"}`}>
        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${ok ? "bg-brand-100 text-brand-700" : "bg-amber-100 text-amber-700"}`}>
          {ok ? <CheckIcon size={12} strokeWidth={2.6} /> : <AlertIcon size={13} />}
        </span>
        <span>{fill(c[evidence.verdict as keyof typeof c] ?? c.not_supported, { relevant, found: rows.length, cited })}</span>
      </p>

      {rows.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-slate-600">{c.found}</p>
          <ol className="space-y-3">
            {rows.map((r) => (
              <li key={r.rank} className="grid grid-cols-[1.25rem_1fr] gap-x-2">
                <span className="pt-px text-xs font-semibold tabular-nums text-slate-500">{r.rank}</span>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <span className="min-w-0 text-[13px] font-medium text-slate-800">
                      {r.material_title}
                      {r.page_number !== null && <span className="font-normal text-slate-500"> {fill(c.page, { page: r.page_number })}</span>}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-xs">
                      <span className="tabular-nums text-slate-600">{fill(c.relevance, { value: r.similarity.toFixed(2) })}</span>
                      <span className={`rounded-md px-1.5 py-0.5 font-medium ${r.cited ? "bg-brand-700 text-white" : r.above_threshold ? "bg-slate-100 text-slate-700" : "text-slate-500"}`}>
                        {r.cited ? c.cited : r.above_threshold ? c.notCited : c.tooFar}
                      </span>
                    </span>
                  </div>
                  {/* Relevance bar with the threshold marked; numbers and labels carry the same meaning. */}
                  <div className="relative h-2 rounded-full bg-slate-100" aria-hidden="true">
                    <div className={`h-full rounded-full ${r.above_threshold ? "bg-brand-600" : "bg-slate-300"}`} style={{ width: pct(r.similarity) }} />
                    <div className="absolute -bottom-1 -top-1 w-[3px] -translate-x-1/2 rounded-full bg-sun-500" style={{ left: pct(evidence.threshold) }} />
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">{r.excerpt}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      <p className="flex gap-2 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-500">
        <InfoIcon size={14} className="mt-px shrink-0" />
        <span>{fill(c.legend, { threshold })}</span>
      </p>
    </div>
  );
}
