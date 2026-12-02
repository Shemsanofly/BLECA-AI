"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { BookIcon, ChatIcon, Logo, MapIcon } from "@/components/icons";
import { LanguageToggle } from "@/components/language-toggle";
import { Alert, ButtonLink } from "@/components/ui";
import { PageTitle } from "@/lib/use-title";

export default function Home() {
  // Signed-in visitors never see this page: the middleware sends them to the dashboard.
  // Not loading the Supabase client here keeps the first page light on slow connections.
  const { t } = useT();
  const [deleted, setDeleted] = useState(false);
  useEffect(() => { setDeleted(new URLSearchParams(window.location.search).get("deleted") === "1"); }, []);

  const features = [
    { icon: <MapIcon />, title: t("featRoadmapTitle"), body: t("featRoadmap") },
    { icon: <BookIcon />, title: t("featCoursesTitle"), body: t("featCourses") },
    { icon: <ChatIcon />, title: t("tutor"), body: t("featTutor") },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50 via-white to-slate-50">
      <PageTitle />
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-white">{t("login")}</Link>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 pb-16">
        {deleted && <Alert tone="success" className="mx-auto mt-4 max-w-xl">{t("accountDeleted")}</Alert>}
        <section className="mx-auto max-w-2xl py-12 text-center sm:py-20">
          <p className="mb-3 inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800">{t("tagline")}</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            BLECA <span className="text-brand-700">AI</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-slate-600 sm:text-lg">{t("heroBody")}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink href="/signup" className="px-6">{t("getStarted")}</ButtonLink>
            <ButtonLink href="/login" variant="outline" className="px-6">{t("login")}</ButtonLink>
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">{f.icon}</div>
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{f.body}</p>
            </div>
          ))}
        </section>
        <footer className="mt-12 text-center text-sm text-slate-600">
          <Link href="/privacy" className="hover:text-brand-700 hover:underline">{t("privacyNotice")}</Link>
          {" · "}
          <Link href="/verify" className="hover:text-brand-700 hover:underline">{t("verifyTitle")}</Link>
        </footer>
      </main>
    </div>
  );
}
