import type { Metadata } from "next";
import Link from "next/link";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { Eyebrow } from "@/components/site/Eyebrow";
import { Markdown } from "@/components/site/Markdown";
import { CHIP_OFF, CHIP_ON } from "@/components/site/tones";
import { getPublicCategories, getPublicPosts, type PostCard } from "@/lib/journal/queries";
import { formatTakenDate } from "@/lib/photos/format";
import { getSetting } from "@/lib/settings/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Journal · ChacaLikePhotography" };

type Props = { searchParams: Promise<{ category?: string }> };

/** The Journal: the newest post large, then every other post as a row; filter by category. */
export default async function JournalPage({ searchParams }: Props) {
  const { category } = await searchParams;
  const [categories, intro] = await Promise.all([getPublicCategories(), getSetting("journal.intro")]);
  const active = categories.find((c) => c.slug === category);
  const posts = await getPublicPosts(active?.slug);
  const [featured, ...rest] = posts;

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <div className="space-y-3">
        <div>
          <Eyebrow>Notes from the field</Eyebrow>
          <h1 className="font-serif text-4xl font-light tracking-tight sm:text-5xl">Journal</h1>
        </div>
        <Markdown text={intro} className="max-w-prose space-y-3 leading-relaxed text-neutral-300" />
      </div>

      {categories.length > 1 && (
        <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filter by category">
          <Chip href="/journal" active={!active}>All</Chip>
          {categories.map((c) => (
            <Chip key={c.slug} href={`/journal?category=${encodeURIComponent(c.slug)}`} active={active?.slug === c.slug}>
              {c.name} <span className="opacity-50">{c.count}</span>
            </Chip>
          ))}
        </nav>
      )}

      {!featured ? (
        <p className="py-16 text-center text-neutral-500">No posts yet.</p>
      ) : (
        <>
          <Featured post={featured} />
          {rest.length > 0 && (
            <ul className="divide-y divide-neutral-800 border-t border-neutral-800">
              {rest.map((p) => <li key={p.id}><Row post={p} /></li>)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

const href = (p: PostCard) => `/journal/${encodeURIComponent(p.slug)}`;

/** "FIELD NOTES · 12 December 2026" */
function Meta({ post }: { post: PostCard }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
      {post.category && <span className="text-accent">{post.category.name}</span>}
      {post.category && " · "}
      <time dateTime={post.publishedAt.slice(0, 10)}>{formatTakenDate(post.publishedAt)}</time>
    </p>
  );
}

function Featured({ post }: { post: PostCard }) {
  return (
    <Link href={href(post)} className="group block space-y-5">
      {post.cover && (
        <div className="aspect-[3/2] overflow-hidden rounded-2xl bg-neutral-900 sm:aspect-[2/1] sm:rounded-lg">
          <PhotoImage
            photo={post.cover}
            sizes="(max-width: 1024px) 100vw, 1024px"
            priority
            className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.02]"
          />
        </div>
      )}
      <div className="max-w-3xl space-y-2">
        <Meta post={post} />
        <h2 className="font-serif text-3xl font-medium leading-tight tracking-tight group-hover:underline sm:text-4xl">{post.title}</h2>
        {post.summary && <p className="text-lg leading-relaxed text-neutral-400">{post.summary}</p>}
      </div>
    </Link>
  );
}

function Row({ post }: { post: PostCard }) {
  return (
    <Link href={href(post)} className="group flex gap-4 py-6 sm:gap-6">
      <div className="aspect-[4/3] w-28 shrink-0 overflow-hidden rounded-xl bg-neutral-900 sm:w-48 sm:rounded-lg">
        {post.cover && (
          <PhotoImage
            photo={post.cover}
            sizes="(max-width: 640px) 112px, 192px"
            className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
          />
        )}
      </div>
      <div className="min-w-0 space-y-1.5">
        <Meta post={post} />
        <h2 className="font-serif text-xl font-medium leading-snug group-hover:underline sm:text-2xl">{post.title}</h2>
        {post.summary && <p className="line-clamp-2 text-neutral-400 sm:line-clamp-3">{post.summary}</p>}
      </div>
    </Link>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 ${active ? CHIP_ON : CHIP_OFF}`}
    >
      {children}
    </Link>
  );
}
