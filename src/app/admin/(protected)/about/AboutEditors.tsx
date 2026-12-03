"use client";

import { useState, useTransition } from "react";
import { MarkdownField } from "@/components/editor/MarkdownField";
import { PhotoPicker } from "@/components/editor/PhotoPicker";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { SocialIcon } from "@/components/site/SocialIcons";
import { saveAboutPhoto, saveHiddenGear, saveSocialLinks } from "@/lib/about/actions";
import type { GearItem } from "@/lib/about/gear";
import { PLATFORM_KEYS, SOCIAL_PLATFORMS, type SocialLink, type SocialPlatform } from "@/lib/about/socials";
import type { PublicPhoto } from "@/lib/photos/types";
import { saveSetting } from "@/lib/settings/actions";

const input = "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2";
const primary = "rounded bg-white px-4 py-2 font-medium text-black disabled:opacity-40";

function SaveRow({ label, saving, changed, saved, error }: { label: string; saving: boolean; changed: boolean; saved: boolean; error?: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button disabled={saving || !changed} className={primary}>{saving ? "Saving…" : label}</button>
      {error ? <span className="text-red-400">{error}</span> : saved && !changed && <span className="text-emerald-400">Saved</span>}
    </div>
  );
}

/** The About page's title and bio. */
export function AboutTextEditor({ initialHeading, initialText }: { initialHeading: string; initialText: string }) {
  const [heading, setHeading] = useState(initialHeading);
  const [text, setText] = useState(initialText);
  const [base, setBase] = useState({ heading: initialHeading, text: initialText });
  const [saving, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const changed = heading.trim() !== base.heading.trim() || text.trim() !== base.text.trim();

  return (
    <form
      className="space-y-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          await Promise.all([saveSetting("about.heading", heading), saveSetting("about.text", text)]);
          setBase({ heading, text });
          setSaved(true);
        });
      }}
    >
      <label className="block space-y-1">
        <span className="text-neutral-400">Title <span className="text-neutral-600">(empty: &ldquo;About&rdquo;)</span></span>
        <input value={heading} onChange={(e) => { setHeading(e.target.value); setSaved(false); }} placeholder="e.g. Hi, I'm Chris" maxLength={200} className={input} />
      </label>
      <MarkdownField
        label="Bio"
        rows={10}
        value={text}
        onChange={(t) => { setText(t); setSaved(false); }}
        placeholder="Who you are, what you photograph and where, how you got into it…"
      />
      <SaveRow label="Save text" saving={saving} changed={changed} saved={saved} />
    </form>
  );
}

/** The portrait beside the bio: any processed photo in the library (it can stay private there). */
export function PortraitEditor({ initial }: { initial: PublicPhoto | null }) {
  const [photo, setPhoto] = useState(initial);
  const [picking, setPicking] = useState(false);
  const [saving, start] = useTransition();

  const set = (p: PublicPhoto | null) =>
    start(async () => {
      await saveAboutPhoto(p?.id ?? null);
      setPhoto(p);
    });

  return (
    <div className="flex flex-wrap items-end gap-4 text-sm">
      <div className="flex h-40 w-32 items-center justify-center overflow-hidden rounded bg-neutral-900 text-xs text-neutral-600">
        {photo ? <PhotoImage photo={photo} sizes="128px" className="h-full w-full object-cover" /> : "No photo"}
      </div>
      <div className="flex gap-2">
        <button type="button" disabled={saving} onClick={() => setPicking(true)} className="rounded border border-neutral-700 px-3 py-2 hover:border-neutral-500">
          {photo ? "Change photo" : "Choose photo"}
        </button>
        {photo && (
          <button type="button" disabled={saving} onClick={() => set(null)} className="px-3 py-2 text-red-400 hover:text-red-300">Remove</button>
        )}
      </div>
      {picking && (
        <PhotoPicker
          single
          alreadyInAlbum={new Set()}
          onClose={() => setPicking(false)}
          onAdd={(p) => {
            setPicking(false);
            if (p[0]) set(p[0]);
          }}
        />
      )}
    </div>
  );
}

