"use client";

import { useId, useMemo, useState } from "react";
import { cleanTagNames, splitTagInput, tagSlug } from "@/lib/tags/normalize";

export type TagSuggestion = { name: string; slug: string; count?: number };

/**
 * Chips + text box. Enter or comma adds what's typed (commas split several tags);
 * Backspace on an empty box removes the last tag; existing tags are suggested as you type.
 */
export function TagInput({
  value, onChange, suggestions, placeholder = "Add a tag…", autoFocus,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions: TagSuggestion[];
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const listId = useId();
  const chosen = useMemo(() => new Set(value.map(tagSlug)), [value]);

  const matches = useMemo(() => {
    const q = tagSlug(text);
    return suggestions
      .filter((s) => !chosen.has(s.slug) && (!q || s.slug.includes(q)))
      .sort((a, b) => Number(b.slug.startsWith(q)) - Number(a.slug.startsWith(q)) || (b.count ?? 0) - (a.count ?? 0))
      .slice(0, 8);
  }, [text, suggestions, chosen]);

  function add(names: string[]) {
    // Reuse an existing tag's spelling when the slug matches ("street" → "Street").
    const bySlug = new Map(suggestions.map((s) => [s.slug, s.name]));
    const resolved = names.map((n) => bySlug.get(tagSlug(n)) ?? n);
    onChange(cleanTagNames([...value, ...resolved]));
    setText("");
  }

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center gap-1.5 rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 focus-within:border-neutral-500">
        {value.map((t) => (
          <span key={tagSlug(t)} className="flex items-center gap-1 rounded-full bg-neutral-700 py-0.5 pl-2.5 pr-1 text-sm">
            {t}
            <button
              type="button"
              onClick={() => onChange(value.filter((x) => tagSlug(x) !== tagSlug(t)))}
              aria-label={`Remove tag ${t}`}
              className="rounded-full px-1 text-neutral-300 hover:bg-neutral-600 hover:text-white"
            >
              ✕
            </button>
          </span>
        ))}
        <input
          value={text}
          autoFocus={autoFocus}
          onChange={(e) => {
            const v = e.target.value;
            if (v.includes(",")) add(splitTagInput(v));
            else setText(v);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (text.trim()) add(splitTagInput(text));
            } else if (e.key === "Backspace" && !text && value.length) {
              onChange(value.slice(0, -1));
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            // A tag typed but not yet confirmed still counts when you click away (e.g. on Save).
            if (text.trim()) add(splitTagInput(text));
            setTimeout(() => setOpen(false), 150);
          }}
          placeholder={value.length ? "" : placeholder}
          aria-label="Add a tag"
          aria-controls={listId}
          className="min-w-32 flex-1 bg-transparent py-0.5 text-sm outline-none"
        />
      </div>
      {open && matches.length > 0 && (
        <ul id={listId} className="absolute z-30 mt-1 max-h-60 w-full overflow-auto rounded border border-neutral-700 bg-neutral-900 py-1 text-sm shadow-xl">
          {matches.map((m) => (
            <li key={m.slug}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()} // keep focus in the input
                onClick={() => add([m.name])}
                className="flex w-full justify-between px-3 py-1.5 text-left hover:bg-neutral-800"
              >
                <span>{m.name}</span>
                {m.count != null && <span className="text-neutral-500">{m.count}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-xs text-neutral-500">Press Enter or comma to add. Tags on public photos are shown on the site.</p>
    </div>
  );
}
