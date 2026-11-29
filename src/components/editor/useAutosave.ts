"use client";

import { useEffect, useRef, useState } from "react";

export type SaveStatus = { kind: "saved"; at?: string } | { kind: "dirty" } | { kind: "saving" } | { kind: "error"; message: string };

/**
 * Debounced autosave. Calls `save(value)` `delay` ms after the last change.
 * If changes arrive while a save is running, one more save runs afterwards with the latest value.
 */
export function useAutosave<T>(
  value: T,
  save: (value: T) => Promise<{ ok: true; savedAt: string } | { ok: false; error: string }>,
  delay = 800,
) {
  const [status, setStatus] = useState<SaveStatus>({ kind: "saved" });
  const first = useRef(true);
  const latest = useRef(value);
  const running = useRef(false);
  const again = useRef(false);
  latest.current = value;

  async function run() {
    if (running.current) { again.current = true; return; }
    running.current = true;
    setStatus({ kind: "saving" });
    try {
      const res = await save(latest.current);
      setStatus(res.ok ? { kind: "saved", at: res.savedAt } : { kind: "error", message: res.error });
    } catch {
      setStatus({ kind: "error", message: "Couldn't save. Check your connection." });
    } finally {
      running.current = false;
      if (again.current) { again.current = false; void run(); }
    }
  }

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setStatus({ kind: "dirty" });
    const t = setTimeout(run, delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const pending = status.kind === "dirty" || status.kind === "saving";
    if (!pending) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [status.kind]);

  return { status, saveNow: run };
}
