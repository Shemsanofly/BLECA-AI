"use client";
import { useCallback, useEffect, useState } from "react";
import { api, post, put } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useMe } from "@/lib/me";
import { useT } from "@/lib/i18n";
import type { Mentee, MentorProfile } from "@/lib/types";
import { UserIcon } from "@/components/icons";
import { Alert, Badge, Button, Card, EmptyState, ErrorText, Field, Input, PageHeader, PageSkeleton, Textarea, Toast } from "@/components/ui";
import { useConfirm } from "@/components/confirm";

function SessionForm({ mentee, onAdded }: { mentee: Mentee; onAdded: () => void }) {
  const { t } = useT();
  const [when, setWhen] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await post(`/mentor/assignments/${mentee.assignment_id}/sessions`, { scheduled_at: new Date(when).toISOString(), notes });
      setWhen(""); setNotes(""); onAdded();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="space-y-2 rounded-xl bg-slate-50 p-3">
      <div className="grid gap-2 sm:grid-cols-[14rem_1fr]">
        <Field label={t("sessionWhen")}><Input type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <Field label={t("sessionNotes")}><Input maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
      <ErrorText msg={err} />
      <Button size="sm" variant="outline" loading={busy} disabled={!when}>{t("logSession")}</Button>
    </form>
  );
}

export default function MentorPage() {
  const me = useMe();
  const { t, lang } = useT();
  const confirm = useConfirm();
  const [profile, setProfile] = useState<MentorProfile | null>(null);
  // What the server has, so the hint reflects the saved profile rather than unsaved edits.
  const [saved, setSaved] = useState<MentorProfile | null>(null);
  const [expertise, setExpertise] = useState("");
  const [mentees, setMentees] = useState<Mentee[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const clearMsg = useCallback(() => setMsg(""), []);

  const loadMentees = useCallback(() => api<Mentee[]>("/mentor/mentees").then(setMentees).catch((e) => setErr(e.message)), []);
  useEffect(() => {
    api<MentorProfile>("/mentor/profile").then((p) => { setProfile(p); setSaved(p); setExpertise((p.expertise || []).join(", ")); }).catch((e) => setErr(e.message));
    loadMentees();
  }, [loadMentees]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy("profile"); setErr("");
    try {
      const next = await put<MentorProfile>("/mentor/profile", {
        bio: profile.bio || "", capacity: profile.capacity, is_active: profile.is_active,
        expertise: expertise.split(",").map((x) => x.trim()).filter(Boolean),
      });
      setProfile(next); setSaved(next); setExpertise(next.expertise.join(", ")); setMsg(t("profileSaved"));
    } catch (e: any) { setErr(e.message); }
    setBusy(null);
  }
  async function end(m: Mentee) {
    if (!(await confirm({ title: t("endMentorshipConfirm").replace("{mentor}", me.full_name || "").replace("{learner}", m.full_name), destructive: true, confirmLabel: t("endMentorship") }))) return;
    setBusy(m.assignment_id); setErr("");
    try { await post(`/mentoring/assignments/${m.assignment_id}/end`); setMsg(t("mentorshipEnded")); await loadMentees(); }
    catch (e: any) { setErr(e.message); }
    setBusy(null);
  }

  if (!me.roles.includes("mentor")) return <Card><p className="text-sm">{t("managerNotAuthorized")}</p></Card>;
  if (!profile || !mentees) return err ? <ErrorText msg={err} /> : <PageSkeleton rows={3} />;

  return (
    <>
      <PageHeader title={t("myMentees")} />
      <Toast msg={msg} onDone={clearMsg} />
      <ErrorText msg={err} />
      {saved && !saved.is_active ? <Alert className="mb-4">{t("mentorHiddenHint")}</Alert>
        : saved && !(saved.expertise || []).length ? <Alert className="mb-4">{t("mentorSetupHint")}</Alert> : null}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {mentees.length === 0 ? <EmptyState icon={<UserIcon />} title={t("noMentees")} /> : mentees.map((m) => (
            <Card key={m.assignment_id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-semibold">{m.full_name}</h2>
                  {m.email && <a href={`mailto:${m.email}`} className="text-sm text-brand-700 underline">{m.email}</a>}
                  <p className="text-xs text-slate-500">
                    {t("coursesSummary").replace("{active}", String(m.courses_active)).replace("{completed}", String(m.courses_completed))}
                    {m.started_at && <> · {t("since").replace("{date}", formatDate(m.started_at, lang))}</>}
                  </p>
                </div>
                <Button size="sm" variant="danger" loading={busy === m.assignment_id} disabled={!!busy} onClick={() => end(m)}>{t("endMentorship")}</Button>
              </div>
              {m.goals && <p className="text-sm text-slate-700"><b>{t("goals")}:</b> {m.goals}</p>}
              {m.interests.length > 0 && <div className="flex flex-wrap gap-1">{m.interests.map((x) => <Badge key={x}>{x}</Badge>)}</div>}
              <div>
                <h3 className="mb-1.5 text-sm font-semibold">{t("sessions")}</h3>
                {m.sessions.length === 0 ? <p className="text-sm text-slate-500">{t("noSessions")}</p> : (
                  <ul className="mb-3 space-y-1.5">{m.sessions.map((s) => (
                    <li key={s.id} className="text-sm"><b>{formatDate(s.scheduled_at, lang, true)}</b>{s.notes && <span className="text-slate-600"> · {s.notes}</span>}</li>
                  ))}</ul>
                )}
                <SessionForm mentee={m} onAdded={() => { setMsg(t("sessionAdded")); loadMentees(); }} />
              </div>
            </Card>
          ))}
        </div>
        <Card className="lg:self-start">
          <h2 className="mb-3 font-semibold">{t("mentorProfile")}</h2>
          <form onSubmit={saveProfile} className="space-y-3">
            <Field label={t("bio")}><Textarea rows={4} maxLength={2000} value={profile.bio || ""} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} /></Field>
            <Field label={t("expertise")}><Input value={expertise} onChange={(e) => setExpertise(e.target.value)} placeholder={t("interestPlaceholder")} /></Field>
            <Field label={t("capacity")}><Input type="number" min={0} max={50} value={profile.capacity} onChange={(e) => setProfile({ ...profile, capacity: Number(e.target.value) })} /></Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4" checked={profile.is_active} onChange={(e) => setProfile({ ...profile, is_active: e.target.checked })} />
              {t("availableForMentees")}
            </label>
            <Button loading={busy === "profile"}>{t("saveProfile")}</Button>
          </form>
        </Card>
      </div>
    </>
  );
}
