import Link from "next/link";
import { CHIP_OFF, CHIP_ON, SUPPORT_BG, supportFor } from "@/components/site/tones";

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
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 ${t.slug === active ? CHIP_ON : CHIP_OFF}`}
        >
          {/* Each tag keeps its own supporting colour everywhere it appears. */}
          <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${SUPPORT_BG[supportFor(t.slug)]}`} />
          #{t.name}
          {showCounts && t.count != null && <span className="ml-1 opacity-50">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
