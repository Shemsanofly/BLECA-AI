"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { sb } from "@/lib/supabase";
import { useT } from "@/lib/i18n";
import { BookIcon, ChatIcon, Logo, MapIcon } from "@/components/icons";
import { LanguageToggle } from "@/components/language-toggle";
import { ButtonLink, Spinner } from "@/components/ui";

export default function Home() {
  const router = useRouter();
  const { t } = useT();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    sb().auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/dashboard");
      else setChecking(false);
    });
  }, [router]);

  if (checking) return <div className="flex min-h-screen items-center justify-center text-brand-600"><Spinner className="h-8 w-8" /></div>;

  const features = [
    { icon: <MapIcon />, title: t("featRoadmapTitle"), body: t("featRoadmap") },
    { icon: <BookIcon />, title: t("featCoursesTitle"), body: t("featCourses") },
    { icon: <ChatIcon />, title: t("tutor"), body: t("featTutor") },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50 via-white to-slate-50">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Logo />
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-white">{t("login")}</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16">
        <section className="mx-auto max-w-2xl py-12 text-center sm:py-20">
          <p className="mb-3 inline-block rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800">{t("tagline")}</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            BLECA <span className="text-brand-600">AI</span>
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
      </main>
    </div>
  );
}
