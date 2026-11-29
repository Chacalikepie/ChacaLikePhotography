import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const [photos, ready, failed, albums] = await Promise.all([
    db.photo.count(),
    db.photo.count({ where: { status: "READY" } }),
    db.photo.count({ where: { status: "FAILED" } }),
    db.album.count(),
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
    </div>
  );
}
