-- CreateEnum
CREATE TYPE "SpeciesGroup" AS ENUM ('BIRDS', 'MAMMALS', 'REPTILES', 'AMPHIBIANS', 'FISH', 'INSECTS', 'ARACHNIDS', 'OTHER');

-- CreateTable
CREATE TABLE "Species" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "commonName" TEXT NOT NULL,
    "scientificName" TEXT,
    "group" "SpeciesGroup" NOT NULL DEFAULT 'OTHER',
    "taxonOrder" TEXT,
    "family" TEXT,
    "ebirdOrder" DOUBLE PRECISION,
    "inatTaxonId" INTEGER,
    "blurb" TEXT,
    "platePhotoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Species_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhotoSpecies" (
    "photoId" TEXT NOT NULL,
    "speciesId" TEXT NOT NULL,

    CONSTRAINT "PhotoSpecies_pkey" PRIMARY KEY ("photoId","speciesId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Species_slug_key" ON "Species"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Species_inatTaxonId_key" ON "Species"("inatTaxonId");

-- CreateIndex
CREATE INDEX "PhotoSpecies_speciesId_idx" ON "PhotoSpecies"("speciesId");

-- AddForeignKey
ALTER TABLE "Species" ADD CONSTRAINT "Species_platePhotoId_fkey" FOREIGN KEY ("platePhotoId") REFERENCES "Photo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotoSpecies" ADD CONSTRAINT "PhotoSpecies_photoId_fkey" FOREIGN KEY ("photoId") REFERENCES "Photo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotoSpecies" ADD CONSTRAINT "PhotoSpecies_speciesId_fkey" FOREIGN KEY ("speciesId") REFERENCES "Species"("id") ON DELETE CASCADE ON UPDATE CASCADE;
