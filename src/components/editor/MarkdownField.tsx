"use client";

import { useState } from "react";
import { Markdown } from "@/components/site/Markdown";

/** A Markdown text box with a Preview tab showing it as it will look on the site. */
export function MarkdownField({
  label, hint, value, onChange, rows = 6, placeholder,
}: {
  label: string;
  hint?: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  const [preview, setPreview] = useState(false);
  const tab = (on: boolean) => `rounded px-2 py-0.5 ${on ? "bg-neutral-700 text-white" : "text-neutral-400 hover:text-white"}`;

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        <span className="text-neutral-400">
          {label} {hint && <span className="text-neutral-600">{hint}</span>}
        </span>
        <span className="ml-auto flex gap-1 text-xs" role="tablist">
          <button type="button" role="tab" aria-selected={!preview} onClick={() => setPreview(false)} className={tab(!preview)}>Write</button>
          <button type="button" role="tab" aria-selected={preview} onClick={() => setPreview(true)} className={tab(preview)}>Preview</button>
        </span>
      </div>
      {preview ? (
        <div className="min-h-[8rem] rounded border border-neutral-800 px-3 py-2">
          {value.trim() ? (
            <Markdown text={value} className="space-y-3 leading-relaxed text-neutral-300" />
          ) : (
            <p className="text-neutral-600">Nothing to preview.</p>
          )}
        </div>
      ) : (
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={label}
          className="w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2 leading-relaxed"
        />
      )}
      <p className="text-xs text-neutral-500">
        Markdown: **bold**, *italic*, [link text](https://…), &ldquo;- &rdquo; for a list. A blank line starts a new paragraph.
      </p>
    </div>
  );
}
