import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";

// Only simple formatting: anything else (headings, images, tables, raw HTML) shows as plain text.
const ALLOWED = ["p", "a", "strong", "em", "del", "ul", "ol", "li", "br", "blockquote", "code"];
// Journal posts also get headings and horizontal rules. "# Title" shows as a section heading,
// since the post's own title is the page's only top-level heading.
const RICH = [...ALLOWED, "h1", "h2", "h3", "h4", "hr"];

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

const heading = "font-serif font-medium tracking-tight text-neutral-100";
const richComponents: Components = {
  ...components,
  h1: ({ children }) => <h2 className={`${heading} !mt-12 text-3xl`}>{children}</h2>,
  h2: ({ children }) => <h2 className={`${heading} !mt-12 text-3xl`}>{children}</h2>,
  h3: ({ children }) => <h3 className={`${heading} !mt-10 text-2xl`}>{children}</h3>,
  h4: ({ children }) => <h4 className="!mt-8 font-semibold text-neutral-100">{children}</h4>,
  hr: () => <hr className="!my-12 mx-auto w-16 border-neutral-700" />,
};

/**
 * Text written in the admin, as Markdown: **bold**, *italic*, [links](https://…), lists and
 * quotes. A blank line starts a new paragraph and a single line break is kept. Raw HTML is
 * never rendered and unsafe links (e.g. javascript:) are dropped, so it's safe to show anywhere.
 * `rich` (Journal posts) also allows headings (# / ## / ###) and --- rules.
 */
export function Markdown({ text, className, rich }: { text: string | null | undefined; className?: string; rich?: boolean }) {
  if (!text?.trim()) return null;
  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkBreaks]}
        allowedElements={rich ? RICH : ALLOWED}
        unwrapDisallowed
        components={rich ? richComponents : components}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
