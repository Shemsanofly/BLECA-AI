"use client";
import { useEffect, useState } from "react";
import { api, post } from "@/lib/api";
import { useT } from "@/lib/i18n";
import type { Roadmap } from "@/lib/types";
import { Badge, Button, Card, ErrorText } from "@/components/ui";

export default function RoadmapPage() {
  const { t } = useT();
  const [rm, setRm] = useState<Roadmap | null | undefined>(undefined);
  const [enrolled, setEnrolled] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = () => api<{ roadmap: Roadmap | null }>("/roadmap/current").then((r) => setRm(r.roadmap)).catch((e) => { setErr(e.message); setRm(null); });
  useEffect(() => { load(); }, []);

  async function generate() {
    setBusy(true); setErr("");
    try { await post("/ai/roadmap", { hours_per_week: 5 }); await load(); } catch (e: any) { setErr(e.message); }
    setBusy(false);
  }
  async function enroll(id: string) {
    try { await post(`/courses/${id}/enroll`); setEnrolled({ ...enrolled, [id]: true }); } catch (e: any) { setErr(e.message); }
  }

  if (rm === undefined) return <p className="text-sm text-slate-500">{t("loading")}</p>;
  return (
    <>
      <h1 className="text-lg font-semibold">{t("roadmap")}</h1>
      <ErrorText msg={err} />
      {!rm ? (
        <Card className="space-y-3">
          <p className="text-sm text-slate-600">{t("profileRoadmapIntro")}</p>
          <Button className="w-full" onClick={generate} disabled={busy}>{busy ? t("loading") : t("generate")}</Button>
        </Card>
      ) : (
        <>
          <Card><p className="text-sm">{rm.rationale}</p></Card>
          {rm.roadmap_items.map((it) => (
            <Card key={it.courses.id} className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{it.position}. {it.courses.title}</p>
                <p className="text-xs text-slate-600">{it.reason}</p>
                {it.courses.level && <Badge>{it.courses.level}</Badge>}
              </div>
              <Button variant="outline" className="shrink-0" disabled={enrolled[it.courses.id]} onClick={() => enroll(it.courses.id)}>
                {enrolled[it.courses.id] ? t("enrolled") : t("enroll")}
              </Button>
            </Card>
          ))}
          <Button variant="ghost" className="w-full" onClick={generate} disabled={busy}>{busy ? t("loading") : t("regenerate")}</Button>
        </>
      )}
    </>
  );
}
