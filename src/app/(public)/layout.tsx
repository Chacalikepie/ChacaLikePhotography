import { SiteHeader } from "@/components/site/SiteHeader";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-950 text-neutral-100">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>
      <footer className="mx-auto w-full max-w-7xl px-4 py-8 text-xs text-neutral-600 sm:px-6">
        © {new Date().getFullYear()} ChacaLikesPhotography
      </footer>
    </div>
  );
}
