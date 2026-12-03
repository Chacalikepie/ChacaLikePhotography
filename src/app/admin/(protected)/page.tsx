import { SettingTextEditor } from "@/components/editor/SettingTextEditor";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings/queries";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const [photos, ready, failed, albums, intro] = await Promise.all([
    db.photo.count(),
    db.photo.count({ where: { status: "READY" } }),
    db.photo.count({ where: { status: "FAILED" } }),
    db.album.count(),
    getSetting("home.intro"),
  ]);

  const stats = [
    { label: "Photos", value: photos },
    { label: "Processed", value: ready },
    { label: "Failed", value: failed },
    { label: "Albums", value: albums },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-neutral-800 bg-neutral-900 p-4">
            <div className="text-sm text-neutral-400">{s.label}</div>
            <div className="text-3xl font-semibold">{s.value}</div>
          </div>
        ))}
      </div>
      <section className="max-w-3xl space-y-3 border-t border-neutral-800 pt-6">
        <h2 className="font-medium">Home page</h2>
        <SettingTextEditor
          settingKey="home.intro"
          initial={intro}
          label="Intro"
          hint={<>(shown under the photo on the <a href="/" target="_blank" className="underline">home page</a>; leave empty to hide it)</>}
          rows={4}
          placeholder="A few words to welcome visitors: who you are, what you photograph…"
        />
      </section>
    </div>
  );
}
