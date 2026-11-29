import Link from "next/link";
import { getAllTags } from "@/lib/tags/queries";
import { TagRow } from "./TagRow";

export const dynamic = "force-dynamic";

export default async function AdminTagsPage() {
  const tags = await getAllTags();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Tags</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Add tags on a photo&apos;s page, or select photos in the <Link href="/admin/library" className="underline">library</Link> and
          use &ldquo;Tag…&rdquo;. Renaming a tag to the name of another tag merges them.
        </p>
      </div>
      {tags.length === 0 ? (
        <p className="rounded-xl border border-neutral-800 p-10 text-center text-neutral-400">No tags yet.</p>
      ) : (
        <ul className="divide-y divide-neutral-800 rounded-xl border border-neutral-800">
          {tags.map((t) => <TagRow key={t.id} tag={t} />)}
        </ul>
      )}
    </div>
  );
}
