import type { Metadata } from "next";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { Eyebrow } from "@/components/site/Eyebrow";
import { Markdown } from "@/components/site/Markdown";
import { SocialLinks } from "@/components/site/SocialIcons";
import { getAboutPage } from "@/lib/about/queries";
import type { GearItem } from "@/lib/about/gear";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "About · ChacaLikePhotography" };

// One column per number on wider screens, so there's never an empty cell (full class names for Tailwind).
const COLS: Record<number, string> = { 1: "sm:grid-cols-1", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-4" };

const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;

export default async function AboutPage() {
  const about = await getAboutPage();
  const { stats } = about;
  const numbers = [
    { value: stats.photos, label: "Photos" },
    { value: stats.species, label: "Species" },
    { value: stats.trips, label: "Trips" },
  ].filter((n) => n.value > 0);
  const since = stats.since;
  const hasGear = about.cameras.length + about.lenses.length > 0;

  return (
    <div className="space-y-16 sm:space-y-20">
      <div className={about.photo ? "grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16" : "max-w-3xl"}>
        {about.photo && (
          <div className="overflow-hidden rounded-2xl bg-neutral-900 sm:rounded-lg lg:sticky lg:top-32">
            <PhotoImage photo={about.photo} sizes="(min-width: 1024px) 40vw, 100vw" className="block h-auto w-full" priority />
          </div>
        )}
        <div className="space-y-8">
          <div>
            <Eyebrow>About</Eyebrow>
            <h1 className="font-serif text-4xl font-light tracking-tight sm:text-5xl">{about.heading || "About"}</h1>
          </div>
          {about.text ? (
            <Markdown text={about.text} className="max-w-prose space-y-4 text-lg leading-relaxed text-neutral-300" />
          ) : (
            <p className="text-neutral-500">More about me soon.</p>
          )}
          <SocialLinks links={about.socials} labels className="pt-2" />
        </div>
      </div>

      {hasGear && (
        <section className="space-y-6">
          <div>
            <Eyebrow>In the bag</Eyebrow>
            <h2 className="font-serif text-3xl font-light tracking-tight">What I shoot with</h2>
          </div>
          <div className="grid gap-8 sm:grid-cols-2">
            <GearList title="Cameras" items={about.cameras} />
            <GearList title="Lenses" items={about.lenses} />
          </div>
        </section>
      )}

      {(numbers.length > 0 || since) && (
        <section className="space-y-6">
          <div>
            <Eyebrow>So far</Eyebrow>
            <h2 className="font-serif text-3xl font-light tracking-tight">By the numbers</h2>
          </div>
          <dl className={`grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-neutral-800 bg-neutral-800 ${COLS[numbers.length + (since ? 1 : 0)]}`}>
            {numbers.map((n) => (
              <Stat key={n.label} value={n.value.toLocaleString("en")} label={n.label} />
            ))}
            {since && <Stat value={String(since)} label="Shooting since" />}
          </dl>
        </section>
      )}
    </div>
  );
}

function GearList({ title, items }: { title: string; items: GearItem[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">{title}</h3>
      <ul className="divide-y divide-neutral-800 border-y border-neutral-800">
        {items.map((g) => (
          <li key={g.key} className="flex items-baseline justify-between gap-4 py-3">
            <span className="text-neutral-200">{g.label}</span>
            <span className="shrink-0 text-sm tabular-nums text-neutral-500">{plural(g.count, "photo")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse gap-1 bg-neutral-950 px-5 py-6">
      <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">{label}</dt>
      <dd className="font-serif text-4xl font-light tabular-nums text-white">{value}</dd>
    </div>
  );
}
