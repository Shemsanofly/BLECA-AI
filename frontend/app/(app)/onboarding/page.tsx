"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api, post, put } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { ProfileAnalysis, ProfileState } from "@/lib/types";
import { Button, Card, ErrorText, Input, Label, Select, Textarea } from "@/components/ui";

export default function Onboarding() {
  const { t, lang } = useT();
  const [interests, setInterests] = useState("");
  const [goals, setGoals] = useState("");
  const [education, setEducation] = useState("");
  const [level, setLevel] = useState("beginner");
  const [language, setLanguage] = useState<"en" | "sw">(lang);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [analysis, setAnalysis] = useState<ProfileAnalysis | null>(null);

  useEffect(() => { setLanguage(lang); }, [lang]);

  useEffect(() => {
    api<ProfileState>("/learner/profile").then((s) => {
      const p = s.profile; if (!p) return;
      setInterests((p.interests || []).join(", ")); setGoals(p.goals || "");
      setEducation(p.education_level || ""); setLevel(p.current_level || "beginner");
    }).catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const list = interests.split(",").map((s) => s.trim()).filter(Boolean);
    try {
      await put("/learner/profile", { interests: list, goals, education_level: education, current_level: level, preferred_language: language, consent });
      setAnalysis(await post<ProfileAnalysis>("/ai/profile-analysis", { interests: list, goals, education_level: education, self_reported_level: level }));
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }

  if (analysis) return (
    <Card className="space-y-3">
      <h1 className="text-lg font-semibold">{t("startingPoint")}</h1>
      <p className="text-sm">{analysis.summary}</p>
      <p className="text-sm"><b>{t("level")}:</b> {analysis.suggested_level} · <b>{t("track")}:</b> {analysis.recommended_track}</p>
      {analysis.focus_skills.length > 0 && <p className="text-sm"><b>{t("focusSkills")}:</b> {analysis.focus_skills.join(", ")}</p>}
      <Link href="/assessment"><Button className="w-full">{t("stepAssessment")}</Button></Link>
    </Card>
  );

  return (
    <Card>
      <h1 className="mb-3 text-lg font-semibold">{t("stepProfile")}</h1>
      <form onSubmit={submit} className="space-y-4">
        <div><Label>{t("interests")}</Label><Input required placeholder={t("interestPlaceholder")} value={interests} onChange={(e) => setInterests(e.target.value)} /></div>
        <div><Label>{t("goals")}</Label><Textarea required rows={3} value={goals} onChange={(e) => setGoals(e.target.value)} /></div>
        <div><Label>{t("education")}</Label><Input placeholder={t("educationPlaceholder")} value={education} onChange={(e) => setEducation(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>{t("currentLevel")}</Label>
            <Select value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="beginner">{t("beginner")}</option><option value="intermediate">{t("intermediate")}</option><option value="advanced">{t("advanced")}</option>
            </Select></div>
          <div><Label>{t("language")}</Label>
            <Select value={language} onChange={(e) => setLanguage(e.target.value as "en" | "sw")}>
              <option value="en">{t("english")}</option><option value="sw">{t("kiswahili")}</option>
            </Select></div>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>{t("consent")}</span>
        </label>
        <ErrorText msg={err} />
        <Button className="w-full" disabled={busy || !consent}>{busy ? t("loading") : t("continue")}</Button>
      </form>
    </Card>
  );
}
