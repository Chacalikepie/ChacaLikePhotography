/** The small, spaced-out capitals above a page or section title ("SELECTED WORK"), in the accent colour. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-accent">{children}</p>;
}
