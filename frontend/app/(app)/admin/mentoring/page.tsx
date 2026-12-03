"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, post } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { MentorSuggestion, Mentorship, UserSummary } from "@/lib/types";
import { SearchIcon, UserIcon } from "@/components/icons";
import { Badge, Button, Card, EmptyState, ErrorText, Input, PageHeader, Spinner, Toast, BackLink } from "@/components/ui";
import { useConfirm } from "@/components/confirm";

export default function MentoringAdminPage() {
  const me = useMe();
  const { t, lang } = useT();
  const confirm = useConfirm();
  const [active, setActive] = useState<Mentorship[] | null>(null);
  const [query, setQuery] = useState("");
  const [learners, setLearners] = useState<UserSummary[] | null>(null);
  const [learner, setLearner] = useState<UserSummary | null>(null);
  const [suggestions, setSuggestions] = useState<MentorSuggestion[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const clearMsg = useCallback(() => setMsg(""), []);

  const loadActive = useCallback(() => api<Mentorship[]>("/admin/mentoring/assignments").then(setActive).catch((e) => setErr(e.message)), []);
  useEffect(() => { loadActive(); }, [loadActive]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setLearners(null); return; }
    let cancelled = false;
    const id = setTimeout(() => api<UserSummary[]>(`/admin/users?q=${encodeURIComponent(q)}`)
      .then((r) => { if (!cancelled) setLearners(r.filter((u) => u.roles.includes("learner"))); })
      .catch((e) => { if (!cancelled) setErr(e.message); }), 300);
    return () => { cancelled = true; clearTimeout(id); };
  }, [query]);

  async function pick(u: UserSummary) {
    setLearner(u); setSuggestions(null); setErr("");
    try { setSuggestions(await api<MentorSuggestion[]>(`/admin/mentoring/learners/${u.id}/suggestions`)); }
    catch (e: any) { setErr(e.message); }
  }
  async function assign(mentorId: string) {
    if (!learner) return;
    setBusy(mentorId); setErr("");
    try {
      await post("/admin/mentoring/assignments", { learner_id: learner.id, mentor_id: mentorId });
      setMsg(t("mentorAssigned")); setLearner(null); setSuggestions(null); setQuery("");
      await loadActive();
    } catch (e: any) { setErr(e.message); }
    setBusy(null);
  }
  async function end(m: Mentorship) {
    if (!(await confirm({ title: t("endMentorshipConfirm").replace("{mentor}", m.mentor_name).replace("{learner}", m.learner_name), destructive: true, confirmLabel: t("endMentorship") }))) return;
    setBusy(m.id); setErr("");
    try { await post(`/mentoring/assignments/${m.id}/end`); setMsg(t("mentorshipEnded")); await loadActive(); }
    catch (e: any) { setErr(e.message); }
    setBusy(null);
  }

  if (!me.roles.includes("admin")) return <Card><p className="text-sm">{t("managerNotAuthorized")}</p></Card>;

  return (
    <>
      <BackLink href="/admin">{t("admin")}</BackLink>
      <PageHeader title={t("mentoring")} subtitle={t("mentoringIntro")} />
      <Toast msg={msg} onDone={clearMsg} />
      <ErrorText msg={err} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="space-y-4 lg:self-start">
          <h2 className="font-semibold">{t("assignMentor")}</h2>
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">{t("chooseLearner")}</p>
            <label className="relative block">
              <span className="sr-only">{t("searchUsersPlaceholder")}</span>
              <SearchIcon size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input type="search" autoComplete="off" className="pl-10" placeholder={t("searchUsersPlaceholder")} value={query}
                onChange={(e) => { setQuery(e.target.value); setLearner(null); setSuggestions(null); }} />
            </label>
            {learners && !learner && (learners.length === 0
              ? <p className="text-sm text-slate-600">{t("noUsersFound")}</p>
              : <ul className="space-y-1">{learners.map((u) => (
                <li key={u.id}>
                  <button type="button" onClick={() => pick(u)} className="w-full rounded-xl border border-slate-200 p-3 text-left hover:bg-slate-50">
                    <span className="block text-sm font-semibold">{u.full_name}</span>
                    <span className="block text-xs text-slate-500">{u.email || t("noEmail")}</span>
                  </button>
                </li>
              ))}</ul>)}
            {learner && <p className="rounded-xl bg-brand-50 p-3 text-sm"><b>{learner.full_name}</b> · {learner.email}</p>}
          </div>
          {learner && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700">{t("chooseMentor")}</p>
              {suggestions === null ? <Spinner className="h-5 w-5 text-brand-600" /> : suggestions.length === 0
                ? <p className="text-sm text-slate-600">{t("noMentorsAvailable")}</p>
                : <ul className="space-y-2">{suggestions.map((s) => (
                  <li key={s.mentor_id} className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{s.full_name}</span>
                        <Badge tone={s.match_score >= 50 ? "green" : "slate"}>{t("match").replace("{score}", String(Math.round(s.match_score)))}</Badge>
                      </span>
                      <span className="mt-1 block text-xs text-slate-500">{t("load").replace("{active}", String(s.active_mentees)).replace("{capacity}", String(s.capacity))}</span>
                      {s.expertise.length > 0 && <span className="mt-1.5 flex flex-wrap gap-1">{s.expertise.map((x) => <Badge key={x}>{x}</Badge>)}</span>}
                    </span>
                    <Button size="sm" loading={busy === s.mentor_id} disabled={!!busy} onClick={() => assign(s.mentor_id)}>{t("assign")}</Button>
                  </li>
                ))}</ul>}
            </div>
          )}
        </Card>

        <section className="space-y-3" aria-labelledby="active-heading">
          <h2 id="active-heading" className="font-semibold">{t("activeMentorships")}</h2>
          {active === null ? <Spinner className="h-5 w-5 text-brand-600" /> : active.length === 0
            ? <EmptyState icon={<UserIcon />} title={t("noMentorships")} />
            : <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-card">{active.map((m) => (
              <li key={m.id} className="flex items-center gap-3 p-4">
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block"><b>{m.learner_name}</b> ← {m.mentor_name}</span>
                  {m.started_at && <span className="block text-xs text-slate-500">{t("since").replace("{date}", formatDate(m.started_at, lang))}</span>}
                </span>
                <Button size="sm" variant="danger" loading={busy === m.id} disabled={!!busy} onClick={() => end(m)}>{t("endMentorship")}</Button>
              </li>
            ))}</ul>}
        </section>
      </div>
    </>
  );
}
