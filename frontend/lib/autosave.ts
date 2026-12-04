"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** One thing with unsaved changes, rebuilt on every render from the page's state. */
export type AutosaveItem = {
  key: string;
  /**
   * Identifies the unsaved value. It must change whenever the value changes (an edit
   * object that is replaced on every change works), so a save can tell whether the
   * value it sent is still the latest one.
   */
  version: unknown;
  /** Why the value can't be saved as it is (e.g. a required field is empty), or null. */
  problem?: string | null;
  /** Send this value to the server. It runs at most once at a time per key. */
  save: () => Promise<void>;
};

export type ItemSaveState = "pending" | "saving" | "problem" | "error";

/**
 * Save changes automatically once typing pauses for `delay` ms. Call `touch()` after
 * every edit. Values that can't be saved (`problem`) wait until they are fixed; a failed
 * save waits until the value changes again or `retry()` is called, so a broken
 * connection doesn't loop. `flush()` saves everything now and says whether all is saved.
 */
export function useAutosave(items: AutosaveItem[], delay = 1000) {
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const saved = useRef(new Map<string, unknown>());
  const failed = useRef(new Map<string, { version: unknown; message: string }>());
  const running = useRef(new Map<string, Promise<boolean>>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [, setTick] = useState(0);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const rerender = () => setTick((n) => n + 1);

  const isSaved = (item: AutosaveItem) => saved.current.get(item.key) === item.version;
  const isDue = (item: AutosaveItem) => !item.problem && !isSaved(item) && !running.current.has(item.key)
    && failed.current.get(item.key)?.version !== item.version;

  const run = useCallback((item: AutosaveItem): Promise<boolean> => {
    const job = (async () => {
      try {
        await item.save();
        saved.current.set(item.key, item.version);
        failed.current.delete(item.key);
        setSavedAt(Date.now());
        return true;
      } catch (e: any) {
        failed.current.set(item.key, { version: item.version, message: e?.message || "" });
        return false;
      } finally {
        running.current.delete(item.key);
        rerender();
        // Anything edited while this save was running goes out after the next pause.
        schedule();
      }
    })();
    running.current.set(item.key, job);
    rerender();
    return job;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveDue = useCallback(() => { itemsRef.current.filter(isDue).forEach(run); }, [run]); // eslint-disable-line react-hooks/exhaustive-deps

  // Restart the pause timer. The items are read when it fires, after the edit has rendered.
  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(saveDue, delay);
  }, [saveDue, delay]);

  const flush = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    for (let round = 0; round < 5; round++) {
      await Promise.all(Array.from(running.current.values()));
      const due = itemsRef.current.filter(isDue);
      if (due.length === 0) break;
      await Promise.all(due.map(run));
    }
    return itemsRef.current.every(isSaved);
  }, [run]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = useCallback(() => { failed.current.clear(); rerender(); return flush(); }, [flush]);

  useEffect(() => () => clearTimeout(timer.current), []);
  // Try failed saves again when the connection comes back.
  useEffect(() => {
    const onOnline = () => { if (failed.current.size) retry(); };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [retry]);

  const stateOf = (item: AutosaveItem): ItemSaveState | null => {
    if (isSaved(item)) return null;
    if (running.current.has(item.key)) return "saving";
    if (item.problem) return "problem";
    if (failed.current.get(item.key)?.version === item.version) return "error";
    return "pending";
  };
  const states = new Map(items.map((item) => [item.key, stateOf(item)] as const));
  const unsaved = items.filter((item) => states.get(item.key));
  const errors = unsaved.filter((item) => states.get(item.key) === "error")
    .map((item) => ({ key: item.key, message: failed.current.get(item.key)?.message || "" }));

  return {
    touch: schedule,
    flush,
    retry,
    /** The save state of one item, or null when it has nothing unsaved. */
    state: (key: string) => states.get(key) ?? null,
    error: (key: string) => (states.get(key) === "error" ? failed.current.get(key)?.message || "" : ""),
    unsaved: unsaved.length > 0,
    saving: unsaved.some((item) => { const s = states.get(item.key); return s === "saving" || s === "pending"; }),
    problems: unsaved.filter((item) => states.get(item.key) === "problem"),
    errors,
    savedAt,
  };
}
