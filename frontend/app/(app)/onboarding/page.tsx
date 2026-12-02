"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, post, put } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { ProfileAnalysis, ProfileState } from "@/lib/types";
import { SparklesIcon, UserIcon } from "@/components/icons";
import { Badge, Button, ButtonLink, Card, ErrorText, Field, Input, PageHeader, PageSkeleton, Select, Textarea } from "@/components/ui";

export default function Onboarding() {
  const { t, lang } = useT();
  const [interests, setInterests] = useState("");
  const [goals, setGoals] = useState("");
  const [education, setEducation] = useState("");
  const [level, setLevel] = useState("beginner");
  const [language, setLanguage] = useState<"en" | "sw">(lang);
  const [consent, setConsent] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [analysis, setAnalysis] = useState<ProfileAnalysis | null>(null);

  useEffect(() => { setLanguage(lang); }, [lang]);

  useEffect(() => {
    api<ProfileState>("/learner/profile").then((s) => {
      const p = s.profile; if (!p) return;
      setInterests((p.interests || []).join(", ")); setGoals(p.goals || "");
      setEducation(p.education_level || ""); setLevel(p.current_level || "beginner");
    }).catch(() => {}).finally(() => setLoaded(true));
  }, []);

  const interestList = useMemo(() => interests.split(",").map((s) => s.trim()).filter(Boolean), [interests]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      await put("/learner/profile", { interests: interestList, goals, education_level: education, current_level: level, preferred_language: language, consent });
      setAnalysis(await post<ProfileAnalysis>("/ai/profile-analysis", { interests: interestList, goals, education_level: education, self_reported_level: level }));
      window.scrollTo({ top: 0 });
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }

  if (analysis) return (
    <Card className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><SparklesIcon size={26} /></span>
        <h1 className="text-xl font-bold">{t("startingPoint")}</h1>
      </div>
      <p className="text-sm leading-relaxed text-slate-700">{analysis.summary}</p>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t("level")}</dt><dd className="font-semibold capitalize">{analysis.suggested_level}</dd></div>
        <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{t("track")}</dt><dd className="font-semibold">{analysis.recommended_track}</dd></div>
      </dl>
      {analysis.focus_skills.length > 0 && <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{t("focusSkills")}</p>
        <div className="flex flex-wrap gap-1.5">{analysis.focus_skills.map((s) => <Badge key={s} tone="green">{s}</Badge>)}</div>
      </div>}
      <ButtonLink href="/assessment" className="w-full">{t("stepAssessment")}</ButtonLink>
    </Card>
  );

  if (!loaded) return <PageSkeleton rows={3} />;

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader title={t("stepProfile")} subtitle={t("profileSubtitle")} />
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <Field label={t("interests")}>
            <Input required placeholder={t("interestPlaceholder")} value={interests} onChange={(e) => setInterests(e.target.value)} />
          </Field>
          {interestList.length > 0 && <div className="-mt-2 flex flex-wrap gap-1.5">{interestList.map((x, i) => <Badge key={`${x}-${i}`} tone="green">{x}</Badge>)}</div>}
          <Field label={t("goals")}><Textarea required rows={3} value={goals} onChange={(e) => setGoals(e.target.value)} /></Field>
          <Field label={t("education")}><Input placeholder={t("educationPlaceholder")} value={education} onChange={(e) => setEducation(e.target.value)} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("currentLevel")}>
              <Select value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="beginner">{t("beginner")}</option><option value="intermediate">{t("intermediate")}</option><option value="advanced">{t("advanced")}</option>
              </Select>
            </Field>
            <Field label={t("language")}>
              <Select value={language} onChange={(e) => setLanguage(e.target.value as "en" | "sw")}>
                <option value="en">{t("english")}</option><option value="sw">{t("kiswahili")}</option>
              </Select>
            </Field>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span className="text-slate-700">{t("consent")} <Link href="/privacy" target="_blank" className="font-medium text-brand-700 underline">{t("readPrivacy")}</Link></span>
          </label>
          <ErrorText msg={err} />
          <Button className="w-full" loading={busy} disabled={!consent}><UserIcon size={18} />{t("continue")}</Button>
        </form>
      </Card>
    </div>
  );
}
