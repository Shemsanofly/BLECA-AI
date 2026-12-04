"use client";
import { formatDate } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Certificate } from "@/lib/types";
import { Logo, TrophyIcon } from "./icons";

/** The printable face of a certificate. */
export function CertificateView({ cert }: { cert: Certificate }) {
  const { t, lang } = useT();
  const verifyUrl = typeof window !== "undefined" ? `${window.location.origin}/verify/${cert.code}` : `/verify/${cert.code}`;
  return (
    <article className="light-scope certificate relative mx-auto max-w-3xl overflow-hidden rounded-2xl border-4 border-double border-brand-700 bg-white p-8 text-center shadow-card sm:p-12">
      <div className="mb-6 flex justify-center"><Logo /></div>
      <TrophyIcon size={40} className="mx-auto text-brand-700" />
      <p className="mt-3 text-sm font-semibold uppercase tracking-[0.2em] text-brand-800">{t("certificateOf")}</p>
      <p className="mt-6 text-slate-600">{t("certifies")}</p>
      <p className="mt-2 font-display text-3xl font-bold text-slate-900 sm:text-4xl">{cert.learner_name}</p>
      <p className="mt-4 text-slate-600">{t("completedCourse")}</p>
      <p className="mt-2 text-xl font-semibold text-slate-900 sm:text-2xl">{cert.course_title}</p>
      <p className="mt-6 text-sm text-slate-700">{t("issuedOn").replace("{date}", formatDate(cert.issued_at, lang))}</p>
      <div className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-600">
        <p>{t("certificateCode")}: <span className="font-mono font-semibold text-slate-900">{cert.code}</span></p>
        <p className="mt-1 break-all">{t("verifyAt")} {verifyUrl}</p>
      </div>
    </article>
  );
}
