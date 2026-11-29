import Link from "next/link";

// Placeholder home page. Featured albums and favourites arrive in phases 3–4.
export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-neutral-950 p-6 text-center text-neutral-100">
      <h1 className="text-4xl font-semibold tracking-tight">ChacaLikesPhotography</h1>
      <p className="text-neutral-400">Portfolio coming soon.</p>
      <Link href="/admin" className="text-sm text-neutral-500 underline hover:text-white">
        Admin
      </Link>
    </main>
  );
}
