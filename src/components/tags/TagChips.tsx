import Link from "next/link";

/** Public tag links, e.g. on the timeline and photo pages. */
export function TagChips({
  tags, active, label, showCounts = true,
}: {
  tags: { name: string; slug: string; count?: number }[];
  active?: string;
  label?: string;
  showCounts?: boolean;
}) {
  if (!tags.length) return null;
  return (
    <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label={label ?? "Tags"}>
      {label && <span className="text-neutral-500">{label}</span>}
      {tags.map((t) => (
        <Link
          key={t.slug}
          href={`/tags/${encodeURIComponent(t.slug)}`}
          aria-current={t.slug === active ? "page" : undefined}
          className={`rounded-full border px-3 py-1 ${
            t.slug === active ? "border-white bg-white text-black" : "border-neutral-800 text-neutral-300 hover:border-neutral-600"
          }`}
        >
          #{t.name}
          {showCounts && t.count != null && <span className="ml-1 opacity-50">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
