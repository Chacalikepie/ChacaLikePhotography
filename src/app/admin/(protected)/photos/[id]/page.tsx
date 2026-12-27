import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminPhoto } from "@/lib/photos/adminPhoto";
import { PhotoEditor } from "./PhotoEditor";

export const dynamic = "force-dynamic";

/** A photo on its own page (direct links, new tabs). From the library, a click opens it in an overlay instead. */
export default async function AdminPhotoPage({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { id } = await params;
  const fromLibrary = (await searchParams).from === "library";
  const data = await getAdminPhoto(id);
  if (!data) notFound();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/admin/library" className="text-sm text-neutral-400 hover:text-white">← Library</Link>
      <PhotoEditor data={data} fromLibrary={fromLibrary} />
    </div>
  );
}
