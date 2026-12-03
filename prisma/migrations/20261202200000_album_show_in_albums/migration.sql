-- Albums can be left off the Albums page (e.g. trips shown only on the Travel map)
ALTER TABLE "Album" ADD COLUMN "showInAlbums" BOOLEAN NOT NULL DEFAULT true;
