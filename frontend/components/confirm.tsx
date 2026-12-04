"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { AlertIcon } from "./icons";
import { Button } from "./ui";

interface ConfirmOptions {
  /** Short question shown as the dialog title. */
  title: string;
  /** Optional detail under the title. */
  body?: string;
  /** Label for the confirming button; defaults to "Confirm". */
  confirmLabel?: string;
  /** Destructive actions get a red button and a warning icon. */
  destructive?: boolean;
}
type Confirm = (opts: ConfirmOptions) => Promise<boolean>;

const Ctx = createContext<Confirm>(async () => false);

/**
 * In-app replacement for window.confirm(): a modal <dialog> (focus is trapped and
 * restored by the browser, Escape cancels). Use `const confirm = useConfirm()` then
 * `if (!(await confirm({ title, destructive: true }))) return;`.
 */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);

  const confirm = useCallback<Confirm>((o) => new Promise<boolean>((resolve) => {
    resolver.current?.(false);
    resolver.current = resolve;
    setOpts(o);
  }), []);

  useEffect(() => {
    if (opts && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [opts]);

  const close = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    dialog.current?.close();
    setOpts(null);
  };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <dialog ref={dialog} role="alertdialog" aria-labelledby="confirm-title" aria-describedby={opts?.body ? "confirm-body" : undefined}
        onCancel={(e) => { e.preventDefault(); close(false); }}
        onClick={(e) => { if (e.target === e.currentTarget) close(false); }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-pop backdrop:bg-night/50 backdrop:backdrop-blur-[2px] open:animate-scale-in">
        {opts && (
          <div className="p-5 sm:p-6">
            <div className="flex gap-4">
              {opts.destructive && (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600"><AlertIcon size={20} /></span>
              )}
              <div className="min-w-0 pt-0.5">
                <h2 id="confirm-title" className="text-base font-semibold leading-snug text-pretty">{opts.title}</h2>
                {opts.body && <p id="confirm-body" className="mt-1.5 text-sm leading-relaxed text-slate-600">{opts.body}</p>}
              </div>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => close(false)} autoFocus>{t("cancel")}</Button>
              <Button variant={opts.destructive ? "destructive" : "primary"} onClick={() => close(true)}>
                {opts.confirmLabel || t("confirm")}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </Ctx.Provider>
  );
}

export const useConfirm = () => useContext(Ctx);
