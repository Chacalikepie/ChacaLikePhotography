import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";

// Only simple formatting: anything else (headings, images, tables, raw HTML) shows as plain text.
const ALLOWED = ["p", "a", "strong", "em", "del", "ul", "ol", "li", "br", "blockquote", "code"];

const components: Components = {
  a: ({ href, children }) => {
    // Links to other sites open in a new tab; links within this site don't.
    const external = !!href && /^https?:\/\//i.test(href);
    return (
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="underline decoration-neutral-500 underline-offset-4 hover:decoration-current"
      >
        {children}
      </a>
    );
  },
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-1 pl-5">{children}</ol>,
  blockquote: ({ children }) => <blockquote className="border-l-2 border-neutral-700 pl-4 italic">{children}</blockquote>,
  code: ({ children }) => <code className="rounded bg-neutral-800 px-1 py-0.5 text-[0.9em]">{children}</code>,
};

/**
 * Text written in the admin, as Markdown: **bold**, *italic*, [links](https://…), lists and
 * quotes. A blank line starts a new paragraph and a single line break is kept. Raw HTML is
 * never rendered and unsafe links (e.g. javascript:) are dropped, so it's safe to show anywhere.
 */
export function Markdown({ text, className }: { text: string | null | undefined; className?: string }) {
  if (!text?.trim()) return null;
  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkBreaks]} allowedElements={ALLOWED} unwrapDisallowed components={components}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
