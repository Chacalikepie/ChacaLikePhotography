"use client";

import { useState, useTransition } from "react";
import { MarkdownField } from "@/components/editor/MarkdownField";
import { saveSetting } from "@/lib/settings/actions";
import type { SettingKey } from "@/lib/settings/keys";

/** A Markdown text site setting with its own Save button (the home and Wildlife intros). */
export function SettingTextEditor({
  settingKey, initial, label, hint, placeholder, rows = 5,
}: {
  settingKey: SettingKey;
  initial: string;
  label: string;
  hint?: React.ReactNode;
  placeholder?: string;
  rows?: number;
}) {
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, startSaving] = useTransition();
  const changed = text.trim() !== saved.trim();
  const [justSaved, setJustSaved] = useState(false);

  return (
    <form
      className="space-y-2 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          await saveSetting(settingKey, text);
          setSaved(text);
          setJustSaved(true);
        });
      }}
    >
      <MarkdownField
        label={label}
        hint={hint}
        rows={rows}
        value={text}
        onChange={(t) => { setText(t); setJustSaved(false); }}
        placeholder={placeholder}
      />
      <div className="flex items-center gap-3">
        <button disabled={saving || !changed} className="rounded bg-white px-4 py-2 font-medium text-black disabled:opacity-40">
          {saving ? "Saving…" : `Save ${label.toLowerCase()}`}
        </button>
        {justSaved && !changed && <span className="text-emerald-400">Saved</span>}
      </div>
    </form>
  );
}