/** Social links: icons in the footer of every page, and on the About page with their names. */
export function SocialLinksEditor({ initial }: { initial: SocialLink[] }) {
  const [links, setLinks] = useState<SocialLink[]>(initial);
  const [base, setBase] = useState(JSON.stringify(initial));
  const [saving, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = JSON.stringify(links) !== base;

  const update = (i: number, p: Partial<SocialLink>) => {
    setLinks((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));
    setSaved(false);
    setError(null);
  };
  const move = (i: number, d: -1 | 1) =>
    setLinks((ls) => {
      const j = i + d;
      if (j < 0 || j >= ls.length) return ls;
      const next = [...ls];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const unused = PLATFORM_KEYS.find((k) => !links.some((l) => l.platform === k)) ?? "website";

  return (
    <form
      className="space-y-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const clean = links.map((l) => ({ ...l, url: l.url.trim() })).filter((l) => l.url);
          const res = await saveSocialLinks(clean);
          if (!res.ok) return setError(res.error);
          setLinks(clean);
          setBase(JSON.stringify(clean));
          setSaved(true);
        });
      }}
    >
      {links.length === 0 && <p className="text-neutral-500">No links yet.</p>}
      <ul className="space-y-2">
        {links.map((l, i) => (
          <li key={i} className="flex items-center gap-2">
            <SocialIcon platform={l.platform} className="h-5 w-5 shrink-0 text-neutral-400" />
            <select
              aria-label="Site"
              value={l.platform}
              onChange={(e) => update(i, { platform: e.target.value as SocialPlatform })}
              className="rounded border border-neutral-700 bg-neutral-900 px-2 py-2"
            >
              {PLATFORM_KEYS.map((k) => <option key={k} value={k}>{SOCIAL_PLATFORMS[k].label}</option>)}
            </select>
            <input
              aria-label={`${SOCIAL_PLATFORMS[l.platform].label} link`}
              value={l.url}
              onChange={(e) => update(i, { url: e.target.value })}
              placeholder={SOCIAL_PLATFORMS[l.platform].placeholder}
              className={input}
            />
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="px-1 text-neutral-500 hover:text-white disabled:opacity-20">▲</button>
            <button type="button" aria-label="Move down" disabled={i === links.length - 1} onClick={() => move(i, 1)} className="px-1 text-neutral-500 hover:text-white disabled:opacity-20">▼</button>
            <button type="button" aria-label="Remove link" onClick={() => { setLinks((ls) => ls.filter((_, j) => j !== i)); setSaved(false); }} className="px-2 text-red-400 hover:text-red-300">✕</button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setLinks((ls) => [...ls, { platform: unused, url: "" }])} className="rounded border border-neutral-700 px-3 py-1.5 hover:border-neutral-500">
        + Add link
      </button>
      <SaveRow label="Save links" saving={saving} changed={changed} saved={saved} error={error} />
    </form>
  );
}

/** Cameras and lenses found in your public photos: untick any to leave it off the About page. */
export function GearEditor({ gear, initialHidden }: { gear: GearItem[]; initialHidden: string[] }) {
  const [hidden, setHidden] = useState(new Set(initialHidden));
  const [base, setBase] = useState([...initialHidden].sort().join("\n"));
  const [saving, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const changed = [...hidden].sort().join("\n") !== base;

  if (!gear.length) return <p className="text-sm text-neutral-500">No camera or lens details found in your public photos yet.</p>;

  const list = (kind: GearItem["kind"], title: string) => {
    const items = gear.filter((g) => g.kind === kind);
    return items.length ? (
      <div className="space-y-1">
        <h3 className="text-neutral-400">{title}</h3>
        <ul className="divide-y divide-neutral-800 rounded border border-neutral-800">
          {items.map((g) => (
            <li key={g.key}>
              <label className="flex items-center gap-3 px-3 py-2">
                <input
                  type="checkbox"
                  checked={!hidden.has(g.key)}
                  onChange={(e) => {
                    setHidden((h) => {
                      const next = new Set(h);
                      if (e.target.checked) next.delete(g.key);
                      else next.add(g.key);
                      return next;
                    });
                    setSaved(false);
                  }}
                />
                <span className={`flex-1 ${hidden.has(g.key) ? "text-neutral-500 line-through" : ""}`}>{g.label}</span>
                <span className="tabular-nums text-neutral-500">{g.count}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  };

  return (
    <form
      className="space-y-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const keys = [...hidden];
          await saveHiddenGear(keys);
          setBase(keys.sort().join("\n"));
          setSaved(true);
        });
      }}
    >
      {list("camera", "Cameras")}
      {list("lens", "Lenses")}
      <SaveRow label="Save gear" saving={saving} changed={changed} saved={saved} />
    </form>
  );
}
