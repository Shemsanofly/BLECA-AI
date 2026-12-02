"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { ReviewSummary } from "@/lib/types";
import { ChevronRightIcon, ClipboardIcon } from "@/components/icons";
import { Badge, EmptyState, ErrorText, PageHeader, PageSkeleton } from "@/components/ui";

function List({ items, empty }: { items: ReviewSummary[]; empty?: React.ReactNode }) {
  const { t, lang } = useT();
  if (!items.length) return <>{empty}</>;
  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {items.map((a) => (
        <li key={a.id}>
          <Link href={`/admin/reviews/${a.id}`} className="flex items-center gap-3 p-4 hover:bg-slate-50">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{a.learner_name || "—"}</span>
              <span className="block truncate text-sm text-slate-600">{a.assessment_title}</span>
              <span className="block text-xs text-slate-500">{t("submitted").replace("{date}", formatDate(a.submitted_at, lang, true))}</span>
            </span>
            {a.score !== null && <Badge tone={a.needs_review ? "amber" : "green"}>{t("score")}: {Math.round(a.score)}%</Badge>}
            <ChevronRightIcon size={18} className="shrink-0 text-slate-400" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function ReviewsPage() {
  const { t } = useT();
  const [pending, setPending] = useState<ReviewSummary[] | null>(null);
  const [reviewed, setReviewed] = useState<ReviewSummary[]>([]);
  const [err, setErr] = useState("");

  useEffect(() => {
    api<ReviewSummary[]>("/reviews/attempts?status=pending").then(setPending).catch((e) => setErr(e.message));
    api<ReviewSummary[]>("/reviews/attempts?status=reviewed").then(setReviewed).catch(() => {});
  }, []);

  return (
    <>
      <Link href="/admin" className="text-sm font-medium text-slate-600 hover:text-brand-700">← {t("admin")}</Link>
      <PageHeader title={t("reviews")} subtitle={t("reviewsIntro")} />
      <ErrorText msg={err} />
      {pending === null && !err ? <PageSkeleton rows={2} /> : (
        <>
          <section className="space-y-3" aria-labelledby="queue-heading">
            <h2 id="queue-heading" className="font-semibold">{t("reviewQueue")} {pending && pending.length > 0 && <Badge tone="amber">{pending.length}</Badge>}</h2>
            <List items={pending || []} empty={<EmptyState icon={<ClipboardIcon />} title={t("noPendingReviews")} />} />
          </section>
          {reviewed.length > 0 && (
            <section className="space-y-3" aria-labelledby="done-heading">
              <h2 id="done-heading" className="font-semibold">{t("recentlyReviewed")}</h2>
              <List items={reviewed} />
            </section>
          )}
        </>
      )}
    </>
  );
}
