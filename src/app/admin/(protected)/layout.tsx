import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { ThemeToggle } from "@/components/site/ThemeToggle";

const nav = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/upload", label: "Upload" },
  { href: "/admin/library", label: "Library" },
  { href: "/admin/albums", label: "Albums" },
  { href: "/admin/tags", label: "Tags" },
  { href: "/admin/wildlife", label: "Wildlife" },
  { href: "/admin/journal", label: "Journal" },
  { href: "/admin/about", label: "About" },
];

// Second line of defence behind the middleware.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/admin/login");

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-neutral-800 px-4 py-3 sm:px-6">
        <Link href="/" className="font-semibold">ChacaLikePhotography</Link>
        <nav className="flex flex-wrap gap-4 text-sm text-neutral-400">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="hover:text-white">{n.label}</Link>
          ))}
        </nav>
        <ThemeToggle className="ml-auto text-neutral-400 hover:text-white" />
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button className="text-sm text-neutral-400 hover:text-white">Sign out</button>
        </form>
      </header>
      <main className="p-4 sm:p-6">{children}</main>
    </div>
  );
}
