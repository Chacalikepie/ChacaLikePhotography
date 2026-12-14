import Link from "next/link";
import { SettingTextEditor } from "@/components/editor/SettingTextEditor";
import { createPost } from "@/lib/journal/actions";
import { getAdminCategories, getAdminPosts } from "@/lib/journal/queries";
import { formatTakenDate } from "@/lib/photos/format";
import { getSetting } from "@/lib/settings/queries";
import { CategoryManager } from "./CategoryManager";

export const dynamic = "force-dynamic";

export default async function AdminJournalPage() {
  const [posts, categories, intro] = await Promise.all([getAdminPosts(), getAdminCategories(), getSetting("journal.intro")]);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-semibold">Journal</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Posts on the public <Link href="/journal" target="_blank" className="underline">Journal</Link> page. Drafts are only seen here.
          </p>
        </div>
        <form action={createPost}>
          <button className="rounded bg-white px-4 py-2 text-sm font-medium text-black">New post</button>
        </form>
      </div>

      {posts.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 p-10 text-center text-neutral-400">No posts yet.</p>
      ) : (
        <ul className="divide-y divide-neutral-800 rounded-xl border border-neutral-800">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/journal/${p.id}`} className="flex items-center gap-3 px-3 py-2 hover:bg-neutral-900">
                <span className="h-12 w-16 shrink-0 overflow-hidden rounded bg-neutral-800">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.thumbUrl && <img src={p.thumbUrl} alt="" className="h-full w-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{p.title}</span>
                  <span className="block truncate text-sm text-neutral-500">
                    {formatTakenDate(p.publishedAt)} · {p.category?.name ?? "No category"} · {p.words} word{p.words === 1 ? "" : "s"}
                  </span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${p.isPublished ? "bg-emerald-500/15 text-emerald-300" : "bg-neutral-800 text-neutral-400"}`}
                >
                  {p.isPublished ? "Published" : "Draft"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <SettingTextEditor
        settingKey="journal.intro"
        initial={intro}
        label="Intro"
        hint={<>(shown at the top of the <a href="/journal" target="_blank" className="underline">Journal page</a>)</>}
        placeholder="What you write about here: field notes, gear, how you shoot…"
        rows={3}
      />

      <CategoryManager categories={categories} />
    </div>
  );
}
