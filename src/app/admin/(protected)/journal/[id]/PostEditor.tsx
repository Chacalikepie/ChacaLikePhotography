"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { PhotoImage } from "@/components/gallery/PhotoImage";
import { PhotoPicker } from "@/components/editor/PhotoPicker";
import { useAutosave, type SaveStatus } from "@/components/editor/useAutosave";
import { TEXT_COLUMN } from "@/components/journal/columns";
import { PostBody } from "@/components/journal/PostBody";
import { deletePost, loadPreviewPhotos, setPostPublished, updatePost, type PostValues } from "@/lib/journal/actions";
import { embedLine, embeddedIds, postSlug, type EmbedKind } from "@/lib/journal/body";
import { formatTakenDate } from "@/lib/photos/format";
import type { PublicPhoto } from "@/lib/photos/types";

type Picking = { kind: EmbedKind } | { kind: "cover" } | null;

/**
 * Write a Journal post: details on top, then Markdown on the left and a live preview on the
 * right (Write / Preview tabs on narrow screens). Saves itself as you type.
 */
export function PostEditor({
  post, categories, photos: initialPhotos, hidden: initialHidden,
}: {
  post: { id: string; isPublished: boolean; slug: string; values: PostValues };
  categories: { id: string; name: string }[];
  photos: Record<string, PublicPhoto>;
  hidden: string[];
}) {
  const router = useRouter();
  const [v, setV] = useState<PostValues>(post.values);
  const [isPublished, setIsPublished] = useState(post.isPublished);
  const [savedSlug, setSavedSlug] = useState(post.slug);
  // While a draft's URL still matches its title, it follows the title.
  // ("-2" etc. is added when another post has the same title.)
  const [slugFollowsTitle, setSlugFollowsTitle] = useState(
    () => !post.isPublished && isTitleSlug(post.values.slug, post.values.title),
  );
  const [photos, setPhotos] = useState(initialPhotos);
  const [hidden, setHidden] = useState(() => new Set(initialHidden));
  const [picking, setPicking] = useState<Picking>(null);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [busy, startBusy] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);

  const save = useCallback(async (values: PostValues) => {
    const res = await updatePost(post.id, values);
    if (res.ok) setSavedSlug(res.slug);
    return res;
  }, [post.id]);
  const { status, saveNow } = useAutosave(v, save);

  const set = (p: Partial<PostValues>) => setV((x) => ({ ...x, ...p }));
  const setTitle = (title: string) => set(slugFollowsTitle ? { title, slug: postSlug(title) } : { title });

  // Photos the preview hasn't checked yet (typed or pasted in, or just picked): fetch them,
  // and learn which ones visitors won't see.
  const checked = useRef(new Set([...Object.keys(initialPhotos), ...initialHidden]));
  const wanted = useMemo(() => [...embeddedIds(v.body), ...(v.coverPhotoId ? [v.coverPhotoId] : [])], [v.body, v.coverPhotoId]);
  useEffect(() => {
    const missing = wanted.filter((id) => !checked.current.has(id));
    if (!missing.length) return;
    const t = setTimeout(async () => {
      missing.forEach((id) => checked.current.add(id));
      const res = await loadPreviewPhotos(missing);
      setPhotos((p) => ({ ...p, ...res.photos }));
      setHidden((h) => new Set([...[...h].filter((id) => !missing.includes(id)), ...res.hidden]));
    }, 500);
    return () => clearTimeout(t);
  }, [wanted]);

  /** Put an embed line at the cursor, on its own paragraph. */
  function insert(line: string) {
    const el = textarea.current;
    const at = el ? el.selectionEnd : v.body.length;
    const before = v.body.slice(0, at).replace(/[ \t]*$/, "");
    const after = v.body.slice(at).replace(/^[ \t]*/, "");
    const lead = !before ? "" : before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    // Leave the cursor on a fresh paragraph after it, to keep writing.
    const tail = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
    const body = `${before}${lead}${line}${tail}${after}`;
    set({ body });
    const cursor = before.length + lead.length + line.length + tail.length;
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(cursor, cursor); });
  }

  function onPicked(picked: PublicPhoto[]) {
    if (!picking || !picked.length) return;
    setPhotos((p) => ({ ...p, ...Object.fromEntries(picked.map((x) => [x.id, x])) }));
    if (picking.kind === "cover") set({ coverPhotoId: picked[0].id });
    else insert(embedLine(picking.kind, picking.kind === "row" ? picked.map((x) => x.id) : [picked[0].id]));
    setPicking(null);
  }

  const togglePublished = () =>
    startBusy(async () => {
      await saveNow();
      await setPostPublished(post.id, !isPublished);
      setIsPublished(!isPublished);
      if (!isPublished) setSlugFollowsTitle(false); // a published post's URL stays put
      router.refresh();
    });

  const cover = v.coverPhotoId ? photos[v.coverPhotoId] : undefined;
  const category = categories.find((c) => c.id === v.categoryId);
  const input = "w-full rounded border border-neutral-700 bg-neutral-900 px-3 py-2";
  const tabClass = (on: boolean) => `rounded px-2 py-0.5 ${on ? "bg-neutral-700 text-white" : "text-neutral-400 hover:text-white"}`;
  const tool = "rounded border border-neutral-700 px-2.5 py-1 hover:border-neutral-500";

  return (
    <div className="mx-auto max-w-[1600px] space-y-6 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/journal" className="text-neutral-400 hover:text-white">← Journal</Link>
        <SaveIndicator status={status} />
        <span className={`rounded-full px-2 py-0.5 text-xs ${isPublished ? "bg-emerald-500/15 text-emerald-300" : "bg-neutral-800 text-neutral-400"}`}>
          {isPublished ? "Published" : "Draft"}
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-3">
          {isPublished && (
            <a href={`/journal/${encodeURIComponent(savedSlug)}`} target="_blank" className="text-neutral-400 underline hover:text-white">
              View on site
            </a>
          )}
          <button
            type="button"
            onClick={togglePublished}
            disabled={busy}
            className={`rounded px-4 py-1.5 font-medium disabled:opacity-50 ${isPublished ? "border border-neutral-700 hover:border-neutral-500" : "bg-white text-black"}`}
          >
            {isPublished ? "Unpublish" : "Publish"}
          </button>
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <label className="block space-y-1">
            <span className="text-neutral-400">Title</span>
            <input value={v.title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" className={`${input} font-serif text-xl`} maxLength={200} />
          </label>
          <label className="block space-y-1">
            <span className="text-neutral-400">Summary <span className="text-neutral-600">(under the title, and on the Journal page; leave empty to use the first paragraph)</span></span>
            <textarea value={v.summary} aria-label="Summary" onChange={(e) => set({ summary: e.target.value })} rows={2} maxLength={1000} className={input} />
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-neutral-400">Category</span>
              <select value={v.categoryId ?? ""} aria-label="Category" onChange={(e) => set({ categoryId: e.target.value || null })} className={input}>
                <option value="">None</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-neutral-400">Date</span>
              <input type="date" value={v.date} aria-label="Date" onChange={(e) => e.target.value && set({ date: e.target.value })} className={input} required />
            </label>
            <label className="block space-y-1">
              <span className="text-neutral-400">URL</span>
              <div className="flex items-center rounded border border-neutral-700 bg-neutral-900 pl-3">
                <span className="text-neutral-500">/journal/</span>
                <input
                  value={v.slug}
                  onChange={(e) => { setSlugFollowsTitle(false); set({ slug: e.target.value }); }}
                  onBlur={() => set({ slug: postSlug(v.slug) || postSlug(v.title) })}
                  className="min-w-0 flex-1 bg-transparent py-2 pr-3"
                  aria-label="URL"
                />
              </div>
              {postSlug(v.slug) && savedSlug !== postSlug(v.slug) && status.kind === "saved" && (
                <span className="block text-xs text-amber-300">Taken by another post, so it&apos;s /journal/{savedSlug}</span>
              )}
            </label>
          </div>
        </div>
        <div className="space-y-1">
          <span className="block text-neutral-400">Cover</span>
          <div className="flex gap-3 lg:block lg:space-y-2">
            <button
              type="button"
              onClick={() => setPicking({ kind: "cover" })}
              className="relative flex aspect-[3/2] w-40 items-center justify-center overflow-hidden rounded-lg border border-dashed border-neutral-700 bg-neutral-900 text-neutral-500 hover:border-neutral-500 lg:w-64"
            >
              {cover ? <PhotoImage photo={cover} sizes="256px" className="h-full w-full object-cover" /> : "Choose a photo"}
              {cover && hidden.has(cover.id) && (
                <span className="absolute left-1 top-1 rounded bg-black/75 px-1 text-[11px] text-amber-300">Hidden on the site</span>
              )}
            </button>
            <div className="space-y-1 text-xs text-neutral-500 lg:w-64">
              <p>At the top of the post and on the Journal page. Without one, the Journal page uses the post&apos;s first photo.</p>
              {v.coverPhotoId && <button type="button" onClick={() => set({ coverPhotoId: null })} className="text-neutral-400 underline hover:text-white">Remove cover</button>}
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-1 text-xs lg:hidden" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "write"} onClick={() => setTab("write")} className={tabClass(tab === "write")}>Write</button>
        <button type="button" role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")} className={tabClass(tab === "preview")}>Preview</button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className={`space-y-2 ${tab === "write" ? "" : "hidden lg:block"}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-neutral-400">Insert</span>
            <button type="button" onClick={() => setPicking({ kind: "photo" })} className={tool}>Photo</button>
            <button type="button" onClick={() => setPicking({ kind: "row" })} className={tool}>Row of photos</button>
            <button type="button" onClick={() => setPicking({ kind: "wide" })} className={tool}>Wide photo</button>
          </div>
          <textarea
            ref={textarea}
            value={v.body}
            onChange={(e) => set({ body: e.target.value })}
            aria-label="Post text"
            placeholder={"Write here. A blank line starts a new paragraph.\n\n## A section heading\n\nInsert photos with the buttons above."}
            className={`${input} min-h-[70vh] resize-y font-mono text-[13px] leading-relaxed`}
          />
          <details className="text-xs text-neutral-500">
            <summary className="cursor-pointer">Formatting help</summary>
            <ul className="mt-2 space-y-1">
              <li><code>## Heading</code> and <code>### Smaller heading</code> start sections; <code>---</code> on its own line is a divider.</li>
              <li><code>**bold**</code>, <code>*italic*</code>, <code>[link text](https://…)</code>, <code>- </code> for a list, <code>&gt; </code> for a quote.</li>
              <li>
                Photos go on a line of their own: <code>[[photo ID]]</code> (text width), <code>[[row ID ID]]</code> (side by side, wider),{" "}
                <code>[[wide ID]]</code> (the whole page). Add a caption after a bar: <code>[[photo ID | Caption]]</code>.
              </li>
            </ul>
          </details>
        </div>

        <div className={`${tab === "preview" ? "" : "hidden lg:block"}`}>
          <div className="sticky top-4 max-h-[calc(100vh-2rem)] overflow-y-auto rounded-xl border border-neutral-800 bg-neutral-950 px-4 py-8 text-base sm:px-6">
            <div className="space-y-10">
              <header className={`${TEXT_COLUMN} space-y-4`}>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-neutral-500">
                  {category && <span className="text-accent">{category.name} · </span>}
                  {formatTakenDate(`${v.date}T00:00:00.000Z`)}
                </p>
                <h1 className="font-serif text-4xl font-light leading-tight tracking-tight">{v.title}</h1>
                {v.summary.trim() && <p className="text-xl leading-relaxed text-neutral-400">{v.summary}</p>}
              </header>
              {cover && (
                <div className="mx-auto max-w-5xl overflow-hidden rounded-lg bg-neutral-900">
                  <PhotoImage photo={cover} sizes="50vw" className="h-auto w-full" />
                </div>
              )}
              {v.body.trim() ? (
                <PostBody body={v.body} photos={photos} hidden={hidden} preview />
              ) : (
                <p className={`${TEXT_COLUMN} text-neutral-600`}>Nothing written yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-neutral-800 pt-4">
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-3">
            <span>Delete &ldquo;{v.title}&rdquo;? This can&apos;t be undone. Its photos stay in the library.</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => startBusy(async () => { await deletePost(post.id); router.push("/admin/journal"); })}
              className="rounded bg-red-600 px-3 py-1.5 font-medium"
            >
              Delete post
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="text-neutral-400">Cancel</button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="text-red-400 hover:text-red-300">Delete post…</button>
        )}
      </div>

      {picking && (
        <PhotoPicker
          single={picking.kind !== "row"}
          alreadyInAlbum={new Set()}
          onAdd={onPicked}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
}

/** Is this URL the title's (maybe with "-2", "-3"… after it)? */
function isTitleSlug(slug: string, title: string) {
  const base = postSlug(title);
  return slug === base || (slug.startsWith(`${base}-`) && /^\d+$/.test(slug.slice(base.length + 1)));
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  const text = { saved: "Saved", dirty: "Unsaved changes", saving: "Saving…", error: "" }[status.kind];
  return status.kind === "error" ? <span className="text-red-400">{status.message}</span> : <span className="text-neutral-500">{text}</span>;
}
