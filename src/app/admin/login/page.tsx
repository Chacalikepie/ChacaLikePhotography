import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/lib/auth";

// Keep only the path of the callback URL so we never redirect off-site.
function safeRedirect(callbackUrl?: string): string {
  if (!callbackUrl) return "/admin";
  try {
    const { pathname, search } = new URL(callbackUrl, "http://local");
    return pathname.startsWith("/admin") ? pathname + search : "/admin";
  } catch {
    return "/admin";
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const { error, callbackUrl } = await searchParams;

  async function login(formData: FormData) {
    "use server";
    try {
      await signIn("credentials", {
        email: formData.get("email"),
        password: formData.get("password"),
        redirectTo: safeRedirect(callbackUrl),
      });
    } catch (e) {
      // signIn throws a redirect on success; only handle real auth failures.
      if (e instanceof AuthError) redirect("/admin/login?error=1");
      throw e;
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-950 p-4 text-neutral-100">
      <form action={login} className="w-full max-w-sm space-y-4 rounded-xl border border-neutral-800 bg-neutral-900 p-6">
        <h1 className="text-xl font-semibold">Admin sign in</h1>
        {error && (
          <p className="rounded bg-red-950 px-3 py-2 text-sm text-red-300">
            Incorrect email or password.
          </p>
        )}
        <label className="block space-y-1 text-sm">
          <span>Email</span>
          <input name="email" type="email" required autoComplete="username"
            className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-2" />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Password</span>
          <input name="password" type="password" required autoComplete="current-password"
            className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-2" />
        </label>
        <button className="w-full rounded bg-white px-3 py-2 font-medium text-black hover:bg-neutral-200">
          Sign in
        </button>
      </form>
    </main>
  );
}
