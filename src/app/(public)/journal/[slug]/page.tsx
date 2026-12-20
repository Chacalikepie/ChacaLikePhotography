import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { TEXT_COLUMN } from "@/components/journal/columns";
import { PostBody } from "@/components/journal/PostBody";
import { excerpt } from "@/lib/journal/body";
import { getPublicPost } from "@/lib/journal/queries";
import { formatTakenDate } from "@/lib/photos/format";

// Cached; refreshed when the admin changes anything (api/revalidate), and hourly regardless.
// Rendered on first visit rather than at build time.
export const revalidate = 3600;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ slug: string }> };

const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getPublicPost(decode((await params).slug));
  if (!data) return {};
  const og = data.cover?.sources[Math.min(1, data.cover.sources.length - 1)];
  return {
    title: `${data.post.title} · ChacaLikePhotography`,
    description: data.post.summary?.trim() || excerpt(data.post.body, 160) || undefined,
    openGraph: {
      type: "article",
      publishedTime: data.post.publishedAt,
      ...(og ? { images: [{ url: og.src, width: og.width, height: og.height, alt: data.cover!.alt }] } : {}),
    },
  };
}

/** One Journal post: title, cover photo, then the text with its photos; newer/older at the end. */
export default async function PostPage({ params }: Props) {
  const data = await getPublicPost(decode((await params).slug));
  if (!data) notFound();
  const { post, cover, photos, newer, older } = data;

  return (
    <article className="space-y-10 pb-8">
      <div className={TEXT_COLUMN}>
        <Link href="/journal" className="inline-block text-sm text-neutral-500 hover:text-white">← Journal</Link>
      </div>

      <header className={`${TEXT_COLUMN} space-y-4`}>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-neutral-500">
          {post.category && (
            <Link href={`/journal?category=${encodeURIComponent(post.category.slug)}`} className="text-accent hover:underline">
              {post.category.name}
            </Link>
          )}
          {post.category && " · "}
          <time dateTime={post.publishedAt.slice(0, 10)}>{formatTakenDate(post.publishedAt)}</time>
        </p>
        <h1 className="font-serif text-4xl font-light leading-tight tracking-tight sm:text-5xl">{post.title}</h1>
        {post.summary && <p className="text-xl leading-relaxed text-neutral-400">{post.summary}</p>}
      </header>

      {cover && (
        <div className="-mx-4 max-w-5xl overflow-hidden bg-neutral-900 sm:mx-auto sm:rounded-lg">
          <PhotoImage photo={cover} sizes="(max-width: 1024px) 100vw, 1024px" priority className="h-auto w-full" />
        </div>
      )}

      <PostBody body={post.body} photos={photos} />

      {(newer || older) && (
        <nav className={`${TEXT_COLUMN} grid gap-4 border-t border-neutral-800 pt-8 sm:grid-cols-2`} aria-label="More posts">
          {older ? (
            <Link href={`/journal/${encodeURIComponent(older.slug)}`} className="group space-y-1">
              <span className="block text-xs uppercase tracking-[0.2em] text-neutral-500">← Older</span>
              <span className="block font-serif text-lg group-hover:underline">{older.title}</span>
            </Link>
          ) : <span />}
          {newer && (
            <Link href={`/journal/${encodeURIComponent(newer.slug)}`} className="group space-y-1 sm:text-right">
              <span className="block text-xs uppercase tracking-[0.2em] text-neutral-500">Newer →</span>
              <span className="block font-serif text-lg group-hover:underline">{newer.title}</span>
            </Link>
          )}
        </nav>
      )}
    </article>
  );
}
