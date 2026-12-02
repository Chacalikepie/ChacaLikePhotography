import { notFound } from "next/navigation";
import { AlbumEditor } from "@/components/editor/AlbumEditor";
import { getAlbumForEditor } from "@/lib/albums/queries";

export const dynamic = "force-dynamic";

export default async function EditAlbumPage({ params }: { params: Promise<{ id: string }> }) {
  const data = await getAlbumForEditor((await params).id);
  if (!data) notFound();
  return <AlbumEditor albumId={data.id} initialState={data.state} initialPhotos={data.photos} initialLocked={data.locked} initialAutoTags={data.autoTags} />;
}
