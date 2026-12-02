import type { Metadata } from "next";
import Link from "next/link";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { Markdown } from "@/components/site/Markdown";
import { getSetting } from "@/lib/settings/queries";
import { getPublicSpeciesCards, type SpeciesCard } from "@/lib/species/queries";
import { sectionsByFamily } from "@/lib/species/families";
import { compareAlphabetical, compareTaxonomic, groupBySlug, GROUPS } from "@/lib/species/taxonomy";
import type { SpeciesGroup } from "@prisma/client";
import { Eyebrow } from "@/components/site/Eyebrow";
import { CHIP_OFF, CHIP_ON, SUPPORT_BG, supportAt } from "@/components/site/tones";

type Part = { key: string; label: string | null; species: SpeciesCard[] };

// The card grid: 2 columns on phones, 3 on tablets, 4 on desktops.
const GRID = "grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4";
// A family with 1, 2, 3 or 4+ species: how many grid columns it spans, and its own columns.
const SPANS = [
  { outer: "col-span-1", inner: "grid-cols-1" },
  { outer: "col-span-2", inner: "grid-cols-2" },
  { outer: "col-span-2 sm:col-span-3", inner: "grid-cols-2 sm:grid-cols-3" },
  { outer: "col-span-full", inner: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" },
];

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wildlife · ChacaLikePhotography" };

type Props = { searchParams: Promise<{ group?: string; sort?: string }> };

/**
 * The field guide: every species with photos, by group (Birds, Mammals, Reptiles…) in
 * field-guide order, with birds split into their eBird families. A–Z is one plain list.
 */
export default async function WildlifePage({ searchParams }: Props) {
  const params = await searchParams;
  const az = params.sort === "az";
  const group = groupBySlug(params.group);
  const [all, intro] = await Promise.all([getPublicSpeciesCards(), getSetting("wildlife.intro")]);
  const present = GROUPS.filter((g) => all.some((s) => s.group === g.group));
  const shown = all.filter((s) => !group || s.group === group).sort(az ? compareAlphabetical : compareTaxonomic);

  // In field-guide order, birds get a heading per family ("Herons, Egrets, and Bitterns").
  const parts = (g: SpeciesGroup | undefined, list: SpeciesCard[]): Part[] =>
    !az && g === "BIRDS" ? sectionsByFamily(list) : [{ key: "all", label: null, species: list }];
  // Field-guide order with every group: one section per group. Otherwise one list.
  const sections =
    !az && !group
      ? present.map((g) => {
          const list = shown.filter((s) => s.group === g.group);
          return { key: g.slug, label: g.label, count: list.length, parts: parts(g.group, list) };
        })
      : [{ key: "all", label: null, count: shown.length, parts: parts(group, shown) }];

  const href = (p: { group?: string; az?: boolean }) => {
    const q = new URLSearchParams();
    if (p.group) q.set("group", p.group);
    if (p.az) q.set("sort", "az");
    const s = q.toString();
    return s ? `/wildlife?${s}` : "/wildlife";
  };
  const groupSlug = GROUPS.find((g) => g.group === group)?.slug;

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div>
          <Eyebrow>Field guide</Eyebrow>
          <h1 className="font-serif text-4xl font-light tracking-tight sm:text-5xl">Wildlife</h1>
        </div>
        <Markdown text={intro} className="max-w-prose space-y-3 leading-relaxed text-neutral-300" />
        <p className="text-sm text-neutral-500">{all.length} species photographed</p>
      </div>

      {all.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          {present.length > 1 && (
            <nav className="flex flex-wrap gap-2" aria-label="Filter by group">
              <Chip href={href({ az })} active={!group}>All</Chip>
              {present.map((g) => (
                <Chip key={g.slug} href={href({ group: g.slug, az })} active={group === g.group}>
                  <GroupDot slug={g.slug} />
                  {g.label} <span className="opacity-50">{all.filter((s) => s.group === g.group).length}</span>
                </Chip>
              ))}
            </nav>
          )}
          <nav className="flex gap-1 rounded-full border border-neutral-800 p-0.5 sm:ml-auto" aria-label="Sort">
            <Chip href={href({ group: groupSlug })} active={!az} plain>Field guide order</Chip>
            <Chip href={href({ group: groupSlug, az: true })} active={az} plain>A–Z</Chip>
          </nav>
        </div>
      )}

      {all.length === 0 ? (
        <p className="py-16 text-center text-neutral-500">No wildlife yet.</p>
      ) : (
        sections.map((section) => (
          <section key={section.key} className="space-y-6">
            {section.label && (
              <div className="border-b border-neutral-800 pb-2">
                {/* A short bar in the group's supporting colour. */}
                <span aria-hidden className={`mb-3 block h-1 w-10 rounded-full ${SUPPORT_BG[groupColour(section.key)]}`} />
                <h2 className="font-serif text-3xl font-light tracking-tight">
                  {section.label} <span className="text-base font-normal text-neutral-500">{section.count}</span>
                </h2>
              </div>
            )}
            {/* Families share rows: each spans only as many columns as it has species (up to a
                full row), with the same column widths and gaps as the cards inside it. */}
            <div className={GRID}>
              {section.parts.map((part) => {
                const span = SPANS[Math.min(part.species.length, 4) - 1];
                return (
                  <div key={part.key} className={`space-y-3 ${part.label ? span.outer : "col-span-full"}`}>
                    {part.label && (
                      // Room for two lines on phones, so cards in a row stay level.
                      <h3 className="flex min-h-[2.6em] items-end text-xs font-semibold uppercase leading-tight tracking-wider text-neutral-500 sm:min-h-0 sm:text-sm">
                        <span>{part.label} <span className="font-normal opacity-70">{part.species.length}</span></span>
                      </h3>
                    )}
                    <ul className={`grid gap-x-3 gap-y-6 sm:gap-x-5 ${part.label ? span.inner : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"}`}>
                      {part.species.map((s) => <li key={s.id}><Card species={s} /></li>)}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function Card({ species: s }: { species: SpeciesCard }) {
  return (
    <Link href={`/wildlife/${encodeURIComponent(s.slug)}`} className="group block space-y-2">
      <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-neutral-900 sm:rounded-lg">
        {s.photo && (
          <PhotoImage
            photo={s.photo}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
          />
        )}
      </div>
      <div className="px-0.5">
        <h3 className="font-serif text-base font-medium leading-tight group-hover:underline sm:text-lg">{s.commonName}</h3>
        <p className="text-xs text-neutral-500 sm:text-sm">
          {s.scientificName && <i>{s.scientificName}</i>}
          {s.scientificName && " · "}
          {s.count} photo{s.count === 1 ? "" : "s"}
        </p>
      </div>
    </Link>
  );
}

/** Each wildlife group's supporting colour, by its place in field-guide order (Birds first). */
const groupColour = (slug: string) => supportAt(Math.max(0, GROUPS.findIndex((g) => g.slug === slug)));

function GroupDot({ slug }: { slug: string }) {
  return <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${SUPPORT_BG[groupColour(slug)]}`} />;
}

function Chip({ href, active, plain, children }: { href: string; active: boolean; plain?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 ${plain ? "" : "border"} ${
        active ? CHIP_ON : CHIP_OFF
      }`}
    >
      {children}
    </Link>
  );
}
