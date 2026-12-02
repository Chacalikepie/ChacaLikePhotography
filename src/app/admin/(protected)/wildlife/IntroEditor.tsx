"use client";

import { useState, useTransition } from "react";
import { MarkdownField } from "@/components/editor/MarkdownField";
import { saveSetting } from "@/lib/settings/actions";

/** The blurb at the top of the public Wildlife page. */
export function IntroEditor({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  const [saving, startSaving] = useTransition();
  const [saved, setSaved] = useState(false);
  const changed = text.trim() !== initial.trim();

  return (
    <form
      className="space-y-2 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          await saveSetting("wildlife.intro", text);
          setSaved(true);
        });
      }}
    >
      <MarkdownField
        label="Intro"
        hint={<>(shown at the top of the <a href="/wildlife" target="_blank" className="underline">Wildlife page</a>)</>}
        rows={5}
        value={text}
        onChange={(t) => { setText(t); setSaved(false); }}
        placeholder="A few words about the wildlife you photograph: where, what you look for…"
      />
      <div className="flex items-center gap-3">
        <button disabled={saving || !changed} className="rounded bg-white px-4 py-2 font-medium text-black disabled:opacity-40">
          {saving ? "Saving…" : "Save intro"}
        </button>
        {saved && !changed && <span className="text-emerald-400">Saved</span>}
      </div>
    </form>
  );
}
