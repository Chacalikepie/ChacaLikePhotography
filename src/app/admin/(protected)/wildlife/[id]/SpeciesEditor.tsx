"use client";

import type { SpeciesGroup } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteSpecies, setSpeciesPlate, updateSpecies } from "@/lib/species/actions";
import { MarkdownField } from "@/components/editor/MarkdownField";
import { GROUPS } from "@/lib/species/taxonomy";

type Values = {
  commonName: string; scientificName: string; group: SpeciesGroup; taxonOrder: string; family: string; blurb: string;
};

export function SpeciesEditor({
  species, photos,
}: {
  species: Values & { id: string; platePhotoId: string | null; inatTaxonId: number | null; ebirdCode: string | null };
  photos: { id: string; originalFilename: string; isPublic: boolean; thumbUrl: string | null }[];
}) {
  const router = useRouter();
  const [v, setV] = useState<Values>(species);
  const [saving, startSaving] = useTransition();
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (p: Partial<Values>) => { setV((x) => ({ ...x, ...p })); setStatus(null); };
  const input = "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2";
  // The plate shown on the site: the chosen photo, else the newest.
  const plateId = species.platePhotoId ?? photos[0]?.id;

  return (
    <div className="space-y-8 text-sm">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          startSaving(async () => {
            const res = await updateSpecies(species.id, v);
            setStatus(res.ok ? { ok: true, text: "Saved" } : { ok: false, text: res.error });
            if (res.ok) router.refresh();
          });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-neutral-400">Common name</span>
            <input value={v.commonName} onChange={(e) => set({ commonName: e.target.value })} className={`${input} text-base`} required />
          </label>
          <label className="block space-y-1">
            <span className="text-neutral-400">Scientific name</span>
            <input value={v.scientificName} onChange={(e) => set({ scientificName: e.target.value })} className={`${input} italic`} />
          </label>
        </div>

        <MarkdownField
          label="About it"
          hint="(shown on its page)"
          rows={8}
          value={v.blurb}
          onChange={(blurb) => set({ blurb })}
          placeholder="Where you saw it, what it was doing, what to look for…"
        />

        <details className="rounded border border-neutral-800 px-3 py-2" open={!species.inatTaxonId && !species.ebirdCode}>
          <summary className="cursor-pointer text-neutral-400">
            Classification <span className="text-neutral-600">(sets where it sorts{species.ebirdCode ? "; filled in from eBird" : species.inatTaxonId ? "; filled in from iNaturalist" : ""})</span>
          </summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-neutral-400">Group</span>
              <select value={v.group} onChange={(e) => set({ group: e.target.value as SpeciesGroup })} className={input}>
                {GROUPS.map((g) => <option key={g.group} value={g.group}>{g.label}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-neutral-400">Order</span>
              <input value={v.taxonOrder} onChange={(e) => set({ taxonOrder: e.target.value })} placeholder="e.g. Pelecaniformes" className={input} />
            </label>
            <label className="block space-y-1">
              <span className="text-neutral-400">Family</span>
              <input value={v.family} onChange={(e) => set({ family: e.target.value })} placeholder="e.g. Ardeidae" className={input} />
            </label>
          </div>
          {species.ebirdCode && (
            <a href={`https://ebird.org/species/${species.ebirdCode}`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-neutral-500 underline">
              On eBird
            </a>
          )}
          {species.inatTaxonId && (
            <a href={`https://www.inaturalist.org/taxa/${species.inatTaxonId}`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-neutral-500 underline">
              On iNaturalist
            </a>
          )}
        </details>

        <div className="flex items-center gap-3">
          <button disabled={saving} className="rounded bg-white px-4 py-2 font-medium text-black disabled:opacity-50">
            {saving ? "Saving…" : "Save"}
          </button>
          {status && <span className={status.ok ? "text-emerald-400" : "text-red-400"}>{status.text}</span>}
        </div>
      </form>

      <section className="space-y-2">
        <h2 className="font-medium">
          Photos <span className="font-normal text-neutral-500">{photos.length} · click one to make it the plate (the photo on its card and at the top of its page)</span>
        </h2>
        {photos.length === 0 ? (
          <p className="text-neutral-500">No photos of this species yet, so it isn&apos;t shown on the site.</p>
        ) : (
          <>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">
              {photos.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={saving}
                  onClick={() => startSaving(async () => { await setSpeciesPlate(species.id, p.id); router.refresh(); })}
                  title={p.originalFilename}
                  className={`relative aspect-square overflow-hidden rounded-lg bg-neutral-900 ${p.id === plateId ? "ring-2 ring-emerald-400" : ""}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.thumbUrl && <img src={p.thumbUrl} alt={p.originalFilename} loading="lazy" className={`h-full w-full object-cover ${p.isPublic ? "" : "opacity-50"}`} />}
                  {p.id === plateId && (
                    <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[11px] text-emerald-300">
                      {species.platePhotoId ? "Plate" : "Plate (newest)"}
                    </span>
                  )}
                  {!p.isPublic && <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-[11px] text-neutral-300">Hidden</span>}
                </button>
              ))}
            </div>
            {species.platePhotoId && (
              <button
                type="button"
                disabled={saving}
                onClick={() => startSaving(async () => { await setSpeciesPlate(species.id, null); router.refresh(); })}
                className="text-neutral-400 underline hover:text-white"
              >
                Use the newest photo instead
              </button>
            )}
          </>
        )}
        <p className="text-neutral-500">
          To add or remove photos, use <Link href="/admin/library" className="underline">the library</Link> or a photo&apos;s page.
        </p>
      </section>

      <div className="border-t border-neutral-800 pt-4">
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-3">
            <span>Delete {species.commonName}? Its photos are kept; they just won&apos;t be linked to it.</span>
            <button
              type="button"
              onClick={() => startSaving(async () => { await deleteSpecies(species.id); router.push("/admin/wildlife"); })}
              className="rounded bg-red-600 px-3 py-1.5 font-medium"
            >
              Delete species
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="text-neutral-400">Cancel</button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="text-red-400 hover:text-red-300">Delete species…</button>
        )}
      </div>
    </div>
  );
}
