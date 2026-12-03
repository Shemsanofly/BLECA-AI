"use client";
import { useEffect, useState } from "react";
import { api, post } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useT, type TranslationKey } from "@/lib/i18n";
import type { Role, UserSummary } from "@/lib/types";
import { PlusIcon, SearchIcon, UserIcon } from "./icons";
import { Badge, Button, ErrorText, Input, Select, Spinner } from "./ui";
import { useConfirm } from "@/components/confirm";

const ROLES: Role[] = ["learner", "instructor", "mentor", "admin"];
const ROLE_LABEL: Record<Role, TranslationKey> = { learner: "roleLearner", instructor: "roleInstructor", mentor: "roleMentor", admin: "roleAdmin" };
const ROLE_TONE = { admin: "red", instructor: "blue", mentor: "amber", learner: "slate" } as const;

/** Find people by email or name and add or remove their roles. Admins only. */
export function RoleManager({ onMessage }: { onMessage: (msg: string) => void }) {
  const me = useMe();
  const { t } = useT();
  const confirm = useConfirm();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSummary[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [adding, setAdding] = useState<Record<string, Role>>({});
  const [err, setErr] = useState("");

  // Search as the admin types, after a short pause.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setResults(null); return; }
    let cancelled = false;
    setSearching(true);
    const id = setTimeout(() => {
      api<UserSummary[]>(`/admin/users?q=${encodeURIComponent(q)}`)
        .then((r) => { if (!cancelled) { setResults(r); setErr(""); } })
        .catch((e) => { if (!cancelled) setErr(e.message); })
        .finally(() => { if (!cancelled) setSearching(false); });
    }, 300);
    return () => { cancelled = true; clearTimeout(id); };
  }, [query]);

  const replace = (u: UserSummary) => setResults((rs) => (rs || []).map((r) => (r.id === u.id ? u : r)));

  async function add(user: UserSummary) {
    const role = adding[user.id] || ROLES.find((r) => !user.roles.includes(r));
    if (!role) return;
    setPending(`${user.id}:add`); setErr("");
    try { replace(await post<UserSummary>("/admin/roles", { user_id: user.id, role })); onMessage(t("roleAssigned")); }
    catch (e: any) { setErr(e.message); }
    setPending(null);
  }
  async function remove(user: UserSummary, role: Role) {
    const name = user.full_name || user.email || user.id;
    if (!(await confirm({ title: t("removeRoleConfirm").replace("{role}", t(ROLE_LABEL[role])).replace("{name}", name), destructive: true, confirmLabel: t("removeRole").replace("{role}", t(ROLE_LABEL[role])) }))) return;
    setPending(`${user.id}:${role}`); setErr("");
    try {
      replace(await api<UserSummary>(`/admin/users/${encodeURIComponent(user.id)}/roles/${role}`, { method: "DELETE" }));
      onMessage(t("roleRemoved"));
    } catch (e: any) { setErr(e.message); }
    setPending(null);
  }

  return (
    <div className="space-y-3">
      <label className="relative block">
        <span className="sr-only">{t("searchUsersPlaceholder")}</span>
        <SearchIcon size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchUsersPlaceholder")}
          className="pl-10" aria-describedby="role-search-hint" autoComplete="off" />
        {searching && <Spinner className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-600" />}
      </label>
      <p id="role-search-hint" className="text-xs text-slate-500">{t("findUserHint")}</p>
      <ErrorText msg={err} />
      {results && results.length === 0 && !searching && <p className="text-sm text-slate-600">{t("noUsersFound")}</p>}
      {results && results.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200" aria-label={t("manageRoles")}>
          {results.map((u) => {
            const missing = ROLES.filter((r) => !u.roles.includes(r));
            const isMe = u.id === me.id;
            return (
              <li key={u.id} className="space-y-2 p-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"><UserIcon size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{u.full_name || "—"}{isMe && <span className="ml-1 font-normal text-slate-500">({t("you")})</span>}</p>
                    <p className="truncate text-xs text-slate-500">{u.email || t("noEmail")}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pl-12">
                  {u.roles.map((role) => {
                    const locked = isMe && role === "admin";
                    return (
                      <Badge key={role} tone={ROLE_TONE[role]} className="pr-1">
                        {t(ROLE_LABEL[role])}
                        {!locked && (
                          <button type="button" onClick={() => remove(u, role)} disabled={!!pending}
                            aria-label={t("removeRole").replace("{role}", t(ROLE_LABEL[role]))}
                            className="ml-0.5 rounded-full px-1 leading-none hover:bg-black/10 disabled:opacity-50">
                            {pending === `${u.id}:${role}` ? "…" : "×"}
                          </button>
                        )}
                      </Badge>
                    );
                  })}
                  {missing.length > 0 && (
                    <span className="ml-auto inline-flex items-center gap-1.5">
                      <Select aria-label={t("role")} className="!w-auto !py-1.5 text-sm" value={adding[u.id] || missing[0]}
                        onChange={(e) => setAdding((a) => ({ ...a, [u.id]: e.target.value as Role }))}>
                        {missing.map((r) => <option key={r} value={r}>{t(ROLE_LABEL[r])}</option>)}
                      </Select>
                      <Button size="sm" variant="outline" onClick={() => add(u)} loading={pending === `${u.id}:add`} disabled={!!pending}>
                        <PlusIcon size={14} />{t("addRole")}
                      </Button>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
