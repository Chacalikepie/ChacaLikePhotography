import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminSpecies } from "@/lib/species/queries";
import { SpeciesEditor } from "./SpeciesEditor";

export const dynamic = "force-dynamic";

export default async function AdminSpeciesPage({ params }: { params: Promise<{ id: string }> }) {
  const data = await getAdminSpecies((await params).id);
  if (!data) notFound();
  const { species, photos } = data;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Link href="/admin/wildlife" className="text-neutral-400 hover:text-white">← Wildlife</Link>
        <Link href={`/admin/library?species=${encodeURIComponent(species.slug)}`} className="ml-auto text-neutral-400 underline hover:text-white">
          Open in library
        </Link>
        <Link href={`/wildlife/${encodeURIComponent(species.slug)}`} target="_blank" className="text-neutral-400 underline hover:text-white">
          View on site
        </Link>
      </div>
      <SpeciesEditor
        species={{
          id: species.id,
          commonName: species.commonName,
          scientificName: species.scientificName ?? "",
          group: species.group,
          taxonOrder: species.taxonOrder ?? "",
          family: species.family ?? "",
          blurb: species.blurb ?? "",
          platePhotoId: species.platePhotoId,
          inatTaxonId: species.inatTaxonId,
          ebirdCode: species.ebirdCode,
        }}
        photos={photos}
      />
    </div>
  );
}
