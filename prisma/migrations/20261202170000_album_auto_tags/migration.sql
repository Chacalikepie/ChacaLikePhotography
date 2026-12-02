-- CreateTable
CREATE TABLE "AlbumAutoTag" (
    "albumId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "AlbumAutoTag_pkey" PRIMARY KEY ("albumId","tagId")
);

-- CreateIndex
CREATE INDEX "AlbumAutoTag_tagId_idx" ON "AlbumAutoTag"("tagId");

-- AddForeignKey
ALTER TABLE "AlbumAutoTag" ADD CONSTRAINT "AlbumAutoTag_albumId_fkey" FOREIGN KEY ("albumId") REFERENCES "Album"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlbumAutoTag" ADD CONSTRAINT "AlbumAutoTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

