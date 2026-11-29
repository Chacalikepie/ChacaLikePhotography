import type { AlbumBlock } from "@/lib/albums/types";

/** Renders HEADING and TEXT blocks. Text is plain; blank lines start new paragraphs. */
export function TextContent({ block, className = "" }: { block: AlbumBlock; className?: string }) {
  const text = block.data.text?.trim() ?? "";
  if (!text) return null;
  if (block.type === "HEADING") {
    return <h2 className={`text-2xl font-semibold tracking-tight sm:text-3xl ${className}`}>{text}</h2>;
  }
  return (
    <div className={`space-y-4 leading-relaxed text-neutral-300 print:text-neutral-800 ${className}`}>
      {text.split(/\n{2,}/).map((para, i) => (
        <p key={i} className="whitespace-pre-line">{para}</p>
      ))}
    </div>
  );
}
