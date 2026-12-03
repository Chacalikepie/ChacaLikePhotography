import Link from "next/link";
import { getAdminSpeciesList } from "@/lib/species/queries";
import { getSetting } from "@/lib/settings/queries";
import { compareTaxonomic, GROUPS } from "@/lib/species/taxonomy";
import { SettingTextEditor } from "@/components/editor/SettingTextEditor";

export const dynamic = "force-dynamic";

export default async function AdminWildlifePage() {
  const [list, intro] = await Promise.all([getAdminSpeciesList(), getSetting("wildlife.intro")]);
  const species = list.sort(compareTaxonomic);
  const groups = GROUPS.map((g) => ({ ...g, species: species.filter((s) => s.group === g.group) })).filter((g) => g.species.length);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Wildlife</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Set species on a photo&apos;s page, or select photos in the <Link href="/admin/library" className="underline">library</Link> and
          use &ldquo;Species…&rdquo;. Each species gets a page in the public <Link href="/wildlife" className="underline">field guide</Link>;
          click one here to write about it and choose its photo.
        </p>
      </div>
      <SettingTextEditor
        settingKey="wildlife.intro"
        initial={intro}
        label="Intro"
        hint={<>(shown at the top of the <a href="/wildlife" target="_blank" className="underline">Wildlife page</a>)</>}
        placeholder="A few words about the wildlife you photograph: where, what you look for…"
      />
      {groups.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 p-10 text-center text-neutral-400">No species yet.</p>
      ) : (
        groups.map((g) => (
          <section key={g.group} className="space-y-2">
            <h2 className="text-sm font-medium text-neutral-400">{g.label} · {g.species.length}</h2>
            <ul className="divide-y divide-neutral-800 rounded-xl border border-neutral-800">
              {g.species.map((s) => (
                <li key={s.id}>
                  <Link href={`/admin/wildlife/${s.id}`} className="flex items-center gap-3 px-3 py-2 hover:bg-neutral-900">
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded bg-neutral-800">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {s.thumbUrl && <img src={s.thumbUrl} alt="" className="h-full w-full object-cover" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{s.commonName}</span>
                      <span className="block truncate text-sm italic text-neutral-500">{s.scientificName ?? "no scientific name"}</span>
                    </span>
                    {!s.hasBlurb && <span className="text-xs text-neutral-600">no write-up</span>}
                    <span className="w-16 text-right text-sm text-neutral-400">{s.count} photo{s.count === 1 ? "" : "s"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
