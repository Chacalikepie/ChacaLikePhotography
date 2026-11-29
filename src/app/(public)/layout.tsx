import Link from "next/link";

const nav = [
  { href: "/", label: "Home" },
  { href: "/albums", label: "Albums" },
  { href: "/timeline", label: "Timeline" },
];

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-950 text-neutral-100">
      <header className="sticky top-0 z-20 border-b border-neutral-900 bg-neutral-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-semibold tracking-tight">ChacaLikesPhotography</Link>
          <nav className="flex gap-5 text-sm text-neutral-400">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="hover:text-white">{n.label}</Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      <footer className="mx-auto w-full max-w-7xl px-4 py-8 text-xs text-neutral-600 sm:px-6">
        © {new Date().getFullYear()} ChacaLikesPhotography
      </footer>
    </div>
  );
}
